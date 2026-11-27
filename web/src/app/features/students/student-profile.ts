import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, ChannelSummary } from '../../core/api.service';
import { Directory } from '../../core/directory.service';
import { SchoolDoc, Section, StudentListItem, StudentRecord } from '../../core/models';
import { ROLES, SENSITIVE } from '../../core/permissions';
import { SessionService } from '../../core/session.service';
import { Avatar } from '../../shared/avatar';
import { DocPreview } from '../../shared/doc-preview';
import { Icon } from '../../shared/icon';
import { CaseStatusPill, HouseTag, SANCTION_LABEL, SeverityPill } from '../../shared/pills';
import { Toast } from '../../shared/toast';
import { IncidentModal } from '../discipline/incident-modal';

type Tab = 'overview' | 'history' | 'results' | 'exams' | 'discipline' | 'medical' | 'counselling' | 'documents' | 'discussion';
const TABS: { id: Tab; label: string; icon: string; section: Section }[] = [
  { id: 'overview', label: 'Overview', icon: 'user', section: 'bio' },
  { id: 'history', label: 'Six-year history', icon: 'timeline', section: 'history' },
  { id: 'results', label: 'Results', icon: 'chart', section: 'results' },
  { id: 'exams', label: 'BECE & WASSCE', icon: 'award', section: 'exams' },
  { id: 'discipline', label: 'Discipline', icon: 'gavel', section: 'discipline' },
  { id: 'medical', label: 'Medical', icon: 'heart', section: 'medical' },
  { id: 'counselling', label: 'Counselling', icon: 'shield', section: 'counselling' },
  { id: 'documents', label: 'Documents', icon: 'archive', section: 'documents' },
  { id: 'discussion', label: 'Staff discussion', icon: 'chat', section: 'discussion' },
];
const WHO_CAN: Record<string, string> = {
  results: 'teachers, HODs, the Exams Officer, counsellors, and management',
  exams: 'the Exams Officer, form teachers, HODs, and academic management',
  discipline: 'the VP Special Duties, the Principal, the form teacher, the housemaster, and counsellors',
  medical: 'the college nurse, the form teacher, the housemaster, the VP Special Duties, and the Principal',
  counselling: 'the guidance counsellors only. Not even the Principal can open these notes',
  documents: 'records staff, form teachers, the Exams Officer, and management',
  guardians: 'staff who need to contact parents',
  history: 'most teaching and management staff',
  discussion: 'staff who teach or look after this student',
};

