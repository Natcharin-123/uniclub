-- database\2_seed_data.sql

USE uniclub_db;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE registrations;
TRUNCATE TABLE events;
TRUNCATE TABLE venues;
TRUNCATE TABLE enrolled;
TRUNCATE TABLE clubs;
TRUNCATE TABLE users;
SET FOREIGN_KEY_CHECKS = 1;

-- ==============================================================
-- 1. USERS
-- All passwords are pre-hashed with Bcrypt (cost 10)
-- ==============================================================
INSERT INTO users (user_id, student_id, full_name, username, email, password_hash, role) VALUES
-- Admin
(1, NULL, 'System Administrator', 'admin_user', 'admin@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Admin'),

-- Club Managers
(2, '66010001', 'Somchai Jaidee', 'somchai_mgr', 'somchai@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Manager'),
(3, '66010002', 'Srigrid Mahamintree', 'srigrid_mgr', 'srigrid@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Manager'),
(4, '66010003', 'Thanaporn Sukontapatipark', 'thanaporn_mgr', 'thanaporn@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Manager'),

-- Enrolled Active Students
(5, '66010004', 'Somsri Raksadee', 'somsri_std', 'somsri@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student'),
(6, '66010005', 'Anan Sukjai', 'anan_std', 'anan@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student'),
(7, '66010006', 'Chayanon Petchrat', 'chayanon_std', 'chayanon@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student'),
(8, '66010007', 'Natthamon Wongsuwan', 'natthamon_std', 'natthamon@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student'),
(9, '66010008', 'Kittisak Boonmee', 'kittisak_std', 'kittisak@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student'),
(10, '66010009', 'Supaporn Chaiyapruk', 'supaporn_std', 'supaporn@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student'),

-- Pending Applicants (2 per club)
(11, '66010010', 'Peerapat Ruangrit', 'peerapat_std', 'peerapat@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student'),
(12, '66010011', 'Nattaphol Thongdee', 'nattaphol_std', 'nattaphol@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student'),
(13, '66010012', 'Kanyarat Maneerat', 'kanyarat_std', 'kanyarat@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student'),
(14, '66010013', 'Warit Charoenphon', 'warit_std', 'warit@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student'),
(15, '66010014', 'Pitchapa Srisawat', 'pitchapa_std', 'pitchapa@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student'),
(16, '66010015', 'Tawatchai Prasert', 'tawatchai_std', 'tawatchai@g.siit.tu.ac.th', 
'$2b$10$CZ82IxQrnm6rhm38kPbYouXcpaMMviOuxztFnj5f.4krqnzRfSNqm', 'Student');

-- ==============================================================
-- 2. VENUES
-- ==============================================================
INSERT INTO venues (venue_id, building, room_name, capacity) VALUES
(1, 'Building 4', 'Auditorium Hall 1', 100),
(2, 'Student Union Building', 'Central Outdoor Lawn', 200),
(3, 'SIIT Main Building', 'Computer Lab 301', 40);

-- ==============================================================
-- 3. CLUBS
-- ==============================================================
INSERT INTO clubs (club_id, club_name, description, manager_id, status) VALUES
(1, 'IT & Coding Club', 'Dedicated to competitive programming, software development, and tech projects.', 2, 'Approved'),
(2, 'Music & Band Club', 'University central acoustic, live performance, and songwriting collective.', 3, 'Approved'),
(3, 'Badminton & Sports Club', 'Promoting athletic fitness, friendly matches, and campus sports tournaments.', 4, 'Approved');

-- ==============================================================
-- 4. CLUB ENROLLMENTS
-- ==============================================================
INSERT INTO enrolled (club_id, user_id, status, join_date, resign_date) VALUES
-- Managers enrolled in their own clubs
(1, 2, 'Approved', '2026-08-01 10:00:00', NULL),
(2, 3, 'Approved', '2026-08-01 10:00:00', NULL),
(3, 4, 'Approved', '2026-08-01 10:00:00', NULL),

