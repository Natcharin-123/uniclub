-- database\4_procedures.sql

USE uniclub_db;

DELIMITER $$

DROP PROCEDURE IF EXISTS generate_club_performance_report $$
CREATE PROCEDURE generate_club_performance_report(IN p_club_id INT)
BEGIN
    -- 1. High-Level Summary KPIs
    SELECT
        (SELECT COUNT(*) FROM enrolled WHERE club_id = p_club_id AND status = 'Approved') AS active_members,
        (SELECT COUNT(*) FROM events WHERE club_id = p_club_id AND status = 'Completed') AS total_events,
        (SELECT COUNT(*) FROM registrations r JOIN events e ON r.event_id = e.event_id WHERE e.club_id = p_club_id AND r.status IN ('Registered', 'Attended') and e.status = 'Completed') AS total_attendees,
        ROUND(
            IFNULL(
                ((SELECT COUNT(*) FROM registrations r JOIN events e ON r.event_id = e.event_id WHERE e.club_id = p_club_id AND r.status IN ('Registered', 'Attended') and e.status = 'Completed') /
                NULLIF((SELECT SUM(v.capacity) 
             FROM events e 
             JOIN venues v ON e.venue_id = v.venue_id 
             WHERE e.club_id = p_club_id AND e.status = 'Completed'), 0)) * 100, 
    0
  ), 
  2
)  AS utilization_rate;

    -- 2. Finished Events Detailed Breakdown (Proof of Attendance & Venue Capacity)
    SELECT 
        e.event_id,
        e.title,
        v.building,
        v.room_name,
        v.capacity AS venue_capacity,
        e.max_capacity AS Aimed_capacity,
        e.start_date,
        e.end_date,
        COUNT(r.reg_id) AS total_attendance
    FROM events e
    JOIN venues v ON e.venue_id = v.venue_id and e.status = 'Completed'
    LEFT JOIN registrations r ON e.event_id = r.event_id AND r.status IN ('Registered', 'Attended')
    WHERE e.club_id = p_club_id
    AND (e.status = 'Completed' OR e.end_date <= NOW())
    GROUP BY e.event_id, e.title, v.building, v.room_name, e.max_capacity, e.start_date, e.end_date
    ORDER BY e.end_date DESC;
END $$

DROP PROCEDURE IF EXISTS process_club_resignation $$
CREATE PROCEDURE process_club_resignation(IN p_user_id INT, IN p_club_id INT)
BEGIN
    DECLARE v_manager_id INT;
    SELECT manager_id INTO v_manager_id FROM clubs WHERE club_id = p_club_id;
    
    IF v_manager_id = p_user_id THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Club owner cannot resign.';
    ELSE
        UPDATE enrolled 
        SET status = 'Resigned' 
        WHERE user_id = p_user_id AND club_id = p_club_id;
    END IF;
END $$

DROP PROCEDURE IF EXISTS sp_schedule_event $$
CREATE PROCEDURE sp_schedule_event(
    IN p_club_id INT,
    IN p_venue_id INT,
    IN p_manager_id INT,
    IN p_title VARCHAR(100),
    IN p_desc TEXT,
    IN p_tags JSON,
    IN p_start DATETIME,
    IN p_end DATETIME,
    IN p_max_capacity INT
)
BEGIN
    DECLARE v_venue_capacity INT;
    DECLARE v_club_manager INT;
    DECLARE v_conflict_count INT;
    
    SELECT manager_id INTO v_club_manager FROM clubs WHERE club_id = p_club_id;
    IF v_club_manager IS NULL OR v_club_manager != p_manager_id THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Unauthorized: User is not the manager of this club.';
    END IF;
    
    SELECT capacity INTO v_venue_capacity FROM venues WHERE venue_id = p_venue_id;
    IF p_max_capacity > v_venue_capacity THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Requested capacity exceeds venue maximum capacity.';
    END IF;
    
    -- Change the conflict SELECT in sp_schedule_event to:
    SELECT COUNT(*) INTO v_conflict_count 
    FROM events 
    WHERE venue_id = p_venue_id 
    AND status IN ('Ongoing','Upcoming', 'Full') -- Only approved events block new proposals!
    AND (p_start < end_date AND p_end > start_date);

IF v_conflict_count > 0 THEN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Schedule conflict: An approved event is already booked for this time range.';
END IF;
    
    INSERT INTO events (club_id, venue_id, title, description, tags, start_date, end_date, max_capacity, status)
    VALUES (p_club_id, p_venue_id, p_title, p_desc, p_tags, p_start, p_end, p_max_capacity, 'Pending');
END $$

DROP PROCEDURE IF EXISTS sp_approve_event $$
CREATE PROCEDURE sp_approve_event(IN p_event_id INT)
BEGIN
    DECLARE v_venue_id INT;
    DECLARE v_start DATETIME;
    DECLARE v_end DATETIME;
    DECLARE v_status VARCHAR(20);
    DECLARE v_conflict_approved INT;

    -- 1. Retrieve the target event details
    SELECT venue_id, start_date, end_date, status
    INTO v_venue_id, v_start, v_end, v_status
    FROM events
    WHERE event_id = p_event_id;

    IF v_status IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Event not found.';
    END IF;

    IF v_status != 'Pending' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only pending events can be approved.';
    END IF;

    -- 2. Check if an approved event already occupies this time and room
    SELECT COUNT(*) INTO v_conflict_approved
    FROM events
    WHERE venue_id = v_venue_id
      AND event_id != p_event_id
      AND status IN ('Upcoming', 'Full','Ongoing')
      AND (v_start < end_date AND v_end > start_date);

    IF v_conflict_approved > 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Schedule conflict: An approved event already occupies this venue for this time range.';
    END IF;

    -- 3. Approve this event
    UPDATE events
    SET status = 'Upcoming'
    WHERE event_id = p_event_id;

    -- 4. AUTO-REJECT all other pending events that intersect with this newly approved event
    UPDATE events
    SET status = 'Rejected'
    WHERE venue_id = v_venue_id
      AND event_id != p_event_id
      AND status = 'Pending'
      AND (v_start < end_date AND v_end > start_date);

END $$

DROP PROCEDURE IF EXISTS RegisterUserSafely $$
CREATE PROCEDURE RegisterUserSafely(IN p_user_id INT, IN p_event_id INT)
BEGIN
    DECLARE v_already_reg INT;
    
    START TRANSACTION;
    
    SELECT COUNT(*) INTO v_already_reg 
    FROM registrations 
    WHERE user_id = p_user_id AND event_id = p_event_id AND status = 'Registered';
    
    IF v_already_reg > 0 THEN
        ROLLBACK;
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User is already registered for this event.';
    ELSE
        INSERT INTO registrations (event_id, user_id, status)
        VALUES (p_event_id, p_user_id, 'Registered')
        ON DUPLICATE KEY UPDATE status = 'Registered', reg_time = CURRENT_TIMESTAMP;
        
        COMMIT;
    END IF;
END $$

DELIMITER ;