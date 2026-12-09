-- A student account has one profile. Only parent accounts use parent links.
DROP VIEW student_access;
CREATE VIEW student_access AS
SELECT s.tenant, s.user_id, s.id AS student_id
FROM students s
JOIN users u ON u.tenant = s.tenant AND u.id = s.user_id AND u.role = 'student'
UNION ALL
SELECT p.tenant, p.parent_id, p.student_id
FROM parent_links p
JOIN users u ON u.tenant = p.tenant AND u.id = p.parent_id AND u.role = 'parent';