@Component({
  selector: 'app-student-profile',
  imports: [Avatar, Icon, RouterLink, DatePipe, DecimalPipe, FormsModule, CaseStatusPill, SeverityPill, HouseTag, IncidentModal, DocPreview],
  template: `
  @if (rec(); as r) {
  <div class="page fade-up">
    <a class="back small" routerLink="/students"><app-icon name="arrowLeft" [size]="14" /> All students</a>

    <div class="card hero">
      <div class="hero-bg" [style.background]="heroBg()"></div>
      <div class="hero-inner">
        <app-avatar [name]="r.student.firstName + ' ' + r.student.lastName" [hue]="r.student.photoHue" [size]="84" class="big-av" />
        <div class="id">
          <div class="row wrap" style="gap:8px">
            <h1>{{ r.student.firstName }} {{ r.student.middleName }} {{ r.student.lastName }}</h1>
            @for (p of r.student.posts; track p) { <span class="pill gold"><app-icon name="award" [size]="12" /> {{ p }}</span> }
          </div>
          <div class="meta">
            <span class="mono">{{ r.student.admissionNo }}</span>
            @if (r.student.classId) { <span class="pill brand">{{ r.student.classId }}</span> }
            @else { <span class="pill gold"><app-icon name="graduation" [size]="12" /> Graduated {{ r.student.graduatedYear }}</span> }
            <app-house [house]="r.student.house" /> <span class="muted">House</span>
            @if (r.student.stream) { <span class="muted">· {{ r.student.stream }}</span> }
            <span class="muted">· {{ r.student.sex === 'M' ? 'Male' : 'Female' }}, {{ age() }} years</span>
          </div>
        </div>
        <div class="hero-actions">
          @if (session.can('discipline.log') && r.student.status === 'active') {
            <button class="btn" (click)="incidentOpen.set(true)"><app-icon name="gavel" [size]="16" /> Log incident</button>
          }
          @if (r.visible.includes('discussion')) {
            <button class="btn primary" (click)="select('discussion')"><app-icon name="chat" [size]="16" /> Discuss with staff</button>
          }
        </div>
      </div>
      <div class="quick">
        <div><div class="qv">{{ r.student.entryYear }}</div><div class="ql">Admitted</div></div>
        <div><div class="qv">{{ r.history?.length ?? '—' }}<span class="of">/6</span></div><div class="ql">Years on record</div></div>
        <div><div class="qv">{{ latestAvg() !== null ? (latestAvg() | number: '1.1-1') + '%' : '—' }}</div><div class="ql">Last term average</div></div>
        <div><div class="qv" [class.red]="openCases() > 0">{{ r.discipline ? openCases() : '—' }}</div><div class="ql">Open cases</div></div>
        <div><div class="qv">{{ r.documents?.length ?? '—' }}</div><div class="ql">Scanned files</div></div>
      </div>
    </div>

    <div class="tabs" style="margin-top:18px">
      @for (t of tabs; track t.id) {
        <button class="tab" [class.active]="tab() === t.id" (click)="select(t.id)">
          <app-icon [name]="t.icon" [size]="15" /> {{ t.label }}
          @if (!r.visible.includes(t.section)) { <app-icon name="lock" [size]="13" class="lock" /> }
          @if (t.id === 'discipline' && r.discipline && openCases()) { <span class="pill red" style="height:19px;padding:0 7px">{{ openCases() }}</span> }
        </button>
      }
    </div>

    <div class="tab-body">
      @if (!r.visible.includes(currentSection())) {
        <div class="restricted fade-up">
          <div class="ico"><app-icon name="lock" [size]="20" /></div>
          <div>
            <h3>This part of the file is restricted</h3>
            <p style="margin-top:4px">As {{ roleLabel() }}, you can't open the {{ currentLabel().toLowerCase() }} section. It is visible to {{ whoCan() }}.</p>
            <p class="small muted" style="margin-top:8px">The rule is enforced by the server and the database, not just hidden on screen.</p>
          </div>
        </div>
      } @else {
        @switch (tab()) {
          @case ('overview') {
            <div class="grid g-2 fade-up">
              <div class="card">
                <div class="card-head"><h3>Bio data</h3></div>
                <dl class="kv card-body">
                  <dt>Date of birth</dt><dd>{{ r.student.dob | date: 'd MMMM y' }}</dd>
                  <dt>State of origin</dt><dd>{{ r.student.stateOfOrigin }} · {{ r.student.lga }} LGA</dd>
                  <dt>Religion</dt><dd>{{ r.student.religion }}</dd>
                  <dt>Home address</dt><dd>{{ r.student.address }}</dd>
                  <dt>Previous school</dt><dd>{{ r.student.previousSchool }}</dd>
                  <dt>Entrance score</dt><dd>{{ r.student.entranceScore }} / 300</dd>
                  <dt>Clubs</dt><dd>{{ r.student.clubs.join(', ') }}</dd>
                </dl>
              </div>
              <div class="card">
                <div class="card-head"><h3>Parents and guardians</h3></div>
                @if (r.visible.includes('guardians')) {
                  <div class="card-body stack">
                    @for (g of r.student.guardians; track g.name) {
                      <div class="guardian">
                        <app-avatar [name]="g.name" [size]="40" />
                        <div style="flex:1">
                          <div class="strong">{{ g.name }}</div>
                          <div class="small muted">{{ g.relationship }} · {{ g.occupation }}</div>
                          <div class="row small" style="margin-top:6px;gap:14px">
                            <span class="row" style="gap:5px"><app-icon name="phone" [size]="13" /> {{ g.phone }}</span>
                            @if (g.email) { <span class="row" style="gap:5px"><app-icon name="mail" [size]="13" /> {{ g.email }}</span> }
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                } @else {
                  <div class="card-body"><div class="restricted"><div class="ico"><app-icon name="lock" [size]="18" /></div><div class="small">Parent contacts are visible to {{ whoCanFor('guardians') }}.</div></div></div>
                }
              </div>
            </div>
          }

          @case ('history') {
            <div class="card fade-up">
              <div class="card-head"><h3>From admission to {{ r.student.status === 'graduated' ? 'graduation' : 'today' }}</h3><span class="small muted">One row per academic session</span></div>
              <div class="timeline">
                @for (h of r.history; track h.session; let i = $index; let last = $last) {
                  <div class="tl-item">
                    <div class="tl-rail"><div class="tl-dot" [class.cur]="last && r.student.status === 'active'">{{ h.level }}</div>@if (!last) {<div class="tl-line"></div>}</div>
                    <div class="tl-card">
                      <div class="row wrap">
                        <div class="strong">{{ h.session }} session</div>
                        <span class="pill">{{ h.classId }}</span>
                        @if (last && r.student.status === 'active') { <span class="pill green">Current</span> }
                        <div class="spacer"></div>
                        @if (h.average) { <div class="small"><b>{{ h.average | number: '1.1-1' }}%</b> <span class="muted">average · position {{ h.position }} of {{ h.classSize }}</span></div> }
                        @else { <div class="small muted">First term in progress</div> }
                      </div>
                      <div class="small muted" style="margin-top:4px">Form teacher: {{ h.formTeacher }} · {{ h.house }} House</div>
                    </div>
                  </div>
                }
                @if (r.student.status === 'active') {
                  @for (f of futureYears(); track f) {
                    <div class="tl-item future"><div class="tl-rail"><div class="tl-dot">{{ f }}</div></div><div class="tl-card small muted">Not yet reached</div></div>
                  }
                } @else {
                  <div class="tl-item"><div class="tl-rail"><div class="tl-dot grad"><app-icon name="graduation" [size]="16" /></div></div><div class="tl-card"><div class="strong">Graduated {{ r.student.graduatedYear }}</div><div class="small muted">Testimonial and WASSCE certificate on file</div></div></div>
                }
              </div>
            </div>
          }

          @case ('results') {
            <div class="stack fade-up">
              <div class="card">
                <div class="card-head"><h3>Term averages across the years</h3></div>
                <div class="card-body">
                  @if (chart().points.length) {
                    <svg viewBox="0 0 720 180" class="chart">
                      @for (y of [40, 60, 80]; track y) {
                        <line x1="30" x2="715" [attr.y1]="yFor(y)" [attr.y2]="yFor(y)" stroke="#e8ebe5" stroke-dasharray="3 4" />
                        <text x="0" [attr.y]="yFor(y) + 4" class="ax">{{ y }}%</text>
                      }
                      <path [attr.d]="chart().area" fill="url(#g)" />
                      <path [attr.d]="chart().line" fill="none" stroke="#127356" stroke-width="2.5" stroke-linejoin="round" />
                      @for (p of chart().points; track $index) { <circle [attr.cx]="p.x" [attr.cy]="p.y" r="3.5" fill="#fff" stroke="#127356" stroke-width="2"><title>{{ p.label }}: {{ p.v }}%</title></circle> }
                      @for (p of chart().labels; track $index) { <text [attr.x]="p.x" y="176" class="ax" text-anchor="middle">{{ p.label }}</text> }
                      <defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#127356" stop-opacity=".18"/><stop offset="1" stop-color="#127356" stop-opacity="0"/></linearGradient></defs>
                    </svg>
                  } @else { <div class="empty">No completed terms yet.</div> }
                </div>
              </div>
              <div class="card">
                <div class="card-head">
                  <h3>Report card</h3>
                  <div class="row">
                    <select class="input sm" [ngModel]="selSession()" (ngModelChange)="selSession.set($event)">
                      @for (s of sessions(); track s) { <option [value]="s">{{ s }}</option> }
                    </select>
                    <select class="input sm" [ngModel]="selTerm()" (ngModelChange)="selTerm.set(+$event)">
                      <option [value]="1">First term</option><option [value]="2">Second term</option><option [value]="3">Third term</option>
                    </select>
                  </div>
                </div>
                @if (termRows().length) {
                  <table class="table">
                    <thead><tr><th>Subject</th><th class="num">CA 1 (20)</th><th class="num">CA 2 (20)</th><th class="num">Exam (60)</th><th class="num">Total</th><th class="num">Grade</th></tr></thead>
                    <tbody>
                      @for (row of termRows(); track row.subjectId) {
                        <tr>
                          <td class="strong">{{ dir.subject(row.subjectId) }}</td>
                          <td class="num">{{ row.ca1 }}</td><td class="num">{{ row.ca2 }}</td><td class="num">{{ row.exam }}</td>
                          <td class="num strong">{{ row.total }}</td>
                          <td class="num"><span class="pill" [class]="gradeTone(row.grade)">{{ row.grade }}</span></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                  @if (termSummary(); as t) {
                    <div class="summary">
                      <div><div class="tiny muted">Average</div><div class="strong">{{ t.average | number: '1.1-1' }}%</div></div>
                      <div><div class="tiny muted">Position</div><div class="strong">{{ t.position }} of {{ t.classSize }}</div></div>
                      <div style="flex:2"><div class="tiny muted">Form teacher's remark</div><div>{{ t.formTeacherRemark }}</div></div>
                      <div><div class="tiny muted">Principal</div><div>{{ t.principalRemark }}</div></div>
                    </div>
                  }
                } @else {
                  <div class="empty"><app-icon name="clock" [size]="26" />No results for this term yet. Current-term scores appear once the score sheet is approved.</div>
                }
              </div>
            </div>
          }

          @case ('exams') {
            <div class="grid g-2 fade-up">
              @for (e of r.exams; track e.type) {
                <div class="card">
                  <div class="card-head">
                    <h3><app-icon name="award" [size]="16" /> {{ e.type === 'BECE' ? 'Junior WAEC (BECE)' : 'WASSCE' }} {{ e.year }}</h3>
                    <span class="pill" [class]="e.status === 'released' ? 'green' : 'amber'">{{ e.status === 'released' ? 'Results released' : 'Registered' }}</span>
                  </div>
                  <div class="card-body">
                    <div class="small muted" style="margin-bottom:10px">{{ e.body }} · Exam no. <span class="mono">{{ e.examNo }}</span></div>
                    <div class="grades">
                      @for (s of e.subjects; track s.subject) {
                        <div class="g"><span>{{ s.subject }}</span><span class="pill" [class]="gradeTone(s.grade)">{{ s.grade }}</span></div>
                      }
                    </div>
                  </div>
                </div>
              } @empty {
                <div class="card"><div class="empty"><app-icon name="award" [size]="28" />External exams start at the end of JSS3 (BECE).</div></div>
              }
            </div>
          }

          @case ('discipline') {
            <div class="fade-up">
              <div class="sens-note small"><app-icon name="eye" [size]="14" /> Opening this section was recorded in the audit log.</div>
              @for (c of r.discipline; track c.id) {
                <div class="card case">
                  <div class="row wrap">
                    <div class="strong">{{ c.title }}</div>
                    <app-severity [severity]="c.severity" />
                    <div class="spacer"></div>
                    <app-case-status [status]="c.status" />
                  </div>
                  <div class="small muted" style="margin:4px 0 10px">{{ c.date | date: 'EEEE d MMMM y' }} · {{ c.category }} · reported by {{ dir.name(c.reportedBy) }}</div>
                  <p>{{ c.description }}</p>
                  <div class="row wrap small" style="margin-top:10px;gap:16px">
                    <span><span class="muted">Witnesses:</span> {{ c.witnesses }}</span>
                    @if (c.sanction) { <span><span class="muted">Sanction:</span> <b>{{ sanctionLabel(c.sanction) }}</b>, approved by {{ dir.name(c.approvedBy) }}</span> }
                    <span><span class="muted">Parents notified:</span> {{ c.parentNotified ? 'Yes' : 'Not yet' }}</span>
                  </div>
                  @if (c.resolution) { <div class="resolution small"><app-icon name="check" [size]="14" /> {{ c.resolution }}</div> }
                </div>
              } @empty {
                <div class="card"><div class="empty"><app-icon name="shield" [size]="28" />A clean record. No incidents on file.</div></div>
              }
            </div>
          }

          @case ('medical') {
            <div class="fade-up">
              <div class="sens-note small"><app-icon name="eye" [size]="14" /> Opening this section was recorded in the audit log.</div>
              <div class="grid g-3">
                <div class="card stat"><div class="label">Blood group</div><div class="value">{{ r.student.bloodGroup }}</div></div>
                <div class="card stat"><div class="label">Genotype</div><div class="value">{{ r.student.genotype }}</div></div>
                <div class="card stat"><div class="label">Allergies</div><div class="value" [style.color]="r.student.allergies.length ? 'var(--red)' : ''" style="font-size:20px;margin-top:6px">{{ r.student.allergies.join(', ') || 'None known' }}</div></div>
              </div>
              <div class="card card-pad" style="margin-top:16px"><h3>Clinic notes</h3><p style="margin-top:6px">{{ r.student.medicalNotes }}</p></div>
            </div>
          }

          @case ('counselling') {
            <div class="fade-up stack">
              <div class="sens-note small"><app-icon name="lock" [size]="14" /> Confidential. Only guidance counsellors can read these notes. Every view is logged.</div>
              @if (session.can('counselling.write')) {
                <div class="card card-pad stack">
                  <h3>Add a session note</h3>
                  <div class="row wrap">
                    <input class="input" style="max-width:260px" placeholder="Topic" [(ngModel)]="cTopic" />
                    <input class="input" style="flex:1;min-width:240px" placeholder="Summary of the session" [(ngModel)]="cSummary" />
                    <button class="btn primary" [disabled]="!cTopic || !cSummary" (click)="addNote()">Save note</button>
                  </div>
                </div>
              }
              @for (n of r.counselling; track n.id) {
                <div class="card card-pad">
                  <div class="row"><span class="pill violet">{{ n.topic }}</span><span class="small muted">{{ n.date | date: 'd MMM y' }} · {{ dir.name(n.counsellorId) }}</span></div>
                  <p style="margin-top:8px">{{ n.summary }}</p>
                </div>
              } @empty {
                <div class="card"><div class="empty"><app-icon name="shield" [size]="28" />No counselling sessions recorded.</div></div>
              }
            </div>
          }

          @case ('documents') {
            <div class="fade-up">
              <div class="docs">
                @for (d of r.documents; track d.id) {
                  <button class="doc" (click)="preview.set(d)">
                    <div class="thumb"><div class="lines"><i></i><i></i><i></i><i></i><i></i></div><span class="pages">{{ d.pages }}p</span></div>
                    <div class="dt"><div class="strong small">{{ d.type }}</div><div class="tiny muted">{{ d.boxRef }} · {{ d.uploadedAt | date: 'd MMM y' }}</div></div>
                  </button>
                } @empty {
                  <div class="card" style="grid-column:1/-1"><div class="empty"><app-icon name="archive" [size]="28" />No scanned documents yet. They appear here once a records clerk files them.</div></div>
                }
              </div>
            </div>
          }

          @case ('discussion') {
            <div class="card fade-up">
              <div class="card-head"><h3><app-icon name="chat" [size]="16" /> Staff discussion about {{ r.student.firstName }}</h3><span class="small muted">Only staff who can see this student can read this</span></div>
              <div class="thread">
                @for (m of r.discussion; track m.id) {
                  <div class="msg">
                    <app-avatar [name]="dir.name(m.authorId)" [size]="34" />
                    <div>
                      <div class="row small"><b>{{ dir.name(m.authorId) }}</b><span class="muted">{{ dir.person(m.authorId)?.title }}</span><span class="muted">· {{ m.at | date: 'd MMM, h:mm a' }}</span><span class="pill" style="height:19px">#{{ channelName(m.channelId) }}</span></div>
                      <p style="margin-top:3px">{{ m.body }}</p>
                    </div>
                  </div>
                } @empty {
                  <div class="empty"><app-icon name="chat" [size]="28" />No staff discussion yet. Start one below.</div>
                }
              </div>
              <div class="composer">
                <select class="input sm" style="width:200px" [(ngModel)]="postChannel">
                  @for (c of channels(); track c.id) { <option [value]="c.id">{{ c.kind === 'dm' ? '@ ' : '# ' }}{{ c.name }}</option> }
                </select>
                <input class="input" placeholder="Write a note for colleagues about this student…" [(ngModel)]="draft" (keydown.enter)="post()" />
                <button class="btn primary icon-only" [disabled]="!draft.trim()" (click)="post()"><app-icon name="send" [size]="16" /></button>
              </div>
            </div>
          }
        }
      }
    </div>
  </div>
  } @else if (error()) {
    <div class="page"><div class="card"><div class="empty"><app-icon name="lock" [size]="30" />{{ error() }}<a routerLink="/students" class="btn">Back to students</a></div></div></div>
  } @else {
    <div class="page"><div class="skeleton" style="height:200px"></div></div>
  }

  @if (incidentOpen() && rec()) {
    <app-incident-modal [student]="asItem()" (closed)="incidentOpen.set(false)" (saved)="incidentOpen.set(false); load()" />
  }
  @if (preview(); as d) { <app-doc-preview [doc]="d" (closed)="preview.set(null)" /> }
  `,
  styles: `
  .back { display: inline-flex; align-items: center; gap: 6px; color: var(--ink-3); margin-bottom: 14px; font-weight: 600; }
  .hero { overflow: hidden; position: relative; }
  .hero-bg { height: 92px; }
  .hero-inner { display: flex; gap: 20px; padding: 0 24px; margin-top: -42px; align-items: flex-start; flex-wrap: wrap; }
  .big-av { box-shadow: 0 0 0 5px #fff, var(--shadow); font-size: 30px !important; }
  .id { flex: 1; min-width: 260px; padding-top: 54px; }
  .id h1 { font-size: 25px; }
  .meta { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-top: 6px; font-size: 13.5px; }
  .hero-actions { display: flex; gap: 8px; padding-top: 58px; }
  .quick { display: grid; grid-template-columns: repeat(5, 1fr); margin-top: 20px; border-top: 1px solid var(--line); }
  .quick > div { padding: 14px 24px; border-right: 1px solid var(--line); }
  .quick > div:last-child { border-right: 0; }
  @media (max-width: 760px) { .quick { grid-template-columns: repeat(2, 1fr); } }
  .qv { font-size: 20px; font-weight: 750; letter-spacing: -.02em; }
  .qv.red { color: var(--red); }
  .of { font-size: 13px; color: var(--ink-3); font-weight: 600; }
  .ql { font-size: 12px; color: var(--ink-3); font-weight: 600; }
  .tab-body { margin-top: 18px; }
  .guardian { display: flex; gap: 12px; padding: 12px; border: 1px solid var(--line); border-radius: 12px; }
  .timeline { padding: 18px 22px; }
  .tl-item { display: flex; gap: 16px; }
  .tl-rail { display: flex; flex-direction: column; align-items: center; width: 52px; flex: none; }
  .tl-dot { width: 52px; height: 30px; border-radius: 99px; background: var(--brand-soft); color: var(--brand); display: grid; place-items: center; font-weight: 750; font-size: 12px; }
  .tl-dot.cur { background: var(--brand); color: #fff; box-shadow: 0 0 0 4px rgba(18,115,86,.15); }
  .tl-dot.grad { background: var(--gold-soft); color: #8a6510; }
  .tl-line { width: 2px; flex: 1; background: var(--line-2); min-height: 18px; }
  .tl-card { flex: 1; padding: 4px 0 20px; }
  .future .tl-dot { background: #f1f2ef; color: var(--ink-3); }
  .chart { width: 100%; height: auto; max-height: 220px; display: block; }
  .ax { font-size: 10px; fill: #8a948e; font-family: var(--font); }
  .summary { display: flex; gap: 24px; padding: 16px 20px; border-top: 1px solid var(--line); background: var(--surface-2); border-radius: 0 0 var(--radius) var(--radius); flex-wrap: wrap; }
  .summary > div { flex: 1; min-width: 120px; }
  .grades { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; }
  .g { display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px dashed var(--line); font-size: 13.5px; }
  .case { padding: 18px 20px; margin-bottom: 12px; }
  .resolution { margin-top: 12px; padding: 10px 12px; background: var(--green-soft); color: var(--green); border-radius: 10px; display: flex; gap: 8px; align-items: center; }
  .sens-note { display: flex; gap: 7px; align-items: center; color: var(--ink-3); margin-bottom: 12px; }
  .docs { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 14px; }
  .doc { border: 1px solid var(--line); border-radius: 14px; background: #fff; padding: 10px; cursor: pointer; text-align: left; transition: all .15s; }
  .doc:hover { border-color: #9fcab8; transform: translateY(-2px); box-shadow: var(--shadow); }
  .thumb { height: 150px; border-radius: 8px; background: #fbf8f0; border: 1px solid #ece4cf; position: relative; padding: 18px 16px; }
  .lines { display: flex; flex-direction: column; gap: 9px; }
  .lines i { display: block; height: 5px; background: #ddd4bd; border-radius: 3px; }
  .lines i:nth-child(1) { width: 60%; margin: 0 auto 6px; height: 7px; background: #cbbf9f; }
  .lines i:nth-child(3) { width: 80%; } .lines i:nth-child(5) { width: 55%; }
  .pages { position: absolute; right: 8px; bottom: 8px; font-size: 10.5px; font-weight: 700; background: rgba(0,0,0,.55); color: #fff; padding: 2px 6px; border-radius: 6px; }
  .dt { padding: 10px 2px 2px; }
  .thread { padding: 8px 20px; display: flex; flex-direction: column; }
  .msg { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); }
  .msg:last-child { border-bottom: 0; }
  .composer { display: flex; gap: 8px; padding: 14px 20px; border-top: 1px solid var(--line); background: var(--surface-2); border-radius: 0 0 var(--radius) var(--radius); align-items: center; }
  `,
})
export class StudentProfile {
  readonly id = input.required<string>();
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(Toast);
  protected session = inject(SessionService);
  protected dir = inject(Directory);
  protected tabs = TABS;
  protected rec = signal<StudentRecord | null>(null);
  protected error = signal<string | null>(null);
  protected tab = signal<Tab>((this.route.snapshot.queryParamMap.get('tab') as Tab) ?? 'overview');
  protected incidentOpen = signal(false);
  protected preview = signal<SchoolDoc | null>(null);
  protected channels = signal<ChannelSummary[]>([]);
  protected selSession = signal('');
  protected selTerm = signal(3);
  protected draft = '';
  protected postChannel = '';
  protected cTopic = '';
  protected cSummary = '';
  private logged = new Set<string>();

