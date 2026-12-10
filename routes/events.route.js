// routes/events.route.js

const express = require('express');
const router = express.Router();

const eventsController = require('../controllers/events.controller');

const {
    requireAuth,
    requireRole
} = require('../middlewares/auth.middleware');

// ==========================================
// Events Explorer
// ==========================================

router.get(
    '/',
    eventsController.getEvents
);

// ==========================================
// Create Event
// ==========================================

router.get(
    '/create',
    requireAuth,
    requireRole('Manager'),
    eventsController.getCreateEvent
);

router.post(
    '/create',
    requireAuth,
    requireRole('Manager'),
    eventsController.createEvent
);

// ==========================================
// Register Event
// ==========================================

router.post(
    '/:id/register',
    requireAuth,
    requireRole('Student', 'Manager'),
    eventsController.registerEvent
);

// ==========================================
// Cancel Registration
// ==========================================

router.post(
    '/:id/cancel',
    requireAuth,
    requireRole('Student', 'Manager'),
    eventsController.cancelRegistration
);

// ==========================================
// Cancel Event
// ==========================================

router.post(
    '/:id/cancel-event',
    requireAuth,
    requireRole('Manager', 'Admin'),
    eventsController.cancelEvent
);

// ==========================================
// Event Attendee Roster
// ==========================================

router.get(
    '/:id/roster',
    requireAuth,
    requireRole('Manager', 'Admin'),
    eventsController.getEventRoster
);

// ==========================================
// Edit Event
// ==========================================

router.get(
    '/:id/edit',
    requireAuth,
    requireRole('Manager', 'Admin'),
    eventsController.getEditEvent
);

router.post(
    '/:id/edit',
    requireAuth,
    requireRole('Manager', 'Admin'),
    eventsController.updateEvent
);

// ==========================================
// Export Router
// ==========================================

module.exports = router;