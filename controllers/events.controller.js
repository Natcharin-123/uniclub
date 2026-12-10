
 // controllers/events.controller.js

const pool = require('../config/db');

// ==========================================
// Shared Error Page
// ==========================================

const showError = (res, status, message) => {
    return res.status(status).render('error', {
        message
    });
};

// ==========================================
// 3.3 Events Explorer - READ
// ==========================================

const getEvents = async (req, res) => {
    try {
        const q = (req.query.q || '').trim();
        const currentUser = req.session.user;

        // Show only public approved events, including completed events.
        let sql = `
            SELECT
                e.event_id,
                e.club_id,
                e.venue_id,
                e.title,
                e.description,
                e.tags,
                e.start_date,
                e.end_date,
                e.max_capacity,
                e.current_attendees,
                e.status,
                e.created_at,
                c.club_name,
                c.manager_id,
                v.building,
                v.room_name,
                v.capacity AS venue_capacity
            FROM events e
            JOIN clubs c ON e.club_id = c.club_id
            JOIN venues v ON e.venue_id = v.venue_id
            WHERE e.status IN ('Upcoming', 'Full', 'Ongoing', 'Completed')
        `;

        const params = [];

        if (q) {
            sql += `
                AND (
                    e.title LIKE ?
                    OR e.description LIKE ?
                    OR c.club_name LIKE ?
                    OR v.building LIKE ?
                    OR v.room_name LIKE ?
                )
            `;

            const keyword = `%${q}%`;
            params.push(
                keyword,
                keyword,
                keyword,
                keyword,
                keyword
            );
        }

        sql += `
            ORDER BY
                FIELD(e.status, 'Upcoming', 'Full', 'Ongoing', 'Completed'),
                e.start_date ASC
        `;

        const [events] = await pool.query(sql, params);

        const registrations = {};

        if (
            currentUser &&
            ['Student', 'Manager'].includes(currentUser.role)
        ) {
            const [rows] = await pool.query(
                `SELECT event_id, status
                 FROM registrations
                 WHERE user_id = ?`,
                [currentUser.user_id]
            );

            rows.forEach(row => {
                registrations[row.event_id] = row.status;
            });
        }

        return res.render('events/index', {
            events,
            q,
            registrations
        });

    } catch (error) {
        console.error('Error loading events:', error);
        return showError(res, 500, 'Failed to load events.');
    }
};

// ==========================================
// 3.3 Create Event - Display Form
// ==========================================

const getCreateEvent = async (req, res) => {
    try {
        const managerId = req.session.user.user_id;

        const [clubs] = await pool.query(
            `SELECT club_id, club_name
             FROM clubs
             WHERE manager_id = ?
               AND status = 'Approved'
             ORDER BY club_name`,
            [managerId]
        );

        const [venues] = await pool.query(
            `SELECT venue_id, building, room_name, capacity
             FROM venues
             ORDER BY building, room_name`
        );

        return res.render('events/create', {
            clubs,
            venues,
            error: null
        });

    } catch (error) {
        console.error(
            'Error loading create event form:',
            error
        );

        return showError(
            res,
            500,
            'Failed to load create event form.'
        );
    }
};

// ==========================================
// 3.3 Create Event - Save to Database
// ==========================================

