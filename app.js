// app.js

const express = require('express');
const session = require('express-session');
const path = require('path');
require('dotenv').config();

const app = express();

const db = require('./config/db');

// Background sync: automatically update event statuses every 60 seconds
setInterval(async () => {
    try {
        // 1. Auto-cancel expired pending proposals
        // Reset attendee count when a pending event is cancelled.
        await db.query(`
            UPDATE events
            SET status = 'Cancelled',
                current_attendees = 0
            WHERE status = 'Pending'
              AND start_date <= NOW()
        `);

        // 2. Transition to Ongoing
        await db.query(`
            UPDATE events
            SET status = 'Ongoing'
            WHERE status IN ('Upcoming', 'Full')
              AND start_date <= NOW()
              AND end_date > NOW()
        `);

        // 3. Transition to Completed
        await db.query(`
            UPDATE events
            SET status = 'Completed'
            WHERE status IN ('Ongoing', 'Upcoming', 'Full')
              AND end_date <= NOW()
        `);

    } catch (err) {
        console.error('Event status sync error:', err.message);
    }
}, 60 * 1000);

// 1. Body Parser & Static Assets
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 2. View Engine Setup (EJS)
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 3. Session Middleware
app.use(
    session({
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        cookie: {
            maxAge: 1000 * 60 * 60 * 24, // 1 day
            httpOnly: true,   // JavaScript in the page cannot read the cookie
            sameSite: 'lax'   // blocks most cross-site form attacks (basic CSRF protection)
        }
    })
);

// 4. Global Template Helpers & Auth Context
app.use((req, res, next) => {
    // Makes logged-in user accessible in every EJS template as "currentUser"
    res.locals.currentUser = req.session.user || null;

    // Global date formatting helper
    res.locals.formatDate = (d) => {
        if (!d) return '-';

        const date = new Date(d);

        if (Number.isNaN(date.getTime())) {
            return '-';
        }

        const datePart = date.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            timeZone: 'Asia/Bangkok'
        });

        const timePart = date.toLocaleTimeString('en-GB', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: false,
            timeZone: 'Asia/Bangkok'
        });

        return `${datePart}, ${timePart}`;
    };

    next();
});

// 5. Root Route (Redirects directly to dashboard)
app.get('/', (req, res) => {
    res.redirect('/dashboard');
});

// Mount Auth Routes
const authRoutes = require('./routes/auth.route');
app.use('/auth', authRoutes);

// Mount Dashboard Routes
const dashboardRoutes = require('./routes/dashboard.routes');
app.use('/', dashboardRoutes);

// Mount Admin Routes
const adminRoutes = require('./routes/admin.routes');
app.use('/admin', adminRoutes);

// Mount Clubs Routes
const clubsRoutes = require('./routes/clubs.route');
app.use('/clubs', clubsRoutes);

// Mount Events Routes
const eventsRoutes = require('./routes/events.route');
app.use('/events', eventsRoutes);

// 6. Start the Server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});