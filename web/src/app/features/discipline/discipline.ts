import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, CaseWithStudent } from '../../core/api.service';
import { Directory } from '../../core/directory.service';
import { CaseStatus, Sanction, StudentListItem } from '../../core/models';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../shared/avatar';
import { Icon } from '../../shared/icon';
import { CaseStatusPill, SANCTION_LABEL, SeverityPill, STATUS_LABEL } from '../../shared/pills';
import { Toast } from '../../shared/toast';
import { IncidentModal } from './incident-modal';

const COLS: { id: CaseStatus; hint: string }[] = [
  { id: 'reported', hint: 'New reports waiting for the VP Special Duties' },
  { id: 'under_review', hint: 'Parents invited, committee deciding' },
  { id: 'sanctioned', hint: 'Sanction approved and being served' },
  { id: 'closed', hint: 'Resolved and kept on file' },
];

@Component({
  selector: 'app-discipline',
  imports: [DatePipe, FormsModule, RouterLink, Avatar, Icon, CaseStatusPill, SeverityPill, IncidentModal],
  template: `
  <div class="page fade-up">
    <div class="page-head">
      <div>
        <h1>Discipline</h1>
        <p class="sub">{{ subtitle() }}</p>
      </div>
      <div class="row">
        <div class="search-box"><app-icon name="search" [size]="16" /><input class="input" style="width:240px" placeholder="Filter by student or incident" [(ngModel)]="filter" /></div>
        <button class="btn primary" (click)="openNew()"><app-icon name="plus" [size]="16" /> Log incident</button>
      </div>
    </div>

    <div class="board">
      @for (col of cols; track col.id) {
        <div class="col">
          <div class="col-head">
            <app-case-status [status]="col.id" />
            <span class="cnt">{{ byStatus(col.id).length }}</span>
          </div>
          <div class="tiny muted hint">{{ col.hint }}</div>
          <div class="cards">
            @for (c of byStatus(col.id); track c.id) {
              <button class="kcard" [class.sel]="sel()?.id === c.id" (click)="sel.set(c)">
                <div class="row" style="gap:8px">
                  <app-avatar [name]="c.student.name" [hue]="c.student.photoHue" [size]="26" />
                  <div class="small strong truncate" style="flex:1">{{ c.student.name }}</div>
                  <span class="tiny muted">{{ c.student.classId ?? 'Alumni' }}</span>
                </div>
                <div class="kt">{{ c.title }}</div>
                <div class="row" style="gap:6px"><app-severity [severity]="c.severity" /><span class="tiny muted">{{ c.date | date: 'd MMM' }}</span></div>
              </button>
            } @empty {
              <div class="tiny muted none">Nothing here</div>
            }
          </div>
        </div>
      }
    </div>
  </div>

  @if (sel(); as c) {
    <div class="drawer-scrim" (click)="sel.set(null)"></div>
    <aside class="drawer">
      <div class="dh">
        <app-case-status [status]="c.status" />
        <div class="spacer"></div>
        <button class="btn ghost icon-only" (click)="sel.set(null)"><app-icon name="x" /></button>
      </div>
      <div class="db">
        <h2>{{ c.title }}</h2>
        <a class="stu" [routerLink]="['/students', c.studentId]" [queryParams]="{ tab: 'discipline' }">
          <app-avatar [name]="c.student.name" [hue]="c.student.photoHue" [size]="38" />
          <div><div class="strong">{{ c.student.name }}</div><div class="tiny muted">{{ c.student.admissionNo }} · {{ c.student.classId ?? 'Class of ' + c.student.graduatedYear }} · {{ c.student.house }} House</div></div>
          <app-icon name="chevronRight" [size]="16" style="margin-left:auto;color:var(--ink-3)" />
        </a>
        <dl class="kv small" style="grid-template-columns:120px 1fr">
          <dt>Date</dt><dd>{{ c.date | date: 'EEEE d MMMM y' }}</dd>
          <dt>Category</dt><dd>{{ c.category }} · <app-severity [severity]="c.severity" /></dd>
          <dt>Reported by</dt><dd>{{ dir.name(c.reportedBy) }}</dd>
          <dt>Witnesses</dt><dd>{{ c.witnesses }}</dd>
          <dt>Parents</dt><dd>{{ c.parentNotified ? 'Notified' : 'Not yet notified' }}</dd>
          @if (c.sanction) { <dt>Sanction</dt><dd>{{ sanctionLabel(c.sanction) }} · approved by {{ dir.name(c.approvedBy) }}</dd> }
        </dl>
        <p style="margin-top:14px">{{ c.description }}</p>

        @if (canReview() && c.status !== 'closed') {
          <div class="act card">
            <h3>Next step</h3>
            @if (c.status === 'reported') {
              <p class="small muted">Open a review to invite the parents and bring the case to the committee.</p>
              <button class="btn primary" (click)="act('review')"><app-icon name="check" [size]="16" /> Open review and notify parents</button>
            }
            @if (c.status === 'under_review') {
              <div class="field"><label>Sanction</label>
                <select class="input" [(ngModel)]="sanction">
                  <option value="warning">Warning</option><option value="detention">Detention</option><option value="manual_labour">Manual labour</option>
                  <option value="suspension">Suspension (Principal only)</option><option value="expulsion">Expulsion (Principal only)</option>
                </select>
              </div>
              <input class="input" placeholder="Note (optional)" [(ngModel)]="note" />
              @if (needsPrincipal() && !canMajor()) { <div class="warn small"><app-icon name="lock" [size]="14" /> Only the Principal can approve a suspension or expulsion. Switch to the Principal account to approve it.</div> }
              <button class="btn primary" [disabled]="needsPrincipal() && !canMajor()" (click)="act('sanction')"><app-icon name="gavel" [size]="16" /> Approve sanction</button>
            }
            @if (c.status === 'sanctioned') {
              <input class="input" placeholder="How was it resolved?" [(ngModel)]="note" />
              <button class="btn primary" (click)="act('close')"><app-icon name="check" [size]="16" /> Close case</button>
            }
          </div>
        }

        <h3 style="margin:22px 0 10px">History</h3>
        <div class="hist">
          @for (h of c.history; track $index) {
            <div class="h"><span class="hd"></span><div><div class="small"><b>{{ dir.name(h.by) }}</b> {{ h.action.charAt(0).toLowerCase() + h.action.slice(1) }}</div><div class="tiny muted">{{ h.at | date: 'd MMM y, h:mm a' }}</div></div></div>
          }
        </div>
      </div>
    </aside>
  }

  @if (newOpen()) {
    <app-incident-modal [options]="students()" (closed)="newOpen.set(false)" (saved)="newOpen.set(false); load()" />
  }
  `,
  styles: `
  .board { display: grid; grid-template-columns: repeat(4, minmax(230px, 1fr)); gap: 14px; overflow-x: auto; padding-bottom: 8px; }
  .col { background: #eef0eb; border-radius: 16px; padding: 12px; min-height: 300px; }
  .col-head { display: flex; align-items: center; justify-content: space-between; }
  .cnt { font-weight: 750; font-size: 13px; color: var(--ink-2); background: #fff; border-radius: 99px; padding: 1px 9px; }
  .hint { margin: 6px 2px 10px; }
  .cards { display: flex; flex-direction: column; gap: 8px; }
  .kcard { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 11px; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 8px; transition: all .12s; box-shadow: var(--shadow-sm); }
  .kcard:hover { border-color: #a9cfbf; transform: translateY(-1px); box-shadow: var(--shadow); }
  .kcard.sel { border-color: var(--brand-2); box-shadow: 0 0 0 3px rgba(18,115,86,.15); }
  .kt { font-weight: 650; font-size: 13.5px; line-height: 1.35; }
  .none { padding: 14px; text-align: center; }
  .drawer-scrim { position: fixed; inset: 0; background: rgba(12,28,22,.25); z-index: 40; }
  .drawer { position: fixed; right: 0; top: 0; bottom: 0; width: min(480px, 100%); background: #fff; z-index: 41; box-shadow: var(--shadow-lg); display: flex; flex-direction: column; animation: slideIn .2s ease; }
  @keyframes slideIn { from { transform: translateX(30px); opacity: 0; } }
  .dh { display: flex; align-items: center; padding: 14px 18px; border-bottom: 1px solid var(--line); }
  .db { padding: 20px 22px 40px; overflow: auto; }
  .db h2 { font-size: 20px; }
  .stu { display: flex; align-items: center; gap: 12px; padding: 12px; border: 1px solid var(--line); border-radius: 12px; margin: 14px 0 16px; color: var(--ink); text-decoration: none !important; }
  .stu:hover { background: var(--surface-2); }
  .act { margin-top: 20px; padding: 16px; display: flex; flex-direction: column; gap: 10px; background: var(--surface-2); }
  .warn { display: flex; gap: 8px; align-items: center; color: var(--amber); background: var(--amber-soft); padding: 9px 11px; border-radius: 10px; }
  .hist { display: flex; flex-direction: column; gap: 12px; border-left: 2px solid var(--line); margin-left: 5px; padding-left: 16px; }
  .h { display: flex; gap: 10px; position: relative; }
  .hd { position: absolute; left: -22px; top: 5px; width: 10px; height: 10px; border-radius: 50%; background: var(--brand-2); box-shadow: 0 0 0 3px #fff; }
  `,
})
export class Discipline {
  private api = inject(Api);
  private toast = inject(Toast);
  private session = inject(SessionService);
  protected dir = inject(Directory);
  protected cols = COLS;
  protected cases = signal<CaseWithStudent[]>([]);
  protected sel = signal<CaseWithStudent | null>(null);
  protected newOpen = signal(false);
  protected students = signal<StudentListItem[]>([]);
  protected filter = '';
  protected sanction: Sanction = 'detention';
  protected note = '';
  protected canReview = computed(() => this.session.can('discipline.review'));
  protected canMajor = computed(() => this.session.can('discipline.approve_major'));
  protected subtitle = computed(() => {
    const r = this.session.role()!;
    if (!r.sections.includes('discipline')) return 'You can report incidents. Cases you reported are shown here; full records are kept by the VP Special Duties.';
    if (r.scope === 'class') return 'Cases for students in your class.';
    if (r.scope === 'house') return `Cases for ${this.session.user()!.house} House boarders.`;
    return 'Every case moves from report to review to sanction to closed, with each step recorded.';
  });

