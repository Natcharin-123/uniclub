// controllers\clubs.controller.js

const pool = require('../config/db');

// ==========================================
// 3.1 Clubs Directory - READ
// ==========================================
const getClubs = async (req, res) => {
    try {
        const q = (req.query.q || '').trim();
        const currentUser = req.session?.user;
        const studentUserId = currentUser?.role === 'Student' ? currentUser.user_id : null;

        let sql = `
      SELECT
        c.club_id,
        c.club_name,
        c.description,
        c.manager_id,
        c.status,
        c.created_at,
        u.full_name AS manager_name,
        e.status AS membership_status
      FROM clubs c
      LEFT JOIN users u ON c.manager_id = u.user_id
      LEFT JOIN enrolled e ON e.club_id = c.club_id AND e.user_id = ?
      WHERE 1=1
    `;

        const params = [studentUserId];

        // Filter club status based on user role:
        if (!currentUser) {
            // Guests ONLY see Approved clubs
            sql += ` AND c.status = 'Approved'`;
        } else if (currentUser.role === 'Student') {
            // Students see Approved clubs + any Pending/Rejected clubs THEY proposed!
            sql += ` AND (c.status = 'Approved' OR c.manager_id = ?)`;
            params.push(currentUser.user_id);
        } else if (currentUser.role === 'Manager') {
            // Managers see Approved clubs + their own clubs
            sql += ` AND (c.status = 'Approved' OR c.manager_id = ?)`;
            params.push(currentUser.user_id);
        }
        // Admins see all clubs without status restrictions

        if (q) {
            sql += ` AND (c.club_name LIKE ? OR c.description LIKE ?)`;
            params.push(`%${q}%`, `%${q}%`);
        }

        sql += ` ORDER BY c.club_name ASC`;

        const [clubs] = await pool.query(sql, params);

        // Render clean view (events are not attached to remove clutter)
        return res.render('clubs/index', { clubs, q });
    } catch (error) {
        console.error('Error loading clubs:', error);
        return res.status(500).send('Failed to load clubs');
    }
};

// ==========================================
// 3.2 Join Club - CREATE / REJOIN
// ==========================================
const joinClub = async (req, res) => {
    let connection;

    try {
        const userId = req.session.user.user_id;
        const clubId = Number(req.body.club_id);

        if (!Number.isInteger(clubId) || clubId <= 0) {
            return res.status(400).send('Invalid club ID');
        }

        connection = await pool.getConnection();
        await connection.beginTransaction();

        // Check that the club is approved
        const [clubs] = await connection.query(
            `SELECT club_id
             FROM clubs
             WHERE club_id = ?
               AND status = 'Approved'
             FOR UPDATE`,
            [clubId]
        );

        if (clubs.length === 0) {
            await connection.rollback();
            return res.status(404).send('Approved club not found');
        }

        // Check existing membership
        const [memberships] = await connection.query(
            `SELECT membership_id, status
             FROM enrolled
             WHERE club_id = ?
               AND user_id = ?
             FOR UPDATE`,
            [clubId, userId]
        );

        if (memberships.length === 0) {
            // First-time join
            await connection.query(
                `INSERT INTO enrolled
                    (club_id, user_id, status, join_date, resign_date)
                 VALUES (?, ?, 'Pending', NULL, NULL)`,
                [clubId, userId]
            );

        } else if (memberships[0].status === 'Resigned' || memberships[0].status === 'Cancelled') {
            // Rejoin after resignation or cancellation
            await connection.query(
                `UPDATE enrolled
     SET status = 'Pending',
         join_date = NULL,
         resign_date = NULL
     WHERE membership_id = ?
       AND status IN ('Resigned', 'Cancelled')`,
                [memberships[0].membership_id]
            );
        } else {
            // Pending, Approved, or Rejected
            await connection.rollback();
            return res.status(409).send(
                'You already have a membership record for this club'
            );
        }

        await connection.commit();
        return res.redirect('/clubs');

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).send(
                'You already have a membership record for this club'
            );
        }

        console.error('Error joining club:', error);
        return res.status(500).send('Failed to join club');

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==========================================
// 3.2 Manager Approve / Reject Membership
// ==========================================

