-- Stage B | Constraints.sql | PostgreSQL 17
-- Run ALTER TABLE statements ONCE on the Stage A database.
-- They are compatible with original sample data.
-- All 3 are NEW CHECK constraints (the stage A schema had only PK/FK/NOT NULL).

-- Restrict order priority to the three levels used by the lab.
ALTER TABLE lab_order
ADD CONSTRAINT chk_lab_order_priority_b
CHECK (priority BETWEEN 1 AND 3);

-- Reject negative catalog prices while permitting free tests.
ALTER TABLE lab_test
ADD CONSTRAINT chk_lab_test_nonnegative_price_b
CHECK (standard_price >= 0);
-- NULL price remains allowed, as in the original schema.

-- Limit the technician activity flag to inactive (0) or active (1).
ALTER TABLE lab_technician
ADD CONSTRAINT chk_lab_technician_active_b
CHECK (active IN (0, 1));

-- ------------------------------------------------------------
-- Screenshots of violations: run each INSERT separately by selecting
-- the statement (do NOT run all at once with the ALTER TABLEs).
-- The INSERT must FAIL with: violates check constraint.
-- No invalid row is inserted. If transaction is aborted, run ROLLBACK.
-- ------------------------------------------------------------

-- Violation #1: priority 9 (expected constraint error)
INSERT INTO lab_order
(order_id, ordered_at, priority, order_status,
 requested_department, patient_id, technician_id)
VALUES
(9000002, NOW(), 9, 'pending', 'Demo', 1, 1);
-- Violation #2: negative standard_price (expected constraint error)
INSERT INTO lab_test
(test_id, test_name, category, specimen_type, standard_price, active)
VALUES
(9000002, 'Demo Test', 'Biochemistry', 'Blood', -1, 1);
-- Violation #3: technician active=7 (expected constraint error)
INSERT INTO lab_technician
(technician_id, employee_id, full_name, specialty, active)
VALUES
(9000002, 9999999, 'Demo Technician', 'Hematology', 7);
-- Confirm the demo IDs do not exist:
SELECT 'lab_order' AS table_name, COUNT(*) AS bad_rows
FROM lab_order WHERE order_id = 9000002
UNION ALL
SELECT 'lab_test', COUNT(*) FROM lab_test WHERE test_id = 9000002
UNION ALL
SELECT 'lab_technician', COUNT(*)
FROM lab_technician WHERE technician_id = 9000002;