const createEvent = async (req, res) => {
    const managerId = req.session.user.user_id;

    const {
        club_id,
        venue_id,
        title,
        description,
        start_date,
        end_date,
        max_capacity
    } = req.body;

    const clubId = Number(club_id);
    const venueId = Number(venue_id);
    const capacity = Number(max_capacity);

    const renderFormError = async (message) => {
        const [clubs] = await pool.query(
            `SELECT club_id, club_name
             FROM clubs
             WHERE manager_id = ?
               AND status = 'Approved'
             ORDER BY club_name`,
            [managerId]
        );

        const [venues] = await pool.query(
            `SELECT venue_id, building, room_name, capacity
             FROM venues
             ORDER BY building, room_name`
        );

        return res.status(400).render('events/create', {
            clubs,
            venues,
            error: message
        });
    };

    try {
        if (
            !Number.isInteger(clubId) ||
            clubId <= 0 ||
            !Number.isInteger(venueId) ||
            venueId <= 0 ||
            !Number.isInteger(capacity) ||
            capacity <= 0 ||
            typeof title !== 'string' ||
            !title.trim() ||
            title.trim().length > 150 ||
            !start_date ||
            !end_date
        ) {
            return await renderFormError(
                'Please complete all required fields.'
            );
        }

        const start = new Date(start_date);
        const end = new Date(end_date);

        if (
            Number.isNaN(start.getTime()) ||
            Number.isNaN(end.getTime()) ||
            end <= start
        ) {
            return await renderFormError(
                'End date must be later than start date.'
            );
        }

        // Preserve the existing create-event date rule.
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        if (start < startOfToday) {
            return await renderFormError(
                'Start date cannot be before today.'
            );
        }

        // Managers can create events only for their own approved clubs.
        const [clubs] = await pool.query(
            `SELECT club_id
             FROM clubs
             WHERE club_id = ?
               AND manager_id = ?
               AND status = 'Approved'`,
            [clubId, managerId]
        );

        if (clubs.length === 0) {
            return await renderFormError(
                'You can only create events for your approved clubs.'
            );
        }

        const [venues] = await pool.query(
            `SELECT venue_id, capacity
             FROM venues
             WHERE venue_id = ?`,
            [venueId]
        );

        if (venues.length === 0) {
            return await renderFormError('Venue not found.');
        }

        if (capacity > Number(venues[0].capacity)) {
            return await renderFormError(
                'Event capacity exceeds venue capacity.'
            );
        }

        const toMySQLDateTime = (value) => {
            return value.replace('T', ' ') + ':00';
        };

        const startSQL = toMySQLDateTime(start_date);
        const endSQL = toMySQLDateTime(end_date);

        // Prevent conflicts with approved events.
        const [conflicts] = await pool.query(
            `SELECT event_id
             FROM events
             WHERE venue_id = ?
               AND status IN ('Upcoming', 'Full', 'Ongoing')
               AND start_date < ?
               AND end_date > ?
             LIMIT 1`,
            [venueId, endSQL, startSQL]
        );

        if (conflicts.length > 0) {
            return await renderFormError(
                'This venue is already booked during the selected time.'
            );
        }

        // New events require Admin approval.
        await pool.query(
            `INSERT INTO events (
                club_id,
                venue_id,
                title,
                description,
                tags,
                start_date,
                end_date,
                max_capacity,
                current_attendees,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'Pending')`,
            [
                clubId,
                venueId,
                title.trim(),
                description || null,
                JSON.stringify([]),
                startSQL,
                endSQL,
                capacity
            ]
        );

        return res.redirect('/events');

    } catch (error) {
        console.error('Error creating event:', error);

        return showError(
            res,
            500,
            'Failed to create event.'
        );
    }
};

// ==========================================
// 3.4 Register / Register Again
// ==========================================

