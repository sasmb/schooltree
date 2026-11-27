package httpapi

import (
	"encoding/json"
	"net/http"
	"regexp"
	"slices"
	"sort"
	"strings"

	"github.com/go-chi/chi/v5"

	"github.com/sasmb/school-records/server/internal/authz"
	"github.com/sasmb/school-records/server/internal/domain"
)

func (s *Server) moreRoutes(r chi.Router) {
	r.Get("/dashboard", s.dashboard)
	r.Get("/search", s.search)
	r.Post("/students/{id}/counselling", s.addCounselling)
	r.Get("/results/sheets/{id}", s.getSheet)
	r.Put("/results/sheets/{id}", s.saveSheet)
	r.Post("/results/sheets/{id}/approve", s.approveSheet)
	r.Post("/documents", s.uploadDocument)
	r.Post("/documents/{id}/file", s.fileDocument)
}

func (s *Server) sheetsFor(u *domain.StaffUser) []*domain.ScoreSheet {
	dept := map[string]string{}
	for _, sb := range s.db.Subjects {
		dept[sb.ID] = sb.Department
	}
	var out []*domain.ScoreSheet
	for i := range s.db.ScoreSheets {
		sh := &s.db.ScoreSheets[i]
		switch {
		case u.RoleID == "principal" || u.RoleID == "vp_academics" || u.RoleID == "exams_officer",
			u.RoleID == "hod" && dept[sh.SubjectID] == u.Department,
			(u.RoleID == "subject_teacher" || u.RoleID == "form_teacher") && sh.TeacherID == u.ID:
			out = append(out, sh)
		}
	}
	return out
}

func (s *Server) dashboard(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	s.db.RLock()
	defer s.db.RUnlock()
	studs := s.visibleStudents(u)
	cases := s.casesFor(u)
	active, open := 0, []domain.DisciplineCase{}
	levels := map[string]int{}
	for _, st := range studs {
		levels[st.Level]++
		if st.Status == "active" {
			active++
		}
	}
	for _, c := range cases {
		if c.Status != "closed" {
			open = append(open, c)
		}
	}
	filed, queue := 0, 0
	for _, d := range s.db.Documents {
		if d.Status == "filed" {
			filed++
		} else {
			queue++
		}
	}
	unread := 0
	for _, m := range s.db.Messages {
		if s.isMember(u, m.ChannelID) && !slices.Contains(m.ReadBy, u.ID) {
			unread++
		}
	}
	type task struct {
		Label string `json:"label"`
		Link  string `json:"link"`
		Count int    `json:"count"`
		Tone  string `json:"tone"`
	}
	tasks := []task{}
	count := func(f func(domain.DisciplineCase) bool) (n int) {
		for _, c := range open {
			if f(c) {
				n++
			}
		}
		return
	}
	if n := count(func(c domain.DisciplineCase) bool { return c.Status == "under_review" && c.Severity == "major" }); authz.Can(u, "discipline.approve_major") && n > 0 {
		tasks = append(tasks, task{"Major discipline cases awaiting your decision", "/discipline", n, "red"})
	}
	if n := count(func(c domain.DisciplineCase) bool { return c.Status == "reported" }); authz.Can(u, "discipline.review") && n > 0 {
		tasks = append(tasks, task{"New incidents to review", "/discipline", n, "amber"})
	}
	sub, draft := 0, 0
	for _, sh := range s.sheetsFor(u) {
		if sh.Status == "submitted" {
			sub++
		} else if sh.Status == "draft" {
			draft++
		}
	}
	if authz.Can(u, "results.approve") && sub > 0 {
		tasks = append(tasks, task{"Score sheets waiting for approval", "/results", sub, "blue"})
	}
	if authz.Can(u, "results.enter") && draft > 0 {
		tasks = append(tasks, task{"Score sheets still in draft", "/results", draft, "amber"})
	}
	if authz.Can(u, "documents.upload") && queue > 0 {
		tasks = append(tasks, task{"Scanned documents to match and file", "/documents", queue, "amber"})
	}
	if unread > 0 {
		tasks = append(tasks, task{"Unread staff messages", "/messages", unread, "green"})
	}
	pending := 0
	for _, t := range tasks {
		if t.Tone != "green" {
			pending += t.Count
		}
	}
	recent := cases
	if len(recent) > 5 {
		recent = recent[:5]
	}
	lc := []map[string]any{}
	for _, l := range []string{"JSS1", "JSS2", "JSS3", "SS1", "SS2", "SS3", "Alumni"} {
		lc = append(lc, map[string]any{"level": l, "count": levels[l]})
	}
	pct := int(float64(filed) / (float64(len(s.db.Students)) * 5.2) * 100)
	writeJSON(w, map[string]any{
		"studentsInScope": active, "openCases": len(open), "pendingApprovals": pending, "docsFiled": filed,
		"docsNeedingReview": queue, "digitizedPercent": min(pct, 100), "unreadMessages": unread, "recentCases": recent,
		"levelCounts": lc, "tasks": tasks,
	})
}

