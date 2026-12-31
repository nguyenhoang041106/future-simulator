"""Puts saved notes into made-up vaults, takes them out again, and lets the vault test lab compare.

Usage: python3 tools/vault-check.py <vault_test_lab.py> <new folder> <note.md> [<more notes>]

The page never opens a vault. Moving the file there is done by hand, and this does the same with a plain copy.
Every note is placed twice, the second time under the name a browser gives to a second download of one day.
"""
import json, os, pathlib, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

lab, out, notes = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]), [pathlib.Path(p) for p in sys.argv[3:]]
rules = pathlib.Path(__file__).resolve().parent.parent / "upgrade-rules.json"
KINDS = {"normal": [], "another vault": ["--seed", "2"], "odd names and contents": ["--odd"], "large": ["--size", "large"]}
out.mkdir(parents=True)

def run(*args):
    return subprocess.run([sys.executable, str(lab), *map(str, args)], capture_output=True, text=True)

def check(name):
    home = out / name.replace(" ", "-")
    made = run("make", home, *KINDS[name])
    if made.returncode: return name, None, made.stderr or made.stdout
    before, vault, page = home / "before.vaultstate", home / "Made-up vault", out / f"report - {name}.html"
    placed = []
    for k, note in enumerate(notes):
        for copy in ("", " (1)"):
            to = vault / "wiki/me" / f"Future simulator 2026-12-{31 - k}{copy}.md"
            shutil.copyfile(note, to); placed.append(to)
    data = out / f"report - {name}.json"
    codes = {"with the notes": run("compare", before, vault, "--rules", rules, "--page", page, "--data", data).returncode}
    index = vault / "index.md"; old, dates = index.read_bytes(), index.stat()
    index.write_bytes(old + b"\n- [[Not announced]]\n")
    codes["a planted change in another note is noticed"] = int(run("compare", before, vault, "--rules", rules).returncode == 0)
    index.write_bytes(old); os.utime(index, ns=(dates.st_atime_ns, dates.st_mtime_ns))
    for to in placed: to.unlink()
    codes["after deleting them"] = run("compare", before, vault).returncode
    return name, codes, json.loads(data.read_text(encoding="utf-8"))

bad = 0
with ThreadPoolExecutor(4) as pool:
    for name, codes, more in pool.map(check, KINDS):
        if codes is None: sys.exit(f"The vault '{name}' could not be made: {more}")
        for what, code in codes.items():
            bad += code != 0
            print(f"{'ok  ' if code == 0 else 'LOOK'} {name}: {what}")
sys.exit(1 if bad else 0)
