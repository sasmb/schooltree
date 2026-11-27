// An in-browser stand-in for the Go API, used for the shareable demo.
// It answers the same routes as server/ (see docs/api.md) and applies the same access rules,
// so swapping to the real backend is a one-line change in environment.ts.

import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, of, throwError, delay } from 'rxjs';
import {
  DashboardData, DisciplineCase, Message, SchoolDoc, ScoreSheet, Section, StaffUser, Student, StudentListItem, StudentRecord,
} from '../models';
import { can, canSeeStudent, ROLES, sectionsFor } from '../permissions';
import { buildSeed, SCHOOL, SeedData } from '../seed/seed';

const STORAGE_KEY = 'fgc-demo-db-v2';

class DemoDb {
  data: SeedData;
  constructor() {
    this.data = this.load();
  }
  private load(): SeedData {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (raw) return JSON.parse(raw);
    } catch {
      /* ignore */
    }
    return buildSeed();
  }
  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      /* storage full or blocked: the demo still works for this visit */
    }
  }
  reset() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    this.data = buildSeed();
  }
}

const db = new DemoDb();

class ApiError {
  constructor(public status: number, public message: string) {}
}

const now = () => {
  const d = new Date();
  // Keep the demo clock in the current term.
  return d.toISOString().slice(0, 19);
};
const fullName = (s: Student) => `${s.firstName} ${s.lastName}`;

function listItem(s: Student): StudentListItem {
  return {
    id: s.id, admissionNo: s.admissionNo, name: `${s.lastName}, ${s.firstName} ${s.middleName}`, sex: s.sex, classId: s.classId,
    level: s.level, house: s.house, stream: s.stream, photoHue: s.photoHue, graduatedYear: s.graduatedYear,
    openCases: db.data.cases.filter((c) => c.studentId === s.id && c.status !== 'closed').length,
  };
}

function visibleStudents(u: StaffUser) {
  return db.data.students.filter((s) => canSeeStudent(u, s));
}
function canSeeSection(u: StaffUser, sec: Section) {
  return sectionsFor(u).includes(sec);
}
function audit(u: StaffUser, action: string, detail: string, studentId?: string) {
  db.data.audit.unshift({ id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, at: now(), userId: u.id, action, detail, studentId });
}
function sheetsFor(u: StaffUser): ScoreSheet[] {
  const subj = (id: string) => db.data.subjects.find((s) => s.id === id)!;
  return db.data.scoreSheets.filter((sh) => {
    if (u.roleId === 'principal' || u.roleId === 'vp_academics' || u.roleId === 'exams_officer') return true;
    if (u.roleId === 'hod') return subj(sh.subjectId).department === u.department;
    if (u.roleId === 'subject_teacher' || u.roleId === 'form_teacher') return sh.teacherId === u.id;
    return false;
  });
}
function casesFor(u: StaffUser): DisciplineCase[] {
  if (!canSeeSection(u, 'discipline')) {
    // Reporters can still follow the cases they reported.
    return can(u, 'discipline.log') ? db.data.cases.filter((c) => c.reportedBy === u.id) : [];
  }
  const ids = new Set(visibleStudents(u).map((s) => s.id));
  return db.data.cases.filter((c) => ids.has(c.studentId));
}
/** Medical forms and discipline letters follow the rules of their record section, not just the documents section. */
function docAllowed(u: StaffUser, d: SchoolDoc) {
  if (d.type === 'Medical form') return canSeeSection(u, 'medical');
  if (d.type === 'Discipline letter') return canSeeSection(u, 'discipline');
  return true;
}
function channelsFor(u: StaffUser) {
  return db.data.channels.filter((c) => c.members.includes(u.id));
}

type Handler = (u: StaffUser, req: HttpRequest<any>, params: string[]) => unknown;
const routes: [string, RegExp, Handler][] = [];
const route = (method: string, pattern: string, h: Handler) =>
  routes.push([method, new RegExp('^' + pattern.replace(/:[a-z]+/gi, '([^/]+)') + '$'), h]);

// ---------------------------------------------------------------- routes
route('GET', '/api/school', () => ({ ...SCHOOL, classes: db.data.classes, subjects: db.data.subjects }));

route('GET', '/api/me', (u) => ({ user: u, role: ROLES[u.roleId] }));

// Every signed-in staff member can see the staff directory (names, titles, contacts).
route('GET', '/api/staff', () => db.data.staff);

