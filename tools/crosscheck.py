"""A second, separate version of the model, written from docs/MODEL.md in Python with numpy.

It uses other random numbers and works on all versions at once, month by month.
Run `node tools/crosscheck-export.js` first, then `python3 tools/crosscheck.py`.
Every figure of the page's engine has to agree within 4.5 standard errors.
"""
import json
import sys
import numpy as np

N, MONTHS, W = 40000, 24, 52 / 12


def month(text):
    return (int(text[:4]) - 2027) * 12 + int(text[5:]) - 1


def simulate(v, rng):
    def tri(r, size=N):
        a, b, c = r["low"], r["likely"], r["high"]
        return np.full(size, float(a)) if a == c else rng.triangular(a, b, c, size)

    def pct(name):
        return tri(v[name]) / 100

    free, extra, bad, loss = tri(v["time.freeHours"]), tri(v["time.breakExtra"]), pct("time.badMonthChance"), pct("time.badMonthLoss")
    gain, luck = tri(v["grades.gain"]), tri(v["grades.luck"])
    price, held, leave, refill = tri(v["tutoring.price"]), pct("tutoring.held"), pct("tutoring.leaveChance"), pct("tutoring.refillChance")
    rate, paid, ramp_months = tri(v["side.rate"]), pct("side.paidShare"), tri(v["side.rampMonths"])
    family, living, tuition, surprise = tri(v["money.family"]), tri(v["money.living"]), tri(v["money.tuition"]), pct("money.surpriseChance")
    i_chance, i_each, i_pay, i_hours, boost = pct("internship.chanceEach"), tri(v["internship.hoursEach"]), tri(v["internship.pay"]), tri(v["internship.hours"]), tri(v["internship.boost"])
    j_chance, j_each, j_gain, j_lag = pct("job.chanceEach"), tri(v["job.hoursEach"]), pct("job.skillGain"), np.maximum(1, np.floor(tri(v["job.monthsToStart"]) + 0.5))
    j_pay, j_hours = tri(v["job.pay"]) * pct("job.kept"), tri(v["job.hours"])
    bonus, alike, m_each, fail, cash = pct("masters.gradeBonus"), pct("masters.alike"), tri(v["masters.hoursEach"]), pct("masters.papersFail"), tri(v["masters.upFront"])

    planned = month(v["grades.graduation"])
    late = rng.random(N) < pct("grades.slipChance")
    G = planned + np.where(late, np.floor(tri(v["grades.slipMonths"]) + 0.5), 0)
    papers_ok = rng.random(N) >= fail

    terms = sorted((month(t["start"]), month(t["end"]), t["credits"]) for t in v["terms"])
    terms = [t for t in terms if t[1] <= 23 and t[1] <= planned]
    progs = [p for p in v["programmes"] if p["apply"]]
    last = max([month(p["deadline"]) for p in progs], default=-1)
    decision, go = month(v["masters.decisionMonth"]), month(v["masters.startMonth"])
    shared = rng.standard_normal(N)

    money, avg, credits = np.full(N, float(v["money.start"])), np.full(N, float(v["grades.startAverage"])), float(v["grades.startCredits"])
    places = np.ones((N, v["plan.students"]), bool)
    away = np.zeros(N, bool)
    intern = np.zeros(N, bool)
    offer_at, job_from = np.full(N, 999.0), np.full(N, 999.0)
    skills, m_hours, used, study_sum = np.zeros(N), np.zeros(N), np.zeros(N), np.zeros(N)
    short, applied = np.zeros(N, bool), np.zeros(N)
    has = {}
    lowest = money.copy()
    out = {k: np.zeros((N, MONTHS)) for k in ("savings", "income", "average", "overfull")}
    offers_total = np.zeros(N)

    for t in range(MONTHS):
        if t == go:
            usable = np.zeros(N, bool)
            for i, p in enumerate(progs):
                if i in has:
                    limit = month(p["graduateBy"]) if p["graduateBy"] else 999
                    usable |= has[i] & (G <= limit) & (G < t)
            willing = usable & papers_ok & ((v["plan.preference"] == "masters") | (offer_at == 999))
            away = willing & (money >= cash)
            short = willing & ~away
            money = np.where(away, money - cash, money)
            lowest = np.minimum(lowest, money)
        here = ~away

        if t > 0:
            x = rng.random(places.shape)
            places = np.where(places, x >= leave[:, None], x < refill[:, None])
        n = places.sum(1)

        term = next((k for k in terms if k[0] <= t <= k[1]), None)
        cap = free + (0 if term else extra)
        cap = np.where(rng.random(N) < bad, cap * (1 - loss), cap)
        working = t >= job_from
        s0 = month(v["plan.internshipStart"])
        interning = intern & ~working & (s0 <= t < s0 + v["plan.internshipMonths"])
        room = np.maximum(0, cap - np.where(working, j_hours, np.where(interning, i_hours, 0)))

        waiting = np.zeros(N, bool)
        if v["plan.preference"] == "masters" and decision <= t < go and planned < go:
            for i, p in enumerate(progs):
                if i in has and (not p["graduateBy"] or planned <= month(p["graduateBy"])):
                    waiting |= has[i]
        searching = (t >= month(v["plan.jobSearchStart"])) & (offer_at == 999) & ~waiting & here

        want = {
            "study": np.full(N, float(v["plan.studyHours"]) if term else 0.0),
            "lessons": n * (v["plan.lessonHours"] + v["plan.prepHours"]),
            "side": np.full(N, float(v["plan.sideHours"]) if t >= month(v["plan.sideStart"]) else 0.0),
            "skills": np.full(N, float(v["plan.skillHours"])),
            "masters": np.full(N, float(v["plan.mastersHours"]) if month(v["plan.mastersStart"]) <= t <= last else 0.0),
            "iapps": v["plan.internshipApplications"] * i_each / W if t == month(v["plan.internshipSearch"]) else np.zeros(N),
            "japps": np.where(searching, v["plan.jobApplications"] * j_each / W, 0),
        }
        total = sum(want.values())
        full = total > room + 1e-9
        lead = {"lessons": "lessons", "study": "study"}.get(v["plan.priority"])
        head = np.minimum(want[lead], room) if lead else 0
        rest = total - (want[lead] if lead else 0)
        with np.errstate(divide="ignore", invalid="ignore"):
            cut = np.where(rest > 0, (room - head) / rest, 0)
        got = {k: np.where(full, head if k == lead else w * cut, w) for k, w in want.items()}

        def part(k):
            with np.errstate(divide="ignore", invalid="ignore"):
                return np.where(want[k] > 0, got[k] / want[k], 1)

        if term:
            study_sum = study_sum + got["study"]
            if t == term[1]:
                h = study_sum / (term[1] - term[0] + 1)
                study_sum = np.zeros(N)
                with np.errstate(divide="ignore"):
                    d = np.clip(np.log2(h / v["grades.usualHours"]), -2, 2)
                g = np.clip(v["grades.startAverage"] + gain * d + luck * rng.standard_normal(N), 0, 10)
                new = (avg * credits + g * term[2]) / (credits + term[2])
                avg = np.where(here, new, avg)
                credits += term[2]

        if t == month(v["plan.internshipSearch"]) and s0 > t:
            intern = rng.random(N) < 1 - (1 - i_chance) ** (v["plan.internshipApplications"] * part("iapps"))

        skills = skills + got["skills"] * W
        m_hours = m_hours + got["masters"] * W
        for i, p in sorted(enumerate(progs), key=lambda q: month(q[1]["deadline"])):
            if month(p["deadline"]) != t:
                continue
            ok = here & (v["plan.mastersHours"] > 0) & (m_hours - used >= m_each) & (avg >= (p["minGrade"] or 0)) & (planned <= (month(p["graduateBy"]) if p["graduateBy"] else 999))
            used = np.where(ok, used + m_each, used)
            applied += ok
            c = np.clip(tri(p["chance"]) / 100 * (1 + bonus * (avg - v["masters.referenceGrade"])), 0, 0.95)
            # The page compares normal quantiles; this compares probabilities. Same rule, other route.
            strength = np.sqrt(alike) * shared + np.sqrt(1 - alike) * rng.standard_normal(N)
            has[i] = ok & (normal_cdf(strength) < c)
            offers_total += has[i]

        p1 = np.minimum(0.9, j_chance * (1 + j_gain * np.minimum(skills, 300) / 100) * np.where(intern & (t >= s0), boost, 1))
        hit = searching & (rng.random(N) < 1 - (1 - p1) ** (v["plan.jobApplications"] * part("japps")))
        offer_at = np.where(hit, t, offer_at)
        job_from = np.where(hit, np.maximum(t + j_lag, G + 1), job_from)

        side0 = month(v["plan.sideStart"])
        inc = n * v["plan.lessonHours"] * W * held * price / 1000 * part("lessons")
        if t >= side0:
            inc = inc + got["side"] * W * paid * rate / 1000 * np.minimum(1, (t - side0 + 1) / ramp_months)
        inc = inc + np.where(working, j_pay, np.where(interning, i_pay, 0))
        inc = np.where(here, inc, 0)
        change = family + inc - living - (tuition if term and t == term[0] else 0)
        change = change - np.where(rng.random(N) < surprise, tri(v["money.surpriseSize"]), 0)
        money = np.where(here, money + change, money)
        lowest = np.minimum(lowest, money)
        out["savings"][:, t], out["income"][:, t], out["average"][:, t], out["overfull"][:, t] = money, inc, avg, full & here

    state = np.where(away, 1, np.where(offer_at < 999, 2, np.where(G < MONTHS, 3, 4)))
    res = {f"state {nm}": state == k for k, nm in ((1, "abroad"), (2, "job"), (3, "looking"), (4, "studying"))}
    for t in (3, 7, 11, 15, 17, 19, 20, 23):
        for k in out:
            res[f"{k} month {t}"] = out[k][:, t]
    res.update({"offers": offers_total, "applied": applied, "shortOfCash": short, "internship": intern, "lowest": lowest,
                "job offer by June 2028": offer_at <= 17, "below zero": lowest < 0})
    return {k: np.asarray(x, float) for k, x in res.items()}


