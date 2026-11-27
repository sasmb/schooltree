-- FGC Records: initial PostgreSQL schema.
-- The demo runs from in-memory seed data; this schema is what the full build moves onto.
-- Access rules are enforced twice: in the Go API (internal/authz) and here with Row-Level Security.
-- The API sets these per request:  SET LOCAL app.user_id = '...'; SET LOCAL app.role = '...';

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ---------------------------------------------------------------- reference data
CREATE TABLE academic_sessions (
  id          text PRIMARY KEY,             -- '2026/2027'
  starts_on   date NOT NULL,
  ends_on     date NOT NULL,
  is_current  boolean NOT NULL DEFAULT false
);

CREATE TABLE subjects (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  department  text NOT NULL
);

CREATE TABLE classes (
  id          text PRIMARY KEY,             -- 'SS2B'
  level       text NOT NULL CHECK (level IN ('JSS1','JSS2','JSS3','SS1','SS2','SS3')),
  arm         text NOT NULL,
  stream      text CHECK (stream IN ('Science','Arts','Commercial'))
);

-- ---------------------------------------------------------------- staff and roles
CREATE TABLE staff (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idp_subject  text UNIQUE,                 -- Zitadel user id once real sign-in is on
  full_name    text NOT NULL,
  title        text NOT NULL,
  email        text NOT NULL UNIQUE,
  phone        text,
  department   text,
  active       boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- One person can hold several roles, each scoped and tied to a session (posts change yearly).
CREATE TABLE staff_roles (
  id           bigserial PRIMARY KEY,
  staff_id     uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  role         text NOT NULL,               -- principal, vp_special, form_teacher, ...
  session_id   text NOT NULL REFERENCES academic_sessions(id),
  class_id     text REFERENCES classes(id), -- scope for form/subject teachers
  house        text,                        -- scope for housemasters
  subject_id   text REFERENCES subjects(id)
);
CREATE UNIQUE INDEX staff_roles_unique ON staff_roles (staff_id, role, session_id, class_id, house, subject_id) NULLS NOT DISTINCT;

-- ---------------------------------------------------------------- students
CREATE TABLE students (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admission_no     text NOT NULL UNIQUE,
  first_name       text NOT NULL,
  middle_name      text,
  last_name        text NOT NULL,
  sex              char(1) NOT NULL CHECK (sex IN ('M','F')),
  dob              date,
  state_of_origin  text,
  lga              text,
  religion_enc     bytea,                   -- sensitive: encrypted with pgp_sym_encrypt
  address          text,
  house            text NOT NULL,
  entry_year       int NOT NULL,
  stream           text,
  status           text NOT NULL DEFAULT 'active' CHECK (status IN ('active','graduated','withdrawn')),
  graduated_year   int,
  previous_school  text,
  entrance_score   int,
  created_at       timestamptz NOT NULL DEFAULT now(),
  search           tsvector GENERATED ALWAYS AS (to_tsvector('simple', first_name || ' ' || coalesce(middle_name,'') || ' ' || last_name || ' ' || admission_no)) STORED
);
CREATE INDEX students_search_idx ON students USING gin (search);

CREATE TABLE guardians (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id    uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  name          text NOT NULL,
  relationship  text NOT NULL,
  phone         text,
  email         text,
  occupation    text
);

-- Which class a student was in, per session. This is the six-year history.
CREATE TABLE enrolments (
  student_id   uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  session_id   text NOT NULL REFERENCES academic_sessions(id),
  class_id     text NOT NULL REFERENCES classes(id),
  PRIMARY KEY (student_id, session_id)
);

-- ---------------------------------------------------------------- results
CREATE TABLE score_sheets (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id     text NOT NULL REFERENCES classes(id),
  subject_id   text NOT NULL REFERENCES subjects(id),
  session_id   text NOT NULL REFERENCES academic_sessions(id),
  term         smallint NOT NULL CHECK (term BETWEEN 1 AND 3),
  teacher_id   uuid NOT NULL REFERENCES staff(id),
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','approved')),
  approved_by  uuid REFERENCES staff(id),
  approved_at  timestamptz,
  UNIQUE (class_id, subject_id, session_id, term)
);

CREATE TABLE scores (
  sheet_id     uuid NOT NULL REFERENCES score_sheets(id) ON DELETE CASCADE,
  student_id   uuid NOT NULL REFERENCES students(id),
  ca1          smallint CHECK (ca1 BETWEEN 0 AND 20),
  ca2          smallint CHECK (ca2 BETWEEN 0 AND 20),
  exam         smallint CHECK (exam BETWEEN 0 AND 60),
  total        smallint GENERATED ALWAYS AS (coalesce(ca1,0) + coalesce(ca2,0) + coalesce(exam,0)) STORED,
  PRIMARY KEY (sheet_id, student_id)
);

CREATE TABLE term_reports (
  student_id            uuid NOT NULL REFERENCES students(id),
  session_id            text NOT NULL REFERENCES academic_sessions(id),
  term                  smallint NOT NULL,
  average               numeric(5,2),
  position              int,
  class_size            int,
  form_teacher_remark   text,
  principal_remark      text,
  PRIMARY KEY (student_id, session_id, term)
);

CREATE TABLE external_exams (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  uuid NOT NULL REFERENCES students(id),
  exam_type   text NOT NULL CHECK (exam_type IN ('BECE','WASSCE','NECO SSCE')),
  body        text NOT NULL,
  year        int NOT NULL,
  exam_no     text,
  status      text NOT NULL,
  grades      jsonb NOT NULL DEFAULT '[]'
);

-- ---------------------------------------------------------------- discipline, welfare (sensitive)
CREATE TABLE discipline_cases (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id       uuid NOT NULL REFERENCES students(id),
  occurred_on      date NOT NULL,
  title            text NOT NULL,
  description_enc  bytea NOT NULL,          -- encrypted
  category         text NOT NULL,
  severity         text NOT NULL CHECK (severity IN ('minor','moderate','major')),
  reported_by      uuid NOT NULL REFERENCES staff(id),
  witnesses        text,
  status           text NOT NULL DEFAULT 'reported' CHECK (status IN ('reported','under_review','sanctioned','closed')),
  sanction         text CHECK (sanction IN ('warning','detention','manual_labour','suspension','expulsion')),
  approved_by      uuid REFERENCES staff(id),
  parent_notified  boolean NOT NULL DEFAULT false,
  resolution       text,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE discipline_events (
  id        bigserial PRIMARY KEY,
  case_id   uuid NOT NULL REFERENCES discipline_cases(id) ON DELETE CASCADE,
  at        timestamptz NOT NULL DEFAULT now(),
  by_staff  uuid NOT NULL REFERENCES staff(id),
  action    text NOT NULL
);

CREATE TABLE medical_records (
  student_id     uuid PRIMARY KEY REFERENCES students(id),
  blood_group    text,
  genotype       text,
  allergies_enc  bytea,
  notes_enc      bytea
);

CREATE TABLE counselling_notes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id     uuid NOT NULL REFERENCES students(id),
  counsellor_id  uuid NOT NULL REFERENCES staff(id),
  noted_on       date NOT NULL,
  topic          text NOT NULL,
  summary_enc    bytea NOT NULL           -- encrypted with a separate counselling key
);

-- ---------------------------------------------------------------- documents and OCR
CREATE TABLE documents (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id            uuid REFERENCES students(id),
  suggested_student_id  uuid REFERENCES students(id),
  doc_type              text NOT NULL,
  title                 text NOT NULL,
  object_key            text NOT NULL,     -- key in SeaweedFS/S3; served via short-lived signed URLs
  pages                 int,
  size_kb               int,
  box_ref               text,              -- where the paper original lives
  status                text NOT NULL DEFAULT 'needs_review' CHECK (status IN ('needs_review','filed')),
  ocr_text              text,
  ocr                   tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(ocr_text,''))) STORED,
  uploaded_by           uuid NOT NULL REFERENCES staff(id),
  uploaded_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX documents_ocr_idx ON documents USING gin (ocr);

