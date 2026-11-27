// Deterministic fake data for the demo. Every name here is made up by combining common
// first names and surnames at random; none of it describes a real student or staff member.
// `npm run seed:export` writes the same data to server/internal/seed/seed.json for the Go API.

import {
  AuditEntry, Channel, ClassHistoryEntry, CounsellingNote, DisciplineCase, ExternalExam, House, HOUSES,
  Level, LEVELS, Message, ResultRow, SchoolClass, SchoolDoc, ScoreSheet, StaffUser, Stream, Student, Subject,
  TermSummary, DocType, Sanction,
} from '../models';

export const SCHOOL = {
  name: 'Federal Government College',
  short: 'FGC',
  city: 'Port Harcourt',
  motto: 'Knowledge, Discipline, Service',
  currentSession: '2026/2027',
  currentTerm: 1 as const,
  currentYear: 2026,
};

// ---------------------------------------------------------------- random helpers
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rand = mulberry32(20261127);
const pick = <T>(a: readonly T[]): T => a[Math.floor(rand() * a.length)];
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const chance = (p: number) => rand() < p;
const pad = (n: number, w = 2) => String(n).padStart(w, '0');

// ---------------------------------------------------------------- reference lists
const MALE = ['Chinedu', 'Tunde', 'Ibrahim', 'Emeka', 'Oluwaseun', 'Ifeanyi', 'Musa', 'Tamuno', 'Obinna', 'Kelechi', 'Babajide', 'Somto', 'Ebuka', 'Daniel', 'Samuel', 'David', 'Ayomide', 'Nnamdi', 'Ikechukwu', 'Femi', 'Usman', 'Abdullahi', 'Ebiye', 'Godspower', 'Victor', 'Kingsley', 'Tobenna', 'Sodiq', 'Preye', 'Ekene', 'Jide', 'Bature', 'Diepreye', 'Uchenna', 'Seyi'];
const FEMALE = ['Adaeze', 'Chiamaka', 'Funmilayo', 'Aisha', 'Ngozi', 'Blessing', 'Ebiere', 'Tamara', 'Zainab', 'Temitope', 'Ifeoma', 'Amaka', 'Esther', 'Precious', 'Damilola', 'Oluchi', 'Hauwa', 'Boma', 'Ibiere', 'Kemi', 'Ruth', 'Favour', 'Nkechi', 'Fatima', 'Grace', 'Deborah', 'Tonye', 'Chisom', 'Yetunde', 'Halima', 'Oyinkansola', 'Ebinabo', 'Adanna', 'Peace', 'Ifunanya'];
const MIDDLE = ['Chukwudi', 'Oluwatobi', 'Amarachi', 'Ifechukwu', 'Adebola', 'Nkemdirim', 'Tamunosaki', 'Abiodun', 'Chinonso', 'Ebikabowei', 'Olamide', 'Ugochukwu', 'Aminat', 'Somadina', 'Opuene', 'Kehinde', 'Taiwo', 'Chidinma'];
const SURNAMES = ['Okafor', 'Adeyemi', 'Bello', 'Eze', 'Nwosu', 'Ibekwe', 'Danjuma', 'Briggs', 'George', 'Amadi', 'Ogunleye', 'Abubakar', 'Okoro', 'Wokoma', 'Ihejirika', 'Ekpo', 'Uche', 'Obi', 'Lawal', 'Harry', 'Dike', 'Nnadi', 'Akpan', 'Etim', 'Ogbonna', 'Adewale', 'Ebiekure', 'Owhonda', 'Nwachukwu', 'Igwe', 'Olatunji', 'Yakubu', 'Opara', 'Iwuchukwu', 'Kalio', 'Jumbo', 'Ezenwa', 'Alabi', 'Onyekachi', 'Tamuno-West'];
const STATES: Record<string, string[]> = {
  Rivers: ['Obio/Akpor', 'Port Harcourt', 'Ikwerre', 'Okrika', 'Eleme', 'Bonny', 'Degema'],
  Bayelsa: ['Yenagoa', 'Ogbia', 'Brass', 'Sagbama'],
  Imo: ['Owerri Municipal', 'Orlu', 'Okigwe', 'Mbaise'],
  Anambra: ['Onitsha North', 'Awka South', 'Nnewi North'],
  Lagos: ['Ikeja', 'Surulere', 'Eti-Osa', 'Kosofe'],
  Kano: ['Nassarawa', 'Fagge', 'Tarauni'],
  Oyo: ['Ibadan North', 'Ogbomosho North', 'Oyo East'],
  'Akwa Ibom': ['Uyo', 'Eket', 'Ikot Ekpene'],
  'Cross River': ['Calabar Municipal', 'Ikom'],
  Delta: ['Warri South', 'Oshimili South', 'Ughelli North'],
  Enugu: ['Enugu North', 'Nsukka'],
  Abia: ['Aba South', 'Umuahia North'],
  Kaduna: ['Kaduna North', 'Zaria'],
  Edo: ['Oredo', 'Egor'],
};
const STREETS = ['Aba Road', 'Rumuola Road', 'Ada George Road', 'Trans-Amadi Layout', 'Elelenwo Street', 'Woji Estate Road', 'Peter Odili Road', 'Ikwerre Road', 'Olu Obasanjo Road', 'Stadium Road', 'Rumuokwuta Road', 'Eliozu Road'];
const OCCUPATIONS = ['Civil servant', 'Engineer', 'Trader', 'Nurse', 'Lecturer', 'Banker', 'Pharmacist', 'Accountant', 'Pastor', 'Business owner', 'Teacher', 'Medical doctor', 'Lawyer', 'Oil & gas technician', 'Farmer', 'Journalist'];
const PREV_SCHOOLS = ['Bright Stars Nursery & Primary School', 'Rivers State University Staff School', 'Graceland International School', 'St. Theresa Primary School', 'Model Primary School, Rumuokoro', 'Excellence Academy, Woji', 'Holy Child Primary School', 'Command Children School', 'Treasure Kids School, Eliozu', 'Ascension Primary School'];
const CLUBS = ['JETS Club', 'Press Club', 'Debate Society', 'Red Cross', 'Literary & Debating', 'Football', 'Athletics', 'Drama Club', 'Choir', 'Coding Club', 'Chess Club', 'Man O\' War', 'Guides', 'Scouts', 'Basketball', 'Young Farmers'];
const ALLERGIES = ['Penicillin', 'Groundnuts', 'Dust (asthma trigger)', 'Seafood', 'Sulfa drugs'];

