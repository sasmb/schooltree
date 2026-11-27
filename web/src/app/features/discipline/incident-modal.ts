import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api.service';
import { DisciplineCase, StudentListItem } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Toast } from '../../shared/toast';

@Component({
  selector: 'app-incident-modal',
  imports: [FormsModule, Icon],
  template: `
  <div class="overlay" (click)="closed.emit()">
    <div class="modal" (click)="$event.stopPropagation()">
      <div class="modal-head">
        <div>
          <h2>Log a discipline incident</h2>
          <p class="muted small" style="margin-top:4px">It goes to the VP Special Duties for review and stays on the student's file.</p>
        </div>
        <button class="btn ghost icon-only" (click)="closed.emit()"><app-icon name="x" /></button>
      </div>
      <div class="modal-body stack">
        <div class="field">
          <label>Student</label>
          @if (student(); as s) {
            <div class="input" style="display:flex;align-items:center;background:var(--surface-2)">{{ s.name }} · {{ s.classId }}</div>
          } @else {
            <select class="input" [(ngModel)]="studentId">
              <option value="">Choose a student…</option>
              @for (s of options(); track s.id) { <option [value]="s.id">{{ s.name }} · {{ s.classId }}</option> }
            </select>
          }
        </div>
        <div class="field">
          <label>What happened, in a few words</label>
          <input class="input" [(ngModel)]="title" placeholder="e.g. Phone found during prep" />
        </div>
        <div class="grid g-3" style="gap:12px">
          <div class="field">
            <label>Category</label>
            <select class="input" [(ngModel)]="category">
              @for (c of categories; track c) { <option>{{ c }}</option> }
            </select>
          </div>
          <div class="field">
            <label>Severity</label>
            <select class="input" [(ngModel)]="severity">
              <option value="minor">Minor</option><option value="moderate">Moderate</option><option value="major">Major</option>
            </select>
          </div>
          <div class="field">
            <label>Date</label>
            <input class="input" type="date" [(ngModel)]="date" />
          </div>
        </div>
        <div class="field">
          <label>Details</label>
          <textarea class="input" [(ngModel)]="description" placeholder="Where and when it happened, who was involved, what was done on the spot."></textarea>
        </div>
        <div class="field">
          <label>Witnesses (optional)</label>
          <input class="input" [(ngModel)]="witnesses" placeholder="e.g. Duty prefect, class captain" />
        </div>
        <div class="note small"><app-icon name="shield" [size]="15" /> Only staff with access to this student's discipline record will see this report.</div>
      </div>
      <div class="modal-foot">
        <button class="btn" (click)="closed.emit()">Cancel</button>
        <button class="btn primary" [disabled]="!valid() || saving()" (click)="save()"><app-icon name="check" [size]="16" /> Submit report</button>
      </div>
    </div>
  </div>
  `,
  styles: `.note { display: flex; gap: 8px; align-items: center; color: var(--ink-3); background: var(--surface-2); padding: 10px 12px; border-radius: 10px; }`,
})
export class IncidentModal {
  private api = inject(Api);
  private toast = inject(Toast);
  readonly student = input<StudentListItem | null>(null);
  readonly options = input<StudentListItem[]>([]);
  readonly closed = output<void>();
  readonly saved = output<DisciplineCase>();
  protected categories = ['Punctuality', 'Conduct', 'Bullying', 'Violence', 'Contraband', 'Malpractice', 'Boarding', 'Dress code', 'Property', 'Attendance'];
  protected studentId = '';
  protected title = '';
  protected category = 'Conduct';
  protected severity: DisciplineCase['severity'] = 'minor';
  protected date = new Date().toISOString().slice(0, 10);
  protected description = '';
  protected witnesses = '';
  protected saving = signal(false);

  valid() {
    return !!(this.student()?.id || this.studentId) && this.title.trim().length > 3 && this.description.trim().length > 5;
  }
  save() {
    this.saving.set(true);
    this.api
      .logCase({ studentId: this.student()?.id ?? this.studentId, title: this.title.trim(), category: this.category, severity: this.severity, date: this.date, description: this.description.trim(), witnesses: this.witnesses.trim() })
      .subscribe({
        next: (c) => {
          this.toast.show('Incident reported. The VP Special Duties has been notified.');
          this.saved.emit(c);
        },
        error: (e) => {
          this.saving.set(false);
          this.toast.error(e);
        },
      });
  }
}
