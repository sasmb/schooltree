// Package authz mirrors web/src/app/core/permissions.ts. The server is the source of truth;
// in production the same rules are also enforced by PostgreSQL Row-Level Security (db/migrations).
package authz

import (
	"slices"

	"github.com/sasmb/school-records/server/internal/domain"
)

type Role struct {
	Label       string
	Scope       string // all | class | house | none
	Sections    []string
	Permissions []string
}

var all = []string{"bio", "guardians", "history", "results", "exams", "discipline", "medical", "documents", "discussion"}

var Roles = map[string]Role{
	"principal":       {"Principal", "all", all, []string{"discipline.log", "discipline.review", "discipline.approve_major", "results.approve", "audit.view", "staff.view"}},
	"vp_academics":    {"VP Academics", "all", []string{"bio", "guardians", "history", "results", "exams", "documents", "discussion"}, []string{"results.approve", "staff.view"}},
	"vp_admin":        {"VP Administration", "all", []string{"bio", "guardians", "history", "documents", "discussion"}, []string{"documents.upload", "staff.view", "staff.manage"}},
	"vp_special":      {"VP Special Duties", "all", []string{"bio", "guardians", "history", "discipline", "medical", "documents", "discussion"}, []string{"discipline.log", "discipline.review", "staff.view"}},
	"exams_officer":   {"Examinations Officer", "all", []string{"bio", "history", "results", "exams", "documents"}, []string{"staff.view"}},
	"hod":             {"Head of Department", "all", []string{"bio", "history", "results", "exams"}, []string{"results.approve", "staff.view"}},
	"counsellor":      {"Guidance Counsellor", "all", []string{"bio", "guardians", "history", "results", "discipline", "counselling", "discussion"}, []string{"counselling.write", "staff.view"}},
	"form_teacher":    {"Form Teacher", "class", all, []string{"discipline.log", "results.enter", "staff.view"}},
	"housemaster":     {"Housemaster", "house", []string{"bio", "guardians", "history", "discipline", "medical", "discussion"}, []string{"discipline.log", "staff.view"}},
	"subject_teacher": {"Subject Teacher", "class", []string{"bio", "history", "results", "discussion"}, []string{"discipline.log", "results.enter", "staff.view"}},
	"nurse":           {"College Nurse", "all", []string{"bio", "guardians", "medical"}, []string{"medical.write", "staff.view"}},
	"records_clerk":   {"Records Clerk", "all", []string{"bio", "history", "documents"}, []string{"documents.upload"}},
	"ict_admin":       {"ICT Administrator", "none", nil, []string{"staff.view", "staff.manage"}},
}

func Can(u *domain.StaffUser, perm string) bool {
	return u != nil && slices.Contains(Roles[u.RoleID].Permissions, perm)
}

func HasSection(u *domain.StaffUser, section string) bool {
	return u != nil && slices.Contains(Roles[u.RoleID].Sections, section)
}

func CanSeeStudent(u *domain.StaffUser, s *domain.Student) bool {
	switch Roles[u.RoleID].Scope {
	case "all":
		return true
	case "class":
		return s.ClassID != nil && slices.Contains(u.ClassIDs, *s.ClassID)
	case "house":
		return s.House == u.House && s.Status == "active"
	default:
		return false
	}
}

// DocAllowed applies section rules to document types that belong to a sensitive section.
func DocAllowed(u *domain.StaffUser, d *domain.SchoolDoc) bool {
	switch d.Type {
	case "Medical form":
		return HasSection(u, "medical")
	case "Discipline letter":
		return HasSection(u, "discipline")
	}
	return true
}