func (s *Server) search(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
	s.db.RLock()
	defer s.db.RUnlock()
	students, docs := []domain.StudentListItem{}, []domain.SchoolDoc{}
	if len(q) < 2 {
		writeJSON(w, map[string]any{"students": students, "documents": docs})
		return
	}
	visible := map[string]bool{}
	for _, st := range s.visibleStudents(u) {
		visible[st.ID] = true
		it := s.listItem(st)
		if len(students) < 6 && (strings.Contains(strings.ToLower(it.Name), q) || strings.Contains(strings.ToLower(it.AdmissionNo), q)) {
			students = append(students, it)
		}
	}
	if authz.HasSection(u, "documents") {
		for _, d := range s.db.Documents {
			if len(docs) < 5 && d.StudentID != nil && visible[*d.StudentID] && authz.DocAllowed(u, &d) && strings.Contains(strings.ToLower(d.OcrText+" "+d.Title), q) {
				docs = append(docs, d)
			}
		}
	}
	writeJSON(w, map[string]any{"students": students, "documents": docs})
}

func (s *Server) addCounselling(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	if !authz.Can(u, "counselling.write") {
		writeErr(w, http.StatusForbidden, "only counsellors can write counselling notes")
		return
	}
	var b struct{ Topic, Summary string }
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 32<<10)).Decode(&b); err != nil || b.Summary == "" {
		writeErr(w, http.StatusBadRequest, "topic and summary are required")
		return
	}
	s.db.Lock()
	defer s.db.Unlock()
	n := domain.CounsellingNote{ID: newID("cn"), StudentID: chi.URLParam(r, "id"), Date: now()[:10], CounsellorID: u.ID, Topic: b.Topic, Summary: b.Summary}
	s.db.Counselling = slices.Insert(s.db.Counselling, 0, n)
	writeJSON(w, n)
}

func (s *Server) findSheet(u *domain.StaffUser, id string) *domain.ScoreSheet {
	for _, sh := range s.sheetsFor(u) {
		if sh.ID == id {
			return sh
		}
	}
	return nil
}

func (s *Server) getSheet(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	s.db.RLock()
	defer s.db.RUnlock()
	sh := s.findSheet(u, chi.URLParam(r, "id"))
	if sh == nil {
		writeErr(w, http.StatusNotFound, "score sheet not found")
		return
	}
	students := []domain.StudentListItem{}
	for i := range s.db.Students {
		if c := s.db.Students[i].ClassID; c != nil && *c == sh.ClassID {
			students = append(students, s.listItem(&s.db.Students[i]))
		}
	}
	sort.Slice(students, func(i, j int) bool { return students[i].Name < students[j].Name })
	writeJSON(w, map[string]any{"sheet": sh, "students": students})
}

func clamp(v *int, max int) *int {
	if v == nil {
		return nil
	}
	x := min(max, *v)
	x = (x + abs(x)) / 2 // floor at 0
	return &x
}

func abs(x int) int {
	if x < 0 {
		return -x
	}
	return x
}

