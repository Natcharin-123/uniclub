// controllers/admin.controller.js

const db = require('../config/db');

// 1. GET /admin - Load Admin Dashboard
exports.getAdminDashboard = async (req, res, next) => {
    try {
        // 1. KPIs
        const [kpiRows] = await db.query(`
            SELECT
                (SELECT COUNT(*) FROM clubs WHERE status = 'Approved') AS total_clubs,
                (SELECT COUNT(*) FROM clubs WHERE status = 'Pending') AS pending_clubs,
                (SELECT COUNT(*) FROM events WHERE status = 'Upcoming') AS upcoming_events,
                (SELECT COUNT(*) FROM events WHERE status = 'Pending') AS pending_events,
                (SELECT COUNT(*) FROM users) AS total_users
        `);
        const kpis = kpiRows[0];

        // 2. Preview 5 Clubs
        const [previewClubs] = await db.query(`
            SELECT c.*, u.full_name AS manager_name
            FROM clubs c
            LEFT JOIN users u ON c.manager_id = u.user_id
            ORDER BY FIELD(c.status, 'Pending') DESC, c.club_id ASC
            LIMIT 5
        `);

        // 3. Preview 5 Events (Pending first)
        const [previewEvents] = await db.query(`
            SELECT e.*, c.club_name, u.full_name AS manager_name,
                   v.building, v.room_name
            FROM events e
            JOIN clubs c ON e.club_id = c.club_id
            LEFT JOIN users u ON c.manager_id = u.user_id
            JOIN venues v ON e.venue_id = v.venue_id
            ORDER BY FIELD(
                e.status,
                'Pending', 'Upcoming', 'Full', 'Ongoing',
                'Completed', 'Rejected', 'Cancelled'
            ) ASC, e.start_date ASC
            LIMIT 5
        `);

        // 4. Preview 5 Venues
        const [previewVenues] = await db.query(`
            SELECT * FROM venues ORDER BY venue_id ASC LIMIT 5
        `);

        // 5. Preview 5 Users
        const [previewUsers] = await db.query(`
            SELECT user_id, student_id, full_name, username, email, role
            FROM users
            ORDER BY username ASC
            LIMIT 5
        `);

        // 6. Club members for manager appointment dropdowns
        const [clubMembers] = await db.query(`
            SELECT e.club_id, u.user_id, u.full_name, u.student_id
            FROM enrolled e
            JOIN users u ON e.user_id = u.user_id
            WHERE e.status = 'Approved'
        `);

        // 7. All clubs for the Stored Procedure Performance Report dropdown
        const [allClubsDropdown] = await db.query(`
            SELECT club_id, club_name
            FROM clubs
            ORDER BY club_name ASC
        `);

        res.render('admin-dashboard', {
            user: req.session.user,
            kpis,
            clubs: previewClubs,
            adminEvents: previewEvents,
            venues: previewVenues,
            previewUsers,
            clubMembers,
            allClubsDropdown,
            report: null,
            selectedClubId: null
        });

    } catch (err) {
        console.error('Admin Dashboard Error:', err);
        res.status(500).send('Failed to load admin dashboard.');
    }
};

// GET /admin/clubs - Full Clubs View
exports.getAllClubs = async (req, res) => {
    try {
        const [clubsList] = await db.query(`
            SELECT c.*, u.full_name AS manager_name
            FROM clubs c
            LEFT JOIN users u ON c.manager_id = u.user_id
            ORDER BY FIELD(c.status, 'Pending') DESC, c.club_id ASC
        `);

        const [clubMembers] = await db.query(`
            SELECT e.club_id, u.user_id, u.full_name, u.student_id
            FROM enrolled e
            JOIN users u ON e.user_id = u.user_id
            WHERE e.status = 'Approved'
        `);

        res.render('admin-clubs', {
            currentUser: req.session.user,
            clubsList,
            clubMembers
        });

    } catch (err) {
        console.error('Fetch all clubs error:', err);
        res.status(500).send('Failed to fetch clubs list');
    }
};

