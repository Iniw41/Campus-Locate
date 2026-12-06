-- =====================================================================
-- Campus Locate — dummy data for TESTING ONLY (run after 01_schema.sql)
--
--   Students (25):  login ID like 25-0001-001   password: student123
--   Admins   (5):   login = email (admin@cit.edu) password: admin123
--
-- All names, IDs and records are made up. Do not use these accounts in production.
-- Dates are relative to the day you run this script, so the data always looks current.
-- =====================================================================

-- ---------- users ----------
insert into users (login_id, email, name, role, password_hash, program, year_level)
select v.login_id, v.email, v.name, 'student',
       extensions.crypt('student123', extensions.gen_salt('bf', 8)), v.program, v.year_level
from (values
  ('25-0001-001','juan.delacruz@cit.edu',      'Dela Cruz, Juan A.',        'BSIT', 3),
  ('24-0184-220','maria.reyes@cit.edu',        'Reyes, Maria Clara',        'BSIT', 3),
  ('23-0412-099','joshua.lim@cit.edu',         'Lim, Joshua P.',            'BSCS', 4),
  ('25-0290-114','angela.bautista@cit.edu',    'Bautista, Angela M.',       'BSCS', 2),
  ('24-0077-315','carlo.villanueva@cit.edu',   'Villanueva, Carlo R.',      'BSCpE',4),
  ('25-0102-018','patricia.santos@cit.edu',    'Santos, Patricia Anne',     'BSBA', 1),
  ('24-0233-141','miguel.garcia@cit.edu',      'Garcia, Miguel Luis',       'BSCE', 3),
  ('23-0508-067','sofia.mendoza@cit.edu',      'Mendoza, Sofia Isabel',     'BSA',  4),
  ('25-0344-202','gabriel.torres@cit.edu',     'Torres, Gabriel D.',        'BSEE', 2),
  ('24-0129-377','katrina.ramos@cit.edu',      'Ramos, Katrina Joy',        'BSIT', 3),
  ('23-0671-045','elijah.aquino@cit.edu',      'Aquino, Elijah Matthew',    'BSME', 4),
  ('25-0415-289','danica.flores@cit.edu',      'Flores, Danica Mae',        'BSBA', 1),
  ('24-0356-110','rafael.castillo@cit.edu',    'Castillo, Rafael B.',       'BSCpE',3),
  ('23-0219-432','isabella.navarro@cit.edu',   'Navarro, Isabella R.',      'BSCS', 4),
  ('25-0057-093','nathaniel.domingo@cit.edu',  'Domingo, Nathaniel P.',     'BSIT', 2),
  ('24-0498-256','bianca.pascual@cit.edu',     'Pascual, Bianca Louise',    'BSA',  3),
  ('23-0125-178','emmanuel.cruz@cit.edu',      'Cruz, Emmanuel T.',         'BSCE', 4),
  ('25-0231-364','hannah.salazar@cit.edu',     'Salazar, Hannah Grace',     'BSIT', 1),
  ('24-0612-081','jerome.mercado@cit.edu',     'Mercado, Jerome A.',        'BSEE', 3),
  ('23-0384-299','camille.dizon@cit.edu',      'Dizon, Camille S.',         'BSBA', 4),
  ('25-0476-150','vincent.aguilar@cit.edu',    'Aguilar, Vincent Paul',     'BSME', 2),
  ('24-0095-423','lorraine.fernandez@cit.edu', 'Fernandez, Lorraine J.',    'BSCS', 3),
  ('23-0547-312','kyle.soriano@cit.edu',       'Soriano, Kyle Andrei',      'BSCpE',4),
  ('25-0188-267','rhea.ocampo@cit.edu',        'Ocampo, Rhea Marie',        'BSIT', 2),
  ('24-0321-074','dominic.ibarra@cit.edu',     'Ibarra, Dominic C.',        'BSCE', 3)
) as v(login_id, email, name, program, year_level);