def normal_cdf(x):
    """Normal distribution from a fine trapezium-rule table."""
    grid = np.linspace(-9, 9, 180001)
    dens = np.exp(-grid**2 / 2) / np.sqrt(2 * np.pi)
    cum = np.concatenate([[0], np.cumsum((dens[1:] + dens[:-1]) / 2 * (grid[1] - grid[0]))])
    return np.interp(x, grid, cum)


def main():
    sets = json.load(open("dist/crosscheck.json"))
    checks, bad, worst = 0, [], 0
    zs = []
    for i, s in enumerate(sets):
        mine = simulate(s["inputs"], np.random.default_rng(5000 + i))
        theirs = s["result"]
        assert set(mine) == set(theirs["means"])
        for k, x in mine.items():
            m, sd = theirs["means"][k], theirs["sds"][k]
            err = np.sqrt(x.var() / N + sd**2 / theirs["versions"])
            gap = abs(x.mean() - m)
            checks += 1
            if err < 1e-9:
                if gap > 1e-6:
                    bad.append((i, k, x.mean(), m, "exact"))
                continue
            z = gap / err
            zs.append(z)
            worst = max(worst, z)
            if z > 4.5 and gap > 1e-6:
                bad.append((i, k, round(float(x.mean()), 5), round(m, 5), round(float(z), 1)))
    print(f"{len(sets)} input sets, {checks} figures compared, largest gap {worst:.1f} standard errors, typical gap {np.median(zs):.2f} (0.67 expected from chance alone)")
    for b in bad[:40]:
        print("DISAGREE", b)
    sys.exit(1 if bad else 0)


main()