// ---------------------------------------------------------------- subjects
export const SUBJECTS: Subject[] = [
  { id: 'eng', name: 'English Language', department: 'Languages' },
  { id: 'mth', name: 'Mathematics', department: 'Sciences' },
  { id: 'bsc', name: 'Basic Science', department: 'Sciences' },
  { id: 'btc', name: 'Basic Technology', department: 'Vocational' },
  { id: 'sst', name: 'Social Studies', department: 'Social Sciences' },
  { id: 'civ', name: 'Civic Education', department: 'Social Sciences' },
  { id: 'bus', name: 'Business Studies', department: 'Vocational' },
  { id: 'fre', name: 'French', department: 'Languages' },
  { id: 'cmp', name: 'Computer Studies', department: 'Vocational' },
  { id: 'phy', name: 'Physics', department: 'Sciences' },
  { id: 'chm', name: 'Chemistry', department: 'Sciences' },
  { id: 'bio', name: 'Biology', department: 'Sciences' },
  { id: 'fmt', name: 'Further Mathematics', department: 'Sciences' },
  { id: 'agr', name: 'Agricultural Science', department: 'Vocational' },
  { id: 'lit', name: 'Literature in English', department: 'Languages' },
  { id: 'gov', name: 'Government', department: 'Social Sciences' },
  { id: 'eco', name: 'Economics', department: 'Social Sciences' },
  { id: 'crs', name: 'Christian Religious Studies', department: 'Social Sciences' },
  { id: 'his', name: 'History', department: 'Social Sciences' },
  { id: 'acc', name: 'Financial Accounting', department: 'Vocational' },
  { id: 'com', name: 'Commerce', department: 'Vocational' },
];
const subjectName = (id: string) => SUBJECTS.find((s) => s.id === id)!.name;

export function subjectsFor(level: Level, stream?: Stream): string[] {
  if (level.startsWith('JSS')) return ['eng', 'mth', 'bsc', 'btc', 'sst', 'civ', 'bus', 'fre', 'cmp'];
  const core = ['eng', 'mth', 'civ', 'cmp'];
  if (stream === 'Science') return [...core, 'phy', 'chm', 'bio', 'fmt', 'agr'];
  if (stream === 'Arts') return [...core, 'lit', 'gov', 'crs', 'his', 'eco'];
  return [...core, 'eco', 'acc', 'com', 'gov', 'agr'];
}

export function sessionFor(year: number) {
  return `${year}/${year + 1}`;
}

export function grade(total: number, level: Level): string {
  if (level.startsWith('JSS')) {
    if (total >= 70) return 'A';
    if (total >= 60) return 'B';
    if (total >= 50) return 'C';
    if (total >= 45) return 'D';
    if (total >= 40) return 'E';
    return 'F';
  }
  if (total >= 75) return 'A1';
  if (total >= 70) return 'B2';
  if (total >= 65) return 'B3';
  if (total >= 60) return 'C4';
  if (total >= 55) return 'C5';
  if (total >= 50) return 'C6';
  if (total >= 45) return 'D7';
  if (total >= 40) return 'E8';
  return 'F9';
}

// ---------------------------------------------------------------- staff
function staff(
  id: string, name: string, title: string, roleId: StaffUser['roleId'], extra: Partial<StaffUser> = {},
): StaffUser {
  const handle = name.replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.|Nurse)\s+/, '').toLowerCase().replace(/[^a-z]+/g, '.');
  return { id, name, title, roleId, email: `${handle}@fgcph.demo`, phone: `080${int(10000000, 99999999)}`, ...extra };
}

export interface SeedData {
  staff: StaffUser[];
  classes: SchoolClass[];
  subjects: Subject[];
  students: Student[];
  history: Record<string, ClassHistoryEntry[]>;
  results: Record<string, ResultRow[]>;
  terms: Record<string, TermSummary[]>;
  exams: Record<string, ExternalExam[]>;
  cases: DisciplineCase[];
  counselling: CounsellingNote[];
  documents: SchoolDoc[];
  channels: Channel[];
  messages: Message[];
  audit: AuditEntry[];
  scoreSheets: ScoreSheet[];
}