const registerEvent = async (req, res) => {
    const eventId = Number(req.params.id);
    const userId = req.session.user.user_id;

    if (!Number.isInteger(eventId) || eventId <= 0) {
        return showError(res, 400, 'Invalid event ID.');
    }

    let connection;
    let transactionActive = false;

    try {
        connection = await pool.getConnection();

        await connection.beginTransaction();
        transactionActive = true;

        // Lock event to prevent overbooking.
        const [events] = await connection.query(
            `SELECT
                e.event_id,
                e.start_date,
                e.status,
                e.max_capacity,
                c.manager_id
             FROM events e
             JOIN clubs c ON e.club_id = c.club_id
             WHERE e.event_id = ?
             FOR UPDATE`,
            [eventId]
        );

        if (events.length === 0) {
            await connection.rollback();
            transactionActive = false;

            return showError(res, 404, 'Event not found.');
        }

        const event = events[0];

        // Managers cannot register for their own club events.
        if (
            req.session.user.role === 'Manager' &&
            Number(userId) === Number(event.manager_id)
        ) {
            await connection.rollback();
            transactionActive = false;

            return showError(
                res,
                403,
                'Managers cannot register for events of their own clubs.'
            );
        }

        if (
            event.status !== 'Upcoming' ||
            new Date(event.start_date) <= new Date()
        ) {
            await connection.rollback();
            transactionActive = false;

            return showError(
                res,
                400,
                'This event is not open for registration.'
            );
        }

        const [existing] = await connection.query(
            `SELECT reg_id, status
             FROM registrations
             WHERE event_id = ?
               AND user_id = ?`,
            [eventId, userId]
        );

        if (
            existing.length > 0 &&
            existing[0].status !== 'Cancelled'
        ) {
            await connection.rollback();
            transactionActive = false;

            return showError(
                res,
                409,
                'You are already registered for this event.'
            );
        }

        const [[countRow]] = await connection.query(
            `SELECT COUNT(*) AS total
             FROM registrations
             WHERE event_id = ?
               AND status = 'Registered'`,
            [eventId]
        );

        if (
            Number(countRow.total) >=
            Number(event.max_capacity)
        ) {
            await connection.rollback();
            transactionActive = false;

            return showError(
                res,
                409,
                'Event is full. No available seats remain for this event.'
            );
        }

        if (
            existing.length > 0 &&
            existing[0].status === 'Cancelled'
        ) {
            await connection.query(
                `UPDATE registrations
                 SET status = 'Registered',
                     reg_time = NOW()
                 WHERE reg_id = ?`,
                [existing[0].reg_id]
            );
        } else {
            await connection.query(
                `INSERT INTO registrations (
                    event_id,
                    user_id,
                    status
                )
                VALUES (?, ?, 'Registered')`,
                [eventId, userId]
            );
        }

        const newCount = Number(countRow.total) + 1;

        await connection.query(
            `UPDATE events
             SET current_attendees = ?,
                 status = CASE
                     WHEN ? >= max_capacity THEN 'Full'
                     ELSE 'Upcoming'
                 END
             WHERE event_id = ?`,
            [newCount, newCount, eventId]
        );

        await connection.commit();
        transactionActive = false;

        return res.redirect('/events');

    } catch (error) {
        if (connection && transactionActive) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    'Registration rollback error:',
                    rollbackError
                );
            }
        }

        console.error('Error registering event:', error);

        if (error.code === 'ER_DUP_ENTRY') {
            return showError(
                res,
                409,
                'You already have a registration for this event.'
            );
        }

        return showError(
            res,
            500,
            'Failed to register for event.'
        );

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==========================================
// 3.4 Cancel Registration
// ==========================================

const cancelRegistration = async (req, res) => {
    const eventId = Number(req.params.id);
    const userId = req.session.user.user_id;

    if (!Number.isInteger(eventId) || eventId <= 0) {
        return showError(res, 400, 'Invalid event ID.');
    }

    let connection;
    let transactionActive = false;

    try {
        connection = await pool.getConnection();

        await connection.beginTransaction();
        transactionActive = true;

        const [events] = await connection.query(
            `SELECT event_id, start_date
             FROM events
             WHERE event_id = ?
             FOR UPDATE`,
            [eventId]
        );

        if (events.length === 0) {
            await connection.rollback();
            transactionActive = false;

            return showError(res, 404, 'Event not found.');
        }

        if (
            new Date(events[0].start_date) <= new Date()
        ) {
            await connection.rollback();
            transactionActive = false;

            return showError(
                res,
                400,
                'Registration cannot be cancelled after the event starts.'
            );
        }

        const [registrations] = await connection.query(
            `SELECT reg_id
             FROM registrations
             WHERE event_id = ?
               AND user_id = ?
               AND status = 'Registered'`,
            [eventId, userId]
        );

        if (registrations.length === 0) {
            await connection.rollback();
            transactionActive = false;

            return showError(
                res,
                404,
                'No active registration found.'
            );
        }

        await connection.query(
            `UPDATE registrations
             SET status = 'Cancelled'
             WHERE reg_id = ?`,
            [registrations[0].reg_id]
        );

        const [[countRow]] = await connection.query(
            `SELECT COUNT(*) AS total
             FROM registrations
             WHERE event_id = ?
               AND status = 'Registered'`,
            [eventId]
        );

        await connection.query(
            `UPDATE events
             SET current_attendees = ?,
                 status = CASE
                     WHEN status = 'Full' THEN 'Upcoming'
                     ELSE status
                 END
             WHERE event_id = ?`,
            [Number(countRow.total), eventId]
        );

        await connection.commit();
        transactionActive = false;

        return res.redirect('/events');

    } catch (error) {
        if (connection && transactionActive) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    'Cancellation rollback error:',
                    rollbackError
                );
            }
        }

        console.error(
            'Error cancelling registration:',
            error
        );

        return showError(
            res,
            500,
            'Failed to cancel registration.'
        );

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==========================================
// 3.6 Cancel Event - Admin / Own Manager
// ==========================================