insert into users (login_id, email, name, role, password_hash, office)
select v.email, v.email, v.name, 'admin',
       extensions.crypt('admin123', extensions.gen_salt('bf', 8)), v.office
from (values
  ('admin@cit.edu',          'Campus Admin',            'Information Technology Office'),
  ('registrar.admin@cit.edu','Registrar Admin',         'Registrar''s Office'),
  ('osa.admin@cit.edu',      'Student Affairs Admin',   'Student Affairs Office'),
  ('guidance.admin@cit.edu', 'Guidance Center Admin',   'Guidance and Counseling Office'),
  ('cashier.admin@cit.edu',  'Cashier Admin',           'Cashier / Finance Office')
) as v(email, name, office);

-- ---------- lost & found ----------
insert into lost_found_tickets
  (first_name, last_name, name, status, approval_status, last_found, occurred_date, occurred_time, item, description, created_by, created_at, approved_at)
select v.first_name, v.last_name, v.last_name || ', ' || v.first_name, v.status, v.approval, v.last_found,
       current_date - v.days_ago, v.t, v.item, v.descr,
       (select id from users where login_id = v.creator),
       now() - (v.days_ago || ' days')::interval - interval '1 hour',
       case when v.approval = 'approved' then now() - (v.days_ago || ' days')::interval else null end
from (values
  ('Juan',     'Dela Cruz', 'Lost',     'approved', 'GLE 4th floor hallway',        1, '14:30', 'Black umbrella',           'Black foldable umbrella with a wooden handle and a small tear near the tip.', '25-0001-001'),
  ('Maria',    'Reyes',     'Lost',     'approved', 'Library reading area',         2, '10:15', 'Student ID',               'CIT-U student ID in a clear plastic sleeve. Name on the card starts with R.',  '24-0184-220'),
  ('Joshua',   'Lim',       'Lost',     'approved', 'Campus Canteen',               2, '12:40', 'Silver water bottle',      'Stainless steel tumbler, 750 ml, with a green sticker of a cat on the side.',  '23-0412-099'),
  ('Campus',   'Admin',     'Found',    'approved', 'RTL 2nd floor stairwell',      3, '09:05', 'Scientific calculator',    'Casio fx-991 found on the stairs. Back cover has initials "KJ".',               'admin@cit.edu'),
  ('Angela',   'Bautista',  'Lost',     'pending',  'PE Area bleachers',            0, '15:20', 'Wireless earbuds case',    'White earbuds charging case, left earbud missing. Small scratch on the lid.',  '25-0290-114'),
  ('Carlo',    'Villanueva','Lost',     'approved', 'NGE 3rd floor lab',            4, '16:10', 'USB flash drive',          '64 GB red USB drive with a lanyard. Contains thesis files.',                    '24-0077-315'),
  ('Campus',   'Admin',     'Found',    'approved', 'Gymnasium entrance',           5, '17:45', 'Prescription eyeglasses',  'Black-framed eyeglasses in a brown case. Found near the gym entrance.',         'admin@cit.edu'),
  ('Patricia', 'Santos',    'Claimed',  'approved', 'ACAD 2nd floor room 203',      6, '11:00', 'Blue jacket',              'Navy blue zip-up hoodie, size M, left on a chair after class.',                 '25-0102-018'),
  ('Miguel',   'Garcia',   'Lost',     'approved', 'ALLIED building lobby',        7, '13:25', 'Keys with red keychain',   'Three keys on a red ring with a small Spider-Man charm.',                       '24-0233-141'),
  ('Sofia',    'Mendoza',   'Returned', 'approved', 'G-Phys clinic waiting area',   9, '08:50', 'Black wallet',             'Leather bifold wallet. Owner contacted and item returned.',                     '23-0508-067'),
  ('Gabriel',  'Torres',    'Lost',     'pending',  'ELEM building corridor',       0, '07:55', 'Notebook (green cover)',   'A5 spiral notebook with a green cover and the label "Physics 2".',              '25-0344-202'),
  ('Katrina',  'Ramos',     'Resolved', 'approved', 'LRAC study cubicles',         12, '16:30', 'Laptop charger',          '65 W USB-C charger with a white cable. Matched to its owner at the library.',   '24-0129-377')
) as v(first_name, last_name, status, approval, last_found, days_ago, t, item, descr, creator);

