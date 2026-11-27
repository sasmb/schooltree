import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { Subject, debounceTime, filter, switchMap, of } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { Api } from '../../core/api.service';
import { Directory } from '../../core/directory.service';
import { SchoolDoc, StaffUser, StudentListItem } from '../../core/models';
import { ROLES } from '../../core/permissions';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../shared/avatar';
import { Icon } from '../../shared/icon';
import { Toast } from '../../shared/toast';

interface NavItem { label: string; icon: string; link: string; show: boolean; exact?: boolean }

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Avatar, Icon],
  template: `
  <div class="layout" [class.nav-open]="navOpen()">
    <aside class="side">
      <a class="logo" routerLink="/">
        <img src="favicon.svg" alt="" />
        <div><div class="l1">FGC Records</div><div class="l2">Port Harcourt</div></div>
      </a>
      <div class="session-chip">
        <app-icon name="clock" [size]="14" />
        {{ dir.school()?.currentSession ?? '2026/2027' }} · First term
      </div>
      <nav>
        @for (n of nav(); track n.link) {
          @if (n.show) {
            <a [routerLink]="n.link" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: !!n.exact }" (click)="navOpen.set(false)">
              <app-icon [name]="n.icon" [size]="18" /> {{ n.label }}
            </a>
          }
        }
      </nav>
      <div class="side-foot">
        <div class="role-card">
          <div class="tiny" style="opacity:.7">Signed in as</div>
          <div class="strong">{{ role()?.label }}</div>
          <div class="tiny" style="opacity:.75">{{ scopeText() }}</div>
        </div>
        <button class="reset" (click)="reset()"><app-icon name="refresh" [size]="14" /> Reset demo data</button>
      </div>
    </aside>
    <div class="scrim" (click)="navOpen.set(false)"></div>

    <div class="main">
      <header class="top">
        <button class="btn ghost icon-only menu" (click)="navOpen.set(!navOpen())" aria-label="Menu"><app-icon name="menu" /></button>
        <div class="search-box global">
          <app-icon name="search" [size]="16" />
          <input class="input" placeholder="Search students by name or admission number, or search inside scanned files…" [value]="q()" (input)="onSearch($any($event.target).value)" (focus)="searchOpen.set(true)" />
          @if (searchOpen() && q().length > 1) {
            <div class="results card">
              @if (!hits()) { <div class="pad muted small">Searching…</div> }
              @else {
                @if (hits()!.students.length) { <div class="sec">Students</div> }
                @for (s of hits()!.students; track s.id) {
                  <a class="hit" [routerLink]="['/students', s.id]" (click)="closeSearch()">
                    <app-avatar [name]="s.name" [hue]="s.photoHue" [size]="30" />
                    <div class="grow"><div class="strong">{{ s.name }}</div><div class="tiny muted">{{ s.admissionNo }} · {{ s.classId ?? 'Class of ' + s.graduatedYear }}</div></div>
                  </a>
                }
                @if (hits()!.documents.length) { <div class="sec">Inside scanned documents</div> }
                @for (d of hits()!.documents; track d.id) {
                  <a class="hit" [routerLink]="['/students', d.studentId]" [queryParams]="{ tab: 'documents' }" (click)="closeSearch()">
                    <span class="doc-ico"><app-icon name="file" [size]="15" /></span>
                    <div class="grow"><div class="strong">{{ d.title }}</div><div class="tiny muted truncate">{{ snippet(d) }}</div></div>
                  </a>
                }
                @if (!hits()!.students.length && !hits()!.documents.length) { <div class="pad muted small">Nothing found within your access.</div> }
              }
            </div>
          }
        </div>
        <div class="spacer"></div>
        <div class="switcher">
          <button class="me" (click)="switchOpen.set(!switchOpen())">
            <app-avatar [name]="user()!.name" [size]="34" />
            <div class="me-text"><div class="strong small">{{ user()!.name }}</div><div class="tiny muted">{{ user()!.title }}</div></div>
            <app-icon name="chevronDown" [size]="15" />
          </button>
          @if (switchOpen()) {
            <div class="menu-pop card">
              <div class="sec">Switch demo account</div>
              <div class="menu-list">
                @for (u of demoUsers(); track u.id) {
                  <button class="menu-item" [class.cur]="u.id === user()!.id" (click)="switchTo(u)">
                    <app-avatar [name]="u.name" [size]="28" />
                    <div class="grow"><div class="small strong">{{ u.name }}</div><div class="tiny muted">{{ u.title }}</div></div>
                    @if (u.id === user()!.id) { <app-icon name="check" [size]="15" /> }
                  </button>
                }
              </div>
              <button class="menu-item out" (click)="signOut()"><app-icon name="logout" [size]="16" /> Back to the sign-in screen</button>
            </div>
          }
        </div>
      </header>
      <div class="content">
        @if (dir.school()) { <router-outlet /> }
      </div>
    </div>
  </div>
  `,
  styles: `
  .layout { display: grid; grid-template-columns: 252px 1fr; min-height: 100vh; }
  .side { position: sticky; top: 0; height: 100vh; background: linear-gradient(180deg, #0b4535 0%, #08301f 100%); color: #cfe3da; display: flex; flex-direction: column; padding: 18px 14px; gap: 14px; z-index: 30; }
  .logo { display: flex; gap: 11px; align-items: center; padding: 4px 8px 8px; color: #fff; text-decoration: none !important; }
  .logo img { width: 36px; height: 36px; border-radius: 10px; box-shadow: 0 0 0 1px rgba(255,255,255,.15); }
  .l1 { font-weight: 800; font-size: 15.5px; letter-spacing: -.01em; }
  .l2 { font-size: 12px; color: #9cc3b3; }
  .session-chip { display: flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 600; color: #f1d27c; background: rgba(217,165,33,.12); border: 1px solid rgba(217,165,33,.25); padding: 7px 10px; border-radius: 10px; margin: 0 4px; }
  nav { display: flex; flex-direction: column; gap: 2px; margin-top: 6px; }
  nav a { display: flex; align-items: center; gap: 11px; padding: 9px 12px; border-radius: 10px; color: #bcd6cb; font-weight: 600; font-size: 14px; text-decoration: none !important; transition: background .12s, color .12s; }
  nav a:hover { background: rgba(255,255,255,.06); color: #fff; }
  nav a.active { background: rgba(255,255,255,.11); color: #fff; box-shadow: inset 3px 0 0 var(--gold); }
  .side-foot { margin-top: auto; display: flex; flex-direction: column; gap: 8px; }
  .role-card { background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.08); border-radius: 12px; padding: 12px; color: #fff; }
  .reset { display: flex; align-items: center; gap: 7px; background: none; border: 0; color: #8fb8a8; font-size: 12.5px; cursor: pointer; padding: 6px 8px; border-radius: 8px; }
  .reset:hover { color: #fff; background: rgba(255,255,255,.05); }
  .main { min-width: 0; display: flex; flex-direction: column; }
  .top { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 14px; padding: 12px 28px; background: rgba(245,246,242,.85); backdrop-filter: blur(10px); border-bottom: 1px solid var(--line); }
  .menu { display: none; }
  .global { width: min(560px, 100%); }
  .global .input { background: #fff; height: 40px; }
  .results { position: absolute; top: 46px; left: 0; right: 0; padding: 6px; box-shadow: var(--shadow-lg); max-height: 440px; overflow: auto; }
  .sec { font-size: 11px; font-weight: 700; color: var(--ink-3); text-transform: uppercase; letter-spacing: .06em; padding: 8px 10px 4px; }
  .hit { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; color: var(--ink); text-decoration: none !important; }
  .hit:hover { background: var(--surface-2); }
  .grow { flex: 1; min-width: 0; }
  .pad { padding: 12px; }
  .doc-ico { width: 30px; height: 30px; border-radius: 8px; background: var(--blue-soft); color: var(--blue); display: grid; place-items: center; flex: none; }
  .switcher { position: relative; }
  .me { display: flex; align-items: center; gap: 10px; border: 1px solid var(--line); background: #fff; padding: 4px 10px 4px 4px; border-radius: 99px; cursor: pointer; text-align: left; }
  .me:hover { border-color: var(--line-2); }
  .menu-pop { position: absolute; right: 0; top: 50px; width: 320px; padding: 6px; box-shadow: var(--shadow-lg); }
  .menu-list { max-height: 380px; overflow: auto; }
  .menu-item { display: flex; align-items: center; gap: 10px; width: 100%; padding: 7px 10px; border: 0; background: none; border-radius: 10px; cursor: pointer; text-align: left; }
  .menu-item:hover { background: var(--surface-2); }
  .menu-item.cur { background: var(--brand-soft); color: var(--brand); }
  .menu-item.out { border-top: 1px solid var(--line); border-radius: 0 0 10px 10px; margin-top: 4px; color: var(--ink-2); font-weight: 600; font-size: 13px; padding: 11px 10px; }
  .scrim { display: none; }
  @media (max-width: 900px) {
    .layout { grid-template-columns: 1fr; }
    .side { position: fixed; left: 0; top: 0; width: 260px; transform: translateX(-100%); transition: transform .2s; }
    .nav-open .side { transform: none; }
    .nav-open .scrim { display: block; position: fixed; inset: 0; background: rgba(0,0,0,.3); z-index: 25; }
    .menu { display: inline-flex; }
    .top { padding: 10px 14px; }
    .me-text { display: none; }
  }
  `,
})
export class Shell {
  protected session = inject(SessionService);
  protected dir = inject(Directory);
  private api = inject(Api);
  private router = inject(Router);
  private toast = inject(Toast);