const cancelEvent = async (req, res) => {
    const eventId = Number(req.params.id);
    const user = req.session.user;

    if (!Number.isInteger(eventId) || eventId <= 0) {
        return showError(res, 400, 'Invalid event ID.');
    }

    let connection;
    let transactionActive = false;

    try {
        connection = await pool.getConnection();

        await connection.beginTransaction();
        transactionActive = true;

        // Lock the event while checking permission and cancelling.
        const [events] = await connection.query(
            `SELECT
                e.event_id,
                e.status,
                c.manager_id
             FROM events e
             JOIN clubs c ON e.club_id = c.club_id
             WHERE e.event_id = ?
             FOR UPDATE`,
            [eventId]
        );

        if (events.length === 0) {
            await connection.rollback();
            transactionActive = false;

            return showError(res, 404, 'Event not found.');
        }

        const event = events[0];

        const canCancel =
            user.role === 'Admin' ||
            (
                user.role === 'Manager' &&
                Number(user.user_id) === Number(event.manager_id)
            );

        if (!canCancel) {
            await connection.rollback();
            transactionActive = false;

            return showError(
                res,
                403,
                'Access denied. You cannot cancel this event.'
            );
        }

        if (event.status === 'Cancelled') {
            await connection.rollback();
            transactionActive = false;

            return showError(
                res,
                403,
                'Access denied, event not found, or event already cancelled.'
            );
        }

        // The database trigger trg_after_event_cancel
        // automatically changes active registrations to Cancelled.
        await connection.query(
            `UPDATE events
             SET status = 'Cancelled'
             WHERE event_id = ?`,
            [eventId]
        );

        // Keep the displayed attendee count consistent.
        // Do not cancel registrations again:
        // the existing database trigger handles that.
        await connection.query(
            `UPDATE events
             SET current_attendees = 0
             WHERE event_id = ?`,
            [eventId]
        );

        await connection.commit();
        transactionActive = false;

        return res.redirect('/events');

    } catch (error) {
        if (connection && transactionActive) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    'Event cancellation rollback error:',
                    rollbackError
                );
            }
        }

        console.error('Error cancelling event:', error);

        return showError(
            res,
            500,
            'Failed to cancel event.'
        );

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==========================================
// 3.7 Event Attendee Roster
// ==========================================

const getEventRoster = async (req, res) => {
    try {
        const eventId = Number(req.params.id);

        if (!Number.isInteger(eventId) || eventId <= 0) {
            return showError(res, 400, 'Invalid event ID.');
        }

        const [events] = await pool.query(
            `SELECT
                e.event_id,
                e.title,
                e.start_date,
                e.end_date,
                e.club_id,
                c.club_name,
                c.manager_id,
                v.building,
                v.room_name
             FROM events e
             JOIN clubs c ON e.club_id = c.club_id
             JOIN venues v ON e.venue_id = v.venue_id
             WHERE e.event_id = ?`,
            [eventId]
        );

        if (events.length === 0) {
            return showError(res, 404, 'Event not found.');
        }

        const event = events[0];
        const user = req.session.user;

        const canView =
            user.role === 'Admin' ||
            (
                user.role === 'Manager' &&
                Number(user.user_id) ===
                Number(event.manager_id)
            );

        if (!canView) {
            return showError(
                res,
                403,
                'Access denied. You do not have permission to view this event’s attendee roster.'
            );
        }

        const [attendees] = await pool.query(
            `SELECT
                r.reg_id,
                r.reg_time,
                r.status,
                u.user_id,
                u.student_id,
                u.full_name,
                u.email
             FROM registrations r
             JOIN users u ON r.user_id = u.user_id
             WHERE r.event_id = ?
             ORDER BY r.reg_time ASC`,
            [eventId]
        );

        return res.render('events/roster', {
            event,
            attendees
        });

    } catch (error) {
        console.error(
            'Error loading event roster:',
            error
        );

        return showError(
            res,
            500,
            'Failed to load event roster.'
        );
    }
};

