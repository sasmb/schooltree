import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, DocWithStudent } from '../../core/api.service';
import { DocType, StudentListItem } from '../../core/models';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../shared/avatar';
import { DocPreview } from '../../shared/doc-preview';
import { Icon } from '../../shared/icon';
import { Toast } from '../../shared/toast';

const TYPES: DocType[] = ['Admission letter', 'Birth certificate', 'Report card', 'BECE certificate', 'WASSCE certificate', 'Transfer letter', 'Medical form', 'Discipline letter', 'Testimonial'];

@Component({
  selector: 'app-documents',
  imports: [DatePipe, FormsModule, RouterLink, Avatar, Icon, DocPreview],
  template: `
  <div class="page fade-up">
    <div class="page-head">
      <div>
        <h1>Documents</h1>
        <p class="sub">Scanned paper files, matched to each student and searchable by the words inside them.</p>
      </div>
    </div>

    @if (canUpload()) {
      <div class="drop card" [class.over]="over()" (dragover)="$event.preventDefault(); over.set(true)" (dragleave)="over.set(false)" (drop)="onDrop($event)">
        <div class="di"><app-icon name="upload" [size]="22" /></div>
        <div style="flex:1">
          <h3>Add scanned files</h3>
          <p class="small muted">Drop PDFs or photos from the scanner here. Each file is read (OCR) and matched to a student by the admission number on its cover sheet.</p>
        </div>
        <label class="btn primary"><app-icon name="scan" [size]="16" /> Choose files<input type="file" multiple hidden (change)="onPick($event)" accept=".pdf,image/*" /></label>
      </div>
      @if (processing().length) {
        <div class="card proc">
          @for (p of processing(); track p.name) {
            <div class="row small"><app-icon name="file" [size]="15" /><span class="strong truncate" style="flex:1">{{ p.name }}</span><span class="muted">{{ p.stage }}</span>
              <div class="progress" style="width:140px"><div [style.width.%]="p.pct"></div></div></div>
          }
        </div>
      }
    }

    <div class="tabs" style="margin-top:6px">
      @if (canUpload()) {
        <button class="tab" [class.active]="view() === 'queue'" (click)="setView('queue')"><app-icon name="clock" [size]="15" /> Intake queue <span class="pill amber" style="height:19px">{{ queueCount() }}</span></button>
      }
      <button class="tab" [class.active]="view() === 'filed'" (click)="setView('filed')"><app-icon name="archive" [size]="15" /> Filed documents</button>
    </div>

    @if (view() === 'queue') {
      <div class="stack" style="margin-top:16px">
        @for (d of docs(); track d.id) {
          <div class="card qrow">
            <button class="mini" (click)="preview.set(d)"><div class="lines"><i></i><i></i><i></i><i></i></div></button>
            <div style="flex:1;min-width:220px">
              <div class="strong">{{ d.title }}</div>
              <div class="tiny muted">Scanned {{ d.uploadedAt | date: 'd MMM, h:mm a' }} · {{ d.pages }} page · {{ d.boxRef }}</div>
              <div class="small ocr">“{{ d.ocrText.slice(0, 150) }}…”</div>
            </div>
            <div class="assign">
              @if (d.suggestedStudentId && d.student) {
                <div class="sugg small"><app-icon name="sparkle" [size]="14" /> Matched by admission number: <b>{{ d.student.name }}</b></div>
              } @else {
                <div class="sugg warn small"><app-icon name="alert" [size]="14" /> No admission number found. Choose the student.</div>
              }
              <div class="row">
                <select class="input sm" [(ngModel)]="pickStudent[d.id]">
                  <option value="">Choose student…</option>
                  @for (s of students(); track s.id) { <option [value]="s.id">{{ s.name }} · {{ s.classId ?? 'Alumni' }}</option> }
                </select>
                <select class="input sm" style="width:170px" [(ngModel)]="pickType[d.id]">
                  @for (t of types; track t) { <option [value]="t">{{ t }}</option> }
                </select>
                <button class="btn primary sm" [disabled]="!pickStudent[d.id]" (click)="file(d)"><app-icon name="check" [size]="14" /> File</button>
              </div>
            </div>
          </div>
        } @empty {
          <div class="card"><div class="empty"><app-icon name="check" [size]="28" />The intake queue is empty. Every scan has been filed.</div></div>
        }
      </div>
    } @else {
      <div class="card" style="margin-top:16px">
        <div class="filters">
          <div class="search-box" style="flex:1">
            <app-icon name="search" [size]="16" />
            <input class="input" placeholder="Search inside documents, e.g. 'genotype AS', 'Transfer', or a student's name" [(ngModel)]="q" (ngModelChange)="search()" />
          </div>
        </div>
        <table class="table">
          <thead><tr><th>Document</th><th>Student</th><th>Paper original</th><th>Scanned</th></tr></thead>
          <tbody>
            @for (d of docs(); track d.id) {
              <tr class="clickable" (click)="preview.set(d)">
                <td><div class="row"><span class="fi"><app-icon name="file" [size]="15" /></span><div><div class="strong small">{{ d.type }}</div>@if (q) {<div class="tiny muted truncate" style="max-width:420px">{{ snippet(d) }}</div>}</div></div></td>
                <td>@if (d.student) { <a class="row small" [routerLink]="['/students', d.student.id]" (click)="$event.stopPropagation()"><app-avatar [name]="d.student.name" [hue]="d.student.photoHue" [size]="24" />{{ d.student.name }}</a> }</td>
                <td class="mono">{{ d.boxRef }}</td>
                <td class="small muted">{{ d.uploadedAt | date: 'd MMM y' }} · {{ d.sizeKb }} KB</td>
              </tr>
            } @empty {
              <tr><td colspan="4"><div class="empty"><app-icon name="search" [size]="28" />No documents match.</div></td></tr>
            }
          </tbody>
        </table>
      </div>
    }
  </div>
  @if (preview(); as d) { <app-doc-preview [doc]="d" (closed)="preview.set(null)" /> }
  `,
  styles: `
  .drop { display: flex; gap: 16px; align-items: center; padding: 20px; border: 2px dashed #c9d6cf; background: linear-gradient(180deg, #fff, #f7faf8); margin-bottom: 14px; flex-wrap: wrap; transition: all .15s; }
  .drop.over { border-color: var(--brand-2); background: var(--brand-soft); }
  .di { width: 48px; height: 48px; border-radius: 14px; background: var(--brand-soft); color: var(--brand); display: grid; place-items: center; }
  .proc { padding: 12px 16px; display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px; }
  .qrow { display: flex; gap: 16px; padding: 14px; align-items: flex-start; flex-wrap: wrap; }
  .mini { width: 64px; height: 84px; border-radius: 6px; background: #fbf8f0; border: 1px solid #ece4cf; padding: 10px 8px; cursor: pointer; flex: none; }
  .lines { display: flex; flex-direction: column; gap: 6px; } .lines i { display: block; height: 4px; background: #ddd4bd; border-radius: 2px; } .lines i:nth-child(2) { width: 70%; }
  .ocr { margin-top: 6px; color: var(--ink-2); font-style: italic; font-family: Georgia, serif; }
  .assign { display: flex; flex-direction: column; gap: 8px; }
  .sugg { display: flex; gap: 6px; align-items: center; color: var(--green); }
  .sugg.warn { color: var(--amber); }
  .filters { padding: 14px; border-bottom: 1px solid var(--line); }
  .fi { width: 30px; height: 30px; border-radius: 8px; background: var(--blue-soft); color: var(--blue); display: grid; place-items: center; }
  `,
})
export class Documents {
  private api = inject(Api);
  private toast = inject(Toast);
  private session = inject(SessionService);
  protected types = TYPES;
  protected canUpload = computed(() => this.session.can('documents.upload'));
  protected view = signal<'queue' | 'filed'>(this.session.can('documents.upload') ? 'queue' : 'filed');
  protected docs = signal<DocWithStudent[]>([]);
  protected queueCount = signal(0);
  protected students = signal<StudentListItem[]>([]);
  protected preview = signal<DocWithStudent | null>(null);
  protected over = signal(false);
  protected processing = signal<{ name: string; stage: string; pct: number }[]>([]);
  protected pickStudent: Record<string, string> = {};
  protected pickType: Record<string, string> = {};
  protected q = '';
  private t?: ReturnType<typeof setTimeout>;

