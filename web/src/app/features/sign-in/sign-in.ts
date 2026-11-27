import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../../core/api.service';
import { Directory } from '../../core/directory.service';
import { StaffUser } from '../../core/models';
import { ROLES } from '../../core/permissions';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../shared/avatar';
import { Icon } from '../../shared/icon';

const GROUPS: { label: string; roles: string[] }[] = [
  { label: 'Management', roles: ['principal', 'vp_academics', 'vp_admin', 'vp_special', 'exams_officer'] },
  { label: 'Teaching and welfare', roles: ['hod', 'form_teacher', 'subject_teacher', 'housemaster', 'counsellor', 'nurse'] },
  { label: 'Records and systems', roles: ['records_clerk', 'ict_admin'] },
];

@Component({
  selector: 'app-sign-in',
  imports: [Avatar, Icon],
  template: `
  <div class="wrap">
    <aside class="brand">
      <div class="crest-row">
        <div class="crest"><img src="favicon.svg" alt="" /></div>
        <div>
          <div class="school">Federal Government College</div>
          <div class="city">Port Harcourt · Records Office</div>
        </div>
      </div>
      <div class="hero">
        <h1>Every student's file, from JSS1 to graduation, in one safe place.</h1>
        <p>Find any record in seconds, keep discipline and results history together, and talk to colleagues about a student without passing paper around.</p>
      </div>
      <ul class="points">
        <li><span><app-icon name="timeline" [size]="16" /></span>Six-year profile for every student, including graduates</li>
        <li><span><app-icon name="scan" [size]="16" /></span>Old paper files scanned, matched, and searchable</li>
        <li><span><app-icon name="shield" [size]="16" /></span>Each role sees only what it should, and sensitive views are logged</li>
        <li><span><app-icon name="chat" [size]="16" /></span>Staff channels that follow the college's chain of command</li>
      </ul>
      <div class="foot">Demo with made-up students and staff. No real records are used.</div>
    </aside>

    <main class="picker">
      <div class="picker-inner">
        <div class="pill gold"><app-icon name="sparkle" [size]="13" /> Demo mode</div>
        <h2>Choose who you want to be</h2>
        <p class="muted">Each account is a different role, so you can see how access changes. No password is needed in the demo; the full version will use Google sign-in with two-step verification.</p>

        @if (users().length === 0) {
          <div class="grid-users">@for (i of [1,2,3,4,5,6]; track i) { <div class="skeleton" style="height:76px"></div> }</div>
        }
        @for (g of grouped(); track g.label) {
          <div class="group-label">{{ g.label }}</div>
          <div class="grid-users">
            @for (u of g.users; track u.id) {
              <button class="user" (click)="choose(u)" [class.busy]="busy() === u.id">
                <app-avatar [name]="u.name" [size]="42" />
                <div class="who">
                  <div class="name">{{ u.name }}</div>
                  <div class="title">{{ u.title }}</div>
                  <div class="blurb">{{ u.blurb }}</div>
                </div>
                <app-icon name="chevronRight" class="go" [size]="16" />
              </button>
            }
          </div>
        }
      </div>
    </main>
  </div>
  `,
  styles: `
  .wrap { min-height: 100vh; display: grid; grid-template-columns: minmax(360px, 0.9fr) 1.3fr; }
  @media (max-width: 960px) { .wrap { grid-template-columns: 1fr; } .brand { min-height: auto; } .points, .foot { display: none !important; } }
  .brand {
    position: relative; overflow: hidden; color: #eaf5f0; padding: 44px 48px; display: flex; flex-direction: column; gap: 36px;
    background: radial-gradient(1200px 500px at -10% -10%, #17805f 0%, transparent 60%), radial-gradient(800px 600px at 120% 110%, #b8891a55 0%, transparent 60%), linear-gradient(160deg, #0b4535, #072a20);
  }
  .brand::after { content: ''; position: absolute; inset: 0; background-image: radial-gradient(rgba(255,255,255,.06) 1px, transparent 1px); background-size: 22px 22px; pointer-events: none; }
  .crest-row { display: flex; gap: 14px; align-items: center; position: relative; z-index: 1; }
  .crest { width: 48px; height: 48px; border-radius: 14px; background: rgba(255,255,255,.1); display: grid; place-items: center; border: 1px solid rgba(255,255,255,.15); }
  .crest img { width: 32px; }
  .school { font-weight: 750; font-size: 16px; color: #fff; }
  .city { font-size: 13px; color: #a9cfc0; }
  .hero { position: relative; z-index: 1; margin-top: auto; }
  .hero h1 { font-size: 34px; line-height: 1.15; color: #fff; font-weight: 800; letter-spacing: -0.03em; max-width: 480px; }
  .hero p { margin-top: 14px; color: #bcd9cd; font-size: 15.5px; max-width: 460px; }
  .points { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; position: relative; z-index: 1; }
  .points li { display: flex; gap: 12px; align-items: center; color: #dbece5; }
  .points span { width: 30px; height: 30px; border-radius: 9px; background: rgba(217,165,33,.18); color: #f3cf6e; display: grid; place-items: center; flex: none; }
  .foot { font-size: 12.5px; color: #8fb8a8; position: relative; z-index: 1; margin-top: auto; }
  .picker { padding: 48px 40px; display: flex; justify-content: center; overflow: auto; }
  .picker-inner { width: 100%; max-width: 760px; }
  .picker h2 { font-size: 26px; margin: 14px 0 6px; }
  .picker > .picker-inner > p { max-width: 600px; }
  .group-label { margin: 26px 0 10px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--ink-3); }
  .grid-users { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  @media (max-width: 640px) { .grid-users { grid-template-columns: 1fr; } .picker { padding: 28px 18px; } }
  .user { display: flex; gap: 12px; align-items: flex-start; text-align: left; padding: 14px; border-radius: 14px; border: 1px solid var(--line); background: #fff; cursor: pointer; transition: all .15s; box-shadow: var(--shadow-sm); }
  .user:hover { border-color: #9fcab8; box-shadow: 0 6px 20px rgba(14,90,67,.10); transform: translateY(-1px); }
  .user.busy { opacity: .6; }
  .who { flex: 1; min-width: 0; }
  .name { font-weight: 700; }
  .title { font-size: 12.5px; color: var(--brand-2); font-weight: 600; }
  .blurb { font-size: 12.5px; color: var(--ink-3); margin-top: 4px; line-height: 1.4; }
  .go { color: var(--ink-3); margin-top: 12px; }
  `,
})
export class SignIn {
  private api = inject(Api);
  private session = inject(SessionService);
  private dir = inject(Directory);
  private router = inject(Router);
  protected users = signal<StaffUser[]>([]);
  protected busy = signal<string | null>(null);
  protected grouped = computed(() =>
    GROUPS.map((g) => ({ label: g.label, users: g.roles.flatMap((r) => this.users().filter((u) => u.roleId === r)) })).filter((g) => g.users.length),
  );

  constructor() {
    this.api.demoUsers().subscribe((u) => this.users.set(u));
  }

  choose(u: StaffUser) {
    this.busy.set(u.id);
    this.session.signIn(u);
    this.dir.clear();
    this.router.navigateByUrl('/');
  }

  protected roleLabel(u: StaffUser) {
    return ROLES[u.roleId].label;
  }
}
