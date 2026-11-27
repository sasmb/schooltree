import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api.service';
import { Directory } from '../../core/directory.service';
import { AuditEntry, StudentListItem } from '../../core/models';
import { Avatar } from '../../shared/avatar';

@Component({
  selector: 'app-audit',
  imports: [DatePipe, RouterLink, Avatar],
  template: `
  <div class="page fade-up">
    <div class="page-head">
      <div><h1>Audit log</h1><p class="sub">Every time someone opens a student file, or a discipline, medical, or counselling record, it is written here and cannot be edited. Required for NDPA compliance.</p></div>
    </div>
    <div class="card">
      <table class="table">
        <thead><tr><th>When</th><th>Staff member</th><th>Action</th><th>Student</th></tr></thead>
        <tbody>
          @for (a of rows(); track a.id) {
            <tr>
              <td class="small nowrap">{{ a.at | date: 'd MMM, h:mm:ss a' }}</td>
              <td><div class="row"><app-avatar [name]="dir.name(a.userId)" [size]="28" /><div><div class="small strong">{{ dir.name(a.userId) }}</div><div class="tiny muted">{{ dir.person(a.userId)?.title }}</div></div></div></td>
              <td><span class="pill" [class]="tone(a.action)">{{ a.action }}</span></td>
              <td>@if (a.student) { <a class="small" [routerLink]="['/students', a.student.id]">{{ a.student.name }}</a> }</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  </div>
  `,
})
export class Audit {
  private api = inject(Api);
  protected dir = inject(Directory);
  protected rows = signal<(AuditEntry & { student: StudentListItem | null })[]>([]);
  constructor() {
    this.api.audit().subscribe((r) => this.rows.set(r));
  }
  tone(a: string) {
    if (a.includes('counselling')) return 'violet';
    if (a.includes('discipline')) return 'red';
    if (a.includes('medical')) return 'amber';
    return '';
  }
}