insert into lost_found_history (ticket_id, action, actor_name, created_at)
select id, 'Ticket Created', name, created_at from lost_found_tickets;
insert into lost_found_history (ticket_id, action, actor_name, created_at)
select id, 'Approved by Admin', 'Campus Admin', approved_at from lost_found_tickets where approved_at is not null;
insert into lost_found_history (ticket_id, action, actor_name, created_at)
select id, 'Status changed to ' || status, 'Campus Admin', created_at + interval '2 days'
from lost_found_tickets where status in ('Claimed','Returned','Resolved');

-- ---------- announcements ----------
insert into announcements
  (title, description, post_date, post_time, duration_minutes, venue, audience_type, audience_targets, source, category, created_by, created_at)
select v.title, v.descr, current_date + v.day_offset, v.t, v.dur, v.venue, v.aud_type, v.targets, v.source, v.category,
       (select id from users where login_id = v.author), now() - (greatest(-v.day_offset, 0) || ' days')::interval
from (values
  ('Enrollment for the next term is now open',
   'Online enrollment is open for all continuing students. Settle your balance at the Cashier before assessment and check your advising slip with your department.',
   -1, '08:00', 0, '', 'everyone', '{}'::text[], 'Registrar''s Office', 'General', 'registrar.admin@cit.edu'),
  ('Campus-wide fire and earthquake drill',
   'All classes will pause for the drill. Follow your instructor to the nearest assembly area and wait for the all-clear before returning to class.',
   3, '10:00', 45, 'Main campus grounds', 'everyone', '{}'::text[], 'Campus Security', 'General', 'admin@cit.edu'),
  ('Intramurals schedule released',
   'The intramurals schedule is out. Check the Sports Development Office board and the Events tab for game times and venues.',
   -2, '09:00', 0, '', 'everyone', '{}'::text[], 'Sports Development Office', 'Sports', 'osa.admin@cit.edu'),
  ('Library extended hours during exam week',
   'The library will stay open until 8:00 PM on weekdays during exam week. Bring your ID to enter.',
   5, '17:00', 180, 'Library (LRAC)', 'everyone', '{}'::text[], 'Library', 'General', 'admin@cit.edu'),
  ('Guidance Center: free stress-management workshop',
   'A free one-hour workshop on managing exam stress. Slots are limited; sign up with the Guidance Center.',
   7, '14:00', 60, 'Guidance Center, RTL', 'everyone', '{}'::text[], 'Guidance and Counseling Office', 'General', 'guidance.admin@cit.edu'),
  ('Basketball tryouts for the varsity team',
   'Open tryouts for the men''s and women''s varsity basketball teams. Bring your PE uniform and a valid medical clearance.',
   4, '15:30', 120, 'Gymnasium', 'specific', array['BSIT','BSCS','BSCpE'], 'Sports Development Office', 'Sports', 'osa.admin@cit.edu'),
  ('Tuition payment window extended',
   'The tuition payment deadline has been extended. Pay at the teller windows or through the online payment channels listed on the portal.',
   -3, '08:00', 0, '', 'everyone', '{}'::text[], 'Cashier / Finance Office', 'General', 'cashier.admin@cit.edu'),
  ('Network maintenance on campus Wi-Fi',
   'Campus Wi-Fi may be unavailable for about two hours while we upgrade the access points in the GLE and RTL buildings.',
   2, '22:00', 120, 'GLE and RTL buildings', 'everyone', '{}'::text[], 'Information Technology Office', 'General', 'admin@cit.edu')
) as v(title, descr, day_offset, t, dur, venue, aud_type, targets, source, category, author);

