import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ initials() }}`,
  host: {
    class: 'avatar',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.font-size.px]': 'size() * 0.38',
    '[style.background]': 'bg()',
    '[style.color]': 'fg()',
  },
  styles: `:host{display:inline-grid;place-items:center;border-radius:50%;font-weight:650;letter-spacing:.02em;flex:none;user-select:none}`,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly hue = input<number | null>(null);
  readonly size = input(36);
  protected h = computed(() => this.hue() ?? [...this.name()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7));
  protected bg = computed(() => `linear-gradient(135deg, hsl(${this.h()} 70% 88%), hsl(${(this.h() + 30) % 360} 65% 80%))`);
  protected fg = computed(() => `hsl(${this.h()} 55% 28%)`);
  protected initials = computed(() => {
    const parts = this.name().replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.|Nurse)\s+/, '').replace(',', '').split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
  });
}
