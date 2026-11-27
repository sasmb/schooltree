import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api.service';
import { Directory } from '../../core/directory.service';
import { ScoreSheet, StudentListItem } from '../../core/models';
import { grade } from '../../core/seed/seed';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../shared/avatar';
import { Icon } from '../../shared/icon';
import { Toast } from '../../shared/toast';

@Component({
  selector: 'app-score-sheet',
  imports: [FormsModule, RouterLink, Avatar, Icon],
  template: `
  @if (sheet(); as sh) {
  <div class="page fade-up">
    <a class="back small" routerLink="/results"><app-icon name="arrowLeft" [size]="14" /> All score sheets</a>
    <div class="page-head">
      <div>
        <div class="row" style="margin-bottom:8px"><span class="pill brand">{{ sh.classId }}</span><span class="pill" [class]="tone()">{{ label() }}</span></div>
        <h1>{{ dir.subject(sh.subjectId) }}</h1>
        <p class="sub">{{ sh.session }} · First term · {{ dir.name(sh.teacherId) }}@if (sh.approvedBy) { · approved by {{ dir.name(sh.approvedBy) }} }</p>
      </div>
      <div class="row">
        @if (editable()) {
          <button class="btn" (click)="save(false)"><app-icon name="check" [size]="16" /> Save draft</button>
          <button class="btn primary" (click)="save(true)"><app-icon name="send" [size]="16" /> Submit for approval</button>
        }
        @if (canApprove() && sh.status === 'submitted') {
          <button class="btn" (click)="approve(true)"><app-icon name="arrowLeft" [size]="16" /> Send back</button>
          <button class="btn primary" (click)="approve(false)"><app-icon name="check" [size]="16" /> Approve</button>
        }
      </div>
    </div>
    @if (!editable() && sh.status === 'draft') { <div class="info small"><app-icon name="clock" [size]="15" /> The teacher is still entering scores.</div> }
    @if (editable()) { <div class="info small"><app-icon name="sparkle" [size]="15" /> Type scores directly. Tab moves to the next box. Totals and grades update as you type.</div> }
    <div class="card">
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>#</th><th>Student</th><th class="num">CA 1 (20)</th><th class="num">CA 2 (20)</th><th class="num">Exam (60)</th><th class="num">Total</th><th class="num">Grade</th></tr></thead>
          <tbody>
            @for (s of students(); track s.id; let i = $index) {
              <tr>
                <td class="muted">{{ i + 1 }}</td>
                <td><div class="row"><app-avatar [name]="s.name" [hue]="s.photoHue" [size]="28" /><span class="strong small">{{ s.name }}</span></div></td>
                @for (k of keys; track k) {
                  <td class="num">
                    @if (editable()) {
                      <input class="cell" type="number" min="0" [max]="k === 'exam' ? 60 : 20" [ngModel]="scores()[s.id][k]" (ngModelChange)="setScore(s.id, k, $event)" [class.empty]="scores()[s.id][k] === null" />
                    } @else { {{ scores()[s.id][k] ?? '—' }} }
                  </td>
                }
                <td class="num strong">{{ total(s.id) ?? '—' }}</td>
                <td class="num">@if (g(s.id); as gr) { <span class="pill" [class]="gradeTone(gr)">{{ gr }}</span> } @else { <span class="muted">—</span> }</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <div class="foot small">
        <span>Class average so far: <b>{{ avg() }}</b></span>
        <span class="muted">Exam scores are added after the first term examinations begin on 7 December.</span>
      </div>
    </div>
  </div>
  }
  `,
  styles: `
  .back { display: inline-flex; align-items: center; gap: 6px; color: var(--ink-3); margin-bottom: 14px; font-weight: 600; }
  .info { display: flex; gap: 8px; align-items: center; background: var(--blue-soft); color: var(--blue); padding: 10px 14px; border-radius: 12px; margin-bottom: 14px; }
  .cell { display: block; margin-left: auto; width: 64px; -moz-appearance: textfield; height: 34px; text-align: right; border: 1px solid var(--line-2); border-radius: 8px; padding: 0 8px; font-variant-numeric: tabular-nums; outline: none; }
  .cell::-webkit-outer-spin-button, .cell::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
  .cell:focus { border-color: var(--brand-2); box-shadow: 0 0 0 3px rgba(18,115,86,.15); }
  .cell.empty { background: #fffaf0; border-color: #f0d9a8; }
  .foot { display: flex; gap: 20px; justify-content: space-between; padding: 14px 18px; border-top: 1px solid var(--line); flex-wrap: wrap; }
  `,
})
export class ScoreSheetPage {
  readonly id = input.required<string>();
  private api = inject(Api);
  private toast = inject(Toast);
  private session = inject(SessionService);
  protected dir = inject(Directory);
  protected sheet = signal<ScoreSheet | null>(null);
  protected students = signal<StudentListItem[]>([]);
  protected scores = signal<ScoreSheet['scores']>({});
  protected keys = ['ca1', 'ca2', 'exam'] as const;
  protected editable = computed(() => {
    const s = this.sheet();
    return !!s && s.teacherId === this.session.user()!.id && s.status === 'draft';
  });
  protected canApprove = computed(() => this.session.can('results.approve'));
  protected label = computed(() => ({ draft: 'Draft', submitted: 'Waiting for approval', approved: 'Approved' })[this.sheet()!.status]);
  protected tone = computed(() => ({ draft: 'amber', submitted: 'blue', approved: 'green' })[this.sheet()!.status]);
  protected avg = computed(() => {
    const t = this.students().map((s) => this.total(s.id)).filter((x): x is number => x !== null);
    return t.length ? (t.reduce((a, b) => a + b, 0) / t.length).toFixed(1) : '—';
  });