route('GET', '/api/dashboard', (u): DashboardData => {
  const studs = visibleStudents(u);
  const cases = casesFor(u);
  const open = cases.filter((c) => c.status !== 'closed');
  const sheets = sheetsFor(u);
  const docs = db.data.documents;
  const filed = docs.filter((d) => d.status === 'filed').length;
  const queue = docs.filter((d) => d.status === 'needs_review').length;
  // Expected files: about 6 per student. Used for the digitization meter.
  const expected = db.data.students.length * 5.2;
  const unread = db.data.messages.filter((m) => channelsFor(u).some((c) => c.id === m.channelId) && !m.readBy.includes(u.id)).length;
  const tasks: DashboardData['tasks'] = [];
  const pendingMajor = open.filter((c) => c.status === 'under_review' && c.severity === 'major').length;
  if (can(u, 'discipline.approve_major') && pendingMajor) tasks.push({ label: 'Major discipline cases awaiting your decision', link: '/discipline', count: pendingMajor, tone: 'red' });
  if (can(u, 'discipline.review')) {
    const n = open.filter((c) => c.status === 'reported').length;
    if (n) tasks.push({ label: 'New incidents to review', link: '/discipline', count: n, tone: 'amber' });
  }
  if (can(u, 'results.approve')) {
    const n = sheets.filter((s) => s.status === 'submitted').length;
    if (n) tasks.push({ label: 'Score sheets waiting for approval', link: '/results', count: n, tone: 'blue' });
  }
  if (can(u, 'results.enter')) {
    const n = sheets.filter((s) => s.status === 'draft').length;
    if (n) tasks.push({ label: 'Score sheets still in draft', link: '/results', count: n, tone: 'amber' });
  }
  if (can(u, 'documents.upload') && queue) tasks.push({ label: 'Scanned documents to match and file', link: '/documents', count: queue, tone: 'amber' });
  if (unread) tasks.push({ label: 'Unread staff messages', link: '/messages', count: unread, tone: 'green' });
  const counts = new Map<string, number>();
  studs.forEach((s) => counts.set(s.level, (counts.get(s.level) ?? 0) + 1));
  return {
    studentsInScope: studs.filter((s) => s.status === 'active').length,
    openCases: open.length,
    pendingApprovals: tasks.filter((t) => t.tone !== 'green').reduce((a, t) => a + t.count, 0),
    docsFiled: filed,
    docsNeedingReview: queue,
    digitizedPercent: Math.min(100, Math.round((filed / expected) * 100)),
    unreadMessages: unread,
    recentCases: [...cases].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    levelCounts: ['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3', 'Alumni'].map((level) => ({ level, count: counts.get(level) ?? 0 })),
    tasks,
  };
});

route('GET', '/api/students', (u, req) => {
  const p = req.params;
  const q = (p.get('q') ?? '').toLowerCase().trim();
  const level = p.get('level');
  const house = p.get('house');
  const classId = p.get('classId');
  const openCase = p.get('openCase') === '1';
  let list = visibleStudents(u).map(listItem);
  if (q) list = list.filter((s) => s.name.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q) || (s.classId ?? '').toLowerCase() === q);
  if (level) list = list.filter((s) => s.level === level);
  if (house) list = list.filter((s) => s.house === house);
  if (classId) list = list.filter((s) => s.classId === classId);
  if (openCase) list = list.filter((s) => s.openCases > 0);
  return list.sort((a, b) => a.name.localeCompare(b.name));
});

route('GET', '/api/students/:id', (u, _req, [id]): StudentRecord => {
  const s = db.data.students.find((x) => x.id === id);
  if (!s || !canSeeStudent(u, s)) throw new ApiError(404, 'Student not found or outside your access');
  const allowed = sectionsFor(u);
  const all: Section[] = ['bio', 'guardians', 'history', 'results', 'exams', 'discipline', 'medical', 'counselling', 'documents', 'discussion'];
  const rec: StudentRecord = { student: { ...s }, visible: allowed, restricted: all.filter((x) => !allowed.includes(x)) };
  if (!allowed.includes('guardians')) rec.student.guardians = [];
  if (!allowed.includes('medical')) {
    rec.student.allergies = [];
    rec.student.medicalNotes = '';
    rec.student.bloodGroup = '';
    rec.student.genotype = '';
  }
  if (!allowed.includes('bio')) throw new ApiError(403, 'Not allowed');
  if (allowed.includes('history')) rec.history = db.data.history[id];
  if (allowed.includes('results')) {
    rec.results = db.data.results[id];
    rec.terms = db.data.terms[id];
  }
  if (allowed.includes('exams')) rec.exams = db.data.exams[id];
  if (allowed.includes('discipline')) rec.discipline = db.data.cases.filter((c) => c.studentId === id).sort((a, b) => b.date.localeCompare(a.date));
  if (allowed.includes('counselling')) rec.counselling = db.data.counselling.filter((c) => c.studentId === id);
  if (allowed.includes('documents')) rec.documents = db.data.documents.filter((d) => d.studentId === id && docAllowed(u, d));
  if (allowed.includes('discussion')) {
    const mine = new Set(channelsFor(u).map((c) => c.id));
    rec.discussion = db.data.messages.filter((m) => m.studentId === id && mine.has(m.channelId));
  }
  audit(u, 'Opened student record', `${fullName(s)} (${s.admissionNo})`, s.id);
  db.save();
  return rec;
});

