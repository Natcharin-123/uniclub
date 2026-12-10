-- database\5_rbac.sql
-- NOTE: Demo passwords for local development only. Change them before any real deployment.

USE uniclub_db;

CREATE USER IF NOT EXISTS 'developer_user'@'localhost' IDENTIFIED BY 'DevPassword123!';
CREATE USER IF NOT EXISTS 'admin_user'@'localhost' IDENTIFIED BY 'AdminPassword123!';
CREATE USER IF NOT EXISTS 'student_user'@'localhost' IDENTIFIED BY 'StudentPassword123!';

GRANT ALL PRIVILEGES ON uniclub_db.* TO 'developer_user'@'localhost';

GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON uniclub_db.* TO 'admin_user'@'localhost';

GRANT SELECT ON uniclub_db.clubs TO 'student_user'@'localhost';
GRANT SELECT ON uniclub_db.events TO 'student_user'@'localhost';
GRANT SELECT ON uniclub_db.venues TO 'student_user'@'localhost';
GRANT SELECT, INSERT, UPDATE ON uniclub_db.registrations TO 'student_user'@'localhost';
GRANT SELECT, INSERT, UPDATE ON uniclub_db.enrolled TO 'student_user'@'localhost';

GRANT EXECUTE ON PROCEDURE uniclub_db.RegisterUserSafely TO 'student_user'@'localhost';
GRANT EXECUTE ON PROCEDURE uniclub_db.process_club_resignation TO 'student_user'@'localhost';

FLUSH PRIVILEGES;