func (s *Server) saveSheet(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	var b struct {
		Scores map[string]domain.Score `json:"scores"`
		Submit bool                    `json:"submit"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 256<<10)).Decode(&b); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	s.db.Lock()
	defer s.db.Unlock()
	sh := s.findSheet(u, chi.URLParam(r, "id"))
	switch {
	case sh == nil:
		writeErr(w, http.StatusNotFound, "score sheet not found")
		return
	case !authz.Can(u, "results.enter") || sh.TeacherID != u.ID:
		writeErr(w, http.StatusForbidden, "only the subject teacher can edit this sheet")
		return
	case sh.Status == "approved":
		writeErr(w, http.StatusConflict, "this sheet is already approved")
		return
	}
	for sid, sc := range b.Scores {
		if _, ok := sh.Scores[sid]; ok {
			sh.Scores[sid] = domain.Score{CA1: clamp(sc.CA1, 20), CA2: clamp(sc.CA2, 20), Exam: clamp(sc.Exam, 60)}
		}
	}
	if b.Submit {
		sh.Status = "submitted"
	}
	writeJSON(w, sh)
}

func (s *Server) approveSheet(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	var b struct{ Reject bool }
	_ = json.NewDecoder(r.Body).Decode(&b)
	if !authz.Can(u, "results.approve") {
		writeErr(w, http.StatusForbidden, "you cannot approve score sheets")
		return
	}
	s.db.Lock()
	defer s.db.Unlock()
	sh := s.findSheet(u, chi.URLParam(r, "id"))
	if sh == nil {
		writeErr(w, http.StatusNotFound, "score sheet not found")
		return
	}
	if b.Reject {
		sh.Status = "draft"
	} else {
		sh.Status, sh.ApprovedBy = "approved", u.ID
	}
	writeJSON(w, sh)
}

var admissionRe = regexp.MustCompile(`FGCPH/\d{4}/\d{4}`)

// uploadDocument records a scan. In the full build the file goes to object storage and a River job
// runs OCRmyPDF; here the client sends the OCR text so the matching step can be shown.
func (s *Server) uploadDocument(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	if !authz.Can(u, "documents.upload") {
		writeErr(w, http.StatusForbidden, "not allowed")
		return
	}
	var b struct {
		FileName, OcrText, Type, BoxRef string
		SizeKb                          int
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 256<<10)).Decode(&b); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	s.db.Lock()
	defer s.db.Unlock()
	d := domain.SchoolDoc{ID: newID("doc"), Title: b.FileName, Type: b.Type, UploadedBy: u.ID, UploadedAt: now(), Pages: 1, SizeKb: b.SizeKb, BoxRef: b.BoxRef, Status: "needs_review", OcrText: b.OcrText}
	if m := admissionRe.FindString(b.OcrText); m != "" {
		for _, st := range s.db.Students {
			if st.AdmissionNo == m {
				d.SuggestedStudentID = st.ID
			}
		}
	}
	s.db.Documents = slices.Insert(s.db.Documents, 0, d)
	writeJSON(w, d)
}

func (s *Server) fileDocument(w http.ResponseWriter, r *http.Request) {
	u := user(r)
	if !authz.Can(u, "documents.upload") {
		writeErr(w, http.StatusForbidden, "not allowed")
		return
	}
	var b struct{ StudentID, Type string }
	_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&b)
	s.db.Lock()
	defer s.db.Unlock()
	st := s.db.StudentByID(b.StudentID)
	if st == nil {
		writeErr(w, http.StatusBadRequest, "choose a student")
		return
	}
	for i := range s.db.Documents {
		d := &s.db.Documents[i]
		if d.ID == chi.URLParam(r, "id") {
			id := st.ID
			d.StudentID, d.Status = &id, "filed"
			if b.Type != "" {
				d.Type = b.Type
			}
			d.Title = d.Type + ": " + st.FirstName + " " + st.LastName
			writeJSON(w, d)
			return
		}
	}
	writeErr(w, http.StatusNotFound, "document not found")
}