-- Active members for Club 1 (IT & Coding)
(1, 5, 'Approved', '2026-08-10 11:00:00', NULL),
(1, 6, 'Approved', '2026-08-12 14:00:00', NULL),
(1, 7, 'Approved', '2026-08-15 09:30:00', NULL),

-- Active members for Club 2 (Music & Band)
(2, 5, 'Approved', '2026-08-11 12:00:00', NULL),
(2, 8, 'Approved', '2026-08-16 16:00:00', NULL),
(2, 9, 'Approved', '2026-08-20 10:00:00', NULL),

-- Active members for Club 3 (Badminton & Sports)
(3, 6, 'Approved', '2026-08-14 15:00:00', NULL),
(3, 7, 'Approved', '2026-08-18 13:00:00', NULL),
(3, 10, 'Approved', '2026-08-22 17:00:00', NULL),

-- Resigned membership (demo resignation tracking)
(2, 7, 'Resigned', '2026-08-15 09:00:00', '2026-09-01 14:00:00'),

-- EXACTLY 2 PENDING APPLICANTS PER CLUB:
-- Club 1 Pending:
(1, 11, 'Pending', NULL, NULL),
(1, 12, 'Pending', NULL, NULL),

-- Club 2 Pending:
(2, 13, 'Pending', NULL, NULL),
(2, 14, 'Pending', NULL, NULL),

-- Club 3 Pending:
(3, 15, 'Pending', NULL, NULL),
(3, 16, 'Pending', NULL, NULL);

-- ==============================================================
-- 5. EVENTS (3+ Completed Per Club + Upcoming Events)
-- ==============================================================
INSERT INTO events (event_id, club_id, venue_id, title, description, tags, start_date, end_date, max_capacity, current_attendees, status) VALUES
-- --- CLUB 1 (IT & CODING) FINISHED EVENTS ---
(1, 1, 3, 'Web Development Bootcamp 2026', 'Hands-on fullstack workshop building REST APIs with Node.js and Express.', 
JSON_ARRAY('coding', 'web', 'workshop'), '2026-09-10 13:00:00', '2026-09-10 17:00:00', 30, 4, 'Completed'),
(2, 1, 3, 'Intro to Python & Data Science', 'Interactive session on data manipulation and visualization using Python.', 
JSON_ARRAY('python', 'data', 'seminar'), '2026-09-25 13:00:00', '2026-09-25 16:30:00', 35, 5, 'Completed'),
(3, 1, 1, 'Git & Open Source Seminar', 'Mastering Git workflows, branches, and contributing to open-source software.', 
JSON_ARRAY('git', 'tools', 'lecture'), '2026-10-12 10:00:00', '2026-10-12 12:30:00', 50, 6, 'Completed'),

-- --- CLUB 2 (MUSIC & BAND) FINISHED EVENTS ---
(4, 2, 1, 'Acoustic Unplugged Evening', 'An acoustic live session featuring original songs from student musicians.', 
JSON_ARRAY('music', 'live', 'acoustic'), '2026-09-20 17:00:00', '2026-09-20 20:30:00', 50, 5, 'Completed'),
(5, 2, 3, 'Guitar & Bass Masterclass', 'Techniques for rhythm, tone shaping, and live group accompaniment.', 
JSON_ARRAY('music', 'guitar', 'workshop'), '2026-10-02 14:00:00', '2026-10-02 16:30:00', 25, 4, 'Completed'),
(6, 2, 2, 'Campus Sunset Jam Session', 'Casual outdoor musical jam open to all instrumentalists and vocalists.', 
JSON_ARRAY('music', 'jam', 'outdoor'), '2026-10-18 16:30:00', '2026-10-18 19:30:00', 80, 8, 'Completed'),

