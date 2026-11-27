// Package httpapi exposes the REST API described in docs/api.md.
package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"sort"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"github.com/sasmb/school-records/server/internal/authz"
	"github.com/sasmb/school-records/server/internal/domain"
	"github.com/sasmb/school-records/server/internal/store"
)

type ctxKey struct{}

type Server struct {
	db       *store.MemoryStore
	demoAuth bool
}

func New(db *store.MemoryStore, demoAuth bool) *Server {
	return &Server{db: db, demoAuth: demoAuth}
}

func (s *Server) Routes() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID, middleware.RealIP, middleware.Logger, middleware.Recoverer, middleware.Timeout(30*time.Second))
	r.Use(securityHeaders)

	r.Get("/healthz", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("ok")) })

	r.Route("/api", func(r chi.Router) {
		r.Get("/demo/users", s.demoUsers)
		r.Group(func(r chi.Router) {
			r.Use(s.authenticate)
			r.Get("/me", s.me)
			r.Get("/school", s.school)
			r.Get("/staff", s.staff)
			r.Get("/students", s.listStudents)
			r.Get("/students/{id}", s.getStudent)
			r.Post("/students/{id}/views", s.logView)
			r.Get("/discipline", s.listCases)
			r.Post("/discipline", s.createCase)
			r.Post("/discipline/{id}/actions", s.caseAction)
			r.Get("/channels", s.listChannels)
			r.Get("/channels/{id}/messages", s.listMessages)
			r.Post("/channels/{id}/messages", s.postMessage)
			r.Get("/documents", s.listDocuments)
			r.Get("/results/sheets", s.listSheets)
			r.Get("/audit", s.listAudit)
			r.Post("/demo/reset", s.resetDemo)
			s.moreRoutes(r)
		})
	})
	return r
}

// ---------------------------------------------------------------- middleware and helpers

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cache-Control", "no-store")
		next.ServeHTTP(w, r)
	})
}

// authenticate resolves the caller. In demo mode the X-Demo-User header names a seeded account.
// For production, replace this with Zitadel OIDC session validation; handlers do not change.
func (s *Server) authenticate(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !s.demoAuth {
			writeErr(w, http.StatusUnauthorized, "real sign-in is not configured yet")
			return
		}
		s.db.RLock()
		u := s.db.StaffByID(r.Header.Get("X-Demo-User"))
		s.db.RUnlock()
		if u == nil {
			writeErr(w, http.StatusUnauthorized, "not signed in")
			return
		}
		cp := *u
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, &cp)))
	})
}

func user(r *http.Request) *domain.StaffUser { return r.Context().Value(ctxKey{}).(*domain.StaffUser) }

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, code int, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
}

func now() string { return time.Now().UTC().Format("2006-01-02T15:04:05") }

func newID(prefix string) string { return fmt.Sprintf("%s-%d", prefix, time.Now().UnixNano()) }

func (s *Server) audit(u *domain.StaffUser, action, detail, studentID string) {
	s.db.Audit = slices.Insert(s.db.Audit, 0, domain.AuditEntry{ID: newID("a"), At: now(), UserID: u.ID, Action: action, Detail: detail, StudentID: studentID})
}

func (s *Server) listItem(st *domain.Student) domain.StudentListItem {
	open := 0
	for _, c := range s.db.Cases {
		if c.StudentID == st.ID && c.Status != "closed" {
			open++
		}
	}
	return domain.StudentListItem{
		ID: st.ID, AdmissionNo: st.AdmissionNo, Name: fmt.Sprintf("%s, %s %s", st.LastName, st.FirstName, st.MiddleName),
		Sex: st.Sex, ClassID: st.ClassID, Level: st.Level, House: st.House, Stream: st.Stream, OpenCases: open,
		PhotoHue: st.PhotoHue, GraduatedYear: st.GraduatedYear,
	}
}

func (s *Server) visibleStudents(u *domain.StaffUser) []*domain.Student {
	var out []*domain.Student
	for i := range s.db.Students {
		if authz.CanSeeStudent(u, &s.db.Students[i]) {
			out = append(out, &s.db.Students[i])
		}
	}
	return out
}

