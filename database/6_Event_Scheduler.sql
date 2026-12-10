-- database\6_Event_Scheduler.sql
USE uniclub_db;

-- 1. Update the status column
ALTER TABLE events 
MODIFY COLUMN status ENUM('Pending', 'Ongoing', 'Upcoming', 'Full', 'Completed', 'Cancelled', 'Rejected') 
DEFAULT 'Pending';

-- 2. Turn on the MySQL Event Scheduler engine
SET GLOBAL event_scheduler = ON;

-- 3. Create the Recurring Event (Runs every 1 minute)
DROP EVENT IF EXISTS ev_update_event_statuses;
DELIMITER $$

CREATE EVENT ev_update_event_statuses
ON SCHEDULE EVERY 1 MINUTE
STARTS CURRENT_TIMESTAMP
DO
BEGIN
    -- 1. Expire unapproved Pending events whose start date has arrived
    UPDATE events
    SET status = 'Cancelled'
    WHERE status = 'Pending'
      AND start_date <= NOW();

    -- 2. Move active Upcoming or Full events to Ongoing when start time arrives
    UPDATE events
    SET status = 'Ongoing'
    WHERE status IN ('Upcoming', 'Full')
      AND start_date <= NOW()
      AND end_date > NOW();

    -- 3. Move Ongoing, Upcoming, or Full events to Completed when end time passes
    UPDATE events
    SET status = 'Completed'
    WHERE status IN ('Ongoing', 'Upcoming', 'Full')
      AND end_date <= NOW();
END $$

DELIMITER ;