  protected currentSection = computed(() => TABS.find((t) => t.id === this.tab())!.section);
  protected currentLabel = computed(() => TABS.find((t) => t.id === this.tab())!.label);
  protected roleLabel = computed(() => this.session.role()?.label ?? '');
  protected whoCan = computed(() => WHO_CAN[this.currentSection()] ?? 'authorised staff');
  protected heroBg = computed(() => {
    const h = this.rec()?.student.photoHue ?? 150;
    return `linear-gradient(120deg, #0b4535 0%, #127356 55%, hsl(${h} 45% 45%) 130%)`;
  });
  protected age = computed(() => {
    const dob = this.rec()?.student.dob;
    return dob ? Math.floor((Date.now() - new Date(dob).getTime()) / 3.156e10) : '';
  });
  protected openCases = computed(() => this.rec()?.discipline?.filter((c) => c.status !== 'closed').length ?? 0);
  protected latestAvg = computed(() => {
    const t = this.rec()?.terms;
    return t && t.length ? t[t.length - 1].average : null;
  });
  protected sessions = computed(() => [...new Set((this.rec()?.results ?? []).map((r) => r.session))].reverse());
  protected termRows = computed(() => (this.rec()?.results ?? []).filter((r) => r.session === this.selSession() && r.term === this.selTerm()));
  protected termSummary = computed(() => this.rec()?.terms?.find((t) => t.session === this.selSession() && t.term === this.selTerm()));
  protected futureYears = computed(() => {
    const n = this.rec()?.history?.length ?? 0;
    return ['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'].slice(n);
  });
  protected chart = computed(() => {
    const t = this.rec()?.terms ?? [];
    const w = 685, x0 = 30;
    const step = t.length > 1 ? w / (t.length - 1) : 0;
    const points = t.map((x, i) => ({ x: x0 + i * step, y: this.yFor(x.average), v: x.average, label: `${x.level} T${x.term}` }));
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
    const area = points.length ? `${line} L${points[points.length - 1].x},160 L${points[0].x},160 Z` : '';
    const labels = t.map((x, i) => ({ x: x0 + i * step, label: x.term === 1 ? x.level : '' })).filter((l) => l.label);
    return { points, line, area, labels };
  });

