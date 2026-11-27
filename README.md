# FGC Records

A staff-only system for a Nigerian Federal Government College: every student's file from JSS1 to graduation in one place, old paper files scanned and searchable, discipline and results history kept together, and staff messaging that follows the college's chain of command.

This is the **demo build**. It uses made-up students and staff (no real records) and test accounts instead of real sign-in, so it can be shown to anyone. It is structured so real sign-in and the PostgreSQL database can be added without rewriting the app.

## What the demo shows

- **Sign in as any role**: Principal, the three Vice Principals, Exams Officer, HOD, Guidance Counsellor, Form Teacher, Subject Teacher, Housemaster, Nurse, Records Clerk, and ICT Admin. Switch roles at any time from the top-right menu.
- **Role-based access**: a form teacher sees only their class, a housemaster only their house, the nurse only medical details, and the ICT admin no student data at all. Counselling notes are visible to counsellors only, not even the Principal.
- **Six-year student profile**: bio data, parents, class history from JSS1 to SS3, report cards for every term, BECE and WASSCE, discipline timeline, medical, counselling, scanned documents, and staff discussion about the student.
- **Discipline workflow**: report, review, sanction, close. Only the Principal can approve a suspension or expulsion.
- **Results**: teachers enter CA and exam scores, submit, and the HOD or VP Academics approves.
- **Digitizing paper files**: drop scans into the intake queue, the admission number is read from the page and matched to a student, and the clerk files it. Search finds words inside scanned files.
- **Staff messages**: channels for All Staff, Management, departments, class teachers, houses, and the Discipline Committee, plus direct messages. Messages can be linked to a student so the conversation stays on their file.
- **Audit log**: every opening of a student file, and every view of discipline, medical, or counselling records, is recorded for the Principal.
- **Reset demo data** from the sidebar to start fresh. Changes are kept in the browser between visits.

## Layout

```
web/      Angular 22 app (standalone components, signals)
          src/app/core/demo-backend  in-browser stand-in for the API (demo mode)
          src/app/core/seed          generator for the fake school data
server/   Go API (chi). Same routes as the demo backend. Serves the seed from memory for now.
db/       PostgreSQL schema with row-level security (the full build's database)
docs/     API reference
```

## Run it

**Demo only (no server needed)**

```bash
cd web
npm install
npm start          # http://localhost:4200
```

**Angular + Go API**

```bash
cd web && npm install && npm run seed:export && npx ng build --configuration api
cd ../server && DEMO_AUTH=true WEB_DIR=../web/dist/web/browser go run ./cmd/api   # http://localhost:8080
```

**Full stack with Docker (PostgreSQL + API + web)**

```bash
docker compose up --build   # http://localhost:8080
```

**Tests**

```bash
cd server && go test ./...
```

## Moving from demo to the full build

1. **Real sign-in**: add Zitadel (Google sign-in, two-step verification). Replace `authenticate` in `server/internal/httpapi/server.go` and `SessionService.signIn` in the web app. Set `DEMO_AUTH` off.
2. **Database**: add a Postgres store (pgx + sqlc) behind the same methods as `store.MemoryStore`, using `db/migrations`. The API sets `app.user_id` and `app.role` on each request so row-level security applies.
3. **Point the web app at the API**: build with `--configuration api` (it sets `demo: false`).
4. **Scanning pipeline**: OCRmyPDF in a River background job, files in SeaweedFS or S3 with signed links.
5. **Work channels**: WhatsApp Business and email notifications that carry a link, never student details.

The plan behind this build (roles, data model, NDPA requirements, and tech stack) is in the project's plan document.

## Data and privacy

All names, numbers, and records in this repository are generated. Before real data goes in, the school needs an NDPA impact assessment, NDPC registration, and a Data Protection Officer, as set out in the plan.