insert into announcement_history (announcement_id, action, actor_name, created_at)
select a.id, 'Announcement posted', coalesce(u.name, 'Admin'), a.created_at
from announcements a left join users u on u.id = a.created_by;

-- ---------- events ----------
insert into events
  (title, description, event_date, start_time, duration_minutes, venue, audience_type, audience_targets,
   event_type, organizer, approval_status, created_by, created_by_name, created_by_role, reviewed_by, reviewed_at, created_at)
select v.title, v.descr, current_date + v.day_offset, v.t, v.dur, v.venue, v.aud_type, v.targets,
       v.etype, v.organizer, v.approval, u.id, u.name, u.role,
       case when v.approval <> 'pending' and u.role <> 'admin' then 'Campus Admin' end,
       case when v.approval <> 'pending' and u.role <> 'admin' then now() - interval '1 day' end,
       now() - (greatest(-v.day_offset, 0) + 2 || ' days')::interval
from (values
  ('Intramurals Opening Ceremony', 'Parade of colleges, opening remarks and the first games of the season.',
    2, '08:00', 180, 'PE Area', 'everyone', '{}'::text[], 'Sports', 'Sports Development Office', 'approved', 'osa.admin@cit.edu'),
  ('Career Fair 2026', 'Meet partner companies, drop off your resume and join on-the-spot interviews.',
    6, '09:00', 480, 'Gymnasium', 'everyone', '{}'::text[], 'Campus', 'Teknoy Ikigai Center', 'approved', 'admin@cit.edu'),
  ('Programming Contest Finals', 'The final round of the CCS programming contest. Finalists report 30 minutes early.',
    9, '13:00', 240, 'NGE 3rd floor computer lab', 'specific', array['BSIT','BSCS'], 'Academic', 'College of Computer Studies', 'approved', 'admin@cit.edu'),
  ('Foundation Day Concert', 'An evening of performances by student bands and dance groups.',
    14, '17:00', 240, 'Gymnasium', 'everyone', '{}'::text[], 'Cultural', 'Student Affairs Office', 'approved', 'osa.admin@cit.edu'),
  ('Blood Donation Drive', 'In partnership with the Red Cross. Bring a valid ID; donors must be at least 18 years old.',
    4, '09:00', 300, 'G-Phys clinic', 'everyone', '{}'::text[], 'Campus', 'Medical-Dental Clinic', 'approved', 'guidance.admin@cit.edu'),
  ('Orientation for incoming scholars', 'Briefing on scholarship requirements and renewal.',
    -1, '10:00', 120, 'ACAD 2nd floor room 201', 'specific', array['Scholars'], 'Academic', 'Student Affairs Office', 'approved', 'osa.admin@cit.edu'),
  ('IT Society General Assembly', 'Election of new officers and planning for the semester.',
    5, '15:00', 120, 'RTL 3rd floor room 304', 'everyone', '{}'::text[], 'Organizational', 'IT Society', 'approved', '25-0001-001'),
  ('Charity Fun Run', 'A 5K fun run to raise funds for a local outreach program.',
    11, '06:00', 180, 'Campus grounds', 'everyone', '{}'::text[], 'Sports', 'Red Cross Youth Council', 'pending', '24-0184-220'),
  ('Art Exhibit: Teknoy Creatives', 'Student paintings, photography and digital art on display.',
    8, '10:00', 360, 'Library (LRAC)', 'everyone', '{}'::text[], 'Cultural', 'Visual Arts Club', 'pending', '25-0290-114'),
  ('Overnight Gaming Tournament', 'Proposed all-night gaming event in a campus building.',
    10, '20:00', 600, 'ACAD 3rd floor', 'everyone', '{}'::text[], 'Organizational', 'E-Sports Club', 'rejected', '23-0412-099')
) as v(title, descr, day_offset, t, dur, venue, aud_type, targets, etype, organizer, approval, creator)
join users u on u.login_id = v.creator;