route('POST', '/api/students/:id/views', (u, req, [id]) => {
  const s = db.data.students.find((x) => x.id === id);
  if (!s || !canSeeStudent(u, s)) throw new ApiError(404, 'Not found');
  const section = req.body?.section as Section;
  const labels: Partial<Record<Section, string>> = { discipline: 'Viewed discipline record', medical: 'Viewed medical record', counselling: 'Viewed counselling notes' };
  if (labels[section]) {
    audit(u, labels[section]!, `${fullName(s)} (${s.admissionNo})`, s.id);
    db.save();
  }
  return { ok: true };
});

route('POST', '/api/students/:id/counselling', (u, req, [id]) => {
  if (!can(u, 'counselling.write')) throw new ApiError(403, 'Only counsellors can write counselling notes');
  const note = { id: `cn-${Date.now()}`, studentId: id, date: now().slice(0, 10), counsellorId: u.id, topic: req.body.topic, summary: req.body.summary };
  db.data.counselling.unshift(note);
  db.save();
  return note;
});

route('GET', '/api/discipline', (u) =>
  casesFor(u).sort((a, b) => b.date.localeCompare(a.date)).map((c) => ({ ...c, student: listItem(db.data.students.find((s) => s.id === c.studentId)!) })),
);

route('POST', '/api/discipline', (u, req) => {
  if (!can(u, 'discipline.log')) throw new ApiError(403, 'You cannot log incidents');
  const b = req.body;
  const s = db.data.students.find((x) => x.id === b.studentId);
  if (!s || !canSeeStudent(u, s)) throw new ApiError(404, 'Student not found');
  const c: DisciplineCase = {
    id: `dc-${Date.now()}`, studentId: s.id, date: b.date || now().slice(0, 10), title: b.title, description: b.description,
    category: b.category, severity: b.severity, reportedBy: u.id, witnesses: b.witnesses || 'None recorded', status: 'reported',
    parentNotified: false, history: [{ at: now(), by: u.id, action: 'Reported the incident' }],
  };
  db.data.cases.unshift(c);
  db.save();
  return c;
});

route('POST', '/api/discipline/:id/actions', (u, req, [id]) => {
  const c = db.data.cases.find((x) => x.id === id);
  if (!c) throw new ApiError(404, 'Case not found');
  const { action, sanction, note } = req.body;
  const major = sanction === 'suspension' || sanction === 'expulsion';
  if (!can(u, 'discipline.review')) throw new ApiError(403, 'Only the VP Special Duties or Principal can act on cases');
  if (major && !can(u, 'discipline.approve_major')) throw new ApiError(403, 'Suspensions and expulsions need the Principal\'s approval');
  if (action === 'review') {
    c.status = 'under_review';
    c.parentNotified = true;
    c.history.push({ at: now(), by: u.id, action: 'Opened review and notified parents' });
  } else if (action === 'sanction') {
    c.status = 'sanctioned';
    c.sanction = sanction;
    c.approvedBy = u.id;
    c.history.push({ at: now(), by: u.id, action: `Approved sanction: ${String(sanction).replace('_', ' ')}${note ? '. ' + note : ''}` });
  } else if (action === 'close') {
    c.status = 'closed';
    c.resolution = note || 'Case closed.';
    c.history.push({ at: now(), by: u.id, action: 'Closed the case' });
  }
  db.save();
  return c;
});