const updateMembershipStatus = async (req, res) => {
    try {
        const user = req.session.user;
        const clubId = Number(req.params.id);
        const membershipId = Number(req.params.membership_id);
        const { status } = req.body;

        if (
            !Number.isInteger(clubId) || clubId <= 0 ||
            !Number.isInteger(membershipId) || membershipId <= 0
        ) {
            return res.status(400).send('Invalid ID');
        }

        if (!['Approved', 'Rejected', 'Resigned'].includes(status)) {
            return res.status(400).send('Invalid membership status');
        }

        const [clubs] = await pool.query(
            `SELECT club_id, manager_id
             FROM clubs
             WHERE club_id = ?`,
            [clubId]
        );

        if (clubs.length === 0) {
            return res.status(404).send('Club not found');
        }

        const isAdmin = user.role === 'Admin';
        const isOwnManager =
            user.role === 'Manager' &&
            Number(clubs[0].manager_id) === Number(user.user_id);


        if (!isAdmin && !isOwnManager) {
            return res.status(403).render('error', {
                message: 'Access denied. You do not have permission to manage this club’s membership requests.'
            });
        }
        // Allowed membership status transitions
        const allowedTransitions = {
            Pending: ['Approved', 'Rejected'],
            Approved: ['Resigned']
        };

        const [memberships] = await pool.query(
            `SELECT status
     FROM enrolled
     WHERE membership_id = ?
       AND club_id = ?`,
            [membershipId, clubId]
        );

        if (memberships.length === 0) {
            return res.status(404).send('Membership not found');
        }

        const currentStatus = memberships[0].status;

        if (!allowedTransitions[currentStatus]?.includes(status)) {
            return res.status(400).send(
                `Cannot change membership status from ${currentStatus} to ${status}`
            );
        }
        const [result] = await pool.query(
            `UPDATE enrolled
     SET status = ?,
         join_date = CASE
             WHEN ? = 'Approved' THEN NOW()
             WHEN ? = 'Pending' THEN NULL
             ELSE join_date
         END,
         resign_date = CASE
             WHEN ? = 'Resigned' THEN NOW()
             WHEN ? = 'Pending' THEN NULL
             ELSE resign_date
         END
     WHERE membership_id = ?
       AND club_id = ?
       AND status = ?`,
            [
                status,
                status,
                status,
                status,
                status,
                membershipId,
                clubId,
                currentStatus
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(409).send(
                'Membership status has changed. Please refresh and try again.'
            );
        }

        return res.redirect(`/clubs/${clubId}/members`);

    } catch (error) {
        console.error('Error updating membership:', error);
        return res.status(500).send('Failed to update membership');
    }
};


// ==========================================
// 3.2 Resign Club - UPDATE
// ==========================================
const resignClub = async (req, res) => {
    try {
        const userId = req.session.user.user_id;
        const clubId = Number(req.params.id);

        if (!Number.isInteger(clubId) || clubId <= 0) {
            return res.status(400).send('Invalid club ID');
        }

        const [result] = await pool.query(
            `UPDATE enrolled
             SET status = 'Resigned',
                resign_date = NOW()
             WHERE club_id = ?
               AND user_id = ?
               AND status = 'Approved'`,
            [clubId, userId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).send(
                'Approved membership not found'
            );
        }

        return res.redirect('/clubs');

    } catch (error) {
        console.error('Error resigning from club:', error);
        return res.status(500).send('Failed to resign from club');
    }
};

// ==========================================
// 3.5 Edit Club - Display Form
// ==========================================

const getEditClub = async (req, res) => {
    try {
        const clubId = Number(req.params.id);
        const user = req.session.user;

        if (!Number.isInteger(clubId) || clubId <= 0) {
            return res.status(400).send('Invalid club ID');
        }

        const [clubs] = await pool.query(
            `SELECT
                club_id,
                club_name,
                description,
                manager_id,
                status
             FROM clubs
             WHERE club_id = ?`,
            [clubId]
        );

        if (clubs.length === 0) {
            return res.status(404).send('Club not found');
        }

        const isAdmin = user.role === 'Admin';
        const isOwnManager =
            user.role === 'Manager' &&
            Number(clubs[0].manager_id) === Number(user.user_id);



        if (!isAdmin && !isOwnManager) {
            return res.status(403).render('error', {
                message: 'You cannot edit this club.'
            });
        }

        return res.render('clubs/edit', {
            club: clubs[0],
            error: null
        });

    } catch (error) {
        console.error('Error loading edit club form:', error);
        return res.status(500).send(
            'Failed to load edit club form'
        );
    }
};


// ==========================================
// 3.5 Edit Club - Save Changes
// ==========================================

const updateClub = async (req, res) => {
    try {
        const clubId = Number(req.params.id);
        const user = req.session.user;

        const clubName =
            typeof req.body.club_name === 'string'
                ? req.body.club_name.trim()
                : '';

        const description =
            typeof req.body.description === 'string'
                ? req.body.description.trim()
                : '';

        if (!Number.isInteger(clubId) || clubId <= 0) {
            return res.status(400).send('Invalid club ID');
        }

        const [clubs] = await pool.query(
            `SELECT
                club_id,
                club_name,
                description,
                manager_id,
                status
             FROM clubs
             WHERE club_id = ?`,
            [clubId]
        );

        if (clubs.length === 0) {
            return res.status(404).send('Club not found');
        }

        const isAdmin = user.role === 'Admin';
        const isOwnManager =
            user.role === 'Manager' &&
            Number(clubs[0].manager_id) === Number(user.user_id);


        if (!isAdmin && !isOwnManager) {
            return res.status(403).render('error', {
                message: 'You cannot edit this club.'
            });
        }

        if (!clubName || clubName.length > 100) {
            return res.status(400).render('clubs/edit', {
                club: {
                    ...clubs[0],
                    club_name: clubName,
                    description
                },
                error: 'Club name must contain 1-100 characters.'
            });
        }

        if (description.length > 1000) {
            return res.status(400).render('clubs/edit', {
                club: {
                    ...clubs[0],
                    club_name: clubName,
                    description
                },
                error: 'Description must not exceed 1000 characters.'
            });
        }

        const [result] = await pool.query(
            `UPDATE clubs
             SET club_name = ?,
                 description = ?
             WHERE club_id = ?
               AND (? = 'Admin' OR manager_id = ?)`,
            [
                clubName,
                description || null,
                clubId,
                user.role,
                user.user_id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(403).render('error', {
                message: 'You cannot edit this club.'
            });
        }

        return res.redirect('/clubs');

    } catch (error) {
        console.error('Error updating club:', error);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).send(
                'A club with this name already exists.'
            );
        }

        return res.status(500).send('Failed to update club');
    }
};