// GET /admin/events - Full Events View
exports.getAllEvents = async (req, res) => {
    try {
        const [eventsList] = await db.query(`
            SELECT e.*, c.club_name, u.full_name AS manager_name,
                   v.building, v.room_name
            FROM events e
            JOIN clubs c ON e.club_id = c.club_id
            LEFT JOIN users u ON c.manager_id = u.user_id
            JOIN venues v ON e.venue_id = v.venue_id
            ORDER BY FIELD(
                e.status,
                'Pending', 'Upcoming', 'Full', 'Ongoing',
                'Completed', 'Rejected', 'Cancelled'
            ) ASC, e.start_date ASC
        `);

        res.render('admin-events', {
            currentUser: req.session.user,
            eventsList
        });

    } catch (err) {
        console.error('Fetch all events error:', err);
        res.status(500).send('Failed to fetch events list');
    }
};

// GET /admin/venues - Full Venues View
exports.getAllVenues = async (req, res) => {
    try {
        const [venuesList] = await db.query(`
            SELECT * FROM venues ORDER BY venue_id ASC
        `);

        res.render('admin-venues', {
            currentUser: req.session.user,
            venuesList
        });

    } catch (err) {
        console.error('Fetch all venues error:', err);
        res.status(500).send('Failed to fetch venues list');
    }
};

// GET /admin/users - List all users with filter
exports.getAllUsers = async (req, res) => {
    try {
        const filter = req.query.role || 'all';

        let sql = `
            SELECT
                u.user_id,
                u.student_id,
                u.full_name,
                u.username,
                u.email,
                u.role,
                u.created_at,
                GROUP_CONCAT(
                    DISTINCT c.club_name
                    ORDER BY c.club_name SEPARATOR ', '
                ) AS active_clubs
            FROM users u
            LEFT JOIN enrolled e
                ON u.user_id = e.user_id
                AND e.status = 'Approved'
            LEFT JOIN clubs c ON e.club_id = c.club_id
        `;

        const params = [];

        if (filter === 'Manager') {
            sql += ` WHERE u.role = 'Manager'`;
        } else if (filter === 'Student') {
            sql += ` WHERE u.role = 'Student'`;
        } else if (filter === 'both') {
            sql += ` WHERE u.role IN ('Student', 'Manager')`;
        }

        sql += ` GROUP BY u.user_id ORDER BY u.user_id ASC`;

        const [usersList] = await db.query(sql, params);

        res.render('admin-users', {
            currentUser: req.session.user,
            usersList,
            currentFilter: filter
        });

    } catch (err) {
        console.error('Fetch users error:', err);
        res.status(500).send('Failed to fetch users list');
    }
};