route('GET', '/api/results/sheets', (u) =>
  sheetsFor(u).map((sh) => {
    const vals = Object.values(sh.scores);
    const filled = vals.filter((v) => v.ca1 != null && v.ca2 != null).length;
    return { ...sh, scores: undefined, studentCount: vals.length, filled };
  }),
);

route('GET', '/api/results/sheets/:id', (u, _r, [id]) => {
  const sh = sheetsFor(u).find((s) => s.id === id);
  if (!sh) throw new ApiError(404, 'Score sheet not found');
  const students = db.data.students.filter((s) => s.classId === sh.classId).map(listItem).sort((a, b) => a.name.localeCompare(b.name));
  return { sheet: sh, students };
});

route('PUT', '/api/results/sheets/:id', (u, req, [id]) => {
  const sh = sheetsFor(u).find((s) => s.id === id);
  if (!sh) throw new ApiError(404, 'Score sheet not found');
  if (!can(u, 'results.enter') || sh.teacherId !== u.id) throw new ApiError(403, 'Only the subject teacher can edit this sheet');
  if (sh.status === 'approved') throw new ApiError(409, 'This sheet is already approved');
  const clamp = (v: any, max: number) => (v === null || v === '' || v === undefined ? null : Math.max(0, Math.min(max, Math.round(Number(v)))));
  for (const [sid, sc] of Object.entries<any>(req.body.scores ?? {})) {
    if (!sh.scores[sid]) continue;
    sh.scores[sid] = { ca1: clamp(sc.ca1, 20), ca2: clamp(sc.ca2, 20), exam: clamp(sc.exam, 60) };
  }
  if (req.body.submit) sh.status = 'submitted';
  db.save();
  return sh;
});

route('POST', '/api/results/sheets/:id/approve', (u, req, [id]) => {
  const sh = sheetsFor(u).find((s) => s.id === id);
  if (!sh) throw new ApiError(404, 'Score sheet not found');
  if (!can(u, 'results.approve')) throw new ApiError(403, 'You cannot approve score sheets');
  if (req.body?.reject) {
    sh.status = 'draft';
  } else {
    sh.status = 'approved';
    sh.approvedBy = u.id;
  }
  db.save();
  return sh;
});

route('GET', '/api/documents', (u, req) => {
  if (!canSeeSection(u, 'documents')) throw new ApiError(403, 'Not allowed');
  const q = (req.params.get('q') ?? '').toLowerCase().trim();
  const status = req.params.get('status');
  const visible = new Set(visibleStudents(u).map((s) => s.id));
  let docs = db.data.documents.filter((d) => (d.studentId ? visible.has(d.studentId) && docAllowed(u, d) : can(u, 'documents.upload')));
  if (status) docs = docs.filter((d) => d.status === status);
  if (q) docs = docs.filter((d) => d.title.toLowerCase().includes(q) || d.ocrText.toLowerCase().includes(q) || d.type.toLowerCase().includes(q));
  return docs
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
    .slice(0, 200)
    .map((d) => {
      const s = db.data.students.find((x) => x.id === (d.studentId ?? d.suggestedStudentId));
      return { ...d, student: s ? listItem(s) : null };
    });
});

route('POST', '/api/documents', (u, req) => {
  if (!can(u, 'documents.upload')) throw new ApiError(403, 'Not allowed');
  const b = req.body;
  const text: string = b.ocrText ?? '';
  const match = text.match(/FGCPH\/\d{4}\/\d{4}/);
  const suggested = match ? db.data.students.find((s) => s.admissionNo === match[0]) : undefined;
  const doc: SchoolDoc = {
    id: `doc-${Date.now()}`, studentId: null, title: b.fileName, type: b.type ?? 'Report card', uploadedBy: u.id, uploadedAt: now(),
    pages: b.pages ?? 1, sizeKb: b.sizeKb ?? 320, boxRef: b.boxRef ?? 'BOX-NEW', status: 'needs_review', ocrText: text || 'OCR in progress…',
    suggestedStudentId: suggested?.id,
  };
  db.data.documents.unshift(doc);
  db.save();
  return doc;
});

route('POST', '/api/documents/:id/file', (u, req, [id]) => {
  if (!can(u, 'documents.upload')) throw new ApiError(403, 'Not allowed');
  const d = db.data.documents.find((x) => x.id === id);
  if (!d) throw new ApiError(404, 'Document not found');
  d.studentId = req.body.studentId;
  d.type = req.body.type ?? d.type;
  d.status = 'filed';
  const s = db.data.students.find((x) => x.id === d.studentId);
  if (s) d.title = `${d.type}: ${s.firstName} ${s.lastName}`;
  db.save();
  return d;
});