// ==========================================
// 3.7 Manager Club Roster - READ
// ==========================================
const getClubMembers = async (req, res) => {
    try {
        const clubId = Number(req.params.id);

        if (!Number.isInteger(clubId) || clubId <= 0) {
            return res.status(400).send('Invalid club ID');
        }

        const [clubs] = await pool.query(
            `SELECT club_id, club_name, manager_id
             FROM clubs
             WHERE club_id = ?`,
            [clubId]
        );

        if (clubs.length === 0) {
            return res.status(404).send('Club not found');
        }

        const user = req.session.user;

        if (
            user.role !== 'Admin' &&
            !(
                user.role === 'Manager' &&
                Number(user.user_id) ===
                Number(clubs[0].manager_id)
            )
        ) {

            return res.status(403).render('error', {
                message: 'Access denied. You do not have permission to view this club’s members.'
            });

        }

        const [members] = await pool.query(
            `SELECT
                e.membership_id,
                e.status,
                e.join_date,
                e.resign_date,
                e.created_at,
                u.user_id,
                u.student_id,
                u.full_name,
                u.email
             FROM enrolled e
             JOIN users u
                ON e.user_id = u.user_id
             WHERE e.club_id = ?
             ORDER BY u.full_name ASC`,
            [clubId]
        );

        return res.render('clubs/members', {
            club: clubs[0],
            members
        });

    } catch (error) {
        console.error('Error loading club members:', error);
        return res.status(500).send('Failed to load club members');
    }
};