// GET /admin/users/:id/activity-json
// Fetches complete activity breakdown for the modal
exports.getUserActivityDetails = async (req, res) => {
    const targetUserId = Number(req.params.id);
        const viewer = req.session.user;

    if (!Number.isSafeInteger(targetUserId) || targetUserId <= 0) {
        return res.status(400).json({ error: 'Invalid user ID' });
    }

    try {
                // Managers may only view members of clubs they manage.
        if (viewer.role === 'Manager') {
            const [allowed] = await db.query(
                `SELECT 1
                 FROM enrolled e
                 JOIN clubs c ON e.club_id = c.club_id
                 WHERE e.user_id = ?
                   AND c.manager_id = ?
                 LIMIT 1`,
                [targetUserId, viewer.user_id]
            );

            if (allowed.length === 0) {
                return res.status(403).json({ error: 'Forbidden' });
            }
        }
        // A. Basic User Info
        const [users] = await db.query(
            `SELECT user_id, student_id, full_name,
                    username, role, email
             FROM users
             WHERE user_id = ?`,
            [targetUserId]
        );

        if (users.length === 0) {
            return res.status(404).json({
                error: 'User not found'
            });
        }

        // B. Active Clubs Currently Enrolled
        const [activeClubs] = await db.query(
            `SELECT c.club_name, e.join_date
             FROM enrolled e
             JOIN clubs c ON e.club_id = c.club_id
             WHERE e.user_id = ?
               AND e.status = 'Approved'
             ORDER BY e.join_date DESC`,
            [targetUserId]
        );

        // C. Past Resigned Clubs (With Resign Date)
        const [resignedClubs] = await db.query(
            `SELECT c.club_name, e.join_date, e.resign_date
             FROM enrolled e
             JOIN clubs c ON e.club_id = c.club_id
             WHERE e.user_id = ?
               AND e.status = 'Resigned'
             ORDER BY e.resign_date DESC`,
            [targetUserId]
        );

        // D. Active / Upcoming Enrolled Events
        const [upcomingEvents] = await db.query(
            `SELECT ev.title, ev.start_date, ev.end_date,
                    c.club_name, v.room_name, v.building,
                    r.status AS reg_status
             FROM registrations r
             JOIN events ev ON r.event_id = ev.event_id
             JOIN clubs c ON ev.club_id = c.club_id
             LEFT JOIN venues v ON ev.venue_id = v.venue_id
             WHERE r.user_id = ?
               AND r.status = 'Registered'
               AND ev.end_date > NOW()
             ORDER BY ev.start_date ASC`,
            [targetUserId]
        );

        // E. Finished / Past Joined Events
        const [finishedEvents] = await db.query(
            `SELECT ev.title, ev.start_date, ev.end_date,
                    c.club_name, v.room_name, v.building,
                    r.status AS reg_status
             FROM registrations r
             JOIN events ev ON r.event_id = ev.event_id
             JOIN clubs c ON ev.club_id = c.club_id
             LEFT JOIN venues v ON ev.venue_id = v.venue_id
             WHERE r.user_id = ?
               AND (
                   r.status = 'Attended'
                   OR (
                       r.status = 'Registered'
                       AND ev.end_date <= NOW()
                   )
               )
             ORDER BY ev.end_date DESC`,
            [targetUserId]
        );

        return res.json({
            user: users[0],
            activeClubs,
            resignedClubs,
            upcomingEvents,
            finishedEvents
        });

    } catch (err) {
        console.error('Fetch user activity error:', err);

        return res.status(500).json({
            error: 'Failed to fetch user activity'
        });
    }
};