// ---------------------------------------------------------------- handlers

func (s *Server) demoUsers(w http.ResponseWriter, _ *http.Request) {
	if !s.demoAuth {
		writeErr(w, http.StatusNotFound, "demo accounts are disabled")
		return
	}
	s.db.RLock()
	defer s.db.RUnlock()
	var out []domain.StaffUser
	for _, u := range s.db.Staff {
		if u.Demo {
			out = append(out, u)
		}
	}
	writeJSON(w, out)
}

func (s *Server) me(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	role := authz.Roles[u.RoleID]
	writeJSON(w, map[string]any{"user": u, "role": map[string]any{"label": role.Label, "scope": role.Scope, "sections": role.Sections, "permissions": role.Permissions}})
}

func (s *Server) school(w http.ResponseWriter, _ *http.Request) {
	s.db.RLock()
	defer s.db.RUnlock()
	sc := s.db.School
	writeJSON(w, map[string]any{
		"name": sc.Name, "short": sc.Short, "city": sc.City, "motto": sc.Motto, "currentSession": sc.CurrentSession,
		"currentTerm": sc.CurrentTerm, "classes": s.db.Classes, "subjects": s.db.Subjects,
	})
}

func (s *Server) staff(w http.ResponseWriter, _ *http.Request) {
	s.db.RLock()
	defer s.db.RUnlock()
	writeJSON(w, s.db.Staff)
}