route('GET', '/api/channels', (u) =>
  channelsFor(u).map((c) => {
    const msgs = db.data.messages.filter((m) => m.channelId === c.id);
    const last = msgs[msgs.length - 1];
    let name = c.name;
    if (c.kind === 'dm') {
      const other = c.members.find((x) => x !== u.id);
      name = db.data.staff.find((s) => s.id === other)?.name ?? c.name;
    }
    return { ...c, name, unread: msgs.filter((m) => !m.readBy.includes(u.id)).length, last };
  }),
);

route('GET', '/api/channels/:id/messages', (u, _r, [id]) => {
  const c = channelsFor(u).find((x) => x.id === id);
  if (!c) throw new ApiError(404, 'Channel not found');
  const msgs = db.data.messages.filter((m) => m.channelId === id);
  msgs.forEach((m) => {
    if (!m.readBy.includes(u.id)) m.readBy.push(u.id);
  });
  db.save();
  return msgs.map((m) => {
    const s = m.studentId ? db.data.students.find((x) => x.id === m.studentId) : undefined;
    return { ...m, student: s && canSeeStudent(u, s) ? listItem(s) : null };
  });
});

route('POST', '/api/channels/:id/messages', (u, req, [id]) => {
  const c = channelsFor(u).find((x) => x.id === id);
  if (!c) throw new ApiError(404, 'Channel not found');
  const msg: Message = { id: `m-${Date.now()}`, channelId: id, authorId: u.id, at: now(), body: String(req.body.body).slice(0, 4000), studentId: req.body.studentId || undefined, readBy: [u.id] };
  db.data.messages.push(msg);
  db.save();
  return msg;
});

route('GET', '/api/audit', (u) => {
  if (!can(u, 'audit.view')) throw new ApiError(403, 'Only the Principal can view the audit log');
  return db.data.audit.slice(0, 300).map((a) => {
    const s = a.studentId ? db.data.students.find((x) => x.id === a.studentId) : undefined;
    return { ...a, student: s ? listItem(s) : null };
  });
});

route('GET', '/api/search', (u, req) => {
  const q = (req.params.get('q') ?? '').toLowerCase().trim();
  if (q.length < 2) return { students: [], documents: [] };
  const students = visibleStudents(u).map(listItem).filter((s) => s.name.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q)).slice(0, 6);
  const visible = new Set(visibleStudents(u).map((s) => s.id));
  const documents = canSeeSection(u, 'documents')
    ? db.data.documents.filter((d) => d.studentId && visible.has(d.studentId) && docAllowed(u, d) && (d.ocrText.toLowerCase().includes(q) || d.title.toLowerCase().includes(q))).slice(0, 5)
    : [];
  return { students, documents };
});

route('POST', '/api/demo/reset', () => {
  db.reset();
  return { ok: true };
});

// ---------------------------------------------------------------- interceptor
export const demoBackendInterceptor: HttpInterceptorFn = (req, next): Observable<HttpEvent<unknown>> => {
  const path = req.url.replace(/^.*?(\/api\/)/, '/api/').split('?')[0];
  if (!path.startsWith('/api/')) return next(req);

  if (req.method === 'GET' && path === '/api/demo/users') {
    return of(new HttpResponse({ status: 200, body: db.data.staff.filter((s) => s.demo) })).pipe(delay(120));
  }
  const userId = req.headers.get('X-Demo-User');
  const user = db.data.staff.find((s) => s.id === userId);
  if (!user) return throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Not signed in', url: req.url }));

  for (const [method, re, h] of routes) {
    const m = path.match(re);
    if (method === req.method && m) {
      try {
        const body = structuredClone(h(user, req, m.slice(1).map(decodeURIComponent)));
        return of(new HttpResponse({ status: 200, body })).pipe(delay(90 + Math.random() * 140));
      } catch (e) {
        if (e instanceof ApiError) {
          return throwError(() => new HttpErrorResponse({ status: e.status, statusText: e.message, error: { error: e.message }, url: req.url }));
        }
        console.error(e);
        return throwError(() => new HttpErrorResponse({ status: 500, statusText: 'Demo error', url: req.url }));
      }
    }
  }
  return throwError(() => new HttpErrorResponse({ status: 404, statusText: 'No such route', url: req.url }));
};
