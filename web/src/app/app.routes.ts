import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { SessionService } from './core/session.service';
import { Permission, Section } from './core/models';
import { ROLES } from './core/permissions';

const signedIn: CanActivateFn = () => (inject(SessionService).user() ? true : inject(Router).createUrlTree(['/sign-in']));
const needs = (opts: { perm?: Permission; section?: Section; scopeData?: boolean }): CanActivateFn => () => {
  const s = inject(SessionService);
  const u = s.user();
  if (!u) return inject(Router).createUrlTree(['/sign-in']);
  const role = ROLES[u.roleId];
  const ok = (!opts.perm || role.permissions.includes(opts.perm)) && (!opts.section || role.sections.includes(opts.section)) && (!opts.scopeData || role.scope !== 'none');
  return ok ? true : inject(Router).createUrlTree(['/']);
};

export const routes: Routes = [
  { path: 'sign-in', loadComponent: () => import('./features/sign-in/sign-in').then((m) => m.SignIn) },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./features/shell/shell').then((m) => m.Shell),
    children: [
      { path: '', loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard) },
      { path: 'students', canActivate: [needs({ scopeData: true })], loadComponent: () => import('./features/students/student-list').then((m) => m.StudentList) },
      { path: 'students/:id', canActivate: [needs({ scopeData: true })], loadComponent: () => import('./features/students/student-profile').then((m) => m.StudentProfile) },
      { path: 'discipline', canActivate: [needs({ perm: 'discipline.log' })], loadComponent: () => import('./features/discipline/discipline').then((m) => m.Discipline) },
      { path: 'results', loadComponent: () => import('./features/results/results').then((m) => m.Results) },
      { path: 'results/:id', loadComponent: () => import('./features/results/score-sheet').then((m) => m.ScoreSheetPage) },
      { path: 'documents', canActivate: [needs({ section: 'documents' })], loadComponent: () => import('./features/documents/documents').then((m) => m.Documents) },
      { path: 'messages', loadComponent: () => import('./features/messages/messages').then((m) => m.Messages) },
      { path: 'messages/:channel', loadComponent: () => import('./features/messages/messages').then((m) => m.Messages) },
      { path: 'staff', loadComponent: () => import('./features/staff/staff').then((m) => m.Staff) },
      { path: 'audit', canActivate: [needs({ perm: 'audit.view' })], loadComponent: () => import('./features/audit/audit').then((m) => m.Audit) },
    ],
  },
  { path: '**', redirectTo: '' },
];