// GET /admin/report/:club_id
// Run Stored Procedure for Club Analytics
// FIX: Preserve all Admin Dashboard preview data after selecting a club.
exports.getClubReport = async (req, res, next) => {
    const clubId = Number(req.params.club_id);

    if (!Number.isSafeInteger(clubId) || clubId <= 0) {
        return res.status(400).send('Invalid club ID');
    }

    try {
        // 1. KPIs
        const [kpiRows] = await db.query(`
            SELECT
                (SELECT COUNT(*) FROM clubs WHERE status = 'Approved') AS total_clubs,
                (SELECT COUNT(*) FROM clubs WHERE status = 'Pending') AS pending_clubs,
                (SELECT COUNT(*) FROM events WHERE status = 'Upcoming') AS upcoming_events,
                (SELECT COUNT(*) FROM events WHERE status = 'Pending') AS pending_events,
                (SELECT COUNT(*) FROM users) AS total_users
        `);

        const kpis = kpiRows[0];

        // 2. Preview 5 Clubs
        const [previewClubs] = await db.query(`
            SELECT c.*, u.full_name AS manager_name
            FROM clubs c
            LEFT JOIN users u ON c.manager_id = u.user_id
            ORDER BY FIELD(c.status, 'Pending') DESC, c.club_id ASC
            LIMIT 5
        `);

        // 3. Preview 5 Events
        const [previewEvents] = await db.query(`
            SELECT e.*, c.club_name, u.full_name AS manager_name,
                   v.building, v.room_name
            FROM events e
            JOIN clubs c ON e.club_id = c.club_id
            LEFT JOIN users u ON c.manager_id = u.user_id
            JOIN venues v ON e.venue_id = v.venue_id
            ORDER BY FIELD(
                e.status,
                'Pending', 'Upcoming', 'Full', 'Ongoing',
                'Completed', 'Rejected', 'Cancelled'
            ) ASC, e.start_date ASC
            LIMIT 5
        `);

        // 4. Preview 5 Venues
        const [previewVenues] = await db.query(`
            SELECT *
            FROM venues
            ORDER BY venue_id ASC
            LIMIT 5
        `);

        // 5. Preview 5 Users
        const [previewUsers] = await db.query(`
            SELECT user_id, student_id, full_name,
                   username, email, role
            FROM users
            ORDER BY username ASC
            LIMIT 5
        `);

        // 6. Club members for manager appointment dropdowns
        const [clubMembers] = await db.query(`
            SELECT e.club_id, u.user_id, u.full_name, u.student_id
            FROM enrolled e
            JOIN users u ON e.user_id = u.user_id
            WHERE e.status = 'Approved'
        `);

        // 7. All clubs for report dropdown
        const [allClubsDropdown] = await db.query(`
            SELECT club_id, club_name
            FROM clubs
            ORDER BY club_name ASC
        `);

        // 8. Execute original Stored Procedure
        const [procedureResult] = await db.query(
            'CALL generate_club_performance_report(?)',
            [clubId]
        );

        const reportData = procedureResult[0]?.[0] || null;
        const finishedEvents = procedureResult[1] || [];

        // 9. Render with all dashboard data
        return res.render('admin-dashboard', {
            user: req.session.user,
            kpis,
            adminKpis: kpis,
            clubs: previewClubs,
            adminEvents: previewEvents,
            venues: previewVenues,
            previewUsers,
            clubMembers,
            allClubsDropdown,
            report: reportData,
            finishedEvents,
            selectedClubId: clubId
        });

    } catch (err) {
        console.error('Report Generation Error:', err);

        return res.status(500).render('error', {
            message: 'Failed to generate performance report.'
        });
    }
};