-- ---------------------------------------------------------------- messaging
CREATE TABLE channels (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('channel','dm')),
  description  text
);
CREATE TABLE channel_members (
  channel_id  uuid NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  staff_id    uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  PRIMARY KEY (channel_id, staff_id)
);
CREATE TABLE messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id  uuid NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  author_id   uuid NOT NULL REFERENCES staff(id),
  student_id  uuid REFERENCES students(id),     -- student-linked thread
  body        text NOT NULL,
  sent_at     timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE message_reads (
  message_id  uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  staff_id    uuid NOT NULL REFERENCES staff(id),
  read_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, staff_id)
);

-- ---------------------------------------------------------------- audit (append-only)
CREATE TABLE audit_log (
  id          bigserial PRIMARY KEY,
  at          timestamptz NOT NULL DEFAULT now(),
  staff_id    uuid NOT NULL,
  action      text NOT NULL,
  student_id  uuid,
  detail      text
);
REVOKE UPDATE, DELETE ON audit_log FROM PUBLIC;

-- ---------------------------------------------------------------- row-level security
-- The app connects as role fgc_app (not the table owner), so these policies always apply.
DO $$ BEGIN CREATE ROLE fgc_app NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT USAGE ON SCHEMA public TO fgc_app;
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO fgc_app;
GRANT INSERT, SELECT ON audit_log TO fgc_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO fgc_app;