func (s *Server) listStudents(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
	level, house, classID := r.URL.Query().Get("level"), r.URL.Query().Get("house"), r.URL.Query().Get("classId")
	openOnly := r.URL.Query().Get("openCase") == "1"
	s.db.RLock()
	defer s.db.RUnlock()
	out := []domain.StudentListItem{}
	for _, st := range s.visibleStudents(u) {
		it := s.listItem(st)
		cls := ""
		if it.ClassID != nil {
			cls = *it.ClassID
		}
		switch {
		case q != "" && !strings.Contains(strings.ToLower(it.Name), q) && !strings.Contains(strings.ToLower(it.AdmissionNo), q) && strings.ToLower(cls) != q,
			level != "" && it.Level != level,
			house != "" && it.House != house,
			classID != "" && cls != classID,
			openOnly && it.OpenCases == 0:
			continue
		}
		out = append(out, it)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	writeJSON(w, out)
}

func (s *Server) getStudent(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	id := chi.URLParam(r, "id")
	s.db.Lock()
	defer s.db.Unlock()
	st := s.db.StudentByID(id)
	if st == nil || !authz.CanSeeStudent(u, st) || !authz.HasSection(u, "bio") {
		writeErr(w, http.StatusNotFound, "student not found or outside your access")
		return
	}
	sections := authz.Roles[u.RoleID].Sections
	allSections := []string{"bio", "guardians", "history", "results", "exams", "discipline", "medical", "counselling", "documents", "discussion"}
	restricted := []string{}
	for _, x := range allSections {
		if !slices.Contains(sections, x) {
			restricted = append(restricted, x)
		}
	}
	cp := *st
	if !authz.HasSection(u, "guardians") {
		cp.Guardians = []domain.Guardian{}
	}
	if !authz.HasSection(u, "medical") {
		cp.Allergies, cp.MedicalNotes, cp.BloodGroup, cp.Genotype = []string{}, "", "", ""
	}
	rec := map[string]any{"student": cp, "visible": sections, "restricted": restricted}
	if authz.HasSection(u, "history") {
		rec["history"] = s.db.History[id]
	}
	if authz.HasSection(u, "results") {
		rec["results"], rec["terms"] = s.db.Results[id], s.db.Terms[id]
	}
	if authz.HasSection(u, "exams") {
		rec["exams"] = s.db.Exams[id]
	}
	if authz.HasSection(u, "discipline") {
		cases := []domain.DisciplineCase{}
		for _, c := range s.db.Cases {
			if c.StudentID == id {
				cases = append(cases, c)
			}
		}
		rec["discipline"] = cases
	}
	if authz.HasSection(u, "counselling") {
		notes := []domain.CounsellingNote{}
		for _, n := range s.db.Counselling {
			if n.StudentID == id {
				notes = append(notes, n)
			}
		}
		rec["counselling"] = notes
	}
	if authz.HasSection(u, "documents") {
		docs := []domain.SchoolDoc{}
		for _, d := range s.db.Documents {
			if d.StudentID != nil && *d.StudentID == id && authz.DocAllowed(u, &d) {
				docs = append(docs, d)
			}
		}
		rec["documents"] = docs
	}
	if authz.HasSection(u, "discussion") {
		msgs := []domain.Message{}
		for _, m := range s.db.Messages {
			if m.StudentID == id && s.isMember(u, m.ChannelID) {
				msgs = append(msgs, m)
			}
		}
		rec["discussion"] = msgs
	}
	s.audit(u, "Opened student record", fmt.Sprintf("%s %s (%s)", st.FirstName, st.LastName, st.AdmissionNo), st.ID)
	writeJSON(w, rec)
}

func (s *Server) logView(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	var body struct{ Section string }
	_ = json.NewDecoder(r.Body).Decode(&body)
	labels := map[string]string{"discipline": "Viewed discipline record", "medical": "Viewed medical record", "counselling": "Viewed counselling notes"}
	s.db.Lock()
	defer s.db.Unlock()
	st := s.db.StudentByID(chi.URLParam(r, "id"))
	if st == nil || !authz.CanSeeStudent(u, st) {
		writeErr(w, http.StatusNotFound, "not found")
		return
	}
	if l, ok := labels[body.Section]; ok && authz.HasSection(u, body.Section) {
		s.audit(u, l, fmt.Sprintf("%s %s (%s)", st.FirstName, st.LastName, st.AdmissionNo), st.ID)
	}
	writeJSON(w, map[string]bool{"ok": true})
}

func (s *Server) casesFor(u *domain.StaffUser) []domain.DisciplineCase {
	out := []domain.DisciplineCase{}
	for _, c := range s.db.Cases {
		st := s.db.StudentByID(c.StudentID)
		if st == nil {
			continue
		}
		if authz.HasSection(u, "discipline") && authz.CanSeeStudent(u, st) {
			out = append(out, c)
		} else if !authz.HasSection(u, "discipline") && authz.Can(u, "discipline.log") && c.ReportedBy == u.ID {
			out = append(out, c)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Date > out[j].Date })
	return out
}

func (s *Server) listCases(w http.ResponseWriter, r *http.Request) {
	s.db.RLock()
	defer s.db.RUnlock()
	type withStudent struct {
		domain.DisciplineCase
		Student domain.StudentListItem `json:"student"`
	}
	out := []withStudent{}
	for _, c := range s.casesFor(user(r)) {
		out = append(out, withStudent{c, s.listItem(s.db.StudentByID(c.StudentID))})
	}
	writeJSON(w, out)
}

func (s *Server) createCase(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	if !authz.Can(u, "discipline.log") {
		writeErr(w, http.StatusForbidden, "you cannot log incidents")
		return
	}
	var b domain.DisciplineCase
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10)).Decode(&b); err != nil || strings.TrimSpace(b.Title) == "" {
		writeErr(w, http.StatusBadRequest, "title, studentId, and description are required")
		return
	}
	s.db.Lock()
	defer s.db.Unlock()
	st := s.db.StudentByID(b.StudentID)
	if st == nil || !authz.CanSeeStudent(u, st) {
		writeErr(w, http.StatusNotFound, "student not found")
		return
	}
	if !slices.Contains([]string{"minor", "moderate", "major"}, b.Severity) {
		b.Severity = "minor"
	}
	c := domain.DisciplineCase{
		ID: newID("dc"), StudentID: st.ID, Date: b.Date, Title: b.Title, Description: b.Description, Category: b.Category,
		Severity: b.Severity, ReportedBy: u.ID, Witnesses: b.Witnesses, Status: "reported",
		History: []domain.HistoryEvent{{At: now(), By: u.ID, Action: "Reported the incident"}},
	}
	if c.Date == "" {
		c.Date = now()[:10]
	}
	s.db.Cases = slices.Insert(s.db.Cases, 0, c)
	writeJSON(w, c)
}

