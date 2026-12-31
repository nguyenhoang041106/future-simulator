// Every input: what it is, its unit, its limits, its example value and how well founded that value is.
// role:   'choice' (you decide), 'fact' (about you today), 'assumption' (unknown, a range), 'goal'
// nudge:  how far the ranking moves a choice down and up
// status: 'example' (made-up student), 'guess' (nobody measured it), 'sourced' (a published figure, see source)

const r = (low, likely, high) => ({ low, likely, high });

export const FIRST_YEAR = 2027;
export const MONTHS = 24;

export const SECTIONS = [
  { id: 'you', title: 'You today', intro: 'Facts about the student. The examples belong to nobody.' },
  { id: 'plan', title: 'Your plan', intro: 'What you decide. The same in every version.' },
  { id: 'time', title: 'Time', intro: 'How many hours a week are really there.' },
  { id: 'grades', title: 'Grades', intro: 'What study hours do to grades, and how long the degree takes.' },
  { id: 'tutoring', title: 'Tutoring and other paid work', intro: 'Prices, missed lessons, students leaving.' },
  { id: 'money', title: 'Money', intro: 'Family support, living cost, surprises.' },
  { id: 'jobs', title: 'Internship and first job', intro: 'Odds per application are guesses unless a source is shown.' },
  { id: 'masters', title: "Master's applications", intro: 'Every chance here is a guess. No programme on the list publishes one.' },
  { id: 'goals', title: 'Goals', intro: 'Lines to measure the results against.' },
];

