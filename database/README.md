# Campus Locate database (Supabase / PostgreSQL)

Test database with dummy data. When the school's database is approved, the `users` table is the main thing to replace or sync; every other table only points at it by `users.id`.

## Set up Supabase

1. Create a project at <https://supabase.com> (free tier is fine).
2. **SQL Editor** → New query → paste `supabase/01_schema.sql` → Run.
3. New query → paste `supabase/02_seed.sql` → Run.
   (`01_schema.sql` drops and recreates the Campus Locate tables, so you can re-run both files any time to reset the test data.)
4. **Project Settings → API**: copy the **Project URL** and the **service_role** key.
5. Create `apps/backend/.env` (copy `.env.example`) and fill in:
   ```
   SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=...the service_role key...
   JWT_SECRET=...any long random string...
   ```
6. `npm install` (project root), then `npm run dev`.

The `service_role` key bypasses Row Level Security. Keep it only in `apps/backend/.env`, never in a frontend, never in git. All tables have RLS turned on with no policies, so the public `anon` key can't read anything.

## Test accounts (dummy)

| Who | Login ID | Password |
|---|---|---|
| 25 students | `25-0001-001` (Dela Cruz, Juan A.), `24-0184-220`, `23-0412-099`, ... or their school email, e.g. `juan.delacruz@cit.edu` | `student123` |
| 5 admins | `admin@cit.edu`, `registrar.admin@cit.edu`, `osa.admin@cit.edu`, `guidance.admin@cit.edu`, `cashier.admin@cit.edu` | `admin123` |

Run `select login_id, name, role from users order by id;` to see all of them.

## Tables

| Table | What it holds |
|---|---|
| `users` | Students, faculty and admins (bcrypt password hashes) |
| `lost_found_tickets`, `lost_found_history` | Lost & Found posts and their audit trail |
| `events`, `event_history` | Events (admin posts auto-approved, student posts `pending`) |
| `announcements`, `announcement_history` | Announcements |
| `consultation_offices`, `consultation_slots` | The 4 offices and the 8 hourly slots |
| `consultations`, `consultation_history` | Booking requests. A unique index allows only one confirmed booking per office/date/slot |
| `notifications`, `notification_reads` | Personal and broadcast notifications, with per-user read/dismissed state |
| `transaction_types`, `tellers`, `queue_tickets` | Teller queue: 6 tellers x 5 seats, tickets waiting / processing / served |

## Backend endpoints

Everything below exists under both `/api/v1/user/...` and `/api/v1/admin/...` unless noted.

| Area | Endpoints |
|---|---|
| Login | `POST /user/auth/login`, `POST /admin/auth/login` |
| Lost & Found | `GET/POST /lost-and-found`, `GET /:id`, admin: `PATCH /:id/approve`, `PATCH /:id/status`, `DELETE /:id` |
| Announcements | `GET /announcements`, admin: `POST`, `PUT /:id`, `DELETE /:id` |
| Events | user: `GET`, `POST` (submit for approval). admin: `GET`, `POST`, `PUT /:id`, `PATCH /:id/approve`, `PATCH /:id/reject`, `DELETE /:id` |
| Consultations | user: `GET /offices`, `GET /availability?officeId=&date=`, `GET /`, `POST /`, `PATCH /:id/cancel`. admin: `GET /`, `PATCH /:id/status`, `PATCH /:id/cancel` |
| Notifications | `GET /notifications`, `PATCH /:id/read`, `PATCH /read-all`, `DELETE /` |
| Teller queue | `GET /queue` (live board). user: `GET /mine`, `POST /tickets`, `DELETE /mine`. admin: `POST /tickets`, `POST /call-next`, `PATCH /tickets/:id/call`, `PATCH /tickets/:id/complete`, `PATCH /tickets/:id/cancel` |

The backend creates notifications itself: a student report or event submission alerts the admins, an approval alerts the author, a new announcement or event alerts all students, and consultation confirm/decline/cancel and "your turn at the teller" alert the student.

## Not switched to the database yet

- **Consultations pages** and the **notification bell** in both portals still use the browser's localStorage. The backend endpoints for them are ready and tested, but the pages have not been pointed at them yet.
- **Images** are stored as base64 text in the `image` columns. For production, move them to Supabase Storage and keep only the URL.
- The **teller queue board** already reads the database (and falls back to the built-in simulation if the API is unreachable). The queue only moves when staff call and complete tickets through the admin endpoints, so there is no admin screen for that yet.
