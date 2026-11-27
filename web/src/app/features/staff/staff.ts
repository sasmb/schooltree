import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Directory } from '../../core/directory.service';
import { RoleId } from '../../core/models';
import { ROLES } from '../../core/permissions';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../shared/avatar';
import { Icon } from '../../shared/icon';

const ORDER: { label: string; roles: RoleId[] }[] = [
  { label: 'Principal', roles: ['principal'] },
  { label: 'Vice Principals', roles: ['vp_academics', 'vp_admin', 'vp_special'] },
  { label: 'Middle management', roles: ['exams_officer', 'hod', 'counsellor'] },
  { label: 'Form teachers and housemasters', roles: ['form_teacher', 'housemaster'] },
  { label: 'Subject teachers', roles: ['subject_teacher'] },
  { label: 'Support staff', roles: ['nurse', 'records_clerk', 'ict_admin'] },
];

@Component({
  selector: 'app-staff',
  imports: [Avatar, Icon, FormsModule],
  template: `
  <div class="page fade-up">
    <div class="page-head">
      <div><h1>Staff directory</h1><p class="sub">The college's chain of command. Roles decide what each person can see.</p></div>
      <div class="search-box"><app-icon name="search" [size]="16" /><input class="input" style="width:260px" placeholder="Search staff" [(ngModel)]="q" /></div>
    </div>
    @for (g of groups(); track g.label) {
      @if (filtered(g.roles).length) {
        <h3 class="gl">{{ g.label }}</h3>
        <div class="grid g-3">
          @for (s of filtered(g.roles); track s.id) {
            <div class="card person">
              <app-avatar [name]="s.name" [size]="44" />
              <div style="min-width:0;flex:1">
                <div class="strong">{{ s.name }}</div>
                <div class="small" style="color:var(--brand-2);font-weight:600">{{ s.title }}</div>
                <div class="tiny muted" style="margin-top:6px">{{ access(s.roleId, s.classIds, s.house) }}</div>
                <div class="row tiny muted" style="margin-top:8px;gap:12px"><span class="row" style="gap:4px"><app-icon name="mail" [size]="12" /> {{ s.email }}</span></div>
              </div>
              @if (canManage()) { <span class="pill green tiny">Active</span> }
            </div>
          }
        </div>
      }
    }
  </div>
  `,
  styles: `.gl { margin: 24px 0 12px; color: var(--ink-2); } .person { display: flex; gap: 14px; padding: 16px; align-items: flex-start; }`,
})
export class Staff {
  protected dir = inject(Directory);
  private session = inject(SessionService);
  protected q = '';
  protected groups = computed(() => ORDER);
  protected canManage = computed(() => this.session.can('staff.manage'));
  filtered(roles: RoleId[]) {
    const q = this.q.toLowerCase();
    return this.dir.staff().filter((s) => roles.includes(s.roleId) && (!q || s.name.toLowerCase().includes(q) || s.title.toLowerCase().includes(q)));
  }
  access(r: RoleId, classes?: string[], house?: string) {
    const role = ROLES[r];
    if (role.scope === 'class') return `Sees students in ${classes?.join(', ')}`;
    if (role.scope === 'house') return `Sees ${house} House boarders`;
    if (role.scope === 'none') return 'No access to student records';
    return `Sees all students · ${role.sections.length} record sections`;
  }
}