export function buildSeed(): SeedData {
  rand = mulberry32(20261127);

  const demoStaff: StaffUser[] = [
    staff('u-principal', 'Dr. Ngozi Amadi', 'Principal', 'principal', { demo: true, blurb: 'Sees the whole college, approves suspensions, and reads the audit log.' }),
    staff('u-vpa', 'Mr. Tamunoemi Wokoma', 'Vice Principal (Academics)', 'vp_academics', { demo: true, blurb: 'Oversees results and approves score sheets for every class.' }),
    staff('u-vpad', 'Mrs. Folake Adebayo', 'Vice Principal (Administration)', 'vp_admin', { demo: true, blurb: 'Admissions, transfers, staff records, and filing of documents.' }),
    staff('u-vps', 'Mr. Ibrahim Danladi', 'Vice Principal (Special Duties)', 'vp_special', { demo: true, blurb: 'Runs discipline cases, welfare, and boarding.' }),
    staff('u-exams', 'Mrs. Comfort Ekpo', 'Examinations Officer', 'exams_officer', { demo: true, blurb: 'BECE and WASSCE registration and results.' }),
    staff('u-hod', 'Mr. Chidi Nwankwo', 'Head of Department, Sciences', 'hod', { demo: true, department: 'Sciences', blurb: 'Reviews and approves science score sheets.' }),
    staff('u-counsel', 'Mrs. Halima Yusuf', 'Head, Guidance & Counselling', 'counsellor', { demo: true, blurb: 'The only role that can read confidential counselling notes.' }),
    staff('u-form', 'Mrs. Blessing Okoro', 'Form Teacher, SS2B · English', 'form_teacher', { demo: true, department: 'Languages', formClassId: 'SS2B', classIds: ['SS2B'], subjectIds: ['eng'], blurb: 'Sees the full profile of students in SS2B only.' }),
    staff('u-house', 'Mr. Godwin Harry', 'Housemaster, Blue House', 'housemaster', { demo: true, house: 'Blue', blurb: 'Sees students in Blue House and logs boarding incidents.' }),
    staff('u-teacher', 'Mr. Emeka Obi', 'Mathematics Teacher', 'subject_teacher', { demo: true, department: 'Sciences', classIds: ['SS2A', 'SS2B', 'SS1A'], subjectIds: ['mth'], blurb: 'Enters Mathematics scores for SS1A, SS2A, and SS2B.' }),
    staff('u-nurse', 'Nurse Patience Etim', 'College Nurse', 'nurse', { demo: true, blurb: 'Sees only bio data and the medical section.' }),
    staff('u-clerk', 'Mr. Sunday Ajayi', 'Records Clerk', 'records_clerk', { demo: true, blurb: 'Scans and files old paper records. Cannot see discipline or counselling.' }),
    staff('u-ict', 'Ms. Ifeoma Nnadi', 'ICT Administrator', 'ict_admin', { demo: true, blurb: 'Manages staff accounts but sees no student data.' }),
  ];

  // Form teachers for the other classes (not demo logins).
  const classes: SchoolClass[] = [];
  const otherStaff: StaffUser[] = [];
  const titles = ['Mr.', 'Mrs.', 'Ms.'];
  LEVELS.forEach((level) => {
    ['A', 'B'].forEach((arm) => {
      const id = `${level}${arm}`;
      const stream: Stream | undefined = level.startsWith('SS') ? (arm === 'A' ? 'Science' : pick(['Arts', 'Commercial'] as Stream[])) : undefined;
      let formTeacherId: string;
      if (id === 'SS2B') formTeacherId = 'u-form';
      else {
        const t = pick(titles);
        const first = t === 'Mr.' ? pick(MALE) : pick(FEMALE);
        const s = staff(`u-ft-${id.toLowerCase()}`, `${t} ${first} ${pick(SURNAMES)}`, `Form Teacher, ${id}`, 'form_teacher', { formClassId: id, classIds: [id] });
        otherStaff.push(s);
        formTeacherId = s.id;
      }
      classes.push({ id, level, arm, formTeacherId, stream: id === 'SS2B' ? 'Science' : stream });
    });
  });
  const allStaff = [...demoStaff, ...otherStaff];
  const staffName = (id: string) => allStaff.find((s) => s.id === id)?.name ?? 'Former staff';

  // ---------------------------------------------------------------- students
  const students: Student[] = [];
  const history: SeedData['history'] = {};
  const results: SeedData['results'] = {};
  const terms: SeedData['terms'] = {};
  const exams: SeedData['exams'] = {};
  let serial = 100;

  const makeStudent = (entryYear: number, classId: string | null, level: Level | 'Alumni', stream?: Stream): Student => {
    const sex: 'M' | 'F' = chance(0.5) ? 'M' : 'F';
    const state = chance(0.45) ? 'Rivers' : pick(Object.keys(STATES));
    const lastName = pick(SURNAMES);
    const religion = state === 'Kano' || state === 'Kaduna' ? 'Islam' : chance(0.85) ? 'Christianity' : 'Islam';
    const firstName = sex === 'M' ? pick(MALE) : pick(FEMALE);
    const dobYear = entryYear - int(10, 12);
    serial += int(1, 9);
    const g1First = pick(MALE);
    const g2First = pick(FEMALE);
    const hasAllergy = chance(0.18);
    return {
      id: `s-${serial}`,
      admissionNo: `FGCPH/${entryYear}/${pad(serial, 4)}`,
      firstName,
      middleName: pick(MIDDLE),
      lastName,
      sex,
      dob: `${dobYear}-${pad(int(1, 12))}-${pad(int(1, 28))}`,
      stateOfOrigin: state,
      lga: pick(STATES[state]),
      religion,
      address: `${int(2, 88)} ${pick(STREETS)}, Port Harcourt`,
      house: pick(HOUSES),
      classId,
      level,
      entryYear,
      stream,
      status: level === 'Alumni' ? 'graduated' : 'active',
      graduatedYear: level === 'Alumni' ? entryYear + 6 : undefined,
      guardians: [
        { name: `Mr. ${g1First} ${lastName}`, relationship: 'Father', phone: `080${int(10000000, 99999999)}`, email: `${g1First.toLowerCase()}.${lastName.toLowerCase()}@mail.demo`, occupation: pick(OCCUPATIONS) },
        { name: `Mrs. ${g2First} ${lastName}`, relationship: 'Mother', phone: `070${int(10000000, 99999999)}`, occupation: pick(OCCUPATIONS) },
      ],
      previousSchool: pick(PREV_SCHOOLS),
      entranceScore: int(180, 285),
      posts: [],
      clubs: Array.from(new Set([pick(CLUBS), pick(CLUBS)])),
      bloodGroup: pick(['O+', 'O+', 'A+', 'B+', 'AB+', 'O-']),
      genotype: pick(['AA', 'AA', 'AA', 'AS', 'AS', 'SS']),
      allergies: hasAllergy ? [pick(ALLERGIES)] : [],
      medicalNotes: hasAllergy ? 'Allergy recorded at admission medical. Inform the clinic before any medication.' : 'No known medical conditions.',
      photoHue: int(0, 359),
    };
  };

  // Build history and results for a student given their level index this session.
  const buildAcademic = (st: Student, yearsCompleted: number, currentIdx: number | null) => {
    const ability = 45 + rand() * 35; // student's base ability
    const h: ClassHistoryEntry[] = [];
    const rs: ResultRow[] = [];
    const ts: TermSummary[] = [];
    const arm = st.classId ? st.classId.slice(-1) : pick(['A', 'B']);
    const span = currentIdx === null ? 6 : currentIdx + 1;
    for (let i = 0; i < span; i++) {
      const level = LEVELS[i];
      const year = st.entryYear + i;
      const session = sessionFor(year);
      const classId = `${level}${arm}`;
      const isCurrent = currentIdx !== null && i === currentIdx;
      const cls = classes.find((c) => c.id === classId);
      const ft = isCurrent && cls?.formTeacherId ? staffName(cls.formTeacherId) : `${pick(titles)} ${pick(chance(0.5) ? MALE : FEMALE)} ${pick(SURNAMES)}`;
      const subs = subjectsFor(level, level.startsWith('SS') ? st.stream : undefined);
      const termCount = isCurrent ? 0 : 3; // current term is still being scored (see score sheets)
      let yearTotal = 0;
      for (let t = 1 as 1 | 2 | 3; t <= termCount; t = (t + 1) as 1 | 2 | 3) {
        let termSum = 0;
        for (const sub of subs) {
          const target = Math.max(18, Math.min(97, ability + (rand() - 0.5) * 30 + i * 0.8));
          const ca1 = Math.min(20, Math.max(4, Math.round((target / 100) * 20 + (rand() - 0.5) * 6)));
          const ca2 = Math.min(20, Math.max(4, Math.round((target / 100) * 20 + (rand() - 0.5) * 6)));
          const exam = Math.min(60, Math.max(8, Math.round((target / 100) * 60 + (rand() - 0.5) * 14)));
          const total = ca1 + ca2 + exam;
          termSum += total;
          rs.push({ session, term: t, subjectId: sub, ca1, ca2, exam, total, grade: grade(total, level) });
        }
        const avg = Math.round((termSum / subs.length) * 10) / 10;
        yearTotal += avg;
        const classSize = int(36, 44);
        const position = Math.max(1, Math.min(classSize, Math.round(classSize * (1 - (avg - 35) / 60))));
        ts.push({
          session, term: t, level, average: avg, position, classSize,
          formTeacherRemark: avg >= 70 ? 'An excellent result. Keep it up.' : avg >= 58 ? 'A good effort. Can do even better with focus.' : avg >= 48 ? 'Fair. Needs to put in more effort in class.' : 'Weak performance. Parents should see the form teacher.',
          principalRemark: avg >= 70 ? 'Outstanding.' : avg >= 55 ? 'Good result.' : 'Can do much better.',
        });
      }
      const yAvg = termCount ? Math.round((yearTotal / termCount) * 10) / 10 : undefined;
      h.push({ session, level, classId, formTeacher: ft, house: st.house, average: yAvg, position: yAvg ? ts[ts.length - 1].position : undefined, classSize: yAvg ? ts[ts.length - 1].classSize : undefined });
    }
    history[st.id] = h;
    results[st.id] = rs;
    terms[st.id] = ts;

    // External exams
    const ex: ExternalExam[] = [];
    const juniorDone = currentIdx === null || currentIdx >= 3;
    if (juniorDone) {
      const jssYear = st.entryYear + 3;
      ex.push({
        type: 'BECE', body: 'NECO', year: jssYear, examNo: `${jssYear}${int(1000000, 9999999)}FG`, status: 'released',
        subjects: subjectsFor('JSS3').map((s) => {
          const r = rs.filter((x) => x.subjectId === s && x.session === sessionFor(jssYear - 1));
          const avg = r.reduce((a, b) => a + (b.total ?? 0), 0) / (r.length || 1);
          const v = avg + (rand() - 0.5) * 22;
          return { subject: subjectName(s), grade: v >= 70 ? 'A' : v >= 55 ? 'C' : v >= 40 ? 'P' : 'F' };
        }),
      });
    }
    if (currentIdx === 5) {
      ex.push({ type: 'WASSCE', body: 'WAEC', year: 2027, examNo: `41${int(10000, 99999)}${int(100, 999)}`, status: 'registered', subjects: subjectsFor('SS3', st.stream).map((s) => ({ subject: subjectName(s), grade: 'Pending' })) });
    }
    if (currentIdx === null) {
      const yr = st.entryYear + 6;
      ex.push({
        type: 'WASSCE', body: 'WAEC', year: yr, examNo: `41${int(10000, 99999)}${int(100, 999)}`, status: 'released',
        subjects: subjectsFor('SS3', st.stream).map((s) => {
          const r = rs.filter((x) => x.subjectId === s && x.session === sessionFor(yr - 1));
          const avg = r.reduce((a, b) => a + (b.total ?? 0), 0) / (r.length || 1);
          return { subject: subjectName(s), grade: grade(Math.round(avg + (rand() - 0.4) * 10), 'SS3') };
        }),
      });
    }
    exams[st.id] = ex;
  };

  LEVELS.forEach((level, idx) => {
    ['A', 'B'].forEach((arm) => {
      const cls = classes.find((c) => c.id === `${level}${arm}`)!;
      const n = cls.id === 'SS2B' ? 12 : 9;
      for (let k = 0; k < n; k++) {
        const st = makeStudent(SCHOOL.currentYear - idx, cls.id, level, cls.stream);
        students.push(st);
        buildAcademic(st, idx, idx);
      }
    });
  });
  // Class of 2026 (graduated). These are the files most at risk of being lost.
  for (let k = 0; k < 10; k++) {
    const st = makeStudent(2020, null, 'Alumni', pick(['Science', 'Arts', 'Commercial'] as Stream[]));
    students.push(st);
    buildAcademic(st, 6, null);
  }

  // Posts and prefects
  const ss3 = students.filter((s) => s.level === 'SS3');
  ['Head Boy', 'Head Girl', 'Labour Prefect', 'Library Prefect', 'Sports Prefect'].forEach((post, i) => {
    const cand = ss3.filter((s) => (post === 'Head Boy' ? s.sex === 'M' : post === 'Head Girl' ? s.sex === 'F' : true) && !s.posts.length);
    if (cand[i]) cand[i].posts.push(post);
  });
  students.filter((s) => s.level === 'SS2').slice(0, 3).forEach((s) => s.posts.push('Class Captain'));

  // ---------------------------------------------------------------- discipline
  const INCIDENTS: { title: string; category: string; severity: DisciplineCase['severity']; desc: string }[] = [
    { title: 'Late to morning assembly (third time this term)', category: 'Punctuality', severity: 'minor', desc: 'Arrived at assembly after the anthem for the third time in two weeks. Previous verbal warnings were given by the form teacher.' },
    { title: 'Phone found during prep', category: 'Contraband', severity: 'moderate', desc: 'A smartphone was found in the student\'s locker during evening prep. The phone has been handed to the VP Special Duties\' office.' },
    { title: 'Fighting in the dining hall', category: 'Violence', severity: 'major', desc: 'Exchanged blows with another student over a seat in the dining hall. Both students were separated by the duty prefect. No serious injuries; one student was seen at the clinic for a cut lip.' },
    { title: 'Bullying of a JSS1 student', category: 'Bullying', severity: 'major', desc: 'A JSS1 student reported being forced to wash clothes and hand over provisions. Two witnesses confirmed the report.' },
    { title: 'Out of bounds after lights out', category: 'Boarding', severity: 'moderate', desc: 'Found outside the hostel after lights out without a pass from the housemaster.' },
    { title: 'Exam malpractice: notes in test', category: 'Malpractice', severity: 'major', desc: 'Written notes were found on the student\'s ruler during the second CA test in Chemistry.' },
    { title: 'Incomplete uniform', category: 'Dress code', severity: 'minor', desc: 'Came to class without the college tie and with an unapproved sweater on two consecutive days.' },
    { title: 'Rude to a teacher', category: 'Conduct', severity: 'moderate', desc: 'Spoke rudely to a subject teacher when asked to submit an assignment, in front of the class.' },
    { title: 'Damage to school property', category: 'Property', severity: 'moderate', desc: 'Broke a louvre in the classroom while playing during break. Agreed to it when asked.' },
    { title: 'Skipped afternoon prep', category: 'Attendance', severity: 'minor', desc: 'Was absent from afternoon prep without permission and found at the sports field.' },
  ];
  const cases: DisciplineCase[] = [];
  const active = students.filter((s) => s.status === 'active');
  const caseStudents = [
    ...students.filter((s) => s.classId === 'SS2B').slice(0, 4),
    ...students.filter((s) => s.house === 'Blue' && s.status === 'active').slice(0, 3),
    ...Array.from({ length: 16 }, () => pick(active)),
  ];
  const reporters = ['u-form', 'u-house', 'u-teacher', 'u-vps', ...otherStaff.slice(0, 4).map((s) => s.id)];
  const statuses: DisciplineCase['status'][] = ['reported', 'under_review', 'sanctioned', 'closed'];
  caseStudents.forEach((st, i) => {
    const inc = INCIDENTS[i % INCIDENTS.length];
    const status = i < 3 ? 'reported' : i < 6 ? 'under_review' : statuses[i % 4];
    const day = 3 + (i % 24);
    const month = i < 12 ? 11 : 10;
    const date = `2026-${pad(month)}-${pad(Math.min(day, 26))}`;
    const reportedBy = st.classId === 'SS2B' && i < 4 ? 'u-form' : st.house === 'Blue' && i < 7 ? 'u-house' : pick(reporters);
    const sanction: Sanction | undefined = status === 'sanctioned' || status === 'closed'
      ? inc.severity === 'major' ? (i % 3 === 0 ? 'suspension' : 'manual_labour') : inc.severity === 'moderate' ? 'detention' : 'warning'
      : undefined;
    const c: DisciplineCase = {
      id: `dc-${1000 + i}`,
      studentId: st.id,
      date,
      title: inc.title,
      description: inc.desc,
      category: inc.category,
      severity: inc.severity,
      reportedBy,
      witnesses: chance(0.6) ? `${pick(['Duty prefect', 'Class captain', 'Hostel prefect'])}, ${pick(SURNAMES)}` : 'None recorded',
      status,
      sanction,
      approvedBy: sanction ? (sanction === 'suspension' ? 'u-principal' : 'u-vps') : undefined,
      parentNotified: status !== 'reported' && (inc.severity !== 'minor' || chance(0.4)),
      resolution: status === 'closed' ? 'Sanction served. Student apologised and signed an undertaking of good conduct.' : undefined,
      history: [{ at: `${date}T09:${pad(int(0, 59))}:00`, by: reportedBy, action: 'Reported the incident' }],
    };
    if (status !== 'reported') c.history.push({ at: `${date}T14:${pad(int(0, 59))}:00`, by: 'u-vps', action: 'Opened review and invited parents' });
    if (sanction) c.history.push({ at: `${date}T16:${pad(int(0, 59))}:00`, by: c.approvedBy!, action: `Approved sanction: ${sanction.replace('_', ' ')}` });
    if (status === 'closed') c.history.push({ at: `${date}T17:30:00`, by: 'u-vps', action: 'Closed the case' });
    cases.push(c);
  });
  // Some old cases on alumni, digitized from paper.
  students.filter((s) => s.level === 'Alumni').slice(0, 3).forEach((st, i) => {
    const inc = INCIDENTS[(i * 3) % INCIDENTS.length];
    cases.push({
      id: `dc-${900 + i}`, studentId: st.id, date: `${2022 + i}-0${3 + i}-1${i}`, title: inc.title, description: inc.desc + ' (Digitized from the paper discipline register.)',
      category: inc.category, severity: inc.severity, reportedBy: 'u-vps', witnesses: 'From paper register', status: 'closed', sanction: 'warning', approvedBy: 'u-vps', parentNotified: true,
      resolution: 'Closed. Record transcribed from the 20' + (22 + i) + ' discipline register, box D-0' + (i + 1) + '.', history: [{ at: `${2022 + i}-0${3 + i}-1${i}T10:00:00`, by: 'u-clerk', action: 'Digitized from paper register' }],
    });
  });

  // ---------------------------------------------------------------- counselling (restricted)
  const counselling: CounsellingNote[] = [];
  const topics = ['Academic pressure', 'Adjusting to boarding', 'Career guidance', 'Family situation', 'Peer conflict', 'Subject stream choice'];
  [...students.filter((s) => s.classId === 'SS2B').slice(0, 3), ...Array.from({ length: 8 }, () => pick(active))].forEach((st, i) => {
    const topic = topics[i % topics.length];
    counselling.push({
      id: `cn-${i}`, studentId: st.id, date: `2026-${pad(9 + (i % 3))}-${pad(5 + i)}`, counsellorId: 'u-counsel', topic,
      summary: {
        'Academic pressure': 'Student reports anxiety ahead of tests and trouble sleeping during exam weeks. Agreed a study timetable and weekly check-ins. Review in three weeks.',
        'Adjusting to boarding': 'Finding hostel life difficult and missing home. Introduced to a senior mentor in the house. Parents informed with the student\'s consent.',
        'Career guidance': 'Interested in medicine but unsure about Further Mathematics. Discussed options and JAMB subject combinations.',
        'Family situation': 'Shared a sensitive family matter. Details kept in the counsellor\'s confidential file. Follow up after mid-term break.',
        'Peer conflict': 'Ongoing disagreement with roommates. Held a mediated conversation; both sides agreed on ground rules.',
        'Subject stream choice': 'Considering a move from Science to Commercial. Reviewed past results and spoke with the HOD.',
      }[topic]!,
    });
  });

  // ---------------------------------------------------------------- documents
  const documents: SchoolDoc[] = [];
  let docN = 1;
  const docFor = (st: Student, type: DocType, year: number, extra: Partial<SchoolDoc> = {}) => {
    const name = `${st.firstName} ${st.middleName} ${st.lastName}`;
    const ocr: Record<DocType, string> = {
      'Admission letter': `FEDERAL GOVERNMENT COLLEGE PORT HARCOURT. OFFER OF PROVISIONAL ADMISSION. Dear Parent, we are pleased to inform you that your ward ${name.toUpperCase()} has been offered admission into JSS1 for the ${sessionFor(year)} academic session. Admission No: ${st.admissionNo}. Entrance score: ${st.entranceScore}. House: ${st.house}.`,
      'Birth certificate': `NATIONAL POPULATION COMMISSION. CERTIFICATE OF BIRTH. Name: ${name}. Sex: ${st.sex === 'M' ? 'Male' : 'Female'}. Date of birth: ${st.dob}. State of origin: ${st.stateOfOrigin}. LGA: ${st.lga}.`,
      'Report card': `TERMINAL REPORT. ${name}. Admission No ${st.admissionNo}. Session ${sessionFor(year)}. Third term. Form teacher's remark and principal's remark attached.`,
      'BECE certificate': `NATIONAL EXAMINATIONS COUNCIL. BASIC EDUCATION CERTIFICATE EXAMINATION ${year}. Candidate: ${name}. Centre: FGC Port Harcourt.`,
      'WASSCE certificate': `WEST AFRICAN EXAMINATIONS COUNCIL. WEST AFRICAN SENIOR SCHOOL CERTIFICATE EXAMINATION MAY/JUNE ${year}. Candidate: ${name}.`,
      'Transfer letter': `LETTER OF TRANSFER. This is to certify that ${name} was a student of ${st.previousSchool}.`,
      'Medical form': `PRE-ADMISSION MEDICAL REPORT. Name: ${name}. Blood group ${st.bloodGroup}. Genotype ${st.genotype}. Allergies: ${st.allergies.join(', ') || 'none'}. Fit for boarding.`,
      'Discipline letter': `LETTER TO PARENT. RE: CONDUCT OF YOUR WARD ${name.toUpperCase()}. Kindly see the Vice Principal (Special Duties).`,
      Testimonial: `TESTIMONIAL. This is to certify that ${name} was a bona fide student of this college from ${st.entryYear} to ${year}. Character: Good.`,
    };
    documents.push({
      id: `doc-${docN++}`, studentId: st.id, title: `${type}: ${st.firstName} ${st.lastName}`, type,
      uploadedBy: 'u-clerk', uploadedAt: `2026-${pad(int(9, 11))}-${pad(int(1, 26))}T${pad(int(8, 15))}:${pad(int(0, 59))}:00`,
      pages: type === 'Report card' ? 2 : 1, sizeKb: int(180, 950), boxRef: `BOX-${st.entryYear}-${pad(int(1, 12))}`, status: 'filed', ocrText: ocr[type], ...extra,
    });
  };
  students.forEach((st, i) => {
    // Older cohorts are less fully digitized, as in a real backlog.
    const progress = st.level === 'Alumni' ? 0.9 : st.entryYear >= 2025 ? 1 : 0.7;
    if (rand() < progress) docFor(st, 'Admission letter', st.entryYear);
    if (rand() < progress) docFor(st, 'Birth certificate', st.entryYear);
    if (rand() < progress * 0.8) docFor(st, 'Medical form', st.entryYear);
    if (st.entryYear <= 2024 && rand() < progress) docFor(st, 'Report card', st.entryYear + 1);
    if ((st.level === 'Alumni' || ['SS1', 'SS2', 'SS3'].includes(st.level)) && rand() < progress) docFor(st, 'BECE certificate', st.entryYear + 3);
    if (st.level === 'Alumni') {
      docFor(st, 'WASSCE certificate', st.entryYear + 6);
      if (i % 2) docFor(st, 'Testimonial', st.entryYear + 6);
    }
  });
  // Intake queue: scanned but not yet confirmed.
  const queueStudents = [pick(active), pick(active), students.find((s) => s.level === 'Alumni')!, pick(active), pick(active), pick(active)];
  const queueTypes: DocType[] = ['Report card', 'Transfer letter', 'Testimonial', 'Medical form', 'Discipline letter', 'Report card'];
  queueStudents.forEach((st, i) => {
    docFor(st, queueTypes[i], queueTypes[i] === 'Testimonial' ? st.entryYear + 6 : st.entryYear + 1, {
      studentId: null, status: 'needs_review', suggestedStudentId: i === 4 ? undefined : st.id,
      title: `Scan ${pad(2611270 + i, 7)}.pdf`, uploadedAt: `2026-11-${pad(24 + (i % 3))}T${pad(9 + i)}:15:00`, boxRef: `BOX-${st.entryYear}-0${(i % 9) + 1}`,
    });
  });

  // ---------------------------------------------------------------- channels and messages
  const everyone = allStaff.map((s) => s.id);
  const mgmt = ['u-principal', 'u-vpa', 'u-vpad', 'u-vps', 'u-exams'];
  const channels: Channel[] = [
    { id: 'ch-all', name: 'All Staff', kind: 'channel', description: 'College-wide announcements and circulars', members: everyone, icon: 'megaphone' },
    { id: 'ch-mgmt', name: 'Management', kind: 'channel', description: 'Principal, Vice Principals, and Exams Officer', members: mgmt, icon: 'shield' },
    { id: 'ch-ss2', name: 'SS2 Teachers', kind: 'channel', description: 'Everyone who teaches SS2A or SS2B', members: ['u-form', 'u-teacher', 'u-hod', 'u-vpa', 'u-principal', 'u-counsel', ...otherStaff.filter((s) => s.formClassId?.startsWith('SS2')).map((s) => s.id)], icon: 'users' },
    { id: 'ch-sci', name: 'Sciences Department', kind: 'channel', description: 'Physics, Chemistry, Biology, and Mathematics staff', members: ['u-hod', 'u-teacher', 'u-vpa', 'u-principal', 'u-exams'], icon: 'flask' },
    { id: 'ch-disc', name: 'Discipline Committee', kind: 'channel', description: 'Case reviews. Members only.', members: ['u-principal', 'u-vps', 'u-counsel', 'u-house', 'u-form'], icon: 'gavel' },
    { id: 'ch-blue', name: 'Blue House', kind: 'channel', description: 'House staff and duty rota', members: ['u-house', 'u-vps', 'u-nurse', 'u-principal'], icon: 'home' },
    { id: 'ch-records', name: 'Records & Digitization', kind: 'channel', description: 'Scanning progress and filing questions', members: ['u-clerk', 'u-vpad', 'u-principal', 'u-ict', 'u-exams'], icon: 'archive' },
    { id: 'dm-form-teacher', name: 'Mr. Emeka Obi', kind: 'dm', description: 'Direct message', members: ['u-form', 'u-teacher'], icon: 'user' },
    { id: 'dm-form-counsel', name: 'Mrs. Halima Yusuf', kind: 'dm', description: 'Direct message', members: ['u-form', 'u-counsel'], icon: 'user' },
    { id: 'dm-principal-vps', name: 'Mr. Ibrahim Danladi', kind: 'dm', description: 'Direct message', members: ['u-principal', 'u-vps'], icon: 'user' },
  ];
  const ss2bStudent = students.find((s) => s.classId === 'SS2B')!;
  const ss2bStudent2 = students.filter((s) => s.classId === 'SS2B')[2];
  const fightCase = cases.find((c) => c.severity === 'major' && c.status === 'under_review') ?? cases[3];
  const m = (channelId: string, authorId: string, at: string, body: string, studentId?: string): Message => ({
    id: `m-${channelId}-${at}`, channelId, authorId, at, body, studentId, readBy: [authorId],
  });
  const messages: Message[] = [
    m('ch-all', 'u-principal', '2026-11-23T07:30:00', 'Good morning, colleagues. First term examinations begin on Monday 7 December. Please make sure all CA scores are entered in the new records system by Friday 4 December. Paper score sheets will no longer be accepted.'),
    m('ch-all', 'u-vpa', '2026-11-23T08:05:00', 'Score sheets for each class and subject are now open in the Results page. HODs will review them before I give final approval.'),
    m('ch-all', 'u-vpad', '2026-11-24T10:12:00', 'Reminder: PTA meeting holds on Saturday 12 December at 10 AM in the assembly hall. Form teachers should collect contact updates from parents.'),
    m('ch-all', 'u-clerk', '2026-11-25T15:40:00', 'Scanning update: all JSS1 and JSS2 admission files are now digitized. We have started on the 2020 graduating set (class of 2026). If you have any old files in your office, please send them to the records room.'),
    m('ch-all', 'u-ict', '2026-11-26T09:00:00', 'Staff accounts are ready for everyone. If you cannot find your class or subject on your dashboard, message me here.'),
    m('ch-mgmt', 'u-vps', '2026-11-24T12:20:00', `The dining hall incident is under review. I have invited the parents of both students for Thursday. Recommending manual labour, not suspension, since it is a first offence.`, fightCase.studentId),
    m('ch-mgmt', 'u-principal', '2026-11-24T12:41:00', 'Agreed. Please log the outcome on the case once the parents have been seen so it stays on the students\' files.'),
    m('ch-mgmt', 'u-exams', '2026-11-25T09:15:00', 'WASSCE 2027 registration for SS3 is complete: 18 candidates registered. NECO BECE registration for JSS3 opens in January.'),
    m('ch-mgmt', 'u-vpa', '2026-11-26T14:00:00', 'Mathematics score sheet for SS2B has been submitted. Science sheets are next.'),
    m('ch-ss2', 'u-form', '2026-11-24T08:10:00', `Colleagues, ${ss2bStudent.firstName} ${ss2bStudent.lastName} has missed four classes this week. Has anyone seen a change in attention in your subject?`, ss2bStudent.id),
    m('ch-ss2', 'u-teacher', '2026-11-24T09:02:00', `Yes, in Mathematics too. Seems tired in morning lessons. Scores on the last CA dropped from 17 to 11.`, ss2bStudent.id),
    m('ch-ss2', 'u-counsel', '2026-11-24T11:30:00', 'Thank you both. I will invite the student for a session this week. Please keep details off WhatsApp and continue here.', ss2bStudent.id),
    m('ch-ss2', 'u-hod', '2026-11-25T13:45:00', 'Reminder that SS2 practical examinations for Physics and Chemistry hold in the laboratory on 9 December.'),
    m('ch-ss2', 'u-form', '2026-11-26T16:20:00', `Good news: ${ss2bStudent2.firstName} ${ss2bStudent2.lastName} came first in the inter-house debate. I have added it to the student's record.`, ss2bStudent2.id),
    m('ch-sci', 'u-hod', '2026-11-23T10:00:00', 'Please submit your first term score sheets by Wednesday so I can review before they go to the VP Academics.'),
    m('ch-sci', 'u-teacher', '2026-11-26T13:55:00', 'SS2B Mathematics submitted. SS2A and SS1A to follow tomorrow.'),
    m('ch-disc', 'u-vps', '2026-11-25T10:30:00', 'Committee meets on Friday at 2 PM. Three open cases on the agenda. Details are on each case in the Discipline page.'),
    m('ch-disc', 'u-house', '2026-11-25T11:00:00', 'I will attend. The out-of-bounds case in Blue House can be closed after the housemaster\'s detention is served.'),
    m('ch-blue', 'u-house', '2026-11-22T19:30:00', 'Duty rota for next week is posted on the house board. Lights out remains 10 PM for seniors.'),
    m('ch-blue', 'u-nurse', '2026-11-25T08:45:00', 'Two Blue House students were treated for malaria this week and are back in class. Please remind students to use their nets.'),
    m('ch-records', 'u-clerk', '2026-11-25T15:30:00', 'Six new scans are in the intake queue. One report card has no admission number on it, so it needs a manual match.'),
    m('ch-records', 'u-vpad', '2026-11-25T16:00:00', 'Thanks, Sunday. Prioritise the class of 2026 files, since we are getting testimonial requests already.'),
    m('dm-form-teacher', 'u-teacher', '2026-11-26T14:10:00', 'Mrs. Okoro, I have submitted the SS2B Maths sheet. Two students were absent for CA2, so I left their scores blank for now.'),
    m('dm-form-teacher', 'u-form', '2026-11-26T14:22:00', 'Thank you. I will let their parents know at the PTA meeting.'),
    m('dm-form-counsel', 'u-form', '2026-11-24T12:00:00', `Thank you for agreeing to see ${ss2bStudent.firstName}. Let me know if there is anything I should do in class.`, ss2bStudent.id),
    m('dm-principal-vps', 'u-vps', '2026-11-26T08:30:00', 'Principal, one suspension recommendation is waiting for your approval in Discipline.'),
  ];

  // ---------------------------------------------------------------- score sheets (current term)
  const scoreSheets: ScoreSheet[] = [];
  const makeSheet = (classId: string, subjectId: string, teacherId: string, status: ScoreSheet['status'], examDone: boolean) => {
    const sheet: ScoreSheet = { id: `${classId}-${subjectId}-${SCHOOL.currentSession}-${SCHOOL.currentTerm}`.replace('/', '-'), classId, subjectId, session: SCHOOL.currentSession, term: SCHOOL.currentTerm, teacherId, status, scores: {} };
    students.filter((s) => s.classId === classId).forEach((s, i) => {
      const base = 0.45 + rand() * 0.45;
      sheet.scores[s.id] = {
        ca1: Math.round(20 * base + (rand() - 0.5) * 4),
        ca2: status === 'draft' && i % 5 === 0 ? null : Math.round(20 * base + (rand() - 0.5) * 4),
        exam: examDone ? Math.round(60 * base + (rand() - 0.5) * 10) : null,
      };
    });
    if (status === 'approved') sheet.approvedBy = 'u-vpa';
    scoreSheets.push(sheet);
  };
  makeSheet('SS2B', 'mth', 'u-teacher', 'submitted', false);
  makeSheet('SS2A', 'mth', 'u-teacher', 'draft', false);
  makeSheet('SS1A', 'mth', 'u-teacher', 'draft', false);
  makeSheet('SS2B', 'eng', 'u-form', 'draft', false);
  makeSheet('SS2B', 'phy', otherStaff[0].id, 'submitted', false);
  makeSheet('SS2B', 'chm', otherStaff[1].id, 'approved', false);
  makeSheet('SS2A', 'bio', otherStaff[2].id, 'submitted', false);
  makeSheet('JSS3A', 'bsc', otherStaff[3].id, 'approved', false);

  const audit: AuditEntry[] = [
    { id: 'a-1', at: '2026-11-26T08:31:00', userId: 'u-vps', action: 'Viewed discipline record', studentId: fightCase.studentId, detail: 'Discipline tab' },
    { id: 'a-2', at: '2026-11-26T09:02:00', userId: 'u-counsel', action: 'Viewed counselling notes', studentId: ss2bStudent.id, detail: 'Counselling tab' },
    { id: 'a-3', at: '2026-11-26T10:14:00', userId: 'u-nurse', action: 'Viewed medical record', studentId: students[5].id, detail: 'Medical tab' },
    { id: 'a-4', at: '2026-11-26T11:40:00', userId: 'u-form', action: 'Viewed discipline record', studentId: ss2bStudent.id, detail: 'Discipline tab' },
  ];

  return { staff: allStaff, classes, subjects: SUBJECTS, students, history, results, terms, exams, cases, counselling, documents, channels, messages, audit, scoreSheets };
}