  constructor() {
    this.load();
  }

  load() {
    this.api.cases().subscribe((c) => {
      this.cases.set(c);
      const s = this.sel();
      if (s) this.sel.set(c.find((x) => x.id === s.id) ?? null);
    });
  }
  byStatus(s: CaseStatus) {
    const f = this.filter.toLowerCase();
    return this.cases().filter((c) => c.status === s && (!f || c.student.name.toLowerCase().includes(f) || c.title.toLowerCase().includes(f)));
  }
  needsPrincipal() {
    return this.sanction === 'suspension' || this.sanction === 'expulsion';
  }
  sanctionLabel(s: Sanction) {
    return SANCTION_LABEL[s];
  }
  openNew() {
    if (!this.students().length) this.api.students({}).subscribe((s) => this.students.set(s.filter((x) => x.classId)));
    this.newOpen.set(true);
  }
  act(action: 'review' | 'sanction' | 'close') {
    const c = this.sel()!;
    this.api.caseAction(c.id, action, action === 'sanction' ? this.sanction : undefined, this.note || undefined).subscribe({
      next: (r) => {
        this.note = '';
        this.toast.show(`Case moved to ${STATUS_LABEL[r.status].toLowerCase()}`);
        this.load();
      },
      error: (e) => this.toast.error(e),
    });
  }
}
