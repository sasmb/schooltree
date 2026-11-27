import { Component, computed, input } from '@angular/core';
import { CaseStatus, DisciplineCase, Sanction } from '../core/models';

export const STATUS_LABEL: Record<CaseStatus, string> = { reported: 'Reported', under_review: 'Under review', sanctioned: 'Sanctioned', closed: 'Closed' };
export const SANCTION_LABEL: Record<Sanction, string> = { warning: 'Warning', detention: 'Detention', manual_labour: 'Manual labour', suspension: 'Suspension', expulsion: 'Expulsion' };

@Component({
  selector: 'app-case-status',
  template: `<span class="pill" [class]="tone()"><span class="dot" [style.background]="'currentColor'"></span>{{ label() }}</span>`,
})
export class CaseStatusPill {
  readonly status = input.required<CaseStatus>();
  protected label = computed(() => STATUS_LABEL[this.status()]);
  protected tone = computed(() => ({ reported: 'amber', under_review: 'blue', sanctioned: 'violet', closed: 'green' })[this.status()]);
}

@Component({
  selector: 'app-severity',
  template: `<span class="pill" [class]="tone()">{{ label() }}</span>`,
})
export class SeverityPill {
  readonly severity = input.required<DisciplineCase['severity']>();
  protected label = computed(() => ({ minor: 'Minor', moderate: 'Moderate', major: 'Major' })[this.severity()]);
  protected tone = computed(() => ({ minor: '', moderate: 'amber', major: 'red' })[this.severity()]);
}

@Component({
  selector: 'app-house',
  template: `<span class="row" style="gap:6px"><span class="dot" [class]="'house-' + house()"></span>{{ house() }}</span>`,
})
export class HouseTag {
  readonly house = input.required<string>();
}
