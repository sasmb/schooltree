// Package store holds the data. MemoryStore serves the demo seed; a Postgres store using
// pgx + sqlc (schema in db/migrations) replaces it for the full build behind the same methods.
package store

import (
	"encoding/json"
	"sync"

	"github.com/sasmb/school-records/server/internal/domain"
	"github.com/sasmb/school-records/server/internal/seed"
)

type Data struct {
	School      domain.School                         `json:"school"`
	Staff       []domain.StaffUser                    `json:"staff"`
	Classes     []domain.SchoolClass                  `json:"classes"`
	Subjects    []domain.Subject                      `json:"subjects"`
	Students    []domain.Student                      `json:"students"`
	History     map[string][]domain.ClassHistoryEntry `json:"history"`
	Results     map[string][]domain.ResultRow         `json:"results"`
	Terms       map[string][]domain.TermSummary       `json:"terms"`
	Exams       map[string][]domain.ExternalExam      `json:"exams"`
	Cases       []domain.DisciplineCase               `json:"cases"`
	Counselling []domain.CounsellingNote              `json:"counselling"`
	Documents   []domain.SchoolDoc                    `json:"documents"`
	Channels    []domain.Channel                      `json:"channels"`
	Messages    []domain.Message                      `json:"messages"`
	Audit       []domain.AuditEntry                   `json:"audit"`
	ScoreSheets []domain.ScoreSheet                   `json:"scoreSheets"`
}

// MemoryStore keeps everything in memory. Callers take the lock around reads and writes.
type MemoryStore struct {
	sync.RWMutex
	Data
}

func NewMemoryStore() (*MemoryStore, error) {
	m := &MemoryStore{}
	return m, m.Reset()
}

func (m *MemoryStore) Reset() error {
	var d Data
	if err := json.Unmarshal(seed.JSON, &d); err != nil {
		return err
	}
	m.Data = d
	return nil
}

func (m *MemoryStore) StaffByID(id string) *domain.StaffUser {
	for i := range m.Staff {
		if m.Staff[i].ID == id {
			return &m.Staff[i]
		}
	}
	return nil
}

func (m *MemoryStore) StudentByID(id string) *domain.Student {
	for i := range m.Students {
		if m.Students[i].ID == id {
			return &m.Students[i]
		}
	}
	return nil
}
