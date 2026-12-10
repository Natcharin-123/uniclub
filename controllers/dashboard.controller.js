// controllers\dashboard.controller.js
const db = require('../config/db');

// 1. GET /dashboard (Personalized Dashboard View)
// In controllers/dashboard.controller.js -> getDashboard
exports.getDashboard = async (req, res, next) => {
    const userId = req.session.user.user_id;

    try {
        // Query ALL stats in one clean query
        const [kpiRows] = await db.query(`
            SELECT 
            (SELECT COUNT(*) FROM clubs WHERE status = 'Approved') AS total_clubs,
            (SELECT COUNT(*) FROM clubs WHERE status = 'Pending') AS pending_clubs,
            (SELECT COUNT(*) FROM events WHERE status = 'Upcoming') AS upcoming_events,
            (SELECT COUNT(*) FROM events WHERE status = 'Pending') AS pending_events,
            (SELECT COUNT(*) FROM users) AS total_users,
            (SELECT COUNT(*) FROM enrolled WHERE user_id = ? AND status = 'Approved') AS joined_clubs,
            (SELECT COUNT(*) FROM registrations WHERE user_id = ? AND status = 'Registered') AS  registered_events`,
            [userId, userId]);

        const kpis = kpiRows[0];

        // Fetch the 4 nearest upcoming events
        const [upcomingEvents] = await db.query(`
            SELECT 
                e.event_id, e.title, e.description, e.tags, e.start_date, e.end_date, 
                e.max_capacity, e.status, c.club_id, c.club_name, v.room_name, v.building
            FROM events e
            JOIN clubs c ON e.club_id = c.club_id
            JOIN venues v ON e.venue_id = v.venue_id
            WHERE e.status = 'Upcoming'
            ORDER BY e.start_date ASC
            LIMIT 4
        `);

        res.render('dashboard', {
            user: req.session.user,
            kpis,
            upcomingEvents
        });
    } catch (err) {
        console.error('Dashboard Error:', err);
        res.render('error', { message: 'Failed to load dashboard data.' });
    }
};

// 2. GET /activities (Personal Clubs & Bookings)
exports.getActivities = async (req, res, next) => {
    const userId = req.session.user.user_id;

    try {
        const [enrolledClubs] = await db.query(`
        SELECT 
        c.club_id, 
        c.club_name, 
        c.description, 
        c.manager_id,           -- 🟢 ADD THIS LINE
        e.status AS membership_status, 
        e.join_date, 
        e.resign_date
        FROM enrolled e
        JOIN clubs c ON e.club_id = c.club_id
        WHERE e.user_id = ?
        ORDER BY e.created_at DESC
    `, [userId]);

        const [registeredEvents] = await db.query(`
SELECT 
r.reg_id, 
r.reg_time, 
r.status AS reg_status,
ev.event_id, 
ev.title, 
ev.start_date, 
ev.end_date,
ev.status AS event_status,
c.club_name, 
v.room_name, 
v.building
FROM registrations r
JOIN events ev ON r.event_id = ev.event_id
JOIN clubs c ON ev.club_id = c.club_id
JOIN venues v ON ev.venue_id = v.venue_id
WHERE r.user_id = ?
  AND r.status != 'Cancelled'
  AND ev.status != 'Cancelled'
ORDER BY ev.start_date ASC
`, [userId]);

        res.render('activities', {
            user: req.session.user,
            enrolledClubs,
            registeredEvents
        });

    } catch (err) {
        console.error('Activities Error:', err);
        res.render('error', { message: 'Failed to load personal activities.' });
    }
};