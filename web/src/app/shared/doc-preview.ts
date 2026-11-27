import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SchoolDoc } from '../core/models';
import { Icon } from './icon';

/** A stand-in for the PDF viewer: shows the scan as a paper page with its OCR text. */
@Component({
  selector: 'app-doc-preview',
  imports: [Icon, DatePipe],
  template: `
  <div class="overlay" (click)="closed.emit()">
    <div class="modal wide" (click)="$event.stopPropagation()">
      <div class="modal-head">
        <div>
          <div class="pill blue" style="margin-bottom:8px">{{ doc().type }}</div>
          <h2>{{ doc().title }}</h2>
          <p class="small muted" style="margin-top:4px">{{ doc().pages }} page{{ doc().pages > 1 ? 's' : '' }} · {{ doc().sizeKb }} KB · Paper original in {{ doc().boxRef }} · Scanned {{ doc().uploadedAt | date: 'd MMM y' }}</p>
        </div>
        <button class="btn ghost icon-only" (click)="closed.emit()"><app-icon name="x" /></button>
      </div>
      <div class="modal-body">
        <div class="paper">
          <div class="crest"><img src="favicon.svg" alt="" /></div>
          <div class="hdr">FEDERAL GOVERNMENT COLLEGE, PORT HARCOURT</div>
          <div class="motto">Knowledge · Discipline · Service</div>
          <div class="rule"></div>
          <p class="body">{{ doc().ocrText }}</p>
          <div class="stamp">SCANNED COPY</div>
        </div>
        <p class="tiny muted" style="margin-top:10px;display:flex;gap:6px;align-items:center"><app-icon name="search" [size]="13" /> The text above was read from the scan (OCR), which is why you can search inside old files.</p>
      </div>
    </div>
  </div>
  `,
  styles: `
  .wide { width: min(720px, 100%); }
  .paper { position: relative; background: #fbf8f0; border: 1px solid #e9e1cc; border-radius: 6px; padding: 34px 40px 48px; box-shadow: 0 2px 0 #efe7d3, 0 10px 30px rgba(80,60,20,.12); font-family: 'Times New Roman', Georgia, serif; color: #2d2a24; transform: rotate(-.3deg); filter: contrast(1.02) sepia(.08); }
  .crest { text-align: center; } .crest img { width: 44px; filter: grayscale(.4); }
  .hdr { text-align: center; font-weight: 700; letter-spacing: .06em; font-size: 15px; margin-top: 6px; }
  .motto { text-align: center; font-style: italic; font-size: 12.5px; color: #6b6352; }
  .rule { height: 2px; background: #2d2a24; margin: 14px 0 20px; opacity: .7; }
  .body { font-size: 15px; line-height: 1.75; white-space: pre-wrap; }
  .stamp { position: absolute; right: 30px; bottom: 22px; border: 2px solid #b3453a; color: #b3453a; font-family: var(--font); font-weight: 800; font-size: 11px; letter-spacing: .12em; padding: 4px 10px; border-radius: 4px; transform: rotate(-8deg); opacity: .75; }
  `,
})
export class DocPreview {
  readonly doc = input.required<SchoolDoc>();
  readonly closed = output<void>();
}
