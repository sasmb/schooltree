// Shared domain types. The Go API (server/internal/domain) uses the same JSON shapes.

export type RoleId =
  | 'principal'
  | 'vp_academics'
  | 'vp_admin'
  | 'vp_special'
  | 'exams_officer'
  | 'hod'
  | 'counsellor'
  | 'form_teacher'
  | 'housemaster'
  | 'subject_teacher'
  | 'nurse'
  | 'records_clerk'
  | 'ict_admin';

export type Level = 'JSS1' | 'JSS2' | 'JSS3' | 'SS1' | 'SS2' | 'SS3';
export const LEVELS: Level[] = ['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'];

export type House = 'Blue' | 'Green' | 'Red' | 'Yellow';
export const HOUSES: House[] = ['Blue', 'Green', 'Red', 'Yellow'];

export type Stream = 'Science' | 'Arts' | 'Commercial';

/** The parts of a student record. Each role sees only some of them. */
export type Section =
  | 'bio'
  | 'guardians'
  | 'history'
  | 'results'
  | 'exams'
  | 'discipline'
  | 'medical'
  | 'counselling'
  | 'documents'
  | 'discussion';

export type Permission =
  | 'discipline.log'
  | 'discipline.review'
  | 'discipline.approve_major'
  | 'results.enter'
  | 'results.approve'
  | 'documents.upload'
  | 'audit.view'
  | 'staff.view'
  | 'staff.manage'
  | 'counselling.write'
  | 'medical.write';

export interface StaffUser {
  id: string;
  name: string;
  title: string; // e.g. "Vice Principal (Special Duties)"
  roleId: RoleId;
  department?: string;
  classIds?: string[]; // form class or classes taught
  formClassId?: string;
  house?: House;
  subjectIds?: string[];
  email: string;
  phone: string;
  demo?: boolean; // shown on the demo sign-in screen
  blurb?: string; // one line on what this role can show in the demo
}

export interface SchoolClass {
  id: string; // "SS2B"
  level: Level;
  arm: string;
  formTeacherId?: string;
  stream?: Stream;
}

export interface Subject {
  id: string;
  name: string;
  department: string;
}

export interface Guardian {
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  occupation: string;
}

export interface Student {
  id: string;
  admissionNo: string;
  firstName: string;
  middleName: string;
  lastName: string;
  sex: 'M' | 'F';
  dob: string;
  stateOfOrigin: string;
  lga: string;
  religion: string;
  address: string;
  house: House;
  classId: string | null; // null once graduated
  level: Level | 'Alumni';
  entryYear: number;
  stream?: Stream;
  status: 'active' | 'graduated';
  graduatedYear?: number;
  guardians: Guardian[];
  previousSchool: string;
  entranceScore: number;
  posts: string[];
  clubs: string[];
  bloodGroup: string;
  genotype: string;
  allergies: string[];
  medicalNotes: string;
  photoHue: number;
}

export interface ClassHistoryEntry {
  session: string;
  level: Level;
  classId: string;
  formTeacher: string;
  house: House;
  position?: number;
  classSize?: number;
  average?: number;
}

export interface ResultRow {
  session: string;
  term: 1 | 2 | 3;
  subjectId: string;
  ca1: number | null;
  ca2: number | null;
  exam: number | null;
  total: number | null;
  grade: string | null;
}

export interface TermSummary {
  session: string;
  term: 1 | 2 | 3;
  level: Level;
  average: number;
  position: number;
  classSize: number;
  formTeacherRemark: string;
  principalRemark: string;
}

export interface ExternalExam {
  type: 'BECE' | 'WASSCE';
  body: string;
  year: number;
  examNo: string;
  status: 'released' | 'registered';
  subjects: { subject: string; grade: string }[];
}

export type CaseStatus = 'reported' | 'under_review' | 'sanctioned' | 'closed';
export type Sanction = 'warning' | 'detention' | 'manual_labour' | 'suspension' | 'expulsion';

export interface DisciplineCase {
  id: string;
  studentId: string;
  date: string;
  title: string;
  description: string;
  category: string;
  severity: 'minor' | 'moderate' | 'major';
  reportedBy: string; // staff id
  witnesses: string;
  status: CaseStatus;
  sanction?: Sanction;
  approvedBy?: string;
  parentNotified: boolean;
  resolution?: string;
  history: { at: string; by: string; action: string }[];
}

export interface CounsellingNote {
  id: string;
  studentId: string;
  date: string;
  counsellorId: string;
  topic: string;
  summary: string;
}

export type DocType =
  | 'Admission letter'
  | 'Birth certificate'
  | 'Report card'
  | 'BECE certificate'
  | 'WASSCE certificate'
  | 'Transfer letter'
  | 'Medical form'
  | 'Discipline letter'
  | 'Testimonial';

export interface SchoolDoc {
  id: string;
  studentId: string | null;
  title: string;
  type: DocType;
  uploadedBy: string;
  uploadedAt: string;
  pages: number;
  sizeKb: number;
  boxRef: string;
  status: 'filed' | 'needs_review';
  ocrText: string;
  suggestedStudentId?: string;
}

export interface Channel {
  id: string;
  name: string;
  kind: 'channel' | 'dm';
  description: string;
  members: string[];
  icon: string;
}

export interface Message {
  id: string;
  channelId: string;
  authorId: string;
  at: string;
  body: string;
  studentId?: string;
  readBy: string[];
}

export interface AuditEntry {
  id: string;
  at: string;
  userId: string;
  action: string;
  studentId?: string;
  detail: string;
}

export interface ScoreSheet {
  id: string; // `${classId}-${subjectId}-${session}-${term}`
  classId: string;
  subjectId: string;
  session: string;
  term: 1 | 2 | 3;
  teacherId: string;
  status: 'draft' | 'submitted' | 'approved';
  approvedBy?: string;
  scores: Record<string, { ca1: number | null; ca2: number | null; exam: number | null }>;
}

/** What GET /api/students/:id returns. Sections the viewer may not see are omitted and listed in `restricted`. */
export interface StudentRecord {
  student: Student;
  visible: Section[];
  restricted: Section[];
  history?: ClassHistoryEntry[];
  results?: ResultRow[];
  terms?: TermSummary[];
  exams?: ExternalExam[];
  discipline?: DisciplineCase[];
  counselling?: CounsellingNote[];
  documents?: SchoolDoc[];
  discussion?: Message[];
}

export interface StudentListItem {
  id: string;
  admissionNo: string;
  name: string;
  sex: 'M' | 'F';
  classId: string | null;
  level: Level | 'Alumni';
  house: House;
  stream?: Stream;
  openCases: number;
  photoHue: number;
  graduatedYear?: number;
}

export interface DashboardData {
  studentsInScope: number;
  openCases: number;
  pendingApprovals: number;
  docsFiled: number;
  docsNeedingReview: number;
  digitizedPercent: number;
  unreadMessages: number;
  recentCases: DisciplineCase[];
  levelCounts: { level: string; count: number }[];
  tasks: { label: string; link: string; count: number; tone: 'amber' | 'red' | 'green' | 'blue' }[];
}