export const INPUTS = [
  // --- You today -----------------------------------------------------------------
  { id: 'grades.startAverage', section: 'you', role: 'fact', kind: 'number', label: 'Grade average so far', unit: 'out of 10', min: 0, max: 10, value: 7.2, status: 'example', help: 'The credit-weighted average once the January 2027 exams are marked.', first: 1 },
  { id: 'grades.startCredits', section: 'you', role: 'fact', kind: 'number', label: 'Credits behind that average', unit: 'credits', min: 0, max: 300, value: 90, status: 'example', help: 'More credits behind you means the average moves more slowly.' },
  { id: 'grades.usualHours', section: 'you', role: 'fact', kind: 'number', label: 'Study hours that earned it', unit: 'h a week', min: 1, max: 80, value: 15, status: 'example', help: 'Hours a week outside class, on average, in the terms so far. New study hours are compared with this.' },
  { id: 'grades.graduation', section: 'you', role: 'fact', kind: 'month', label: 'Planned graduation month', min: 0, max: 60, value: '2028-06', status: 'example', help: "Decides which master's programmes are possible and when a job can start.", first: 2 },
  { id: 'terms', section: 'you', role: 'fact', kind: 'terms', label: 'Terms left', status: 'example', help: 'First month, last month and credits of each term still to come. Months outside a term count as free months.', value: [
    { name: 'Spring 2027', start: '2027-02', end: '2027-06', credits: 20 },
    { name: 'Autumn 2027', start: '2027-09', end: '2028-01', credits: 20 },
    { name: 'Spring 2028 and thesis', start: '2028-02', end: '2028-06', credits: 20 },
  ] },
  { id: 'money.start', section: 'you', role: 'fact', kind: 'number', label: 'Savings on 1 January 2027', unit: 'million VND', min: -1000, max: 10000, value: 10, status: 'example', help: 'Money you could spend. Use a minus sign for debt.', first: 7 },

  // --- Your plan -----------------------------------------------------------------
  { id: 'plan.studyHours', section: 'plan', role: 'choice', kind: 'number', label: 'Study outside class, in term', unit: 'h a week', min: 0, max: 80, value: 18, status: 'example', help: 'Homework, projects and revision in term months.', nudge: 5 },
  { id: 'plan.students', section: 'plan', role: 'choice', kind: 'whole', label: 'Tutoring students', unit: 'places', min: 0, max: 20, value: 3, status: 'example', help: 'Places you try to keep filled. All are filled at the start.', first: 3, nudge: 1 },
  { id: 'plan.lessonHours', section: 'plan', role: 'choice', kind: 'number', label: 'Paid lesson time per student', unit: 'h a week', min: 0, max: 20, value: 3, status: 'example', help: 'Hours you are paid for.', nudge: 1 },
  { id: 'plan.prepHours', section: 'plan', role: 'choice', kind: 'number', label: 'Preparation and travel per student', unit: 'h a week', min: 0, max: 20, value: 1.5, status: 'example', help: 'Unpaid hours each student costs you.', nudge: 0.5 },
  { id: 'plan.sideHours', section: 'plan', role: 'choice', kind: 'number', label: 'Other paid work', unit: 'h a week', min: 0, max: 60, value: 3, status: 'example', help: 'Freelance work or a small service, including the time spent finding clients. 0 for none.', nudge: 3 },
  { id: 'plan.sideStart', section: 'plan', role: 'choice', kind: 'month', label: 'Other paid work starts', min: 0, max: 60, value: '2027-03', status: 'example', help: '', nudge: 3 },
  { id: 'plan.skillHours', section: 'plan', role: 'choice', kind: 'number', label: 'Job skills and portfolio', unit: 'h a week', min: 0, max: 60, value: 4, status: 'example', help: 'Practice that makes job applications stronger.', nudge: 3 },
  { id: 'plan.internshipApplications', section: 'plan', role: 'choice', kind: 'whole', label: 'Internship applications', unit: 'in total', min: 0, max: 500, value: 15, status: 'example', help: 'All sent in one month. 0 for no internship.', nudge: 10 },
  { id: 'plan.internshipSearch', section: 'plan', role: 'choice', kind: 'month', label: 'Month you send internship applications', min: 0, max: 60, value: '2027-04', status: 'example', help: '', nudge: 1 },
  { id: 'plan.internshipStart', section: 'plan', role: 'choice', kind: 'month', label: 'Internship starts', min: 0, max: 60, value: '2027-07', status: 'example', help: 'Must be later than the month you apply.', nudge: 1 },
  { id: 'plan.internshipMonths', section: 'plan', role: 'choice', kind: 'whole', label: 'Internship length', unit: 'months', min: 1, max: 12, value: 2, status: 'example', help: '', nudge: 1 },
  { id: 'plan.jobSearchStart', section: 'plan', role: 'choice', kind: 'month', label: 'Job search starts', min: 0, max: 60, value: '2028-04', status: 'example', help: 'For a graduate job. It can begin before you graduate.', nudge: 2 },
  { id: 'plan.jobApplications', section: 'plan', role: 'choice', kind: 'number', label: 'Job applications', unit: 'a month', min: 0, max: 300, value: 10, status: 'example', help: 'While searching.', nudge: 5 },
  { id: 'plan.mastersHours', section: 'plan', role: 'choice', kind: 'number', label: "Work on master's applications", unit: 'h a week', min: 0, max: 60, value: 5, status: 'example', help: 'Essays, references, forms and tests. Hours limit how many applications get finished.', nudge: 3 },
  { id: 'plan.mastersStart', section: 'plan', role: 'choice', kind: 'month', label: "Work on master's applications starts", min: 0, max: 60, value: '2027-08', status: 'example', help: '', nudge: 2 },
  { id: 'plan.priority', section: 'plan', role: 'choice', kind: 'pick', label: 'When the week is too full', value: 'lessons', status: 'example', help: 'What keeps its hours when not everything fits.', options: [
    ['lessons', 'Lessons first, cut the rest'], ['study', 'Study first, cut the rest'], ['equal', 'Cut everything equally']] },
  { id: 'plan.preference', section: 'plan', role: 'choice', kind: 'pick', label: "Funded master's or job, if both come", value: 'masters', status: 'example', help: '', options: [
    ['masters', "Take the funded master's"], ['job', 'Take the job']] },

  // --- Time ----------------------------------------------------------------------
  { id: 'time.freeHours', section: 'time', role: 'assumption', kind: 'range', label: 'Hours left in a term week', unit: 'h a week', min: 0, max: 112, value: r(32, 42, 50), status: 'guess', help: 'After classes, sleep, meals, travel, chores and rest. Study, tutoring and everything else must fit in here.', first: 10 },
  { id: 'time.breakExtra', section: 'time', role: 'assumption', kind: 'range', label: 'Extra hours outside term', unit: 'h a week', min: 0, max: 80, value: r(10, 20, 30), status: 'guess', help: 'Added in holidays and after graduation, when there are no classes.' },
  { id: 'time.badMonthChance', section: 'time', role: 'assumption', kind: 'range', percent: true, label: 'Chance a month goes badly', unit: '% each month', min: 0, max: 100, value: r(5, 10, 20), status: 'guess', help: 'Illness, a family matter, low energy.' },
  { id: 'time.badMonthLoss', section: 'time', role: 'assumption', kind: 'range', percent: true, label: 'Hours lost in a bad month', unit: '% of hours', min: 0, max: 100, value: r(25, 50, 80), status: 'guess', help: '' },

  // --- Grades --------------------------------------------------------------------
  { id: 'grades.gain', section: 'grades', role: 'assumption', kind: 'range', label: 'Grade gained by doubling study hours', unit: 'points out of 10', min: 0, max: 5, value: r(0.1, 0.5, 1.2), status: 'guess', help: 'Halving the hours loses the same amount. Loosely informed by one study at one US college: an extra hour a day raised first-term grades by 0.36 on a 4-point scale, with a wide margin (standard error 0.18), while a plain comparison of students showed only 0.04.', source: ['Stinebrickner and Stinebrickner, NBER 13341', 'https://www.nber.org/papers/W13341'] },
  { id: 'grades.luck', section: 'grades', role: 'assumption', kind: 'range', label: 'Luck in a term grade', unit: 'points, typical swing', min: 0, max: 3, value: r(0.15, 0.3, 0.5), status: 'guess', help: 'Two terms in three land within this distance of what the hours deserve.' },
  { id: 'grades.slipChance', section: 'grades', role: 'assumption', kind: 'range', percent: true, label: 'Chance graduation comes late', unit: '%', min: 0, max: 100, value: r(5, 15, 30), status: 'guess', help: 'A failed course, a missing certificate, a thesis that runs over.' },
  { id: 'grades.slipMonths', section: 'grades', role: 'assumption', kind: 'range', label: 'How late, if it does', unit: 'months', min: 0, max: 36, value: r(3, 6, 12), status: 'guess', help: '' },

  // --- Tutoring and other paid work ------------------------------------------------
  { id: 'tutoring.price', section: 'tutoring', role: 'assumption', kind: 'range', label: 'Price of a lesson hour', unit: 'thousand VND', min: 0, max: 5000, value: r(80, 120, 170), status: 'guess', help: 'Set around one advert offering 68 to 150 thousand an hour for IELTS classes in Ho Chi Minh City (June 2026). One advert is not a survey: put in your own price.', source: ['JobsGO advert, June 2026', 'https://jobsgo.vn/viec-lam/gia-su-day-ielts-27782905580.html'], first: 4 },
  { id: 'tutoring.held', section: 'tutoring', role: 'assumption', kind: 'range', percent: true, label: 'Lessons that take place', unit: '%', min: 0, max: 100, value: r(75, 88, 95), status: 'guess', help: 'Holidays, exams and illness on either side take the rest.' },
  { id: 'tutoring.leaveChance', section: 'tutoring', role: 'assumption', kind: 'range', percent: true, label: 'Chance a student stops', unit: '% each month', min: 0, max: 100, value: r(2, 5, 10), status: 'guess', help: 'For each student.' },
  { id: 'tutoring.refillChance', section: 'tutoring', role: 'assumption', kind: 'range', percent: true, label: 'Chance an empty place fills', unit: '% each month', min: 0, max: 100, value: r(15, 30, 60), status: 'guess', help: 'For each empty place.' },
  { id: 'side.rate', section: 'tutoring', role: 'assumption', kind: 'range', label: 'Other paid work, price of a paid hour', unit: 'thousand VND', min: 0, max: 5000, value: r(80, 150, 250), status: 'guess', help: '' },
  { id: 'side.paidShare', section: 'tutoring', role: 'assumption', kind: 'range', percent: true, label: 'Share of other work hours that are paid', unit: '%', min: 0, max: 100, value: r(20, 45, 75), status: 'guess', help: 'The rest goes on finding clients and unpaid changes.' },
  { id: 'side.rampMonths', section: 'tutoring', role: 'assumption', kind: 'range', label: 'Months until other work is steady', unit: 'months', min: 1, max: 36, value: r(2, 5, 9), status: 'guess', help: 'Income from it grows evenly until then.' },

  // --- Money ---------------------------------------------------------------------
  { id: 'money.family', section: 'money', role: 'assumption', kind: 'range', label: 'Family support', unit: 'million VND a month', min: 0, max: 1000, value: r(3, 4, 5), status: 'example', help: 'What reaches you. Tuition they pay directly stays out. If they give you the money for it, count it here and enter the tuition below too.', first: 6 },
  { id: 'money.living', section: 'money', role: 'assumption', kind: 'range', label: 'Living cost', unit: 'million VND a month', min: 0, max: 1000, value: r(5, 6, 7.5), status: 'sourced', help: 'Rent, food, transport, phone, fun. Two students in Hanoi told a newspaper nearly 6 million and 5 to 7 million a month in November 2026. Those are people, not a survey.', source: ['Tiền Phong, 2 November 2026', 'https://tienphong.vn/sinh-vien-lao-dong-tre-chat-vat-giai-bai-toan-chi-tieu-giua-thu-do-post1890829.tpo'], first: 5 },
  { id: 'money.tuition', section: 'money', role: 'assumption', kind: 'range', label: 'Tuition you pay yourself', unit: 'million VND a term', min: 0, max: 1000, value: r(0, 0, 0), status: 'example', help: '0 if your family or a scholarship pays it directly.' },
  { id: 'money.surpriseChance', section: 'money', role: 'assumption', kind: 'range', percent: true, label: 'Chance of a surprise cost', unit: '% each month', min: 0, max: 100, value: r(5, 10, 20), status: 'guess', help: 'A repair, a hospital visit, a wedding.' },
  { id: 'money.surpriseSize', section: 'money', role: 'assumption', kind: 'range', perEvent: true, label: 'Size of a surprise cost', unit: 'million VND', min: 0, max: 1000, value: r(0.5, 2, 8), status: 'guess', help: 'Drawn afresh each time.' },

  // --- Internship and first job ----------------------------------------------------
  { id: 'internship.chanceEach', section: 'jobs', role: 'assumption', kind: 'range', percent: true, label: 'Chance per internship application', unit: '%', min: 0, max: 100, value: r(1, 5, 15), status: 'guess', help: 'No figure found for Vietnam.' },
  { id: 'internship.hoursEach', section: 'jobs', role: 'assumption', kind: 'range', label: 'Hours per internship application', unit: 'h', min: 0, max: 100, value: r(0.5, 1.5, 4), status: 'guess', help: '' },
  { id: 'internship.pay', section: 'jobs', role: 'assumption', kind: 'range', label: 'Internship pay', unit: 'million VND a month', min: 0, max: 1000, value: r(4, 5, 8), status: 'sourced', help: 'Most automation internships in Vietnam that showed a figure on 25 December 2026 paid 4 to 8 million a month.', source: ['One of the postings read: KONE Vietnam', 'https://careerviet.vn/vi/tim-viec-lam/thuc-tap-sinh-ky-thuat-bao-tri-ha-noi-ho-chi-minh.35C900C2.html'] },
  { id: 'internship.hours', section: 'jobs', role: 'assumption', kind: 'range', label: 'Internship hours with travel', unit: 'h a week', min: 0, max: 100, value: r(30, 42, 50), status: 'guess', help: '' },
  { id: 'internship.boost', section: 'jobs', role: 'assumption', kind: 'range', label: 'What an internship does to job odds', unit: 'times', min: 1, max: 10, value: r(1, 1.4, 2.5), status: 'guess', help: '1 means no help. 2 means each application is twice as likely to work.' },
  { id: 'job.chanceEach', section: 'jobs', role: 'assumption', kind: 'range', percent: true, label: 'Chance per job application', unit: '%', min: 0, max: 100, value: r(0.7, 2, 6), status: 'guess', help: 'Before skills and an internship are counted. No figure found for Vietnam. For scale: UK employers got 140 applications per graduate job in 2025 (0.7%), and 3.9% of entry-level applications logged by users of a US tracking site led to an interview in 2026.', source: ['ISE, UK, 2025', 'https://ise.org.uk/knowledge/insights/552/the_application_explosion_key_insights_for_employers/'] },
  { id: 'job.hoursEach', section: 'jobs', role: 'assumption', kind: 'range', label: 'Hours per job application', unit: 'h', min: 0, max: 100, value: r(0.5, 2, 5), status: 'guess', help: 'Interviews and tests spread over all applications.' },
  { id: 'job.skillGain', section: 'jobs', role: 'assumption', kind: 'range', percent: true, label: 'Better odds per 100 h of job skills', unit: '%', min: 0, max: 500, value: r(0, 15, 40), status: 'guess', help: 'Counted for the first 300 hours only.' },
  { id: 'job.monthsToStart', section: 'jobs', role: 'assumption', kind: 'range', label: 'Months from offer to first day', unit: 'months', min: 0, max: 24, value: r(1, 1, 3), status: 'guess', help: '' },
  { id: 'job.pay', section: 'jobs', role: 'assumption', kind: 'range', label: 'First job, offered pay', unit: 'million VND a month', min: 0, max: 1000, value: r(9, 12.5, 18), status: 'sourced', help: 'Hanoi University of Science and Technology graduates averaged 12 to 12.5 million, and TopCV shows 12 to 18 million as common for automation engineers of all experience. Read 25 December 2026.', source: ['VnExpress on HUST graduates', 'https://vnexpress.net/sinh-vien-bach-khoa-ha-noi-nhan-luong-trung-binh-12-trieu-dong-4990762.html'] },
  { id: 'job.kept', section: 'jobs', role: 'assumption', kind: 'range', percent: true, label: 'Pay kept after insurance and tax', unit: '%', min: 0, max: 100, value: r(86, 89, 92), status: 'guess', help: '' },
  { id: 'job.hours', section: 'jobs', role: 'assumption', kind: 'range', label: 'Job hours with travel', unit: 'h a week', min: 0, max: 100, value: r(44, 50, 60), status: 'guess', help: '' },

  // --- Master's ------------------------------------------------------------------
  { id: 'programmes', section: 'masters', role: 'assumption', kind: 'programmes', label: 'Programmes', status: 'guess', first: 8, help: 'Tick the ones you would apply to. The chance is for a place plus funding that covers living, for a student with the reference average below. Deadlines repeat the latest cycle: no programme had published 2028 dates when this list was read on 25 December 2026.', value: [
    ['epico', 'E-PiCo Plus, Erasmus Mundus (Nantes)', true, '2028-01', null, '2028-07', r(1, 4, 12), '20 awards for each intake', 'https://master-epico.ec-nantes.fr/english-version/admission/fees-scholarships'],
    ['milano', 'Politecnico di Milano, Automation and Control', true, '2027-12', 7, null, r(3, 10, 25), 'Covering living depends on the award', 'https://www.polimi.it/en/education/laurea-magistrale-programmes/programme-detail/automation-and-control-engineering'],
    ['kaist', 'KAIST, Robotics (Korea)', true, '2028-02', null, null, r(3, 10, 25), 'Most admitted foreign students get support; entry is the hard part', 'https://admission.kaist.ac.kr/intl-graduate/FinancialSupport/Scholarship/KAISTScholarship'],
    ['torino', 'Politecnico di Torino', true, '2028-01', null, null, r(5, 18, 40), 'Regional grant depends on family income', 'https://www.polito.it/en/education/international-students/financial-aid'],
    ['bologna', 'Bologna, Automation Engineering', true, '2028-01', null, null, r(5, 18, 40), 'Asks for 25 out of 30: check how your average converts. Regional grant depends on family income', 'https://corsi.unibo.it/2cycle/AutomationEngineering/how-to-enrol'],
    ['delft', 'TU Delft, Systems and Control', false, '2027-12', 7.5, null, r(0.5, 2, 6), 'Ask first whether an Automation degree is accepted. Two awards for each faculty', 'https://tudelft.nl/onderwijs/opleidingen/masters/sc/msc-systems-control/admission-and-application'],
    ['leuven', 'KU Leuven, Electrical Engineering', false, '2028-01', null, null, r(0.5, 2, 6), 'Ask first whether an Automation degree is accepted. Needs the GRE', 'https://eng.kuleuven.be/en/study/masters/electrical-engineering/electrical-engineering/admission-applications'],
    ['eucore', 'EU-CORE, Erasmus Mundus (Nantes)', false, '2028-01', null, '2028-07', r(1, 4, 12), 'Ask first whether an Automation degree is accepted', 'https://master-eu-core.ec-nantes.fr/admission/students/fees-scholarships'],
    ['sjtu', 'Shanghai Jiao Tong', false, '2027-12', null, null, r(3, 10, 25), 'Government scholarship', 'https://en.sjtu.edu.cn/study-sjtu/prospective/degree-programs/268'],
    ['postech', 'POSTECH (Korea)', false, '2028-04', null, null, r(3, 10, 25), '', 'https://adm-g.postech.ac.kr/ENG/graduate-info/support-policy/'],
    ['unist', 'UNIST (Korea)', false, '2028-04', null, null, r(5, 18, 40), '', 'https://admg-intl.unist.ac.kr/study-at-unist/scholarships/'],
    ['ntust', 'NTUST (Taiwan)', false, '2028-03', null, null, r(5, 18, 40), 'The scholarship may not cover rent off campus', 'https://oia-r.ntust.edu.tw/var/file/60/1060/img/1147/126125013.pdf'],
  ].map(([id, name, apply, deadline, minGrade, graduateBy, chance, note, source]) => ({ id, name, apply, deadline, minGrade, graduateBy, chance, note, source })) },
  { id: 'masters.referenceGrade', section: 'masters', role: 'assumption', kind: 'number', label: 'Average those chances are meant for', unit: 'out of 10', min: 0, max: 10, value: 7.5, status: 'guess', help: '' },
  { id: 'masters.gradeBonus', section: 'masters', role: 'assumption', kind: 'range', percent: true, label: 'Better odds per grade point above that average', unit: '%', min: 0, max: 500, value: r(20, 60, 120), status: 'guess', help: 'A point below makes the odds worse by as much.' },
  { id: 'masters.alike', section: 'masters', role: 'assumption', kind: 'range', percent: true, label: "How alike the programmes' decisions are", unit: '%', min: 0, max: 100, value: r(20, 45, 75), status: 'guess', help: '0: each university decides on its own. 100: a strong file wins everywhere and a weak one nowhere. It does not change any single chance, only whether offers come together.' },
  { id: 'masters.hoursEach', section: 'masters', role: 'assumption', kind: 'range', label: "Hours for one master's application", unit: 'h', min: 0, max: 500, value: r(12, 22, 40), status: 'guess', help: '' },
  { id: 'masters.decisionMonth', section: 'masters', role: 'assumption', kind: 'month', label: "Month you know the programmes' answers", min: 0, max: 60, value: '2028-05', status: 'guess', help: '' },
  { id: 'masters.startMonth', section: 'masters', role: 'assumption', kind: 'month', label: 'Month you would leave', min: 1, max: 60, value: '2028-09', status: 'guess', help: '' },
  { id: 'masters.papersFail', section: 'masters', role: 'assumption', kind: 'range', percent: true, label: 'Chance visa or papers fail', unit: '%', min: 0, max: 100, value: r(2, 5, 15), status: 'guess', help: '' },
  { id: 'masters.upFront', section: 'masters', role: 'assumption', kind: 'range', label: 'Cash needed before leaving', unit: 'million VND', min: 0, max: 5000, value: r(25, 40, 70), status: 'guess', help: 'Flight, visa, deposit, first weeks. If your family would pay part of it, lower this.', first: 9 },

  // --- Goals ---------------------------------------------------------------------
  { id: 'goals.income', section: 'goals', role: 'goal', kind: 'number', label: 'Own income, average month of 2027', unit: 'million VND', min: 0, max: 1000, value: 5, status: 'example', help: '' },
  { id: 'goals.savings', section: 'goals', role: 'goal', kind: 'number', label: 'Savings on 31 August 2028', unit: 'million VND', min: -1000, max: 10000, value: 40, status: 'example', help: 'The last day before leaving for a September start.' },
  { id: 'goals.grade', section: 'goals', role: 'goal', kind: 'number', label: 'Final grade average', unit: 'out of 10', min: 0, max: 10, value: 7.5, status: 'example', help: '' },
];

export const BY_ID = Object.fromEntries(INPUTS.map((i) => [i.id, i]));

export function exampleInputs() {
  return structuredClone(Object.fromEntries(INPUTS.map((i) => [i.id, i.value])));
}