// ==========================================
// 3.9 Create Club - Display Form
// ==========================================
// ==========================================
// 3.9 Create Club - Display Form
// ==========================================
const getCreateClub = async (req, res) => {
    try {
        const userId = Number(req.session?.user?.user_id);

        // Check if this student already has a pending club proposal
        const [pendingClubs] = await pool.query(
            `SELECT club_id, club_name 
       FROM clubs 
       WHERE manager_id = ? AND status = 'Pending'`,
            [userId]
        );

        // If they already sent a request that is still pending, block with an error
        if (pendingClubs.length > 0) {
            return res.status(400).render('error', {
                message: `You already submitted a club proposal ("${pendingClubs[0].club_name}") that is currently Pending administrator approval. You cannot submit another club proposal until your existing one has been reviewed.`
            });
        }

        return res.render('clubs/create', {
            error: null,
            formData: {
                club_name: '',
                description: ''
            }
        });
    } catch (error) {
        console.error('Error loading create club form:', error);
        return res.status(500).render('error', {
            message: 'Failed to open club creation form.'
        });
    }
};

// ==========================================
// 3.9 Create Club - Submit Proposal
// ==========================================
const createClub = async (req, res) => {
    const clubName =
        typeof req.body.club_name === 'string'
            ? req.body.club_name.trim()
            : '';

    const description =
        typeof req.body.description === 'string'
            ? req.body.description.trim()
            : '';

    const formData = {
        club_name: clubName,
        description
    };

    const showError = (message, status = 400) => {
        return res.status(status).render('clubs/create', {
            error: message,
            formData
        });
    };

    if (!clubName || clubName.length > 100) {
        return showError(
            'Club name must contain 1-100 characters.'
        );
    }

    if (description.length > 1000) {
        return showError(
            'Description must not exceed 1000 characters.'
        );
    }

    const userId = Number(req.session.user.user_id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
        return res.status(401).send('Invalid user session');
    }

    let connection;

    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        // Verify role from database, not only session
        const [users] = await connection.execute(
            `SELECT user_id, role
              FROM users
              WHERE user_id = ?
              FOR UPDATE`,
            [userId]
        );

        if (
            users.length === 0 ||
            users[0].role !== 'Student'
        ) {
            await connection.rollback();
            return res.status(403).send(
                'Only students can propose a new club.'
            );
        }

        // PASTE HERE: Check if this user already has a pending club request
        const [existingPending] = await connection.execute(
            `SELECT club_id, club_name 
       FROM clubs 
       WHERE manager_id = ? AND status = 'Pending' 
       FOR UPDATE`,
            [userId]
        );

        if (existingPending.length > 0) {
            await connection.rollback();
            return showError(
                `You already have a pending proposal ("${existingPending[0].club_name}") awaiting administrator review.`
            );
        }

        // Save proposer in manager_id, but keep role Student
        const [result] = await connection.execute(
            `INSERT INTO clubs
      (club_name, description, manager_id, status)
      VALUES (?, ?, ?, 'Pending')`,
            [
                clubName,
                description || null,
                userId
            ]
        );

        await connection.commit();

        return res.redirect('/clubs');

    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error('Rollback Error:', rollbackError);
            }
        }

        console.error('Error creating club:', error);

        if (error.code === 'ER_DUP_ENTRY') {
            return showError(
                'A club with this name already exists.',
                409
            );
        }

        return res.status(500).send(
            'Failed to create club proposal.'
        );

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==========================================
// View Club Details
// ==========================================
const getClubDetails = async (req, res) => {
    try {
        const clubId = Number(req.params.id);

        if (!Number.isInteger(clubId) || clubId <= 0) {
            return res.status(400).send('Invalid club ID');
        }


        const [clubs] = await pool.query(
            `SELECT
        c.club_id,
        c.club_name,
        c.description,
        c.manager_id,
        c.status,
        u.full_name AS manager_name
        FROM clubs c
        LEFT JOIN users u
        ON c.manager_id = u.user_id
        WHERE c.club_id = ?
        AND c.status = 'Approved'`,
            [clubId]
        );

        if (clubs.length === 0) {
            return res.status(404).send('Club not found');
        }

        const club = clubs[0];
        // Check permission to manage this club
        const currentUser = req.session?.user;

        const canManageClub =
            currentUser?.role === 'Admin' ||
            (
                currentUser?.role === 'Manager' &&
                Number(currentUser.user_id) === Number(club.manager_id)
            );

        // Load members based on permission
        const [members] = await pool.query(
            `SELECT
        e.membership_id,
        e.status,
        e.join_date,
        e.resign_date,
        u.user_id,
        u.student_id,
        u.full_name,
        u.email
        FROM enrolled e
        JOIN users u
        ON e.user_id = u.user_id
        WHERE e.club_id = ?
        AND (? = 1 OR e.status = 'Approved')
        ORDER BY u.full_name ASC`,
            [clubId, canManageClub ? 1 : 0]
        );

        // Total number of approved members
        const approvedMemberCount = members.filter(
            member => member.status === 'Approved'
        ).length;

        // Load club events
        // Load club events
        const [events] = await pool.query(
            `SELECT
        event_id,
        club_id,
        title,
        start_date,
        end_date,
        max_capacity,
        current_attendees,
        status
        FROM events
        WHERE club_id = ?
        AND status != 'Cancelled'
        ORDER BY start_date ASC`,
            [clubId]
        );

        const now = new Date();

        // 1. Only APPROVED upcoming events (Upcoming or Full, ending in future)
        const upcomingEvents = events.filter(
            event => ['Upcoming', 'Full', 'Ongoing'].includes(event.status) && new Date(event.end_date) > now
        );


        // 2. Past events that finished
        const pastEvents = events.filter(
            event => event.status === 'Completed' || new Date(event.end_date) <= now
        );

        // 3. Pending & Rejected events (Pending always sorted above Rejected)
        const pendingRejectedEvents = events.filter(event => ['Pending', 'Rejected'].includes(event.status))
            .sort((a, b) => {
                if (a.status === 'Pending' && b.status !== 'Pending') return -1;
                if (a.status !== 'Pending' && b.status === 'Pending') return 1;
                return new Date(a.start_date) - new Date(b.start_date);
            });

        return res.render('clubs/view', {
            club,
            members,
            approvedMemberCount,
            upcomingEvents,
            pastEvents,
            pendingRejectedEvents, // <-- PASS THIS TO THE VIEW
            canManageClub
        });

    } catch (error) {
        console.error('Error loading club details:', error);
        return res.status(500).send('Failed to load club details');
    }
};