insert into event_history (event_id, action, actor_name, created_at)
select id, case when created_by_role = 'admin' then 'Event posted' else 'Event submitted for approval' end, created_by_name, created_at from events;
insert into event_history (event_id, action, actor_name, created_at)
select id, case approval_status when 'approved' then 'Approved by Admin' else 'Rejected by Admin' end, reviewed_by, reviewed_at
from events where reviewed_at is not null;

-- ---------- consultations ----------
insert into consultation_offices (id, name, short_name, location, hours, purpose, reasons) values
  ('faculty',  'Department Faculty Rooms / Offices', 'Faculty Rooms', 'Academic Building, NGE/ST Building, & RTL Building', 'Mon–Fri · 8:00 AM – 5:00 PM',
   'Subject-specific academic consultations, grade inquiries, thesis/capstone advising, and professor consultation hours.',
   array['Subject Consultation','Grade Inquiry','Thesis / Capstone Advising','Professor Consultation Hours']),
  ('guidance', 'Guidance Center', 'Guidance Center', 'RTL / Main Building', 'Mon–Fri · 8:00 AM – 5:00 PM',
   'Confidential personal counseling, mental health and stress support, psychological assessments, and academic/career guidance.',
   array['Confidential Personal Counseling','Mental Health & Stress Support','Psychological Assessment','Academic / Career Guidance']),
  ('tic',      'Teknoy Ikigai Center (TIC)', 'Teknoy Ikigai Center', 'CIT-U Campus (TIC)', 'Mon–Fri · 8:00 AM – 5:00 PM',
   'Career coaching, personal purpose and skill mapping, graduate readiness, and mentorship sessions.',
   array['Career Coaching','Purpose & Skill Mapping','Graduate Readiness','Mentorship Session']),
  ('clinic',   'Medical-Dental Clinic', 'Medical-Dental Clinic', 'RTL / Main Building', 'Mon–Fri · 8:00 AM – 5:00 PM',
   'Health and dental consultations, medical check-ups, first aid, and health clearances.',
   array['Health Consultation / Check-up','Dental Consultation','First Aid','Health Clearance']);

insert into consultation_slots (slot_time, label) values
  ('08:00','8:00 AM – 9:00 AM'),  ('09:00','9:00 AM – 10:00 AM'), ('10:00','10:00 AM – 11:00 AM'), ('11:00','11:00 AM – 12:00 PM'),
  ('13:00','1:00 PM – 2:00 PM'),  ('14:00','2:00 PM – 3:00 PM'),  ('15:00','3:00 PM – 4:00 PM'),   ('16:00','4:00 PM – 5:00 PM');

-- "base" = the next weekday (today if it is Mon–Fri). Two students compete for the 9:00 faculty and 2:00 PM guidance
-- slots on purpose, so the admin's conflict handling can be tested.
with base as (
  select case extract(isodow from current_date)::int when 6 then current_date + 2 when 7 then current_date + 1 else current_date end as d
)
insert into consultations
  (office_id, consult_date, slot_time, reason_category, concern, department_detail, student_id, status, admin_note, booked_at, reviewed_by, reviewed_at)
select v.office, base.d + v.day_offset, v.slot, v.reason, v.concern, v.detail,
       (select id from users where login_id = v.student), v.status, v.note,
       (base.d + v.day_offset - 1)::timestamp + v.booked::time, v.reviewer,
       case when v.reviewer is not null then (base.d + v.day_offset - 1)::timestamp + v.booked::time + interval '20 minutes' end
