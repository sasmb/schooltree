import { Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, ChannelSummary, MessageWithStudent } from '../../core/api.service';
import { Directory } from '../../core/directory.service';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../shared/avatar';
import { Icon } from '../../shared/icon';
import { Toast } from '../../shared/toast';

@Component({
  selector: 'app-messages',
  imports: [DatePipe, FormsModule, RouterLink, Avatar, Icon],
  template: `
  <div class="chat">
    <aside class="list" [class.hide-mobile]="!!active()">
      <div class="lh"><h2>Messages</h2></div>
      <div class="sec">Channels</div>
      @for (c of chans(); track c.id) {
        <button class="ch" [class.on]="active()?.id === c.id" (click)="open(c.id)">
          <span class="ci"><app-icon [name]="c.icon" [size]="15" /></span>
          <div class="grow"><div class="row" style="gap:6px"><span class="strong small truncate">{{ c.name }}</span></div><div class="tiny muted truncate">{{ preview(c) }}</div></div>
          @if (c.unread) { <span class="badge">{{ c.unread }}</span> }
        </button>
      }
      @if (dms().length) { <div class="sec">Direct messages</div> }
      @for (c of dms(); track c.id) {
        <button class="ch" [class.on]="active()?.id === c.id" (click)="open(c.id)">
          <app-avatar [name]="c.name" [size]="30" />
          <div class="grow"><div class="strong small truncate">{{ c.name }}</div><div class="tiny muted truncate">{{ preview(c) }}</div></div>
          @if (c.unread) { <span class="badge">{{ c.unread }}</span> }
        </button>
      }
      <div class="channels-note tiny muted"><app-icon name="link" [size]="13" /> In the full version, alerts also go to WhatsApp and email with a link back here. Student details never leave the app.</div>
    </aside>

    <section class="conv">
      @if (active(); as c) {
        <header class="ch-head">
          <button class="btn ghost icon-only back" (click)="router.navigate(['/messages'])"><app-icon name="arrowLeft" /></button>
          @if (c.kind === 'dm') { <app-avatar [name]="c.name" [size]="36" /> } @else { <span class="ci big"><app-icon [name]="c.icon" [size]="18" /></span> }
          <div><h3>{{ c.kind === 'channel' ? '# ' : '' }}{{ c.name }}</h3><div class="tiny muted">{{ c.kind === 'dm' ? dir.person(other(c))?.title : c.description + ' · ' + c.members.length + ' members' }}</div></div>
        </header>
        <div class="msgs" #scroller>
          @for (m of msgs(); track m.id; let i = $index) {
            @if (i === 0 || day(m.at) !== day(msgs()[i - 1].at)) { <div class="day"><span>{{ m.at | date: 'EEEE d MMMM' }}</span></div> }
            <div class="m" [class.mine]="m.authorId === me()">
              <app-avatar [name]="dir.name(m.authorId)" [size]="36" />
              <div class="mb">
                <div class="row small" style="gap:8px"><b>{{ dir.name(m.authorId) }}</b><span class="tiny muted">{{ dir.person(m.authorId)?.title }}</span><span class="tiny muted">{{ m.at | date: 'h:mm a' }}</span></div>
                <p>{{ m.body }}</p>
                @if (m.student) {
                  <a class="stu-chip" [routerLink]="['/students', m.student.id]" [queryParams]="{ tab: 'discussion' }">
                    <app-avatar [name]="m.student.name" [hue]="m.student.photoHue" [size]="22" />
                    <span class="small strong">{{ m.student.name }}</span><span class="tiny muted">{{ m.student.classId }}</span>
                    <app-icon name="chevronRight" [size]="13" />
                  </a>
                } @else if (m.studentId) {
                  <span class="stu-chip locked tiny"><app-icon name="lock" [size]="12" /> Linked to a student outside your access</span>
                }
                @if (m.readBy.length > 1) { <div class="tiny muted read"><app-icon name="check" [size]="12" /> Read by {{ m.readBy.length - 1 }}</div> }
              </div>
            </div>
          }
        </div>
        <div class="compose">
          <input class="input" [placeholder]="'Message ' + (c.kind === 'channel' ? '#' : '') + c.name" [(ngModel)]="draft" (keydown.enter)="send()" />
          <button class="btn primary" [disabled]="!draft.trim()" (click)="send()"><app-icon name="send" [size]="15" /> Send</button>
        </div>
      } @else {
        <div class="empty" style="margin:auto"><app-icon name="chat" [size]="36" /><div><b>Pick a conversation</b></div><div class="small">Channels are created from the school's structure: departments, classes, houses, and committees.</div></div>
      }
    </section>
  </div>
  `,
  styles: `
  :host { display: block; height: calc(100vh - 65px); }
  .chat { display: grid; grid-template-columns: 320px 1fr; height: 100%; }
  .list { border-right: 1px solid var(--line); background: #fff; overflow: auto; padding: 8px; }
  .lh { padding: 14px 10px 6px; }
  .sec { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--ink-3); padding: 14px 10px 6px; }
  .ch { display: flex; gap: 10px; align-items: center; width: 100%; padding: 8px 10px; border: 0; background: none; border-radius: 10px; cursor: pointer; text-align: left; }
  .ch:hover { background: var(--surface-2); }
  .ch.on { background: var(--brand-soft); }
  .ci { width: 30px; height: 30px; border-radius: 9px; background: #eef2ef; color: var(--brand); display: grid; place-items: center; flex: none; }
  .ci.big { width: 36px; height: 36px; }
  .grow { flex: 1; min-width: 0; }
  .badge { min-width: 20px; height: 20px; border-radius: 99px; background: var(--brand); color: #fff; font-size: 11px; font-weight: 700; display: grid; place-items: center; padding: 0 6px; }
  .channels-note { display: flex; gap: 6px; padding: 16px 10px; line-height: 1.45; }
  .conv { display: flex; flex-direction: column; min-width: 0; background: var(--bg); }
  .ch-head { display: flex; gap: 12px; align-items: center; padding: 14px 22px; border-bottom: 1px solid var(--line); background: #fff; }
  .back { display: none; }
  .msgs { flex: 1; overflow: auto; padding: 10px 22px 20px; }
  .day { text-align: center; margin: 16px 0 6px; } .day span { font-size: 11.5px; font-weight: 650; color: var(--ink-3); background: var(--bg); padding: 0 10px; }
  .m { display: flex; gap: 12px; padding: 10px 12px; border-radius: 12px; }
  .m:hover { background: rgba(255,255,255,.6); }
  .mb { min-width: 0; flex: 1; }
  .mb p { margin-top: 2px; max-width: 720px; }
  .stu-chip { display: inline-flex; align-items: center; gap: 7px; margin-top: 8px; padding: 5px 10px 5px 5px; border-radius: 99px; background: #fff; border: 1px solid var(--line); color: var(--ink); text-decoration: none !important; }
  .stu-chip:hover { border-color: #a9cfbf; }
  .stu-chip.locked { padding: 5px 10px; color: var(--ink-3); }
  .read { display: flex; gap: 4px; align-items: center; margin-top: 4px; }
  .compose { display: flex; gap: 10px; padding: 14px 22px; border-top: 1px solid var(--line); background: #fff; }
  @media (max-width: 800px) {
    .chat { grid-template-columns: 1fr; }
    .list.hide-mobile { display: none; }
    .back { display: inline-flex; }
  }
  `,
})
export class Messages {
  readonly channel = input<string>();
  private api = inject(Api);
  private toast = inject(Toast);
  private session = inject(SessionService);
  protected router = inject(Router);
  protected dir = inject(Directory);
  protected all = signal<ChannelSummary[]>([]);
  protected msgs = signal<MessageWithStudent[]>([]);
  protected chans = computed(() => this.all().filter((c) => c.kind === 'channel'));
  protected dms = computed(() => this.all().filter((c) => c.kind === 'dm'));
  protected active = computed(() => this.all().find((c) => c.id === this.channel()) ?? null);
  protected me = computed(() => this.session.user()!.id);
  protected draft = '';
  private scroller = viewChild<ElementRef<HTMLElement>>('scroller');

  constructor() {
    this.loadChannels();
    effect(() => {
      const id = this.channel();
      if (id) this.loadMsgs(id);
    });
  }
  loadChannels() {
    this.api.channels().subscribe((c) => this.all.set(c));
  }
  loadMsgs(id: string) {
    this.api.messages(id).subscribe((m) => {
      this.msgs.set(m);
      this.all.update((cs) => cs.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
      setTimeout(() => this.scroller()?.nativeElement.scrollTo({ top: 1e6 }), 0);
    });
  }
  open(id: string) {
    this.router.navigate(['/messages', id]);
  }
  preview(c: ChannelSummary) {
    return c.last ? `${this.dir.name(c.last.authorId).split(' ').slice(0, 2).join(' ')}: ${c.last.body}` : c.description;
  }
  other(c: ChannelSummary) {
    return c.members.find((m) => m !== this.me());
  }
  day(at: string) {
    return at.slice(0, 10);
  }
  send() {
    const body = this.draft.trim();
    const c = this.active();
    if (!body || !c) return;
    this.draft = '';
    this.api.send(c.id, body).subscribe({ next: () => { this.loadMsgs(c.id); this.loadChannels(); }, error: (e) => this.toast.error(e) });
  }
}
