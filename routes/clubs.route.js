//routes\clubs.route.js

const express = require('express');
const router = express.Router();

const clubsController = require('../controllers/clubs.controller');
const adminController = require('../controllers/admin.controller');
const {
    requireAuth,
    requireRole
} = require('../middlewares/auth.middleware');

// 3.1 Clubs Directory
router.get('/', clubsController.getClubs);

// 3.9 Create Club - Display Form
router.get(
    '/create',
    requireAuth,
    requireRole('Student'),
    clubsController.getCreateClub
);

// 3.9 Create Club - Submit Proposal
router.post(
    '/create',
    requireAuth,
    requireRole('Student'),
    clubsController.createClub
);

// 3.2 Join Club
router.post(
    '/join',
    requireAuth,
    requireRole('Student'),
    clubsController.joinClub
);

// 3.5 Edit Club - Display Form
// Manager: own club / Admin: any club
router.get(
    '/:id/edit',
    requireAuth,
    requireRole('Manager', 'Admin'),
    clubsController.getEditClub
);

// 3.5 Edit Club - Save Changes
// Manager: own club / Admin: any club
router.post(
    '/:id/edit',
    requireAuth,
    requireRole('Manager', 'Admin'),
    clubsController.updateClub
);
// View Club Details - Available to all users
router.get(
    '/:id/view',
    clubsController.getClubDetails
);

// 3.7 Club Members Roster
// Manager: own club / Admin: any club
router.get(
    '/:id/members',
    requireAuth,
    requireRole('Manager', 'Admin'),
    clubsController.getClubMembers
);

// 3.2 Approve / Reject Membership
// Manager: own club / Admin: any club
router.post(
    '/:id/members/:membership_id/status',
    requireAuth,
    requireRole('Manager', 'Admin'),
    clubsController.updateMembershipStatus
);

// 3.2 Resign Club
router.post(
    '/:id/resign',
    requireAuth,
    requireRole('Student'),
    clubsController.resignClub
);

// 2. Add this route (e.g. right above module.exports = router):
router.get(
    '/users/:id/activity-json',
    requireAuth,
    requireRole('Manager', 'Admin'),
    adminController.getUserActivityDetails
);

// Cancel / Withdraw Join Request
router.post(
  '/:id/cancel-join',
  requireAuth,
  clubsController.cancelEnrollment
);

module.exports = router;

