import { Component, Injectable, inject, signal } from '@angular/core';
import { Icon } from './icon';

@Injectable({ providedIn: 'root' })
export class Toast {
  readonly current = signal<{ text: string; error: boolean } | null>(null);
  private t?: ReturnType<typeof setTimeout>;
  show(text: string, error = false) {
    this.current.set({ text, error });
    clearTimeout(this.t);
    this.t = setTimeout(() => this.current.set(null), 3200);
  }
  error(err: any) {
    this.show(err?.error?.error ?? err?.statusText ?? 'Something went wrong', true);
  }
}

@Component({
  selector: 'app-toaster',
  imports: [Icon],
  template: `@if (toast.current(); as t) {
    <div class="toast" [class.error]="t.error" role="status"><app-icon [name]="t.error ? 'alert' : 'check'" [size]="16" />{{ t.text }}</div>
  }`,
})
export class Toaster {
  protected toast = inject(Toast);
}
