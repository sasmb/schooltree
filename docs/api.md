# API

All routes are under `/api`. Every route except `/api/demo/users` needs a signed-in staff member.
In demo mode that is the `X-Demo-User: <staff id>` header. With real sign-in it becomes a session cookie from Zitadel; the routes stay the same.

The in-browser demo backend (`web/src/app/core/demo-backend/demo-backend.ts`) and the Go server (`server/internal/httpapi`) answer the same routes with the same JSON.

| Method | Path | Who | What |
| --- | --- | --- | --- |
| GET | `/demo/users` | anyone (demo only) | Test accounts for the sign-in screen |
| GET | `/me` | signed in | Current user and role |
| GET | `/school` | signed in | Session, term, classes, subjects |
| GET | `/staff` | signed in | Staff directory |
| GET | `/dashboard` | signed in | Counts and tasks for the current role |
| GET | `/search?q=` | signed in | Students by name or admission number, and text inside scanned files |
| GET | `/students?q=&level=&classId=&house=&openCase=1` | scope | Students the caller can see |
| GET | `/students/:id` | scope | Full record. Sections the role can't see are left out and listed in `restricted`. Logged. |
| POST | `/students/:id/views` | scope | Log a view of a sensitive section (discipline, medical, counselling) |
| POST | `/students/:id/counselling` | counsellor | Add a confidential note |
| GET | `/discipline` | discipline section or reporter | Cases in scope |
| POST | `/discipline` | `discipline.log` | Report an incident |
| POST | `/discipline/:id/actions` | `discipline.review` | `review`, `sanction`, or `close`. Suspension and expulsion need the Principal. |
| GET | `/results/sheets` | teachers, HODs, VP Academics, Exams Officer | Score sheets for the current term |
| GET | `/results/sheets/:id` | same | One sheet with its students |
| PUT | `/results/sheets/:id` | the sheet's teacher | Save scores; `submit: true` sends it for approval |
| POST | `/results/sheets/:id/approve` | `results.approve` | Approve, or `reject: true` to send back |
| GET | `/documents?q=&status=` | documents section | Filed documents and the intake queue |
| POST | `/documents` | `documents.upload` | Register a scan (OCR text is matched to an admission number) |
| POST | `/documents/:id/file` | `documents.upload` | File a scan on a student's record |
| GET | `/channels` | signed in | Channels and direct messages the caller belongs to |
| GET | `/channels/:id/messages` | member | Messages (marks them read) |
| POST | `/channels/:id/messages` | member | Send; `studentId` links the message to a student's file |
| GET | `/audit` | Principal | Audit log |
| POST | `/demo/reset` | signed in (demo only) | Restore the sample data |
