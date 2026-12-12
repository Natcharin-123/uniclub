# UniClub: University Club & Event Management Platform

UniClub is a web-based club management and event reservation platform for university campuses. Club managers can organize activities, book campus venues, and track memberships without scheduling conflicts, while students can discover approved clubs, enroll, and reserve event seats with automated capacity control.

Built as a team project (team of 4) for the Database course (CSS326) at SIIT, Thammasat University.

## My Role

**Club & Event system logic and UI**: the server-side logic and pages for clubs and events: club proposals and approval, event scheduling with venue checks, and seat registration and cancellation.

Other team roles: Admin & Authentication, Database Architect, UI Design (other pages).

## AI Assistance

This project was built with the help of AI tools. I used ChatGPT to generate code from my prompts, then tested the features and debugged issues.

## Features

**Students**
- Browse and join approved campus clubs, and propose new clubs for admin approval
- Search upcoming events and reserve or cancel seats
- Personal dashboard showing enrolled clubs, resignation history, and booked events

**Club Managers**
- Create events with venue, date, and capacity validation (scheduling conflicts are rejected)
- Manage club members and view event attendee lists
- Track real-time registration counts

**Administrators**
- Approve, suspend, or reject clubs and events
- Maintain the master list of campus venues and room capacities
- Generate club performance reports (members, events, attendance, venue utilization)

## Tech Stack

- - **Backend:** Node.js, Express
- **Database:** MySQL (`mysql2` driver)
- **Views:** EJS templates
- **Security:** bcrypt password hashing, parameterized queries, session-based authentication

## Database Design

Six core tables: `users`, `clubs`, `venues`, `events`, `registrations`, `enrolled`.

- **Triggers:** automatically mark an event as `Full` when capacity is reached, and reopen it when a registration is cancelled
- **Stored procedure:** `generate_club_performance_report` returns total members, events, attendees, and average capacity utilization for a club
- **Transactions:** seat booking and cancellation run inside ACID transactions with row-level locking (`FOR UPDATE`) to prevent overbooking
- **Role-based access control (RBAC):** separate database privileges for Student, Manager, Admin, and Developer roles
- **Event Scheduler:** a recurring MySQL event keeps event statuses up to date

## Getting Started

### Prerequisites
- Node.js
- MySQL 8 or later

### 1. Clone and install
```bash
git clone https://github.com/Natcharin-123/uniclub.git
cd uniclub
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```
Then edit `.env` and set your MySQL password (`DB_PASSWORD`) and a random `SESSION_SECRET`.

### 3. Set up the database
Run the SQL files in this order:
```bash
mysql -u root -p < database/1_schema.sql
mysql -u root -p < database/1_5_fix_schema.sql
mysql -u root -p < database/2_seed_data.sql
mysql -u root -p < database/3_triggers.sql
mysql -u root -p < database/4_procedures.sql
mysql -u root -p < database/5_rbac.sql
mysql -u root -p < database/6_Event_Scheduler.sql
```

> **Warning:** `1_schema.sql` drops and recreates the `uniclub_db` database. Do not run it against a database you want to keep.

### 4. Run the app
```bash
npm start
```
Open http://localhost:3000 in your browser.

## Project Structure

```
config/        database connection pool
controllers/   request handling and business logic
database/      SQL scripts (schema, seed data, triggers, procedures, RBAC)
middlewares/   authentication and role checks
routes/        route definitions
views/         EJS templates
app.js         application entry point
```

<!-- Screenshots: add images to a docs/ folder and link them here, e.g. ![Dashboard](docs/dashboard.png) -->

## Known Limitations

- No CSRF tokens on forms (mitigated with `SameSite=Lax` session cookies).
- No rate limiting on login attempts.
- Demo accounts and passwords are for local development only.