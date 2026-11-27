import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  AuditEntry, Channel, DashboardData, DisciplineCase, Message, SchoolClass, SchoolDoc, ScoreSheet, StaffUser,
  StudentListItem, StudentRecord, Subject, Section, Sanction,
} from './models';

export interface SchoolInfo {
  name: string; short: string; city: string; motto: string; currentSession: string; currentTerm: number;
  classes: SchoolClass[]; subjects: Subject[];
}
export type CaseWithStudent = DisciplineCase & { student: StudentListItem };
export type DocWithStudent = SchoolDoc & { student: StudentListItem | null };
export type ChannelSummary = Channel & { unread: number; last?: Message };
export type MessageWithStudent = Message & { student: StudentListItem | null };
export type SheetSummary = Omit<ScoreSheet, 'scores'> & { studentCount: number; filled: number };

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);

  demoUsers() { return this.http.get<StaffUser[]>('/api/demo/users'); }
  school() { return this.http.get<SchoolInfo>('/api/school'); }
  staff() { return this.http.get<StaffUser[]>('/api/staff'); }
  dashboard() { return this.http.get<DashboardData>('/api/dashboard'); }
  search(q: string) { return this.http.get<{ students: StudentListItem[]; documents: SchoolDoc[] }>('/api/search', { params: { q } }); }

  students(filter: Record<string, string | undefined>) {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(filter)) if (v) params = params.set(k, v);
    return this.http.get<StudentListItem[]>('/api/students', { params });
  }
  student(id: string) { return this.http.get<StudentRecord>(`/api/students/${id}`); }
  logView(id: string, section: Section) { return this.http.post(`/api/students/${id}/views`, { section }); }
  addCounselling(id: string, topic: string, summary: string) { return this.http.post(`/api/students/${id}/counselling`, { topic, summary }); }

  cases() { return this.http.get<CaseWithStudent[]>('/api/discipline'); }
  logCase(body: Partial<DisciplineCase>) { return this.http.post<DisciplineCase>('/api/discipline', body); }
  caseAction(id: string, action: 'review' | 'sanction' | 'close', sanction?: Sanction, note?: string) {
    return this.http.post<DisciplineCase>(`/api/discipline/${id}/actions`, { action, sanction, note });
  }

  sheets() { return this.http.get<SheetSummary[]>('/api/results/sheets'); }
  sheet(id: string) { return this.http.get<{ sheet: ScoreSheet; students: StudentListItem[] }>(`/api/results/sheets/${id}`); }
  saveSheet(id: string, scores: ScoreSheet['scores'], submit = false) { return this.http.put<ScoreSheet>(`/api/results/sheets/${id}`, { scores, submit }); }
  approveSheet(id: string, reject = false) { return this.http.post<ScoreSheet>(`/api/results/sheets/${id}/approve`, { reject }); }

  documents(q = '', status = '') {
    let params = new HttpParams();
    if (q) params = params.set('q', q);
    if (status) params = params.set('status', status);
    return this.http.get<DocWithStudent[]>('/api/documents', { params });
  }
  uploadDocument(body: Partial<SchoolDoc> & { fileName: string }) { return this.http.post<SchoolDoc>('/api/documents', body); }
  fileDocument(id: string, studentId: string, type: string) { return this.http.post<SchoolDoc>(`/api/documents/${id}/file`, { studentId, type }); }

  channels() { return this.http.get<ChannelSummary[]>('/api/channels'); }
  messages(channelId: string) { return this.http.get<MessageWithStudent[]>(`/api/channels/${channelId}/messages`); }
  send(channelId: string, body: string, studentId?: string) { return this.http.post<Message>(`/api/channels/${channelId}/messages`, { body, studentId }); }

  audit() { return this.http.get<(AuditEntry & { student: StudentListItem | null })[]>('/api/audit'); }
  resetDemo() { return this.http.post('/api/demo/reset', {}); }
}
