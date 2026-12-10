-- database\3_triggers.sql

USE uniclub_db;

DELIMITER $$

DROP TRIGGER IF EXISTS trg_before_reg_insert $$

CREATE TRIGGER trg_before_reg_insert
BEFORE INSERT ON registrations
FOR EACH ROW
BEGIN
    -- 1. All DECLARE statements MUST be at the very top
    DECLARE v_max INT;
    DECLARE v_curr INT;
    DECLARE v_event_status VARCHAR(20);

    -- 2. Column names (max_capacity, status) must be before INTO, 
    --    and variable names (v_max, v_event_status) must be after INTO
    SELECT max_capacity, status 
    INTO v_max, v_event_status 
    FROM events 
    WHERE event_id = NEW.event_id;

    -- 3. Count current active registrations
    SELECT COUNT(*) 
    INTO v_curr 
    FROM registrations 
    WHERE event_id = NEW.event_id 
      AND status = 'Registered';

    -- 4. Block registration if full or not approved
    IF v_curr >= v_max OR v_event_status != 'Upcoming' THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Cannot register: Event capacity reached or event is not open for registration.';
    END IF;
END $$

DROP TRIGGER IF EXISTS trg_after_reg_update $$
CREATE TRIGGER trg_after_reg_update
AFTER UPDATE ON registrations
FOR EACH ROW
BEGIN
    DECLARE v_status VARCHAR(20);
    SELECT status INTO v_status FROM events WHERE event_id = NEW.event_id;

    IF OLD.status != 'Cancelled' AND NEW.status = 'Cancelled' THEN
        IF v_status = 'Full' THEN
            UPDATE events SET status = 'Upcoming' WHERE event_id = NEW.event_id;
        END IF;
    END IF;
END $$


DROP TRIGGER IF EXISTS trg_after_reg_insert $$

CREATE TRIGGER trg_after_reg_insert
AFTER INSERT ON registrations
FOR EACH ROW
BEGIN
    DECLARE v_max INT;
    DECLARE v_curr INT;

    -- 1. Get max capacity of the event
    SELECT max_capacity INTO v_max 
    FROM events 
    WHERE event_id = NEW.event_id;

    -- 2. Count total registered attendees
    SELECT COUNT(*) INTO v_curr 
    FROM registrations 
    WHERE event_id = NEW.event_id 
    AND status = 'Registered';

    -- 3. If capacity reached, automatically mark the event as 'Full'
    IF v_curr >= v_max THEN
        UPDATE events 
        SET status = 'Full' 
        WHERE event_id = NEW.event_id;
    END IF;
END $$


DROP TRIGGER IF EXISTS trg_before_enrolled_resign $$
CREATE TRIGGER trg_before_enrolled_resign
BEFORE UPDATE ON enrolled
FOR EACH ROW
BEGIN
    IF NEW.status = 'Resigned' AND OLD.status != 'Resigned' THEN
        SET NEW.resign_date = CURRENT_TIMESTAMP;
    END IF;
END $$

DROP TRIGGER IF EXISTS trg_before_enrolled_approve $$
CREATE TRIGGER trg_before_enrolled_approve
BEFORE UPDATE ON enrolled
FOR EACH ROW
BEGIN
    IF NEW.status = 'Approved' AND OLD.status = 'Pending' THEN
        SET NEW.join_date = CURRENT_TIMESTAMP;
    END IF;
END $$

DROP TRIGGER IF EXISTS trg_before_event_approve $$
CREATE TRIGGER trg_before_event_approve
BEFORE UPDATE ON events
FOR EACH ROW
BEGIN
    DECLARE v_approved_conflict INT;

    -- If an event is transitioning to 'Upcoming'
    IF NEW.status = 'Upcoming' AND OLD.status != 'Upcoming' THEN
        SELECT COUNT(*) INTO v_approved_conflict
        FROM events
        WHERE venue_id = NEW.venue_id
        AND event_id != NEW.event_id
        AND status IN ('Upcoming', 'Full','Ongoing')
        AND (NEW.start_date < end_date AND NEW.end_date > start_date);

        IF v_approved_conflict > 0 THEN
            SIGNAL SQLSTATE '45000' 
            SET MESSAGE_TEXT = 'Cannot approve event: Room is already booked by another approved event at this time.';
        END IF;
    END IF;
END $$

DROP TRIGGER IF EXISTS trg_after_event_cancel $$
CREATE TRIGGER trg_after_event_cancel
AFTER UPDATE ON events
FOR EACH ROW
BEGIN
    -- If event is Cancelled OR Rejected, automatically cancel all active student tickets
    IF (NEW.status IN ('Cancelled', 'Rejected')) AND (OLD.status NOT IN ('Cancelled', 'Rejected')) THEN
        UPDATE registrations
        SET status = 'Cancelled'
        WHERE event_id = NEW.event_id 
        AND status = 'Registered';
    END IF;
END $$

DROP TRIGGER IF EXISTS trg_before_event_insert_date $$
CREATE TRIGGER trg_before_event_insert_date
BEFORE INSERT ON events
FOR EACH ROW
BEGIN
    -- Allows ANY time on today's date or in the future
    IF DATE(NEW.start_date) < CURDATE() THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Event start date cannot be before today.';
    END IF;

    IF NEW.end_date <= NEW.start_date THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Event end date must be after start date.';
    END IF;
END $$


DELIMITER ;