import { Injectable, computed, signal } from '@angular/core';
import { Permission, StaffUser } from './models';
import { can, ROLES } from './permissions';

const KEY = 'fgc-demo-user';

/**
 * Who is signed in. In the demo this is a picked test account stored in localStorage.
 * With real sign-in (Zitadel OIDC), replace signIn() with the OIDC redirect and read the user from /api/me.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  readonly user = signal<StaffUser | null>(this.restore());
  readonly role = computed(() => (this.user() ? ROLES[this.user()!.roleId] : null));

  private restore(): StaffUser | null {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  signIn(u: StaffUser) {
    try {
      localStorage.setItem(KEY, JSON.stringify(u));
    } catch {
      /* storage blocked: stay signed in for this visit only */
    }
    this.user.set(u);
  }

  signOut() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    this.user.set(null);
  }

  can(p: Permission) {
    return can(this.user(), p);
  }
}