// ==========================================
// Cancel Pending Club Join Request
// ==========================================
const cancelEnrollment = async (req, res) => {
    try {
        const userId = req.session.user.user_id;
        const clubId = Number(req.params.id);

        if (!Number.isInteger(clubId) || clubId <= 0) {
            return res.status(400).send('Invalid club ID');
        }

        const [result] = await pool.query(
            `UPDATE enrolled
       SET status = 'Cancelled'
       WHERE club_id = ?
         AND user_id = ?
         AND status = 'Pending'`,
            [clubId, userId]
        );

        if (result.affectedRows === 0) {
            return res.status(400).send('No pending join request found to cancel.');
        }

        // Redirect back to whichever page made the request
        const referer = req.get('Referrer');
        return res.redirect(referer && referer.includes('/activities') ? '/activities' : '/clubs');
    } catch (error) {
        console.error('Error cancelling join request:', error);
        return res.status(500).send('Failed to cancel join request');
    }
};

// ==========================================
// Export Controllers
// ==========================================

module.exports = {
  getClubs,
  joinClub,
  cancelEnrollment, // <-- ADD THIS
  updateMembershipStatus,
  resignClub,
  getEditClub,
  updateClub,
  getClubMembers,
  getClubDetails,
  getCreateClub,
  createClub
};