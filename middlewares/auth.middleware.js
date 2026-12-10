// middlewares/auth.middleware.js

const db = require('../config/db');

// 1. Guard to ensure user is logged in
exports.requireAuth = (req, res, next) => {
    if (!req.session || !req.session.user) {
        return res.redirect('/auth/login');
    }

    next();
};

// 2. Guard to check role permissions (Student, Manager, Admin)
exports.requireRole = (...allowedRoles) => {
    return async (req, res, next) => {

        // First, make sure the user is logged in
        if (!req.session || !req.session.user) {
            return res.redirect('/auth/login');
        }

        // Flatten roles in case an array is passed
        const roles = allowedRoles.flat();

        try {
            const userId = Number(req.session.user.user_id);

            if (!Number.isSafeInteger(userId) || userId <= 0) {
                return res.redirect('/auth/login');
            }

            // Fetch the user's latest role from the database
            const [users] = await db.execute(
                `SELECT role
                 FROM users
                 WHERE user_id = ?`,
                [userId]
            );

            if (users.length === 0) {
                req.session.destroy((err) => {
                    if (err) {
                        return next(err);
                    }

                    return res.redirect('/auth/login');
                });
                return;
            }

            const currentRole = users[0].role;

            // Keep the session and templates in sync
            req.session.user.role = currentRole;
            res.locals.currentUser = req.session.user;

            // Check if the user's latest role is allowed
            if (!roles.includes(currentRole)) {
                return res.status(403).render('error', {
                    message: `Access Denied: You (${currentRole}) do not have permission to view this page.`
                });
            }

            // User has permission
            return next();

        } catch (err) {
            console.error('Role Permission Check Error:', err);
            return next(err);
        }
    };
};