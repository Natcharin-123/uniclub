// controllers\auth.controller.js

const bcrypt = require('bcrypt');
const db = require('../config/db');

// Render the registration form (GET /auth/register)
exports.renderRegister = (req, res) => {
    res.render('auth/register', { error: null });
};

// Handle registration form submission (POST /auth/register)
exports.register = async (req, res, next) => {
    const { student_id, full_name, username, email, password } = req.body;

    try {
        // 1. Basic validation: check required fields
        if (!full_name || !username || !email || !password) {
            return res.render('auth/register', {
                error: 'Please fill in all required fields (Full name, username, email, password).'
            });
        }
if (password.length < 8) {
            return res.render('auth/register', {
                error: 'Password must be at least 8 characters long.'
            });
        }

        // 2. Institutional email validation
        // Accepts @student.ac.th, @uniclub.ac.th, or @siit.tu.ac.th
        const lowerEmail = email.toLowerCase().trim();
        const isAllowedDomain = lowerEmail.endsWith('@g.siit.tu.ac.th');
        if (!isAllowedDomain) {
            return res.render('auth/register', {
                error: 'Registration restricted: Email must end with @g.siit.tu.ac.th'
            });
        }

        // 3. Bcrypt Password Hashing (10 salt rounds)
        const saltRounds = 10;
        const password_hash = await bcrypt.hash(password, saltRounds);

        // 4. Insert into MySQL (Role is forced to 'Student')
        const sql = `INSERT INTO users (student_id, full_name, username, email, password_hash, role) VALUES (?, ?, ?, ?, ?, 'Student')
    `;

        // If student_id is empty string, store as NULL
        const finalStudentId = student_id && student_id.trim() !== '' ? student_id.trim() : null;

        await db.execute(sql, [
            finalStudentId,
            full_name.trim(),
            username.trim(),
            lowerEmail,
            password_hash
        ]);

        // On success, redirect to login page
        res.redirect('/auth/login');

    } catch (err) {
        console.error('Registration Error:', err);

        // Handle duplicate username, email, or student_id
        if (err.code === 'ER_DUP_ENTRY') {
            return res.render('auth/register', {
                error: 'Registration failed: Username, email, or Student ID is already registered.'
            });
        }

        res.render('auth/register', {
            error: 'An unexpected database error occurred. Please try again.'
        });
    }
};

// --- STEP 2.4: LOGIN & LOGOUT ---

// 2.4.1 Render login form (GET /auth/login)
exports.renderLogin = (req, res) => {
    res.render('auth/login', { error: null });
};
// 2.4.2 Process login (POST /auth/login)
exports.login = async (req, res, next) => {
    const { email, password } = req.body;

    try {
        if (!email || !password) {
            return res.render('auth/login', { error: 'Please enter both email and password.' });
        }

        // Find user by email
        const [rows] = await db.execute('SELECT * FROM users WHERE email = ?', [email.toLowerCase().trim()]);

        if (rows.length === 0) {
            return res.render('auth/login', { error: 'Invalid email or password.' });
        }

        const user = rows[0];

        // Check if password matches the Bcrypt hash
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.render('auth/login', { error: 'Invalid email or password.' });
        }

                // Create a fresh session ID on login (prevents session fixation)
        req.session.regenerate((err) => {
            if (err) {
                console.error('Session regenerate error:', err);
                return res.render('auth/login', { error: 'Login failed due to a server error.' });
            }

            req.session.user = {
                user_id: user.user_id,
                student_id: user.student_id,
                full_name: user.full_name,
                username: user.username,
                email: user.email,
                role: user.role
            };

            console.log(`✅ Logged in as: ${user.full_name} (${user.role})`);

            // Save first, then redirect, so the new session exists before the next request
            req.session.save(() => res.redirect('/dashboard'));
        });

    } catch (err) {
        console.error('Login Error:', err);
        res.render('auth/login', { error: 'Login failed due to a server error.' });
    }
};

// 2.4.3 Process logout (GET /auth/logout)
exports.logout = (req, res) => {
    req.session.destroy((err) => {
        if (err) console.error('Logout Error:', err);
        res.redirect('/auth/login');
    });
};