  protected user = this.session.user;
  protected role = this.session.role;
  protected navOpen = signal(false);
  protected switchOpen = signal(false);
  protected searchOpen = signal(false);
  protected q = signal('');
  protected hits = signal<{ students: StudentListItem[]; documents: SchoolDoc[] } | null>(null);
  protected demoUsers = signal<StaffUser[]>([]);
  private search$ = new Subject<string>();

  protected nav = computed<NavItem[]>(() => {
    const r = this.role();
    if (!r) return [];
    const has = (p: string) => r.permissions.includes(p as any);
    return [
      { label: 'Dashboard', icon: 'dashboard', link: '/', show: true, exact: true },
      { label: 'Students', icon: 'users', link: '/students', show: r.scope !== 'none' },
      { label: 'Discipline', icon: 'gavel', link: '/discipline', show: has('discipline.log') || r.sections.includes('discipline') },
      { label: 'Results', icon: 'chart', link: '/results', show: has('results.enter') || has('results.approve') || this.user()!.roleId === 'exams_officer' },
      { label: 'Documents', icon: 'archive', link: '/documents', show: r.sections.includes('documents') },
      { label: 'Messages', icon: 'chat', link: '/messages', show: true },
      { label: 'Staff directory', icon: 'book', link: '/staff', show: true },
      { label: 'Audit log', icon: 'eye', link: '/audit', show: has('audit.view') },
    ];
  });