// POST /admin/clubs/:id/status
// Approve Club + Promote Student to Manager
// Or suspend an approved club
// POST /admin/clubs/:id/status
// Approve Club + Promote Student to Manager, Suspend, or Reject
exports.updateClubStatus = async (req, res, next) => {
    const clubId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isSafeInteger(clubId) || clubId <= 0) {
        return res.status(400).send('Invalid club ID');
    }

    // Allow Approved, Suspended, and Rejected
    if (!['Approved', 'Suspended', 'Rejected'].includes(status)) {
        return res.status(400).send('Invalid club status');
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [clubs] = await connection.execute(
            `SELECT club_id, manager_id, status
       FROM clubs
       WHERE club_id = ?
       FOR UPDATE`,
            [clubId]
        );

        if (clubs.length === 0) {
            await connection.rollback();
            return res.status(404).send('Club not found');
        }

        const club = clubs[0];

        // CASE 1: Admin approves a pending club (promote proposer to manager)
        if (status === 'Approved' && club.status === 'Pending') {
            if (!club.manager_id) {
                await connection.rollback();
                return res.status(400).send('Club has no proposer assigned');
            }

            const [users] = await connection.execute(
                `SELECT user_id, role FROM users WHERE user_id = ? FOR UPDATE`,
                [club.manager_id]
            );

            if (users.length === 0) {
                await connection.rollback();
                return res.status(404).send('Proposer not found');
            }

            if (users[0].role !== 'Student' && users[0].role !== 'Manager') {
                await connection.rollback();
                return res.status(409).send('Proposer has an invalid role');
            }

            // Approve the club
            await connection.execute(
                `UPDATE clubs SET status = 'Approved' WHERE club_id = ?`,
                [clubId]
            );

            // Promote Student to Manager
            if (users[0].role === 'Student') {
                await connection.execute(
                    `UPDATE users SET role = 'Manager' WHERE user_id = ?`,
                    [club.manager_id]
                );
            }

            // Ensure manager is an Approved member
            await connection.execute(
                `INSERT INTO enrolled (club_id, user_id, status, join_date, resign_date)
         VALUES (?, ?, 'Approved', CURRENT_TIMESTAMP, NULL)
         ON DUPLICATE KEY UPDATE status = 'Approved', resign_date = NULL`,
                [clubId, club.manager_id]
            );

            // CASE 2: Admin reactivates a suspended or rejected club
        } else if (status === 'Approved' && (club.status === 'Suspended' || club.status === 'Rejected')) {
            await connection.execute(
                `UPDATE clubs SET status = 'Approved' WHERE club_id = ?`,
                [clubId]
            );

            // CASE 3: Admin suspends an approved OR pending club
        } else if (status === 'Suspended' && (club.status === 'Approved' || club.status === 'Pending')) {
            await connection.execute(
                `UPDATE clubs SET status = 'Suspended' WHERE club_id = ?`,
                [clubId]
            );

            // Cancel all active events including Ongoing
            await connection.execute(
                `UPDATE events
         SET status = 'Cancelled', current_attendees = 0
         WHERE club_id = ? AND status IN ('Pending', 'Upcoming', 'Full', 'Ongoing')`,
                [clubId]
            );

            // Cancel all active student registrations for these events
            await connection.execute(
                `UPDATE registrations r
         JOIN events e ON r.event_id = e.event_id
         SET r.status = 'Cancelled'
         WHERE e.club_id = ? AND r.status = 'Registered'`,
                [clubId]
            );

            // CASE 4: Admin rejects a pending club
        } else if (status === 'Rejected' && club.status === 'Pending') {
            await connection.execute(
                `UPDATE clubs SET status = 'Rejected' WHERE club_id = ?`,
                [clubId]
            );
        } else {
            await connection.rollback();
            return res.status(409).send('Invalid club status transition');
        }

        await connection.commit();

        // Redirect back to whichever page sent the request
        const referer = req.get('Referrer');
        return res.redirect(referer && referer.includes('/admin/clubs') ? '/admin/clubs' : '/admin');
    } catch (err) {
        if (connection) {
            try { await connection.rollback(); } catch (e) { }
        }
        console.error('Update Club Error:', err);
        return res.status(500).send('Failed to update club status');
    } finally {
        if (connection) connection.release();
    }
};

// POST /admin/venues - Add a New Venue
exports.createVenue = async (req, res, next) => {
    const { building, room_name, capacity } = req.body;

    try {
        await db.execute(
            `INSERT INTO venues
             (building, room_name, capacity)
             VALUES (?, ?, ?)`,
            [
                building.trim(),
                room_name.trim(),
                parseInt(capacity, 10)
            ]
        );

        res.redirect('/admin');

    } catch (err) {
        console.error('Create Venue Error:', err);

        res.render('error', {
            message: 'Failed to add venue.'
        });
    }
};

// POST /admin/venues/:id/capacity
// Update Venue Capacity
exports.updateVenueCapacity = async (req, res, next) => {
    const venueId = req.params.id;
    const { capacity } = req.body;

    try {
        await db.execute(
            `UPDATE venues
             SET capacity = ?
             WHERE venue_id = ?`,
            [
                parseInt(capacity, 10),
                venueId
            ]
        );

        res.redirect('/admin');

    } catch (err) {
        console.error('Update Venue Error:', err);

        res.render('error', {
            message: 'Failed to update venue capacity.'
        });
    }
};

// ==============================================================
// POST /admin/clubs/:id/remove-manager
// Remove manager from club, set manager_id to NULL,
// and demote to 'Student' if they manage no other clubs.
// ==============================================================

