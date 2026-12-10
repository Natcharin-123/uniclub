-- database\1_schema.sql

DROP DATABASE IF EXISTS uniclub_db;
CREATE DATABASE uniclub_db;
USE uniclub_db;

CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) UNIQUE NULL,
    full_name VARCHAR(100) NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('Admin', 'Manager', 'Student') DEFAULT 'Student',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE clubs (
    club_id INT AUTO_INCREMENT PRIMARY KEY,
    club_name VARCHAR(100) NOT NULL,
    description TEXT,
    manager_id INT,
    status ENUM('Pending', 'Approved', 'Suspended') DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (manager_id) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE enrolled (
    membership_id INT AUTO_INCREMENT PRIMARY KEY,
    club_id INT NOT NULL,
    user_id INT NOT NULL,
    status ENUM('Pending', 'Approved', 'Rejected', 'Resigned') DEFAULT 'Pending',
    join_date TIMESTAMP NULL DEFAULT NULL,
    resign_date TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (club_id) REFERENCES clubs(club_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    UNIQUE(club_id, user_id)
);

CREATE TABLE venues (
    venue_id INT AUTO_INCREMENT PRIMARY KEY,
    building VARCHAR(100) NOT NULL,
    room_name VARCHAR(100) NOT NULL,
    capacity INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE events (
    event_id INT AUTO_INCREMENT PRIMARY KEY,
    club_id INT NOT NULL,
    venue_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    tags JSON,
    start_date DATETIME NOT NULL,
    end_date DATETIME NOT NULL,
    max_capacity INT NOT NULL,
    current_attendees INT DEFAULT 0,
    status ENUM('Pending','Ongoing', 'Upcoming', 'Full', 'Completed', 'Cancelled', 'Rejected') DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (club_id) REFERENCES clubs(club_id) ON DELETE CASCADE,
    FOREIGN KEY (venue_id) REFERENCES venues(venue_id) ON DELETE RESTRICT,
    CONSTRAINT chk_event_dates CHECK (end_date > start_date)
);

CREATE TABLE registrations (
    reg_id INT AUTO_INCREMENT PRIMARY KEY,
    event_id INT NOT NULL,
    user_id INT NOT NULL,
    reg_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('Registered', 'Attended', 'Cancelled') DEFAULT 'Registered',
    FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    UNIQUE(event_id, user_id)
);

USE uniclub_db;

ALTER TABLE clubs 
MODIFY COLUMN status ENUM('Pending', 'Approved', 'Suspended', 'Rejected') 
DEFAULT 'Pending';
USE uniclub_db;

ALTER TABLE enrolled 
MODIFY COLUMN status ENUM('Pending', 'Approved', 'Rejected', 'Resigned', 'Cancelled') 
DEFAULT 'Pending';

CREATE INDEX idx_events_start_date ON events(start_date);
CREATE INDEX idx_events_status ON events(status);
CREATE INDEX idx_enrolled_status ON enrolled(status);
CREATE INDEX idx_registrations_status ON registrations(status);
CREATE INDEX idx_events_schedule ON events(venue_id, start_date, end_date);
CREATE INDEX idx_reg_user_event ON registrations(user_id, event_id);