func (s *Server) caseAction(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	var b struct{ Action, Sanction, Note string }
	_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&b)
	if !authz.Can(u, "discipline.review") {
		writeErr(w, http.StatusForbidden, "only the VP Special Duties or Principal can act on cases")
		return
	}
	if (b.Sanction == "suspension" || b.Sanction == "expulsion") && !authz.Can(u, "discipline.approve_major") {
		writeErr(w, http.StatusForbidden, "suspensions and expulsions need the Principal's approval")
		return
	}
	s.db.Lock()
	defer s.db.Unlock()
	for i := range s.db.Cases {
		c := &s.db.Cases[i]
		if c.ID != chi.URLParam(r, "id") {
			continue
		}
		switch b.Action {
		case "review":
			c.Status, c.ParentNotified = "under_review", true
			c.History = append(c.History, domain.HistoryEvent{At: now(), By: u.ID, Action: "Opened review and notified parents"})
		case "sanction":
			c.Status, c.Sanction, c.ApprovedBy = "sanctioned", b.Sanction, u.ID
			c.History = append(c.History, domain.HistoryEvent{At: now(), By: u.ID, Action: "Approved sanction: " + strings.ReplaceAll(b.Sanction, "_", " ")})
		case "close":
			c.Status, c.Resolution = "closed", b.Note
			c.History = append(c.History, domain.HistoryEvent{At: now(), By: u.ID, Action: "Closed the case"})
		default:
			writeErr(w, http.StatusBadRequest, "unknown action")
			return
		}
		writeJSON(w, c)
		return
	}
	writeErr(w, http.StatusNotFound, "case not found")
}

func (s *Server) isMember(u *domain.StaffUser, channelID string) bool {
	for _, c := range s.db.Channels {
		if c.ID == channelID {
			return slices.Contains(c.Members, u.ID)
		}
	}
	return false
}

func (s *Server) listChannels(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	s.db.RLock()
	defer s.db.RUnlock()
	type summary struct {
		domain.Channel
		Unread int             `json:"unread"`
		Last   *domain.Message `json:"last,omitempty"`
	}
	out := []summary{}
	for _, c := range s.db.Channels {
		if !slices.Contains(c.Members, u.ID) {
			continue
		}
		sm := summary{Channel: c}
		for i, m := range s.db.Messages {
			if m.ChannelID == c.ID {
				sm.Last = &s.db.Messages[i]
				if !slices.Contains(m.ReadBy, u.ID) {
					sm.Unread++
				}
			}
		}
		if c.Kind == "dm" {
			for _, m := range c.Members {
				if m != u.ID {
					if p := s.db.StaffByID(m); p != nil {
						sm.Name = p.Name
					}
				}
			}
		}
		out = append(out, sm)
	}
	writeJSON(w, out)
}

func (s *Server) listMessages(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	id := chi.URLParam(r, "id")
	s.db.Lock()
	defer s.db.Unlock()
	if !s.isMember(u, id) {
		writeErr(w, http.StatusNotFound, "channel not found")
		return
	}
	type withStudent struct {
		domain.Message
		Student *domain.StudentListItem `json:"student"`
	}
	out := []withStudent{}
	for i := range s.db.Messages {
		m := &s.db.Messages[i]
		if m.ChannelID != id {
			continue
		}
		if !slices.Contains(m.ReadBy, u.ID) {
			m.ReadBy = append(m.ReadBy, u.ID)
		}
		ws := withStudent{Message: *m}
		if st := s.db.StudentByID(m.StudentID); st != nil && authz.CanSeeStudent(u, st) {
			li := s.listItem(st)
			ws.Student = &li
		}
		out = append(out, ws)
	}
	writeJSON(w, out)
}