-- --- CLUB 3 (BADMINTON & SPORTS) FINISHED EVENTS ---
(7, 3, 2, 'Inter-Department Badminton Friendly', 'A single-elimination friendly tournament welcoming all student skill levels.', 
JSON_ARRAY('sports', 'badminton', 'tournament'), '2026-10-05 15:00:00', '2026-10-05 19:00:00', 32, 4, 'Completed'),
(8, 3, 2, 'Sports Conditioning & Agility', 'High-intensity athletic conditioning, footwork drills, and injury prevention.', 
JSON_ARRAY('fitness', 'training', 'health'), '2026-10-22 08:30:00', '2026-10-22 11:30:00', 40, 5, 'Completed'),
(9, 3, 1, 'Racket Stringing & Gear Workshop', 'Equipment care, tension tuning, and grip customization clinic.', 
JSON_ARRAY('sports', 'clinic', 'equipment'), '2026-10-28 13:00:00', '2026-10-28 15:00:00', 30, 4, 'Completed'),

-- --- UPCOMING EVENTS ---
(10, 1, 1, 'SIIT Annual Hackathon 2026', 'A 24-hour competitive programming and problem-solving challenge with industry mentors.', 
JSON_ARRAY('coding', 'hackathon', 'competition'), '2026-11-28 09:00:00', '2026-11-29 17:00:00', 60, 3, 'Upcoming'),
(11, 1, 3, 'AI & Machine Learning Workshop', 'Introduction to practical machine learning models and neural networks.', 
JSON_ARRAY('ai', 'tech', 'seminar'), '2026-12-05 10:00:00', '2026-12-05 16:00:00', 35, 2, 'Upcoming'),
(12, 2, 2, 'Campus Winter Acoustic Festival', 'An open-air evening music showcase welcoming the entire university community.', 
JSON_ARRAY('music', 'concert', 'festival'), '2026-12-02 17:30:00', '2026-12-02 21:30:00', 100, 4, 'Upcoming'),
(13, 3, 1, 'University Sports Championship Finals', 'The culminating championship match for badminton and racket sports.', 
JSON_ARRAY('sports', 'finals', 'championship'), '2026-12-10 13:00:00', '2026-12-10 18:00:00', 80, 3, 'Upcoming'),

-- Pending Proposal
(14, 2, 3, 'Sound Engineering & Audio Production', 'Introductory masterclass on studio recording, mixing, and audio mastering.', 
JSON_ARRAY('music', 'sound', 'workshop'), '2026-12-14 13:00:00', '2026-12-14 16:00:00', 25, 0, 'Pending'),

-- Trigger Demo Event
(15, 1, 3, 'VIP 1-on-1 Code Review & Mentorship', 'Exclusive single-seat mentoring session with a senior software engineer.', 
JSON_ARRAY('coding', 'mentorship', 'vip'), '2026-11-20 14:00:00', '2026-11-20 16:00:00', 1, 0, 'Upcoming');

-- ==============================================================
-- 6. REGISTRATIONS & ATTENDANCE
-- ==============================================================
INSERT INTO registrations (event_id, user_id, status, reg_time) VALUES
-- Event 1 (Club 1 Completed: 4 attendees)
(1, 5, 'Attended', '2026-09-02 09:15:00'),
(1, 6, 'Attended', '2026-09-02 10:20:00'),
(1, 7, 'Attended', '2026-09-03 14:05:00'),
(1, 8, 'Attended', '2026-09-04 16:30:00'),

-- Event 2 (Club 1 Completed: 5 attendees)
(2, 5, 'Attended', '2026-09-15 09:00:00'),
(2, 6, 'Attended', '2026-09-16 11:30:00'),
(2, 7, 'Attended', '2026-09-17 13:45:00'),
(2, 9, 'Attended', '2026-09-18 15:20:00'),
(2, 10, 'Attended', '2026-09-19 16:00:00'),