from base, (values
  ('faculty',  0, '09:00', 'Thesis / Capstone Advising',  'Need feedback on our Chapter 3 system architecture and database ERD before Friday panel check.', 'CCS · Capstone 2 · Prof. Villanueva', '25-0001-001', 'pending',   '', '07:42:11', null),
  ('faculty',  0, '09:00', 'Grade Inquiry',               'Would like to verify my midterm laboratory rubric breakdown for CS301.',                          'CCS · CS301 · Prof. Villanueva',        '24-0184-220', 'pending',   '', '07:58:46', null),
  ('guidance', 0, '14:00', 'Mental Health & Stress Support','Requesting a confidential session to manage academic burnout and exam anxiety.',                 '',                                      '23-0412-099', 'pending',   '', '08:10:05', null),
  ('guidance', 0, '14:00', 'Academic / Career Guidance',  'Seeking guidance on study load planning and elective choices for next semester.',                 '',                                      '25-0290-114', 'pending',   '', '08:29:33', null),
  ('clinic',   0, '10:00', 'Health Clearance',            'Medical clearance check and signature required for OJT deployment.',                              'Medical Clearance',                     '24-0077-315', 'confirmed', 'Confirmed — please bring your student ID and medical form to Clinic Desk 1.', '07:15:22', 'Campus Admin'),
  ('tic',      0, '15:00', 'Career Coaching',             'Resume review and mentorship preparation for upcoming software engineering internships.',         'BSIT · 3rd Year',                       '25-0001-001', 'pending',   '', '08:05:19', null),
  ('tic',      1, '10:00', 'Graduate Readiness',          'Want to check my graduation requirements and job-readiness plan.',                                'BSCS · 4th Year',                       '23-0508-067', 'confirmed', 'See you at the TIC front desk.', '09:12:40', 'Guidance Center Admin'),
  ('faculty',  1, '13:00', 'Subject Consultation',        'Need help understanding recursion and dynamic programming topics before the quiz.',              'CCS · CS201 · Prof. Aquino',            '24-0129-377', 'pending',   '', '10:30:02', null),
  ('clinic',   1, '08:00', 'Dental Consultation',         'Tooth pain for the past two days; would like an assessment.',                                     'Dental',                                '25-0102-018', 'pending',   '', '11:02:51', null),
  ('guidance', 2, '11:00', 'Psychological Assessment',    'Requesting the aptitude and personality assessment for my course shift.',                         '',                                      '24-0233-141', 'declined',  'The Guidance Center is fully booked this day. Please choose another date.', '12:14:09', 'Guidance Center Admin'),
  ('faculty', -1, '14:00', 'Professor Consultation Hours','Consultation about the research proposal outline.',                                              'CCS · Research Methods · Prof. Santos', '25-0344-202', 'completed', 'Consultation done. Revise the methodology section.', '08:00:00', 'Campus Admin'),
  ('clinic',  -1, '09:00', 'First Aid',                   'Minor sprain from PE class; need an evaluation.',                                                 'Medical',                               '23-0671-045', 'cancelled', 'Consultation cancelled. Reason: Student already seen at the PE area. Please submit a new booking.', '07:30:00', 'Campus Admin')
) as v(office, day_offset, slot, reason, concern, detail, student, status, note, booked, reviewer);

insert into consultation_history (consultation_id, action, actor_name, created_at)
select c.id, 'Consultation Requested', u.name, c.booked_at from consultations c join users u on u.id = c.student_id;
insert into consultation_history (consultation_id, action, actor_name, created_at)
select id, case status when 'confirmed' then 'Confirmed by Staff' when 'completed' then 'Marked Completed'
                       when 'declined' then 'Declined by Staff'  else 'Cancelled by Staff — see note' end, reviewed_by, reviewed_at
from consultations where reviewed_by is not null;

-- ---------- notifications ----------
insert into notifications (user_id, audience, type, title, body, meta, created_at)
select null, 'all_students', 'announcement_posted', 'New Announcement 📢', a.title, jsonb_build_object('announcementId', a.id), a.created_at
from announcements a;

insert into notifications (user_id, audience, type, title, body, meta, created_at)
select c.student_id, null,
       case c.status when 'confirmed' then 'consultation_confirmed' when 'declined' then 'consultation_declined' else 'consultation_cancelled' end,
       case c.status when 'confirmed' then 'Consultation Confirmed ✅' when 'declined' then 'Consultation Declined ❌' else 'Consultation Cancelled — Please Reschedule' end,
       'Your booking at ' || o.name || ' on ' || to_char(c.consult_date, 'YYYY-MM-DD') || ' was ' || c.status || '. ' || c.admin_note,
       jsonb_build_object('consultationId', c.id), c.reviewed_at