// ==========================================
// 3.8 Edit Event - Display Form
// ==========================================

const getEditEvent = async (req, res) => {
    const eventId = Number(req.params.id);
    const user = req.session.user;

    if (!Number.isInteger(eventId) || eventId <= 0) {
        return showError(res, 400, 'Invalid event ID.');
    }

    try {
        const [events] = await pool.query(
            `SELECT
                e.*,
                c.club_name,
                c.manager_id,
                DATE_FORMAT(
                    e.start_date,
                    '%Y-%m-%dT%H:%i'
                ) AS start_date_input,
                DATE_FORMAT(
                    e.end_date,
                    '%Y-%m-%dT%H:%i'
                ) AS end_date_input
             FROM events e
             JOIN clubs c ON e.club_id = c.club_id
             WHERE e.event_id = ?`,
            [eventId]
        );

        if (events.length === 0) {
            return showError(res, 404, 'Event not found.');
        }

        const event = events[0];

        const canEdit =
            user.role === 'Admin' ||
            (
                user.role === 'Manager' &&
                Number(user.user_id) ===
                Number(event.manager_id)
            );

        if (!canEdit) {
            return showError(
                res,
                403,
                'Access denied. You cannot edit this event.'
            );
        }

        if (new Date(event.start_date) <= new Date()) {
            return showError(
                res,
                400,
                'Cannot edit an event that has already started.'
            );
        }

        if (
            !['Pending', 'Upcoming', 'Full']
                .includes(event.status)
        ) {
            return showError(
                res,
                400,
                `Cannot edit an event with status '${event.status}'.`
            );
        }

        const [venues] = await pool.query(
            `SELECT venue_id, building, room_name, capacity
             FROM venues
             ORDER BY building, room_name`
        );

        return res.render('events/edit', {
            event,
            venues,
            error: null
        });

    } catch (error) {
        console.error('Error loading edit event:', error);

        return showError(
            res,
            500,
            'Failed to load edit event form.'
        );
    }
};

// ==========================================
// 3.8 Edit Event - Save Changes
// ==========================================