  protected scopeText = computed(() => {
    const u = this.user();
    const r = this.role();
    if (!u || !r) return '';
    if (r.scope === 'all') return 'Access: all students';
    if (r.scope === 'class') return `Access: ${(u.classIds ?? []).join(', ')}`;
    if (r.scope === 'house') return `Access: ${u.house} House`;
    return 'Access: no student data';
  });

  constructor() {
    this.dir.load();
    this.api.demoUsers().subscribe((u) => this.demoUsers.set(u));
    this.search$
      .pipe(debounceTime(180), switchMap((q) => (q.length > 1 ? this.api.search(q) : of(null))))
      .subscribe((r) => this.hits.set(r));
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.switchOpen.set(false));
  }

  @HostListener('document:click', ['$event'])
  onDoc(e: MouseEvent) {
    const t = e.target as HTMLElement;
    if (!t.closest('.global')) this.searchOpen.set(false);
    if (!t.closest('.switcher')) this.switchOpen.set(false);
  }

  onSearch(v: string) {
    this.q.set(v);
    this.hits.set(null);
    this.searchOpen.set(true);
    this.search$.next(v.trim());
  }
  closeSearch() {
    this.searchOpen.set(false);
    this.q.set('');
  }
  snippet(d: SchoolDoc) {
    const q = this.q().toLowerCase();
    const i = d.ocrText.toLowerCase().indexOf(q);
    return i < 0 ? d.ocrText.slice(0, 90) : '…' + d.ocrText.slice(Math.max(0, i - 30), i + 60) + '…';
  }

  switchTo(u: StaffUser) {
    this.switchOpen.set(false);
    if (u.id === this.user()!.id) return;
    this.session.signIn(u);
    this.dir.clear();
    this.dir.load();
    // Reload the current view under the new role (or go home if it is not allowed).
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => this.router.navigateByUrl('/'));
    this.toast.show(`Now viewing as ${u.name}, ${ROLES[u.roleId].label}`);
  }
  signOut() {
    this.session.signOut();
    this.router.navigateByUrl('/sign-in');
  }
  reset() {
    this.api.resetDemo().subscribe(() => {
      this.toast.show('Demo data reset to the original sample');
      this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => this.router.navigateByUrl('/'));
    });
  }
}