  constructor() {
    effect(() => this.load(this.id()));
  }
  load(id: string) {
    this.api.sheet(id).subscribe((r) => {
      this.sheet.set(r.sheet);
      this.students.set(r.students);
      this.scores.set(structuredClone(r.sheet.scores));
    });
  }
  setScore(sid: string, k: 'ca1' | 'ca2' | 'exam', v: any) {
    const max = k === 'exam' ? 60 : 20;
    const n = v === '' || v === null ? null : Math.max(0, Math.min(max, Number(v)));
    this.scores.update((s) => ({ ...s, [sid]: { ...s[sid], [k]: n } }));
  }
  total(sid: string) {
    const s = this.scores()[sid];
    if (!s || s.ca1 === null) return null;
    return (s.ca1 ?? 0) + (s.ca2 ?? 0) + (s.exam ?? 0);
  }
  g(sid: string) {
    const s = this.scores()[sid];
    if (!s || s.exam === null) return null;
    return grade(this.total(sid)!, this.sheet()!.classId.startsWith('JSS') ? 'JSS1' : 'SS1');
  }
  gradeTone(g: string) {
    if (/^(A|A1|B2|B3)$/.test(g)) return 'green';
    if (/^(B|C|C4|C5|C6)$/.test(g)) return 'blue';
    if (/^(D|E|D7|E8)$/.test(g)) return 'amber';
    return 'red';
  }
  save(submit: boolean) {
    this.api.saveSheet(this.id(), this.scores(), submit).subscribe({
      next: (s) => {
        this.sheet.set(s);
        this.toast.show(submit ? 'Submitted. Your HOD will review it.' : 'Draft saved');
      },
      error: (e) => this.toast.error(e),
    });
  }
  approve(reject: boolean) {
    this.api.approveSheet(this.id(), reject).subscribe({
      next: (s) => {
        this.sheet.set(s);
        this.toast.show(reject ? 'Sent back to the teacher' : 'Approved. Scores are now on each student\'s report.');
      },
      error: (e) => this.toast.error(e),
    });
  }
}