const updateEvent = async (req, res) => {
    const eventId = Number(req.params.id);
    const user = req.session.user;

    if (!Number.isInteger(eventId) || eventId <= 0) {
        return showError(res, 400, 'Invalid event ID.');
    }

    const {
        venue_id,
        title,
        description,
        start_date,
        end_date,
        max_capacity
    } = req.body;

    const venueId = Number(venue_id);
    const capacity = Number(max_capacity);

    let connection;

    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        // Lock event while updating.
        const [events] = await connection.query(
            `SELECT e.*, c.manager_id
             FROM events e
             JOIN clubs c ON e.club_id = c.club_id
             WHERE e.event_id = ?
             FOR UPDATE`,
            [eventId]
        );

        if (events.length === 0) {
            await connection.rollback();
            return showError(res, 404, 'Event not found.');
        }

        const event = events[0];

        const canEdit =
            user.role === 'Admin' ||
            (
                user.role === 'Manager' &&
                Number(user.user_id) ===
                Number(event.manager_id)
            );

        if (!canEdit) {
            await connection.rollback();

            return showError(
                res,
                403,
                'Access denied. You cannot edit this event.'
            );
        }

        if (new Date(event.start_date) <= new Date()) {
            await connection.rollback();

            return showError(
                res,
                400,
                'Cannot edit an event that has already started.'
            );
        }

        if (
            !['Pending', 'Upcoming', 'Full']
                .includes(event.status)
        ) {
            await connection.rollback();

            return showError(
                res,
                400,
                `Cannot edit an event with status '${event.status}'.`
            );
        }

        if (
            !Number.isInteger(venueId) ||
            venueId <= 0 ||
            !Number.isInteger(capacity) ||
            capacity <= 0 ||
            typeof title !== 'string' ||
            !title.trim() ||
            title.trim().length > 150 ||
            typeof start_date !== 'string' ||
            typeof end_date !== 'string'
        ) {
            await connection.rollback();

            return showError(
                res,
                400,
                'Invalid event information.'
            );
        }

        const start = new Date(start_date);
        const end = new Date(end_date);

        if (
            Number.isNaN(start.getTime()) ||
            Number.isNaN(end.getTime()) ||
            start <= new Date() ||
            end <= start
        ) {
            await connection.rollback();

            return showError(
                res,
                400,
                'Please select valid future event dates.'
            );
        }

        // Validate venue capacity.
        const [venues] = await connection.query(
            `SELECT venue_id, capacity
             FROM venues
             WHERE venue_id = ?`,
            [venueId]
        );

        if (venues.length === 0) {
            await connection.rollback();
            return showError(res, 404, 'Venue not found.');
        }

        if (capacity > Number(venues[0].capacity)) {
            await connection.rollback();

            return showError(
                res,
                400,
                'Event capacity exceeds venue capacity.'
            );
        }

        // Capacity cannot be lower than active registrations.
        const [[registrationCount]] = await connection.query(
            `SELECT COUNT(*) AS total
             FROM registrations
             WHERE event_id = ?
               AND status = 'Registered'`,
            [eventId]
        );

        const activeCount = Number(registrationCount.total);

        if (capacity < activeCount) {
            await connection.rollback();

            return showError(
                res,
                400,
                'Capacity cannot be lower than current registrations.'
            );
        }

        const startSQL = start_date.replace('T', ' ') + ':00';
        const endSQL = end_date.replace('T', ' ') + ':00';

        // Approved events block conflicting venue bookings.
        const [conflicts] = await connection.query(
            `SELECT event_id
             FROM events
             WHERE venue_id = ?
               AND event_id <> ?
               AND status IN ('Upcoming', 'Full', 'Ongoing')
               AND start_date < ?
               AND end_date > ?
             LIMIT 1`,
            [
                venueId,
                eventId,
                endSQL,
                startSQL
            ]
        );

        if (conflicts.length > 0) {
            await connection.rollback();

            return showError(
                res,
                409,
                'This venue is already booked during the selected time.'
            );
        }

        // Smart Re-Approval Logic.
        const oldStart = new Date(event.start_date);
        const oldEnd = new Date(event.end_date);

        const venueChanged =
            Number(event.venue_id) !== venueId;

        const timeExpanded =
            start < oldStart || end > oldEnd;

        let targetStatus;

        if (user.role === 'Admin') {
            // Admin changes take effect immediately.
            targetStatus =
                activeCount >= capacity
                    ? 'Full'
                    : 'Upcoming';

        } else {
            if (
                ['Upcoming', 'Full']
                    .includes(event.status)
            ) {
                if (venueChanged || timeExpanded) {
                    // Manager changes require Admin re-approval.
                    targetStatus = 'Pending';
                } else {
                    targetStatus =
                        activeCount >= capacity
                            ? 'Full'
                            : 'Upcoming';
                }
            } else {
                targetStatus = 'Pending';
            }
        }

        // Preserve registrations while updating event details.
        await connection.query(
            `UPDATE events
             SET venue_id = ?,
                 title = ?,
                 description = ?,
                 start_date = ?,
                 end_date = ?,
                 max_capacity = ?,
                 current_attendees = ?,
                 status = ?
             WHERE event_id = ?`,
            [
                venueId,
                title.trim(),
                description || null,
                startSQL,
                endSQL,
                capacity,
                activeCount,
                targetStatus,
                eventId
            ]
        );

        await connection.commit();

        return res.redirect('/events');

    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    'Rollback error:',
                    rollbackError
                );
            }
        }

        console.error('Error updating event:', error);

        return showError(
            res,
            500,
            'Failed to update event.'
        );

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==========================================
// Export Controllers
// ==========================================

module.exports = {
    getEvents,
    getCreateEvent,
    createEvent,
    getEditEvent,
    updateEvent,
    registerEvent,
    cancelRegistration,
    getEventRoster,
    cancelEvent
};