  constructor() {
    effect(() => {
      this.id();
      this.load();
    });
    this.api.channels().subscribe((c) => {
      this.channels.set(c);
      this.postChannel = c.find((x) => x.id === 'ch-ss2')?.id ?? c[0]?.id ?? '';
    });
  }

  yFor(v: number) {
    return 160 - ((v - 30) / 65) * 150;
  }

  load() {
    this.api.student(this.id()).subscribe({
      next: (r) => {
        this.rec.set(r);
        if (!this.selSession()) this.selSession.set(this.sessions()[0] ?? '');
        this.logIfSensitive();
      },
      error: (e) => this.error.set(e?.error?.error ?? 'This student is outside your access.'),
    });
  }

  select(t: Tab) {
    this.tab.set(t);
    this.router.navigate([], { queryParams: { tab: t }, replaceUrl: true });
    this.logIfSensitive();
  }

  private logIfSensitive() {
    const r = this.rec();
    const sec = this.currentSection();
    if (r && SENSITIVE.includes(sec) && r.visible.includes(sec) && !this.logged.has(sec)) {
      this.logged.add(sec);
      this.api.logView(r.student.id, sec).subscribe();
    }
  }

  asItem(): StudentListItem {
    const s = this.rec()!.student;
    return { id: s.id, admissionNo: s.admissionNo, name: `${s.firstName} ${s.lastName}`, sex: s.sex, classId: s.classId, level: s.level, house: s.house, openCases: 0, photoHue: s.photoHue };
  }

  sanctionLabel(s: keyof typeof SANCTION_LABEL) {
    return SANCTION_LABEL[s];
  }
  gradeTone(g: string | null) {
    if (!g || g === 'Pending') return '';
    if (/^(A|A1|B2|B3)$/.test(g)) return 'green';
    if (/^(B|C|C4|C5|C6)$/.test(g)) return 'blue';
    if (/^(P|D|E|D7|E8)$/.test(g)) return 'amber';
    return 'red';
  }
  channelName(id: string) {
    return this.channels().find((c) => c.id === id)?.name ?? 'channel';
  }
  whoCanFor(s: string) {
    return WHO_CAN[s];
  }

  post() {
    const body = this.draft.trim();
    if (!body || !this.postChannel) return;
    this.api.send(this.postChannel, body, this.id()).subscribe({
      next: () => {
        this.draft = '';
        this.toast.show('Posted. It is linked to this student\'s file.');
        this.load();
      },
      error: (e) => this.toast.error(e),
    });
  }
  addNote() {
    this.api.addCounselling(this.id(), this.cTopic, this.cSummary).subscribe(() => {
      this.cTopic = '';
      this.cSummary = '';
      this.toast.show('Confidential note saved');
      this.load();
    });
  }
}
