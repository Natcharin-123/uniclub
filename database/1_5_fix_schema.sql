USE uniclub_db;

ALTER TABLE events
MODIFY COLUMN status 
ENUM('Pending','Ongoing', 'Upcoming', 'Full', 'Completed', 'Cancelled', 'Rejected') DEFAULT 'Pending';