  constructor() {
    this.load();
    if (this.canUpload()) this.api.students({}).subscribe((s) => this.students.set(s));
  }
  setView(v: 'queue' | 'filed') {
    this.view.set(v);
    this.load();
  }
  load() {
    if (this.canUpload()) this.api.documents('', 'needs_review').subscribe((d) => this.queueCount.set(d.length));
    this.api.documents(this.q, this.view() === 'queue' ? 'needs_review' : 'filed').subscribe((d) => {
      this.docs.set(d);
      d.forEach((x) => {
        if (x.status === 'needs_review') {
          this.pickStudent[x.id] ??= x.suggestedStudentId ?? '';
          this.pickType[x.id] ??= x.type;
        }
      });
    });
  }
  search() {
    clearTimeout(this.t);
    this.t = setTimeout(() => this.load(), 200);
  }
  snippet(d: DocWithStudent) {
    const i = d.ocrText.toLowerCase().indexOf(this.q.toLowerCase());
    return i < 0 ? d.title : '…' + d.ocrText.slice(Math.max(0, i - 25), i + 70) + '…';
  }
  file(d: DocWithStudent) {
    this.api.fileDocument(d.id, this.pickStudent[d.id], this.pickType[d.id]).subscribe({
      next: () => {
        this.toast.show('Filed on the student\'s record');
        this.load();
      },
      error: (e) => this.toast.error(e),
    });
  }
  onDrop(e: DragEvent) {
    e.preventDefault();
    this.over.set(false);
    this.ingest(Array.from(e.dataTransfer?.files ?? []));
  }
  onPick(e: Event) {
    const input = e.target as HTMLInputElement;
    this.ingest(Array.from(input.files ?? []));
    input.value = '';
  }
  /** Simulates upload, OCR, and matching. The real pipeline is OCRmyPDF in a River background job. */
  private ingest(files: File[]) {
    if (!files.length) return;
    this.view.set('queue');
    files.forEach((f, i) => {
      const item = { name: f.name, stage: 'Uploading', pct: 5 };
      this.processing.update((p) => [...p, item]);
      const tick = (stage: string, pct: number, ms: number) =>
        setTimeout(() => this.processing.update((p) => p.map((x) => (x.name === f.name ? { ...x, stage, pct } : x))), ms);
      tick('Uploading', 40, 400 + i * 200);
      tick('Reading text (OCR)', 70, 1100 + i * 200);
      tick('Matching student', 92, 1800 + i * 200);
      setTimeout(() => {
        // Pretend the cover sheet carried a real admission number.
        const s = this.students()[Math.floor(Math.random() * this.students().length)];
        const text = `FEDERAL GOVERNMENT COLLEGE PORT HARCOURT. TERMINAL REPORT. Name: ${s?.name ?? 'Unknown'}. Admission No: ${s?.admissionNo ?? ''}. Scanned from ${f.name}.`;
        this.api.uploadDocument({ fileName: f.name, ocrText: text, type: 'Report card', sizeKb: Math.max(80, Math.round(f.size / 1024)), boxRef: 'BOX-NEW-01' }).subscribe(() => {
          this.processing.update((p) => p.filter((x) => x.name !== f.name));
          this.toast.show(`${f.name} is ready to file`);
          this.load();
        });
      }, 2400 + i * 200);
    });
  }
}
