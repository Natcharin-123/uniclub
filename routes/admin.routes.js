// routes\admin.routes.js
const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { requireRole } = require('../middlewares/auth.middleware');

// GUARD: Protect every single admin route so ONLY 'Admin' can access
router.use(requireRole('Admin'));

// Admin Dashboard & Reports
router.get('/', adminController.getAdminDashboard);
router.get('/report/:club_id', adminController.getClubReport);
router.get('/users', adminController.getAllUsers);
router.get('/users/:id/activity-json', adminController.getUserActivityDetails);

// Add these with the other GET routes in routes/admin.routes.js:
router.get('/clubs', adminController.getAllClubs);
router.get('/events', adminController.getAllEvents);
router.get('/venues', adminController.getAllVenues);

// Club Status Management
router.post('/clubs/:id/status', adminController.updateClubStatus);

// Venue Management
router.post('/venues', adminController.createVenue);
router.post('/venues/:id/capacity', adminController.updateVenueCapacity);

// Manager Assignment Management
router.post('/clubs/:id/remove-manager', adminController.removeManager);
router.post('/clubs/:id/appoint-manager', adminController.appointManager);

// Add this line under the Event/Venue Management section in routes/admin.routes.js:
router.post('/events/:id/status', adminController.updateEventStatus);

// --- DELETE Operations ---
router.post('/users/:id/delete', adminController.deleteUser);
router.post('/clubs/:id/delete', adminController.deleteClub);
router.post('/events/:id/delete', adminController.deleteEvent);
router.post('/venues/:id/delete', adminController.deleteVenue);

module.exports = router;