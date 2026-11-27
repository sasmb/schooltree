import { Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api.service';
import { Directory } from '../../core/directory.service';
import { HOUSES, LEVELS, StudentListItem } from '../../core/models';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../shared/avatar';
import { Icon } from '../../shared/icon';
import { HouseTag } from '../../shared/pills';

@Component({
  selector: 'app-student-list',
  imports: [Avatar, Icon, HouseTag, RouterLink],
  template: `
  <div class="page fade-up">
    <div class="page-head">
      <div>
        <h1>Students</h1>
        <p class="sub">{{ scopeNote() }}</p>
      </div>
    </div>

    <div class="card">
      <div class="filters">
        <div class="search-box" style="flex:1;min-width:220px">
          <app-icon name="search" [size]="16" />
          <input class="input" placeholder="Name or admission number" [value]="q()" (input)="q.set($any($event.target).value)" />
        </div>
        <select class="input sel" [value]="level()" (change)="level.set($any($event.target).value)">
          <option value="">All levels</option>
          @for (l of levels; track l) { <option [value]="l">{{ l }}</option> }
          <option value="Alumni">Class of 2026 (graduated)</option>
        </select>
        <select class="input sel" [value]="classId()" (change)="classId.set($any($event.target).value)">
          <option value="">All classes</option>
          @for (c of classes(); track c.id) { <option [value]="c.id">{{ c.id }}{{ c.stream ? ' · ' + c.stream : '' }}</option> }
        </select>
        <select class="input sel" [value]="house()" (change)="house.set($any($event.target).value)">
          <option value="">All houses</option>
          @for (h of houses; track h) { <option [value]="h">{{ h }} House</option> }
        </select>
        <label class="check" [class.on]="openCase()">
          <input type="checkbox" [checked]="openCase()" (change)="openCase.set($any($event.target).checked)" />
          <app-icon name="gavel" [size]="15" /> Has an open case
        </label>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr><th>Student</th><th>Admission no.</th><th>Class</th><th>House</th><th>Stream</th><th class="num">Open cases</th><th></th></tr>
          </thead>
          <tbody>
            @if (loading()) {
              @for (i of [1,2,3,4,5,6]; track i) { <tr><td colspan="7"><div class="skeleton" style="height:22px"></div></td></tr> }
            }
            @for (s of list(); track s.id) {
              <tr class="clickable" [routerLink]="['/students', s.id]">
                <td>
                  <div class="row">
                    <app-avatar [name]="s.name" [hue]="s.photoHue" [size]="34" />
                    <div><div class="strong">{{ s.name }}</div><div class="tiny muted">{{ s.sex === 'M' ? 'Male' : 'Female' }}</div></div>
                  </div>
                </td>
                <td class="mono">{{ s.admissionNo }}</td>
                <td>
                  @if (s.classId) { <span class="pill brand">{{ s.classId }}</span> }
                  @else { <span class="pill gold"><app-icon name="graduation" [size]="12" /> Class of {{ s.graduatedYear }}</span> }
                </td>
                <td><app-house [house]="s.house" /></td>
                <td class="muted">{{ s.stream ?? (s.level.startsWith('JSS') ? 'Junior' : '—') }}</td>
                <td class="num">@if (s.openCases) { <span class="pill red">{{ s.openCases }}</span> } @else { <span class="muted">—</span> }</td>
                <td class="num"><app-icon name="chevronRight" [size]="16" style="color:var(--ink-3)" /></td>
              </tr>
            }
            @if (!loading() && !list().length) {
              <tr><td colspan="7"><div class="empty"><app-icon name="search" [size]="28" />No students match these filters.</div></td></tr>
            }
          </tbody>
        </table>
      </div>
      <div class="foot small muted">{{ list().length }} student{{ list().length === 1 ? '' : 's' }}</div>
    </div>
  </div>
  `,
  styles: `
  .filters { display: flex; gap: 10px; padding: 14px; border-bottom: 1px solid var(--line); flex-wrap: wrap; align-items: center; }
  .sel { width: auto; min-width: 140px; }
  .check { display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 12px; border: 1px solid var(--line-2); border-radius: 10px; cursor: pointer; font-weight: 600; font-size: 13px; color: var(--ink-2); user-select: none; }
  .check input { display: none; }
  .check.on { background: var(--red-soft); border-color: #f0c3b9; color: var(--red); }
  .foot { padding: 12px 16px; border-top: 1px solid var(--line); }
  `,
})
export class StudentList {
  private api = inject(Api);
  private dir = inject(Directory);
  private session = inject(SessionService);
  private route = inject(ActivatedRoute);
  protected levels = LEVELS;
  protected houses = HOUSES;
  protected q = signal('');
  protected level = signal('');
  protected classId = signal(this.route.snapshot.queryParamMap.get('classId') ?? '');
  protected house = signal('');
  protected openCase = signal(this.route.snapshot.queryParamMap.get('openCase') === '1');
  protected list = signal<StudentListItem[]>([]);
  protected loading = signal(true);
  protected classes = computed(() => {
    const u = this.session.user()!;
    const all = this.dir.school()?.classes ?? [];
    return this.session.role()?.scope === 'class' ? all.filter((c) => u.classIds?.includes(c.id)) : all;
  });
  protected scopeNote = computed(() => {
    const u = this.session.user()!;
    const r = this.session.role()!;
    if (r.scope === 'class') return `You can see students in ${(u.classIds ?? []).join(', ')}.`;
    if (r.scope === 'house') return `You can see boarders in ${u.house} House.`;
    return 'Every current student and the class of 2026. Old paper files are linked to each profile as they are scanned.';
  });

  constructor() {
    let t: ReturnType<typeof setTimeout>;
    effect(() => {
      const f = { q: this.q(), level: this.level(), classId: this.classId(), house: this.house(), openCase: this.openCase() ? '1' : '' };
      clearTimeout(t);
      t = setTimeout(() => {
        this.api.students(f).subscribe((l) => {
          this.list.set(l);
          this.loading.set(false);
        });
      }, 120);
    });
  }
}
