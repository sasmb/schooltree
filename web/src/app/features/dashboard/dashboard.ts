import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api.service';
import { Directory } from '../../core/directory.service';
import { DashboardData } from '../../core/models';
import { SessionService } from '../../core/session.service';
import { Icon } from '../../shared/icon';
import { CaseStatusPill } from '../../shared/pills';

@Component({
  selector: 'app-dashboard',
  imports: [Icon, RouterLink, DatePipe, CaseStatusPill],
  template: `
  <div class="page fade-up">
    <div class="page-head">
      <div>
        <div class="pill brand" style="margin-bottom:10px">{{ role()?.label }}</div>
        <h1>{{ greeting() }}, {{ shortName() }}</h1>
        <p class="sub">Here is what needs your attention this week, {{ today | date: 'EEEE d MMMM' }}.</p>
      </div>
      @if (role()?.scope !== 'none') {
        <a class="btn primary" routerLink="/students"><app-icon name="users" [size]="16" /> Find a student</a>
      }
    </div>

    @if (d(); as d) {
      @if (role()?.scope === 'none') {
        <div class="card card-pad no-data">
          <div class="ico"><app-icon name="shield" [size]="22" /></div>
          <div>
            <h3>You manage accounts, not student records</h3>
            <p class="muted" style="margin-top:4px">As ICT Administrator you can manage staff accounts and backups, but student files are hidden from you by design. This keeps children's data limited to the staff who need it.</p>
            <div class="row" style="margin-top:14px"><a class="btn" routerLink="/staff"><app-icon name="book" [size]="16" /> Open the staff directory</a></div>
          </div>
        </div>
      } @else {
        <div class="grid g-4">
          <div class="card stat">
            <div class="ico" style="background:var(--brand-soft);color:var(--brand)"><app-icon name="users" /></div>
            <div class="label">Students in your care</div>
            <div class="value">{{ d.studentsInScope }}</div>
            <div class="small muted">{{ scopeLabel() }}</div>
          </div>
          <div class="card stat">
            <div class="ico" style="background:var(--red-soft);color:var(--red)"><app-icon name="gavel" /></div>
            <div class="label">Open discipline cases</div>
            <div class="value">{{ d.openCases }}</div>
            <div class="small muted">Reported or under review</div>
          </div>
          <div class="card stat">
            <div class="ico" style="background:var(--amber-soft);color:var(--amber)"><app-icon name="clock" /></div>
            <div class="label">Waiting on you</div>
            <div class="value">{{ d.pendingApprovals }}</div>
            <div class="small muted">Approvals and tasks</div>
          </div>
          <div class="card stat">
            <div class="ico" style="background:var(--blue-soft);color:var(--blue)"><app-icon name="scan" /></div>
            <div class="label">Paper files digitized</div>
            <div class="value">{{ d.digitizedPercent }}%</div>
            <div class="progress" style="margin-top:4px"><div [style.width.%]="d.digitizedPercent"></div></div>
          </div>
        </div>
      }

      <div class="grid two" style="margin-top:18px">
        <div class="card">
          <div class="card-head"><h3><app-icon name="sparkle" [size]="16" /> Needs your attention</h3></div>
          <div class="tasks">
            @for (t of d.tasks; track t.label) {
              <a class="task" [routerLink]="t.link">
                <span class="count" [class]="t.tone">{{ t.count }}</span>
                <span class="grow">{{ t.label }}</span>
                <app-icon name="chevronRight" [size]="16" />
              </a>
            } @empty {
              <div class="empty"><app-icon name="check" [size]="28" />You're all caught up.</div>
            }
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3><app-icon name="archive" [size]="16" /> Digitizing the paper files</h3><a class="small" routerLink="/documents">Open documents</a></div>
          <div class="card-body">
            <div class="row" style="align-items:flex-end">
              <div><div class="big">{{ d.docsFiled }}</div><div class="small muted">documents scanned and filed</div></div>
              <div class="spacer"></div>
              <div style="text-align:right"><div class="big amber">{{ d.docsNeedingReview }}</div><div class="small muted">in the intake queue</div></div>
            </div>
            <div class="progress" style="margin:14px 0 8px"><div [style.width.%]="d.digitizedPercent"></div></div>
            <div class="small muted">Current students' admission files are done first, then the class of 2026, then older graduates.</div>
          </div>
        </div>
      </div>

      @if (role()?.scope !== 'none') {
        <div class="grid two" style="margin-top:18px">
          <div class="card">
            <div class="card-head"><h3><app-icon name="gavel" [size]="16" /> Recent discipline activity</h3>@if (canDiscipline()) {<a class="small" routerLink="/discipline">See all</a>}</div>
            @if (d.recentCases.length) {
              <table class="table">
                <tbody>
                  @for (c of d.recentCases; track c.id) {
                    <tr class="clickable" [routerLink]="['/students', c.studentId]" [queryParams]="{ tab: 'discipline' }">
                      <td><div class="strong small">{{ c.title }}</div><div class="tiny muted">{{ c.date | date: 'd MMM' }} · reported by {{ dir.name(c.reportedBy) }}</div></td>
                      <td class="num"><app-case-status [status]="c.status" /></td>
                    </tr>
                  }
                </tbody>
              </table>
            } @else {
              <div class="empty"><app-icon name="shield" [size]="28" />No discipline records within your access.</div>
            }
          </div>
          <div class="card">
            <div class="card-head"><h3><app-icon name="chart" [size]="16" /> Students by class level</h3></div>
            <div class="card-body bars">
              @for (l of d.levelCounts; track l.level) {
                <div class="bar-row">
                  <div class="bl">{{ l.level === 'Alumni' ? 'Class of 2026' : l.level }}</div>
                  <div class="bt"><div [style.width.%]="(l.count / maxLevel()) * 100" [class.alumni]="l.level === 'Alumni'"></div></div>
                  <div class="bn">{{ l.count }}</div>
                </div>
              }
            </div>
          </div>
        </div>
      }
    } @else {
      <div class="grid g-4">@for (i of [1,2,3,4]; track i) { <div class="skeleton" style="height:118px"></div> }</div>
    }
  </div>
  `,
  styles: `
  .two { grid-template-columns: 1.1fr 1fr; }
  @media (max-width: 1000px) { .two { grid-template-columns: 1fr; } }
  .no-data { display: flex; gap: 16px; }
  .no-data .ico { width: 48px; height: 48px; border-radius: 14px; background: var(--brand-soft); color: var(--brand); display: grid; place-items: center; flex: none; }
  .tasks { padding: 6px; }
  .task { display: flex; align-items: center; gap: 12px; padding: 11px 14px; border-radius: 10px; color: var(--ink); font-weight: 550; text-decoration: none !important; }
  .task:hover { background: var(--surface-2); }
  .task app-icon { color: var(--ink-3); }
  .grow { flex: 1; }
  .count { min-width: 30px; height: 30px; padding: 0 8px; border-radius: 9px; display: grid; place-items: center; font-weight: 750; font-size: 13px; }
  .count.red { background: var(--red-soft); color: var(--red); }
  .count.amber { background: var(--amber-soft); color: var(--amber); }
  .count.blue { background: var(--blue-soft); color: var(--blue); }
  .count.green { background: var(--green-soft); color: var(--green); }
  .big { font-size: 28px; font-weight: 750; letter-spacing: -.03em; }
  .big.amber { color: var(--amber); }
  .bars { display: flex; flex-direction: column; gap: 10px; }
  .bar-row { display: grid; grid-template-columns: 96px 1fr 30px; gap: 12px; align-items: center; font-size: 13px; }
  .bl { color: var(--ink-2); font-weight: 600; }
  .bt { height: 12px; background: #eef1ec; border-radius: 99px; overflow: hidden; }
  .bt div { height: 100%; background: linear-gradient(90deg, #127356, #3aa982); border-radius: 99px; }
  .bt div.alumni { background: linear-gradient(90deg, #c49018, #e2b84a); }
  .bn { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
  `,
})
export class Dashboard {
  private api = inject(Api);
  private session = inject(SessionService);
  protected dir = inject(Directory);
  protected d = signal<DashboardData | null>(null);
  protected role = this.session.role;
  protected today = new Date();
  protected greeting = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  });
  protected shortName = computed(() => {
    const n = this.session.user()!.name.split(' ');
    return n.length > 2 ? `${n[0]} ${n[n.length - 1]}` : n.join(' ');
  });
  protected maxLevel = computed(() => Math.max(1, ...(this.d()?.levelCounts.map((l) => l.count) ?? [1])));
  protected canDiscipline = computed(() => this.session.can('discipline.log') || !!this.role()?.sections.includes('discipline'));
  protected scopeLabel = computed(() => {
    const u = this.session.user()!;
    const r = this.role()!;
    if (r.scope === 'class') return (u.classIds ?? []).join(', ');
    if (r.scope === 'house') return `${u.house} House boarders`;
    return 'Whole college';
  });

  constructor() {
    this.api.dashboard().subscribe((d) => this.d.set(d));
  }
}