CREATE FUNCTION app_user() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;
CREATE FUNCTION app_role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('app.role', true) $$;

-- Can the current user see this student at all (scope check)?
-- SECURITY DEFINER so the lookups below are not themselves filtered by the students policy.
CREATE FUNCTION can_see_student(sid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN app_role() IN ('principal','vp_academics','vp_admin','vp_special','exams_officer','hod','counsellor','nurse','records_clerk') THEN true
    WHEN app_role() IN ('form_teacher','subject_teacher') THEN EXISTS (
      SELECT 1 FROM enrolments e JOIN academic_sessions s ON s.id = e.session_id AND s.is_current
      JOIN staff_roles r ON r.class_id = e.class_id AND r.session_id = e.session_id
      WHERE e.student_id = sid AND r.staff_id = app_user() AND r.role = app_role())
    WHEN app_role() = 'housemaster' THEN EXISTS (
      SELECT 1 FROM students st JOIN staff_roles r ON r.house = st.house
      WHERE st.id = sid AND st.status = 'active' AND r.staff_id = app_user() AND r.role = 'housemaster')
    ELSE false
  END
$$;

ALTER TABLE students ENABLE ROW LEVEL SECURITY;
CREATE POLICY students_scope ON students FOR SELECT TO fgc_app USING (can_see_student(id));

ALTER TABLE discipline_cases ENABLE ROW LEVEL SECURITY;
CREATE POLICY discipline_read ON discipline_cases FOR SELECT TO fgc_app USING (
  (app_role() IN ('principal','vp_special','counsellor','form_teacher','housemaster') AND can_see_student(student_id))
  OR reported_by = app_user());
CREATE POLICY discipline_write ON discipline_cases FOR INSERT TO fgc_app WITH CHECK (
  app_role() IN ('principal','vp_special','form_teacher','housemaster','subject_teacher') AND can_see_student(student_id));
CREATE POLICY discipline_update ON discipline_cases FOR UPDATE TO fgc_app USING (app_role() IN ('principal','vp_special'))
  WITH CHECK (sanction IS NULL OR sanction NOT IN ('suspension','expulsion') OR app_role() = 'principal');

ALTER TABLE medical_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY medical_read ON medical_records FOR SELECT TO fgc_app USING (
  app_role() IN ('principal','vp_special','form_teacher','housemaster','nurse') AND can_see_student(student_id));

ALTER TABLE counselling_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY counselling_only ON counselling_notes FOR ALL TO fgc_app USING (app_role() = 'counsellor') WITH CHECK (app_role() = 'counsellor');

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY documents_read ON documents FOR SELECT TO fgc_app USING (
  (student_id IS NULL AND app_role() IN ('records_clerk','vp_admin'))
  OR (student_id IS NOT NULL AND can_see_student(student_id)
      AND app_role() IN ('principal','vp_academics','vp_admin','vp_special','exams_officer','form_teacher','records_clerk')
      AND (doc_type <> 'Medical form' OR app_role() IN ('principal','vp_special','form_teacher','nurse'))
      AND (doc_type <> 'Discipline letter' OR app_role() IN ('principal','vp_special','form_teacher'))));

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY messages_members ON messages FOR ALL TO fgc_app USING (
  EXISTS (SELECT 1 FROM channel_members m WHERE m.channel_id = messages.channel_id AND m.staff_id = app_user()));

COMMIT;
