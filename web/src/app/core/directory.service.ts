import { Injectable, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Api, SchoolInfo } from './api.service';
import { StaffUser } from './models';

/** Small cache of reference data: the school, its classes and subjects, and the staff directory. */
@Injectable({ providedIn: 'root' })
export class Directory {
  private api = inject(Api);
  readonly school = signal<SchoolInfo | null>(null);
  readonly staff = signal<StaffUser[]>([]);
  private byId = computed(() => new Map(this.staff().map((s) => [s.id, s])));

  load() {
    forkJoin([this.api.school(), this.api.staff()]).subscribe(([school, staff]) => {
      this.school.set(school);
      this.staff.set(staff);
    });
  }
  clear() {
    this.school.set(null);
    this.staff.set([]);
  }
  person(id?: string) {
    return id ? this.byId().get(id) : undefined;
  }
  name(id?: string) {
    return this.person(id)?.name ?? '—';
  }
  subject(id: string) {
    return this.school()?.subjects.find((s) => s.id === id)?.name ?? id;
  }
}