-- Event 3 (Club 1 Completed: 6 attendees)
(3, 5, 'Attended', '2026-10-01 10:00:00'),
(3, 6, 'Attended', '2026-10-02 11:15:00'),
(3, 7, 'Attended', '2026-10-03 12:45:00'),
(3, 8, 'Attended', '2026-10-04 14:30:00'),
(3, 9, 'Attended', '2026-10-05 15:10:00'),
(3, 10, 'Registered', '2026-10-06 16:00:00'),

-- Event 4 (Club 2 Completed: 5 attendees)
(4, 5, 'Attended', '2026-09-12 11:00:00'),
(4, 6, 'Attended', '2026-09-13 13:45:00'),
(4, 8, 'Attended', '2026-09-14 09:30:00'),
(4, 9, 'Attended', '2026-09-15 15:10:00'),
(4, 10, 'Attended', '2026-09-16 18:00:00'),

-- Event 5 (Club 2 Completed: 4 attendees)
(5, 5, 'Attended', '2026-09-24 10:30:00'),
(5, 7, 'Attended', '2026-09-25 12:00:00'),
(5, 8, 'Attended', '2026-09-26 14:15:00'),
(5, 9, 'Attended', '2026-09-27 16:20:00'),

-- Event 6 (Club 2 Completed: 8 attendees)
(6, 2, 'Attended', '2026-10-10 09:00:00'),
(6, 4, 'Attended', '2026-10-10 10:00:00'),
(6, 5, 'Attended', '2026-10-11 11:00:00'),
(6, 6, 'Attended', '2026-10-11 12:30:00'),
(6, 7, 'Attended', '2026-10-12 14:00:00'),
(6, 8, 'Attended', '2026-10-12 15:45:00'),
(6, 9, 'Attended', '2026-10-13 16:15:00'),
(6, 10, 'Attended', '2026-10-14 17:30:00'),

-- Event 7 (Club 3 Completed: 4 attendees)
(7, 5, 'Attended', '2026-09-28 10:00:00'),
(7, 7, 'Attended', '2026-09-28 12:15:00'),
(7, 9, 'Attended', '2026-09-29 14:20:00'),
(7, 10, 'Attended', '2026-09-30 08:50:00'),

-- Event 8 (Club 3 Completed: 5 attendees)
(8, 5, 'Attended', '2026-10-14 10:00:00'),
(8, 6, 'Attended', '2026-10-15 11:30:00'),
(8, 7, 'Attended', '2026-10-16 13:00:00'),
(8, 8, 'Attended', '2026-10-17 14:20:00'),
(8, 10, 'Attended', '2026-10-18 15:50:00'),

-- Event 9 (Club 3 Completed: 4 attendees)
(9, 6, 'Attended', '2026-10-20 09:30:00'),
(9, 7, 'Attended', '2026-10-21 11:00:00'),
(9, 9, 'Attended', '2026-10-22 14:15:00'),
(9, 10, 'Attended', '2026-10-23 16:00:00'),

-- Upcoming Registrations
(10, 5, 'Registered', '2026-10-15 10:00:00'),
(10, 6, 'Registered', '2026-10-16 11:30:00'),
(10, 7, 'Registered', '2026-10-18 16:45:00'),
(10, 10, 'Cancelled', '2026-10-20 09:00:00'),
(11, 8, 'Registered', '2026-10-22 14:00:00'),
(11, 9, 'Registered', '2026-10-23 15:30:00'),
(12, 5, 'Registered', '2026-10-25 12:00:00'),
(12, 6, 'Registered', '2026-10-26 13:10:00'),
(12, 8, 'Registered', '2026-10-27 17:25:00'),
(12, 10, 'Registered', '2026-10-28 18:40:00'),
(13, 7, 'Registered', '2026-10-29 11:15:00'),
(13, 8, 'Registered', '2026-10-30 14:50:00'),
(13, 9, 'Registered', '2026-10-31 09:05:00');