import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, SheetSummary } from '../../core/api.service';
import { Directory } from '../../core/directory.service';
import { SessionService } from '../../core/session.service';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-results',
  imports: [RouterLink, Icon],
  template: `
  <div class="page fade-up">
    <div class="page-head">
      <div>
        <h1>Results</h1>
        <p class="sub">{{ dir.school()?.currentSession }} first term score sheets. {{ intro() }}</p>
      </div>
    </div>
    <div class="flow card card-pad">
      @for (s of steps; track s.label; let i = $index) {
        <div class="step"><span class="n">{{ i + 1 }}</span><div><div class="strong small">{{ s.label }}</div><div class="tiny muted">{{ s.who }}</div></div></div>
        @if (i < steps.length - 1) { <app-icon name="chevronRight" [size]="16" class="arr" /> }
      }
    </div>
    <div class="grid g-3" style="margin-top:18px">
      @for (s of sheets(); track s.id) {
        <a class="card sheet" [routerLink]="['/results', s.id]">
          <div class="row">
            <span class="pill brand">{{ s.classId }}</span>
            <div class="spacer"></div>
            <span class="pill" [class]="tone(s.status)">{{ label(s.status) }}</span>
          </div>
          <h3 style="margin-top:12px">{{ dir.subject(s.subjectId) }}</h3>
          <div class="small muted">{{ dir.name(s.teacherId) }}</div>
          <div class="progress" style="margin-top:14px"><div [style.width.%]="(s.filled / s.studentCount) * 100"></div></div>
          <div class="tiny muted" style="margin-top:6px">{{ s.filled }} of {{ s.studentCount }} students have both CA scores</div>
        </a>
      } @empty {
        <div class="card" style="grid-column:1/-1"><div class="empty"><app-icon name="chart" [size]="28" />No score sheets for your role this term.</div></div>
      }
    </div>
  </div>
  `,
  styles: `
  .flow { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
  .step { display: flex; gap: 10px; align-items: center; }
  .n { width: 26px; height: 26px; border-radius: 50%; background: var(--brand-soft); color: var(--brand); display: grid; place-items: center; font-weight: 750; font-size: 12px; }
  .arr { color: var(--ink-3); }
  .sheet { padding: 18px; color: var(--ink); text-decoration: none !important; transition: all .15s; }
  .sheet:hover { border-color: #a9cfbf; transform: translateY(-2px); box-shadow: var(--shadow); }
  `,
})
export class Results {
  private api = inject(Api);
  private session = inject(SessionService);
  protected dir = inject(Directory);
  protected sheets = signal<SheetSummary[]>([]);
  protected steps = [
    { label: 'Teacher enters scores', who: 'Subject teacher' },
    { label: 'Submits the sheet', who: 'Locks it for review' },
    { label: 'HOD or VP approves', who: 'Or sends it back' },
    { label: 'Report cards update', who: 'Shown on each student' },
  ];
  protected intro = computed(() => {
    if (this.session.can('results.enter')) return 'Enter scores for your classes and submit them for approval.';
    if (this.session.can('results.approve')) return 'Review submitted sheets and approve them.';
    return '';
  });
  constructor() {
    this.api.sheets().subscribe((s) => this.sheets.set(s));
  }
  label(s: string) {
    return ({ draft: 'Draft', submitted: 'Waiting for approval', approved: 'Approved' } as any)[s];
  }
  tone(s: string) {
    return ({ draft: 'amber', submitted: 'blue', approved: 'green' } as any)[s];
  }
}