exports.removeManager = async (req, res) => {
    const clubId = Number(req.params.id);

    if (!Number.isSafeInteger(clubId) || clubId <= 0) {
        return res.status(400).send('Invalid club ID');
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 1. Get current manager
        const [clubs] = await connection.execute(
            `SELECT club_id, manager_id
             FROM clubs
             WHERE club_id = ?
             FOR UPDATE`,
            [clubId]
        );

        if (clubs.length === 0) {
            await connection.rollback();
            return res.status(404).send('Club not found');
        }

        const oldManagerId = clubs[0].manager_id;

        if (!oldManagerId) {
            await connection.rollback();

            return res.status(400).send(
                'This club currently has no manager.'
            );
        }

        // 2. Set club manager to NULL
        await connection.execute(
            `UPDATE clubs
             SET manager_id = NULL
             WHERE club_id = ?`,
            [clubId]
        );

        // 3. Demote role to Student if no other clubs managed
        const [otherClubs] = await connection.execute(
            `SELECT COUNT(*) AS count
             FROM clubs
             WHERE manager_id = ?
               AND club_id != ?
               AND status = 'Approved'`,
            [oldManagerId, clubId]
        );

        if (otherClubs[0].count === 0) {
            await connection.execute(
                `UPDATE users
                 SET role = 'Student'
                 WHERE user_id = ?
                   AND role = 'Manager'`,
                [oldManagerId]
            );
        }

        // 4. Former manager remains an Approved member
        await connection.execute(
            `INSERT INTO enrolled
                (club_id, user_id, status, join_date, resign_date)
             VALUES (?, ?, 'Approved', CURRENT_TIMESTAMP, NULL)
             ON DUPLICATE KEY UPDATE
                status = 'Approved',
                resign_date = NULL`,
            [clubId, oldManagerId]
        );

        await connection.commit();
        return res.redirect('/admin');

    } catch (err) {
        if (connection) {
            await connection.rollback();
        }

        console.error('Remove Manager Error:', err);

        return res.status(500).send(
            'Failed to remove club manager.'
        );

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==============================================================
// POST /admin/clubs/:id/appoint-manager
// Appoint an active member of this club as Manager and promote them.
// ==============================================================

exports.appointManager = async (req, res) => {
    const clubId = Number(req.params.id);
    const newManagerId = Number(req.body.user_id);

    if (
        !Number.isSafeInteger(clubId) ||
        clubId <= 0 ||
        !Number.isSafeInteger(newManagerId) ||
        newManagerId <= 0
    ) {
        return res.status(400).send(
            'Invalid club or student ID'
        );
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 1. Lock club row
        const [clubs] = await connection.execute(
            `SELECT club_id, status
             FROM clubs
             WHERE club_id = ?
             FOR UPDATE`,
            [clubId]
        );

        if (clubs.length === 0) {
            await connection.rollback();
            return res.status(404).send('Club not found');
        }

        // 2. Verify approved membership
        const [membership] = await connection.execute(
            `SELECT membership_id
             FROM enrolled
             WHERE club_id = ?
               AND user_id = ?
               AND status = 'Approved'
             FOR UPDATE`,
            [clubId, newManagerId]
        );

        if (membership.length === 0) {
            await connection.rollback();

            return res.status(400).send(
                'The selected user must be an approved member of this club.'
            );
        }

        // 3. Assign user as club manager
        await connection.execute(
            `UPDATE clubs
             SET manager_id = ?
             WHERE club_id = ?`,
            [newManagerId, clubId]
        );

        // 4. Promote user to Manager
        await connection.execute(
            `UPDATE users
             SET role = 'Manager'
             WHERE user_id = ?`,
            [newManagerId]
        );

        await connection.commit();
        return res.redirect('/admin');

    } catch (err) {
        if (connection) {
            await connection.rollback();
        }

        console.error('Appoint Manager Error:', err);

        return res.status(500).send(
            'Failed to appoint club manager.'
        );

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==============================================================
// POST /admin/events/:id/status
// Approve or Reject an event submitted by a Manager
// ==============================================================

exports.updateEventStatus = async (req, res, next) => {
    const eventId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isSafeInteger(eventId) || eventId <= 0) {
        return res.status(400).send('Invalid event ID');
    }

    // Only allow statuses supported by this Admin action.
    if (!['Upcoming', 'Rejected', 'Cancelled'].includes(status)) {
        return res.status(400).send('Invalid event status');
    }

    let connection;

    try {
        if (status === 'Upcoming') {
            connection = await db.getConnection();
            await connection.beginTransaction();

            // Preserve the original stored procedure.
            // It handles approval and conflicting pending events.
            await connection.query(
                'CALL sp_approve_event(?)',
                [eventId]
            );

            // An approved event with all seats occupied
            // must have status Full, not Upcoming.
            await connection.execute(
                `UPDATE events
                 SET status = CASE
                     WHEN current_attendees >= max_capacity
                         THEN 'Full'
                     ELSE 'Upcoming'
                 END
                 WHERE event_id = ?
                   AND status = 'Upcoming'`,
                [eventId]
            );

            await connection.commit();

        } else {
            // The existing event trigger cancels active registrations.
            // Reset the cached attendee count in the same SQL statement.
            await db.execute(
                `UPDATE events
                 SET status = ?,
                     current_attendees = 0
                 WHERE event_id = ?`,
                [status, eventId]
            );
        }

        return res.redirect('/admin');

    } catch (err) {
        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackErr) {
                console.error(
                    'Event Approval Rollback Error:',
                    rollbackErr
                );
            }
        }

        console.error('Update Event Status Error:', err);

        return res.status(400).render('error', {
            message: err.sqlMessage ||
                'Failed to update event status.'
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==============================================================
// DELETE /admin/users/:id/delete - Delete User
// ==============================================================
exports.deleteUser = async (req, res) => {
    const targetUserId = Number(req.params.id);
    const currentAdminId = req.session?.user?.user_id;

    if (!Number.isSafeInteger(targetUserId) || targetUserId <= 0) {
        return res.status(400).send('Invalid user ID');
    }

    // Prevent admin from deleting themselves
    if (targetUserId === currentAdminId) {
        return res.status(400).render('error', {
            message: 'You cannot delete your own admin account.'
        });
    }

    try {
        // Check user exists and is not an Admin
        const [users] = await db.execute(
            'SELECT user_id, role FROM users WHERE user_id = ?',
            [targetUserId]
        );

        if (users.length === 0) {
            return res.status(404).send('User not found');
        }

        if (users[0].role === 'Admin') {
            return res.status(403).render('error', {
                message: 'Administrator accounts cannot be deleted.'
            });
        }

        // Execute DELETE (foreign keys will CASCADE or SET NULL automatically)
        await db.execute('DELETE FROM users WHERE user_id = ?', [targetUserId]);

        return res.redirect('/admin/users');
    } catch (err) {
        console.error('Delete User Error:', err);
        return res.status(500).render('error', {
            message: 'Failed to delete user.'
        });
    }
};

// ==============================================================
// DELETE /admin/clubs/:id/delete - Delete Club
// Cancels all Upcoming, Full, Ongoing, and Pending events & tickets first
// ==============================================================
exports.deleteClub = async (req, res) => {
    const clubId = Number(req.params.id);

    if (!Number.isSafeInteger(clubId) || clubId <= 0) {
        return res.status(400).send('Invalid club ID');
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [clubs] = await connection.execute(
            'SELECT club_id, status FROM clubs WHERE club_id = ? FOR UPDATE',
            [clubId]
        );

        if (clubs.length === 0) {
            await connection.rollback();
            return res.status(404).send('Club not found');
        }

        // Only allow deletion if status is neither Approved nor Pending (e.g. Suspended / Rejected)
        if (clubs[0].status === 'Approved' || clubs[0].status === 'Pending') {
            await connection.rollback();
            return res.status(400).render('error', {
                message: 'Only Suspended or Rejected clubs can be permanently deleted.'
            });
        }

        // 1. Explicitly cancel all Upcoming, Full, Ongoing, and Pending events
        await connection.execute(
            `UPDATE events
       SET status = 'Cancelled', current_attendees = 0
       WHERE club_id = ? 
       AND status IN ('Upcoming', 'Full', 'Ongoing', 'Pending')`,
            [clubId]
        );

        // 2. Explicitly cancel all active student tickets for this club's events
        await connection.execute(
            `UPDATE registrations r
       JOIN events e ON r.event_id = e.event_id
       SET r.status = 'Cancelled'
       WHERE e.club_id = ? AND r.status = 'Registered'`,
            [clubId]
        );

        // 3. Delete the club (cascading foreign keys cleanly delete children)
        await connection.execute('DELETE FROM clubs WHERE club_id = ?', [clubId]);

        await connection.commit();

        const referer = req.get('Referrer');
        return res.redirect(referer && referer.includes('/admin/clubs') ? '/admin/clubs' : '/admin');
    } catch (err) {
        if (connection) {
            try { await connection.rollback(); } catch (e) { }
        }
        console.error('Delete Club Error:', err);
        return res.status(500).render('error', {
            message: 'Failed to delete club.'
        });
    } finally {
        if (connection) connection.release();
    }
};
// ==============================================================
// DELETE /admin/events/:id/delete - Delete Event (Finished / Cancelled / Rejected)
// ==============================================================
exports.deleteEvent = async (req, res) => {
    const eventId = Number(req.params.id);

    if (!Number.isSafeInteger(eventId) || eventId <= 0) {
        return res.status(400).send('Invalid event ID');
    }

    try {
        const [events] = await db.execute(
            'SELECT event_id, status FROM events WHERE event_id = ?',
            [eventId]
        );

        if (events.length === 0) {
            return res.status(404).send('Event not found');
        }

        // Only allow deletion if status is NOT Upcoming, Full, Pending, or Ongoing
        const activeStatuses = ['Upcoming', 'Full', 'Pending', 'Ongoing'];
        if (activeStatuses.includes(events[0].status)) {
            return res.status(400).render('error', {
                message: 'Active or pending events cannot be deleted. Cancel them first.'
            });
        }

        await db.execute('DELETE FROM events WHERE event_id = ?', [eventId]);

        const referer = req.get('Referrer');
        return res.redirect(referer && referer.includes('/admin/events') ? '/admin/events' : '/admin');
    } catch (err) {
        console.error('Delete Event Error:', err);
        return res.status(500).render('error', {
            message: 'Failed to delete event.'
        });
    }
};

// ==============================================================
// DELETE /admin/venues/:id/delete - Delete Venue
// ==============================================================
exports.deleteVenue = async (req, res) => {
    const venueId = Number(req.params.id);

    if (!Number.isSafeInteger(venueId) || venueId <= 0) {
        return res.status(400).send('Invalid venue ID');
    }

    try {
        // Check if any events reference this venue (due to ON DELETE RESTRICT)
        const [events] = await db.execute(
            'SELECT COUNT(*) AS count FROM events WHERE venue_id = ?',
            [venueId]
        );

        if (events[0].count > 0) {
            return res.status(400).render('error', {
                message: 'Cannot delete venue: One or more events are currently scheduled at or assigned to this venue.'
            });
        }

        await db.execute('DELETE FROM venues WHERE venue_id = ?', [venueId]);

        const referer = req.get('Referrer');
        return res.redirect(referer && referer.includes('/admin/venues') ? '/admin/venues' : '/admin');
    } catch (err) {
        console.error('Delete Venue Error:', err);
        return res.status(500).render('error', {
            message: 'Failed to delete venue.'
        });
    }
};