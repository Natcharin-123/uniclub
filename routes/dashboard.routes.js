// routes\dashboard.routes.js
const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');
const { requireAuth } = require('../middlewares/auth.middleware');

// Both routes are protected by requireAuth (must be logged in)
router.get('/dashboard', requireAuth, dashboardController.getDashboard);
router.get('/activities', requireAuth, dashboardController.getActivities);

module.exports = router;