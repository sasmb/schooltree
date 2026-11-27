// Package domain holds the record types. JSON field names match web/src/app/core/models.ts.
package domain

type StaffUser struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	Title       string   `json:"title"`
	RoleID      string   `json:"roleId"`
	Department  string   `json:"department,omitempty"`
	ClassIDs    []string `json:"classIds,omitempty"`
	FormClassID string   `json:"formClassId,omitempty"`
	House       string   `json:"house,omitempty"`
	SubjectIDs  []string `json:"subjectIds,omitempty"`
	Email       string   `json:"email"`
	Phone       string   `json:"phone"`
	Demo        bool     `json:"demo,omitempty"`
	Blurb       string   `json:"blurb,omitempty"`
}

type SchoolClass struct {
	ID            string `json:"id"`
	Level         string `json:"level"`
	Arm           string `json:"arm"`
	FormTeacherID string `json:"formTeacherId,omitempty"`
	Stream        string `json:"stream,omitempty"`
}

type Subject struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	Department string `json:"department"`
}

type Guardian struct {
	Name         string `json:"name"`
	Relationship string `json:"relationship"`
	Phone        string `json:"phone"`
	Email        string `json:"email,omitempty"`
	Occupation   string `json:"occupation"`
}

type Student struct {
	ID             string     `json:"id"`
	AdmissionNo    string     `json:"admissionNo"`
	FirstName      string     `json:"firstName"`
	MiddleName     string     `json:"middleName"`
	LastName       string     `json:"lastName"`
	Sex            string     `json:"sex"`
	DOB            string     `json:"dob"`
	StateOfOrigin  string     `json:"stateOfOrigin"`
	LGA            string     `json:"lga"`
	Religion       string     `json:"religion"`
	Address        string     `json:"address"`
	House          string     `json:"house"`
	ClassID        *string    `json:"classId"`
	Level          string     `json:"level"`
	EntryYear      int        `json:"entryYear"`
	Stream         string     `json:"stream,omitempty"`
	Status         string     `json:"status"`
	GraduatedYear  int        `json:"graduatedYear,omitempty"`
	Guardians      []Guardian `json:"guardians"`
	PreviousSchool string     `json:"previousSchool"`
	EntranceScore  int        `json:"entranceScore"`
	Posts          []string   `json:"posts"`
	Clubs          []string   `json:"clubs"`
	BloodGroup     string     `json:"bloodGroup"`
	Genotype       string     `json:"genotype"`
	Allergies      []string   `json:"allergies"`
	MedicalNotes   string     `json:"medicalNotes"`
	PhotoHue       int        `json:"photoHue"`
}

type StudentListItem struct {
	ID            string  `json:"id"`
	AdmissionNo   string  `json:"admissionNo"`
	Name          string  `json:"name"`
	Sex           string  `json:"sex"`
	ClassID       *string `json:"classId"`
	Level         string  `json:"level"`
	House         string  `json:"house"`
	Stream        string  `json:"stream,omitempty"`
	OpenCases     int     `json:"openCases"`
	PhotoHue      int     `json:"photoHue"`
	GraduatedYear int     `json:"graduatedYear,omitempty"`
}

type HistoryEvent struct {
	At     string `json:"at"`
	By     string `json:"by"`
	Action string `json:"action"`
}

type DisciplineCase struct {
	ID             string         `json:"id"`
	StudentID      string         `json:"studentId"`
	Date           string         `json:"date"`
	Title          string         `json:"title"`
	Description    string         `json:"description"`
	Category       string         `json:"category"`
	Severity       string         `json:"severity"`
	ReportedBy     string         `json:"reportedBy"`
	Witnesses      string         `json:"witnesses"`
	Status         string         `json:"status"`
	Sanction       string         `json:"sanction,omitempty"`
	ApprovedBy     string         `json:"approvedBy,omitempty"`
	ParentNotified bool           `json:"parentNotified"`
	Resolution     string         `json:"resolution,omitempty"`
	History        []HistoryEvent `json:"history"`
}

type CounsellingNote struct {
	ID           string `json:"id"`
	StudentID    string `json:"studentId"`
	Date         string `json:"date"`
	CounsellorID string `json:"counsellorId"`
	Topic        string `json:"topic"`
	Summary      string `json:"summary"`
}

type SchoolDoc struct {
	ID                 string  `json:"id"`
	StudentID          *string `json:"studentId"`
	Title              string  `json:"title"`
	Type               string  `json:"type"`
	UploadedBy         string  `json:"uploadedBy"`
	UploadedAt         string  `json:"uploadedAt"`
	Pages              int     `json:"pages"`
	SizeKb             int     `json:"sizeKb"`
	BoxRef             string  `json:"boxRef"`
	Status             string  `json:"status"`
	OcrText            string  `json:"ocrText"`
	SuggestedStudentID string  `json:"suggestedStudentId,omitempty"`
}

type Channel struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	Kind        string   `json:"kind"`
	Description string   `json:"description"`
	Members     []string `json:"members"`
	Icon        string   `json:"icon"`
}

type Message struct {
	ID        string   `json:"id"`
	ChannelID string   `json:"channelId"`
	AuthorID  string   `json:"authorId"`
	At        string   `json:"at"`
	Body      string   `json:"body"`
	StudentID string   `json:"studentId,omitempty"`
	ReadBy    []string `json:"readBy"`
}

type AuditEntry struct {
	ID        string `json:"id"`
	At        string `json:"at"`
	UserID    string `json:"userId"`
	Action    string `json:"action"`
	StudentID string `json:"studentId,omitempty"`
	Detail    string `json:"detail"`
}

type Score struct {
	CA1  *int `json:"ca1"`
	CA2  *int `json:"ca2"`
	Exam *int `json:"exam"`
}

type ScoreSheet struct {
	ID         string           `json:"id"`
	ClassID    string           `json:"classId"`
	SubjectID  string           `json:"subjectId"`
	Session    string           `json:"session"`
	Term       int              `json:"term"`
	TeacherID  string           `json:"teacherId"`
	Status     string           `json:"status"`
	ApprovedBy string           `json:"approvedBy,omitempty"`
	Scores     map[string]Score `json:"scores"`
}

// Records that are only ever passed through as stored (history rows, results, exams).
type (
	ClassHistoryEntry = map[string]any
	ResultRow         = map[string]any
	TermSummary       = map[string]any
	ExternalExam      = map[string]any
)

type School struct {
	Name           string `json:"name"`
	Short          string `json:"short"`
	City           string `json:"city"`
	Motto          string `json:"motto"`
	CurrentSession string `json:"currentSession"`
	CurrentTerm    int    `json:"currentTerm"`
	CurrentYear    int    `json:"currentYear"`
}
