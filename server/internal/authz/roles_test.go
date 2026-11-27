package authz

import (
	"testing"

	"github.com/sasmb/school-records/server/internal/domain"
)

func ptr(s string) *string { return &s }

func TestScopes(t *testing.T) {
	form := &domain.StaffUser{RoleID: "form_teacher", ClassIDs: []string{"SS2B"}}
	house := &domain.StaffUser{RoleID: "housemaster", House: "Blue"}
	ict := &domain.StaffUser{RoleID: "ict_admin"}
	inClass := &domain.Student{ClassID: ptr("SS2B"), House: "Red", Status: "active"}
	other := &domain.Student{ClassID: ptr("JSS1A"), House: "Blue", Status: "active"}

	if !CanSeeStudent(form, inClass) || CanSeeStudent(form, other) {
		t.Fatal("form teacher should see only their class")
	}
	if CanSeeStudent(house, inClass) || !CanSeeStudent(house, other) {
		t.Fatal("housemaster should see only their house")
	}
	if CanSeeStudent(ict, inClass) {
		t.Fatal("ICT admin must not see student data")
	}
}

func TestCounsellingIsCounsellorOnly(t *testing.T) {
	for id := range Roles {
		u := &domain.StaffUser{RoleID: id}
		if HasSection(u, "counselling") != (id == "counsellor") {
			t.Fatalf("role %s: counselling access is wrong", id)
		}
	}
}

func TestOnlyPrincipalApprovesSuspension(t *testing.T) {
	for id := range Roles {
		if Can(&domain.StaffUser{RoleID: id}, "discipline.approve_major") != (id == "principal") {
			t.Fatalf("role %s: approve_major is wrong", id)
		}
	}
}