func (s *Server) postMessage(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	id := chi.URLParam(r, "id")
	var b struct{ Body, StudentID string }
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&b); err != nil || strings.TrimSpace(b.Body) == "" {
		writeErr(w, http.StatusBadRequest, "message body is required")
		return
	}
	s.db.Lock()
	defer s.db.Unlock()
	if !s.isMember(u, id) {
		writeErr(w, http.StatusNotFound, "channel not found")
		return
	}
	m := domain.Message{ID: newID("m"), ChannelID: id, AuthorID: u.ID, At: now(), Body: b.Body, StudentID: b.StudentID, ReadBy: []string{u.ID}}
	s.db.Messages = append(s.db.Messages, m)
	writeJSON(w, m)
}

func (s *Server) listDocuments(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	if !authz.HasSection(u, "documents") {
		writeErr(w, http.StatusForbidden, "not allowed")
		return
	}
	q := strings.ToLower(r.URL.Query().Get("q"))
	status := r.URL.Query().Get("status")
	s.db.RLock()
	defer s.db.RUnlock()
	type withStudent struct {
		domain.SchoolDoc
		Student *domain.StudentListItem `json:"student"`
	}
	out := []withStudent{}
	for _, d := range s.db.Documents {
		if d.StudentID != nil {
			st := s.db.StudentByID(*d.StudentID)
			if st == nil || !authz.CanSeeStudent(u, st) || !authz.DocAllowed(u, &d) {
				continue
			}
		} else if !authz.Can(u, "documents.upload") {
			continue
		}
		if (status != "" && d.Status != status) || (q != "" && !strings.Contains(strings.ToLower(d.OcrText+" "+d.Title), q)) {
			continue
		}
		ws := withStudent{SchoolDoc: d}
		sid := d.SuggestedStudentID
		if d.StudentID != nil {
			sid = *d.StudentID
		}
		if st := s.db.StudentByID(sid); st != nil {
			li := s.listItem(st)
			ws.Student = &li
		}
		out = append(out, ws)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].UploadedAt > out[j].UploadedAt })
	if len(out) > 200 {
		out = out[:200]
	}
	writeJSON(w, out)
}

func (s *Server) listSheets(w http.ResponseWriter, r *http.Request) {
	s.db.RLock()
	defer s.db.RUnlock()
	out := []map[string]any{}
	for _, sh := range s.sheetsFor(user(r)) {
		filled := 0
		for _, sc := range sh.Scores {
			if sc.CA1 != nil && sc.CA2 != nil {
				filled++
			}
		}
		out = append(out, map[string]any{
			"id": sh.ID, "classId": sh.ClassID, "subjectId": sh.SubjectID, "session": sh.Session, "term": sh.Term,
			"teacherId": sh.TeacherID, "status": sh.Status, "approvedBy": sh.ApprovedBy, "studentCount": len(sh.Scores), "filled": filled,
		})
	}
	writeJSON(w, out)
}

func (s *Server) listAudit(w http.ResponseWriter, r *http.Request) {
	if !authz.Can(user(r), "audit.view") {
		writeErr(w, http.StatusForbidden, "only the Principal can view the audit log")
		return
	}
	s.db.RLock()
	defer s.db.RUnlock()
	type withStudent struct {
		domain.AuditEntry
		Student *domain.StudentListItem `json:"student"`
	}
	out := []withStudent{}
	for i, a := range s.db.Audit {
		if i == 300 {
			break
		}
		ws := withStudent{AuditEntry: a}
		if st := s.db.StudentByID(a.StudentID); st != nil {
			li := s.listItem(st)
			ws.Student = &li
		}
		out = append(out, ws)
	}
	writeJSON(w, out)
}

func (s *Server) resetDemo(w http.ResponseWriter, _ *http.Request) {
	s.db.Lock()
	defer s.db.Unlock()
	if err := s.db.Reset(); err != nil {
		writeErr(w, http.StatusInternalServerError, "reset failed")
		return
	}
	writeJSON(w, map[string]bool{"ok": true})
}