from consultations c join consultation_offices o on o.id = c.office_id
where c.status in ('confirmed','declined','cancelled') and c.reviewed_at is not null;

insert into notifications (user_id, audience, type, title, body, meta, created_at)
select null, 'all_admins', 'new_consultation', 'New Consultation Request',
       u.name || ' booked ' || o.name || ' on ' || to_char(c.consult_date, 'YYYY-MM-DD') || '.',
       jsonb_build_object('consultationId', c.id, 'officeId', c.office_id), c.booked_at
from consultations c join users u on u.id = c.student_id join consultation_offices o on o.id = c.office_id
where c.status = 'pending';

insert into notifications (user_id, audience, type, title, body, meta, created_at)
select null, 'all_admins', 'new_lost_item', 'New Lost Item Report',
       t.name || ' reported a lost "' || t.item || '". Review under Lost & Found.', jsonb_build_object('ticketId', t.id), t.created_at
from lost_found_tickets t where t.approval_status = 'pending';

insert into notifications (user_id, audience, type, title, body, meta, created_at)
select null, 'all_admins', 'new_event_submission', 'New Event Awaiting Approval',
       e.created_by_name || ' submitted "' || e.title || '".', jsonb_build_object('eventId', e.id), e.created_at
from events e where e.approval_status = 'pending';

-- ---------- teller queue ----------
insert into transaction_types (code, label, weight, min_minutes, max_minutes) values
  ('P', 'Tuition Payment',          40, 3, 6),
  ('A', 'Assessment / Enrollment',  20, 5, 10),
  ('D', 'Document Fee',             20, 4, 8),
  ('S', 'Scholarship / Voucher',    10, 6, 11),
  ('R', 'Refund',                   10, 7, 12);

insert into tellers (id, name, seats) select g, 'Teller ' || g, 5 from generate_series(1, 6) g;

-- A snapshot of "right now": 40 already served, 30 being processed (every seat busy), 7 waiting in line.
with gen as (
  select g as n, (array['P','P','A','D','P','S','R','D','P','A'])[(g % 10) + 1] as code
  from generate_series(1, 77) g
), numbered as (
  select n, code, row_number() over (partition by code order by n) as seq from gen
)
insert into queue_tickets
  (ticket_date, transaction_code, sequence, number, status, teller_id, seat, student_id, arrived_at, started_at, ended_at, expected_minutes)
select current_date, nb.code, nb.seq, nb.code || '-' || lpad((((nb.seq - 1) % 99) + 1)::text, 3, '0'),
  case when nb.n <= 40 then 'served' when nb.n <= 70 then 'processing' else 'waiting' end,
  case when nb.n between 41 and 70 then (((nb.n - 41) % 6) + 1)::smallint end,
  case when nb.n between 41 and 70 then ((nb.n - 41) / 6)::smallint end,
  case when nb.n > 70 then (select id from users where role = 'student' order by id offset (nb.n - 71) limit 1) end,
  case when nb.n <= 40 then now() - ((80 - nb.n) * 3 || ' minutes')::interval
       when nb.n <= 70 then now() - ((80 - nb.n) || ' minutes')::interval
       else now() - ((78 - nb.n) * 40 || ' seconds')::interval end,
  case when nb.n <= 40 then now() - ((80 - nb.n) * 3 - 1 || ' minutes')::interval
       when nb.n <= 70 then now() - (((nb.n - 40) % 7 + 1) * 45 || ' seconds')::interval end,
  case when nb.n <= 40 then now() - ((80 - nb.n) * 3 - 1 || ' minutes')::interval + (tt.min_minutes || ' minutes')::interval end,
  case when nb.n between 41 and 70 then round((tt.min_minutes + tt.max_minutes) / 2.0)::smallint end
from numbered nb join transaction_types tt on tt.code = nb.code;
