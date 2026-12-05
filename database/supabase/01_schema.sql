-- =====================================================================
-- Campus Locate — Supabase (PostgreSQL) schema
-- Run in: Supabase Dashboard > SQL Editor (paste, Run). Then run 02_seed.sql.
--
-- WARNING: the DROP statements below wipe the Campus Locate tables so this
-- script can be re-run while testing. Remove that block before using real data.
--
-- Security model: the Express backend is the only thing that talks to these
-- tables (it uses the service_role key). Row Level Security is ON for every
-- table with NO policies, so the public anon/authenticated keys can read nothing.
-- =====================================================================

create extension if not exists citext   with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------- reset (testing only) ----------
drop table if exists
  notification_reads, notifications,
  queue_tickets, tellers, transaction_types,
  consultation_history, consultations, consultation_slots, consultation_offices,
  announcement_history, announcements,
  event_history, events,
  lost_found_history, lost_found_tickets,
  users
cascade;
drop function if exists set_updated_at() cascade;

-- ---------- helpers ----------
create function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- =====================================================================
-- USERS  (students, faculty, admins)
-- Replace/sync this table with the school's records when the real database is approved.
-- =====================================================================
create table users (
  id            bigint generated always as identity primary key,
  login_id      extensions.citext not null unique,     -- student number (25-0001-001) or admin email
  email         extensions.citext unique,
  name          text   not null,                        -- "Last, First M."
  role          text   not null check (role in ('student','faculty','admin')),
  password_hash text   not null,                        -- bcrypt ($2a$) — compatible with bcryptjs
  program       text,                                   -- students: BSIT, BSCS, ...
  year_level    smallint check (year_level between 1 and 6),
  office        text,                                   -- admins: the office they work for
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index users_role_idx on users (role);
create trigger users_updated before update on users for each row execute function set_updated_at();

-- =====================================================================
-- LOST & FOUND
-- =====================================================================
create table lost_found_tickets (
  id              bigint generated always as identity primary key,
  first_name      text not null default '',
  last_name       text not null default '',
  name            text not null,                         -- display name "Last, First"
  status          text not null default 'Lost'    check (status in ('Lost','Found','Claimed','Resolved','Returned')),
  approval_status text not null default 'pending' check (approval_status in ('pending','approved','rejected')),
  last_found      text not null,                         -- where the item was last seen / found
  occurred_date   date not null,
  occurred_time   text not null check (occurred_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),  -- 'HH:MM'
  item            text not null,
  description     text not null,
  image           text,                                  -- base64 data URL for now; move to Supabase Storage later
  created_by      bigint references users(id) on delete set null,
  created_at      timestamptz not null default now(),
  approved_at     timestamptz,
  updated_at      timestamptz not null default now()
);
create index lf_approval_idx   on lost_found_tickets (approval_status, created_at desc);
create index lf_created_by_idx on lost_found_tickets (created_by);
create trigger lf_updated before update on lost_found_tickets for each row execute function set_updated_at();

create table lost_found_history (
  id         bigint generated always as identity primary key,
  ticket_id  bigint not null references lost_found_tickets(id) on delete cascade,
  action     text not null,
  actor_name text not null,
  created_at timestamptz not null default now()
);
create index lf_history_idx on lost_found_history (ticket_id, created_at);

-- =====================================================================
-- EVENTS  (admin posts are auto-approved, student posts wait for approval)
-- =====================================================================
create table events (
  id               bigint generated always as identity primary key,
  title            text not null,
  description      text not null,
  event_date       date not null,
  start_time       text not null check (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  venue            text not null default '',
  audience_type    text not null default 'everyone' check (audience_type in ('everyone','specific')),
  audience_targets text[] not null default '{}',
  image            text,
  event_type       text not null default 'Campus' check (event_type in ('Campus','Organizational','Academic','Sports','Cultural','Other')),
  organizer        text not null,
  approval_status  text not null default 'pending' check (approval_status in ('pending','approved','rejected')),
  created_by       bigint references users(id) on delete set null,
  created_by_name  text not null,
  created_by_role  text not null,
  reviewed_by      text,
  reviewed_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index events_date_idx     on events (event_date);
create index events_approval_idx on events (approval_status);
create index events_creator_idx  on events (created_by);
create trigger events_updated before update on events for each row execute function set_updated_at();

create table event_history (
  id         bigint generated always as identity primary key,
  event_id   bigint not null references events(id) on delete cascade,
  action     text not null,
  actor_name text not null,
  created_at timestamptz not null default now()
);
create index event_history_idx on event_history (event_id, created_at);

-- =====================================================================
-- ANNOUNCEMENTS  (admin authored, visible to every signed-in user)
-- =====================================================================
create table announcements (
  id               bigint generated always as identity primary key,
  title            text not null,
  description      text not null,
  post_date        date not null,
  post_time        text not null check (post_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  venue            text not null default '',
  audience_type    text not null default 'everyone' check (audience_type in ('everyone','specific')),
  audience_targets text[] not null default '{}',
  image            text,
  source           text not null,                         -- issuing office
  category         text not null default 'General' check (category in ('General','Sports')),
  created_by       bigint references users(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index announcements_created_idx on announcements (created_at desc);
create trigger announcements_updated before update on announcements for each row execute function set_updated_at();

create table announcement_history (
  id              bigint generated always as identity primary key,
  announcement_id bigint not null references announcements(id) on delete cascade,
  action          text not null,
  actor_name      text not null,
  created_at      timestamptz not null default now()
);
create index announcement_history_idx on announcement_history (announcement_id, created_at);

-- =====================================================================
-- CONSULTATIONS
-- =====================================================================
create table consultation_offices (
  id        text primary key,                 -- faculty | guidance | tic | clinic
  name      text not null,
  short_name text not null,
  location  text not null,
  hours     text not null,
  purpose   text not null,
  reasons   text[] not null default '{}'
);

create table consultation_slots (
  slot_time text primary key check (slot_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  label     text not null
);

create table consultations (
  id                bigint generated always as identity primary key,
  office_id         text   not null references consultation_offices(id),
  consult_date      date   not null,
  slot_time         text   not null references consultation_slots(slot_time),
  reason_category   text   not null,
  concern           text   not null,
  department_detail text   not null default '',
  student_id        bigint not null references users(id) on delete cascade,
  status            text   not null default 'pending' check (status in ('pending','confirmed','completed','declined','cancelled')),
  admin_note        text   not null default '',
  booked_at         timestamptz not null default now(),   -- exact booking time decides who is first in line
  reviewed_by       text,
  reviewed_at       timestamptz,
  updated_at        timestamptz not null default now()
);
create index consultations_student_idx on consultations (student_id, booked_at desc);
create index consultations_slot_idx    on consultations (office_id, consult_date, slot_time);
-- Only ONE confirmed/completed booking can own a slot (database-level double-booking guard).
create unique index consultations_one_confirmed_per_slot
  on consultations (office_id, consult_date, slot_time) where status in ('confirmed','completed');
-- A student can't hold two active requests for the same slot.
create unique index consultations_no_duplicate_request
  on consultations (student_id, office_id, consult_date, slot_time) where status in ('pending','confirmed');
create trigger consultations_updated before update on consultations for each row execute function set_updated_at();

create table consultation_history (
  id              bigint generated always as identity primary key,
  consultation_id bigint not null references consultations(id) on delete cascade,
  action          text not null,
  actor_name      text not null,
  created_at      timestamptz not null default now()
);
create index consultation_history_idx on consultation_history (consultation_id, created_at);

-- =====================================================================
-- NOTIFICATIONS
-- A row is either personal (user_id) or a broadcast (audience). Broadcasts avoid
-- writing one row per student; read/dismissed state is kept per user in notification_reads.
-- =====================================================================
create table notifications (
  id         bigint generated always as identity primary key,
  user_id    bigint references users(id) on delete cascade,
  audience   text check (audience in ('all_students','all_admins')),
  type       text not null,       -- consultation_confirmed | consultation_declined | consultation_cancelled | new_consultation |
                                  -- slot_conflict | pending_reminder | new_lost_item | lost_item_approved | lost_item_match |
                                  -- announcement_posted | event_posted | event_approved | event_rejected | new_event_submission
  title      text not null,
  body       text not null default '',
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint notifications_target_chk check ((user_id is not null) <> (audience is not null))
);
create index notifications_user_idx     on notifications (user_id, created_at desc);
create index notifications_audience_idx on notifications (audience, created_at desc);

create table notification_reads (
  notification_id bigint not null references notifications(id) on delete cascade,
  user_id         bigint not null references users(id) on delete cascade,
  read_at         timestamptz not null default now(),
  dismissed_at    timestamptz,
  primary key (notification_id, user_id)
);

-- =====================================================================
-- TELLER QUEUE
-- =====================================================================
create table transaction_types (
  code        text primary key check (char_length(code) = 1),
  label       text not null,
  weight      smallint not null default 10,        -- how common (used by simulations / reports)
  min_minutes smallint not null,
  max_minutes smallint not null
);

create table tellers (
  id    smallint primary key,
  name  text not null,
  seats smallint not null default 5 check (seats between 1 and 10),   -- tickets a teller can handle at once
  is_active boolean not null default true
);

create table queue_tickets (
  id               bigint generated always as identity primary key,
  ticket_date      date not null default current_date,
  transaction_code text not null references transaction_types(code),
  sequence         integer not null,                -- running count per code per day
  number           text not null,                   -- display number, e.g. P-014
  status           text not null default 'waiting' check (status in ('waiting','processing','served','cancelled')),
  teller_id        smallint references tellers(id),
  seat             smallint check (seat >= 0),
  student_id       bigint references users(id) on delete set null,
  arrived_at       timestamptz not null default now(),
  started_at       timestamptz,
  ended_at         timestamptz,
  expected_minutes smallint,
  unique (ticket_date, transaction_code, sequence),
  constraint queue_processing_chk check (status <> 'processing' or (teller_id is not null and seat is not null and started_at is not null))
);
create index queue_day_status_idx on queue_tickets (ticket_date, status, arrived_at);
-- One ticket per teller seat at a time.
create unique index queue_one_ticket_per_seat on queue_tickets (teller_id, seat) where status = 'processing';

-- =====================================================================
-- Lock everything down: only the backend (service_role) may touch the tables.
-- =====================================================================
alter table users                enable row level security;
alter table lost_found_tickets   enable row level security;
alter table lost_found_history   enable row level security;
alter table events               enable row level security;
alter table event_history        enable row level security;
alter table announcements        enable row level security;
alter table announcement_history enable row level security;
alter table consultation_offices enable row level security;
alter table consultation_slots   enable row level security;
alter table consultations        enable row level security;
alter table consultation_history enable row level security;
alter table notifications        enable row level security;
alter table notification_reads   enable row level security;
alter table transaction_types    enable row level security;
alter table tellers              enable row level security;
alter table queue_tickets        enable row level security;

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant  all on all tables    in schema public to service_role;
grant  all on all sequences in schema public to service_role;
