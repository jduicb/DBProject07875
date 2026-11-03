-- Stage B | RollbackCommit.sql | PostgreSQL 17
-- Run each section step-by-step to photograph the states.
-- ROLLBACK demo: leaves database unchanged.
-- COMMIT demo: PERMANENTLY changes the priority of order #2;
-- run on a test copy if you want to preserve the original state.

-- =================== ROLLBACK DEMO ===================
-- BEFORE: original priority of order 1 is 1 in Stage A sample.
SELECT o.order_id, p.full_name AS patient_name, o.priority AS priority_before
FROM lab_order o JOIN patient p ON p.patient_id = o.patient_id
WHERE o.order_id = 1;

BEGIN;
UPDATE lab_order o SET priority = 3
WHERE o.order_id = 1
  AND EXISTS (SELECT 1 FROM patient p
              WHERE p.patient_id = o.patient_id)
RETURNING o.order_id, o.priority AS priority_after_update;

-- AFTER UPDATE, BEFORE ROLLBACK:
SELECT order_id, priority AS priority_in_transaction
FROM lab_order WHERE order_id = 1;

ROLLBACK;

-- AFTER ROLLBACK: should be original value 1.
SELECT order_id, priority AS priority_after_rollback
FROM lab_order WHERE order_id = 1;

-- ==================== COMMIT DEMO ====================
-- BEFORE:
SELECT order_id, priority AS priority_before
FROM lab_order WHERE order_id = 2;

BEGIN;
UPDATE lab_order o
SET priority = CASE WHEN o.priority = 1 THEN 2 ELSE 1 END
WHERE o.order_id = 2
  AND EXISTS (SELECT 1 FROM patient p
              WHERE p.patient_id = o.patient_id)
RETURNING o.order_id, o.priority AS priority_after_update;

-- AFTER UPDATE, BEFORE COMMIT:
SELECT order_id, priority AS priority_in_transaction
FROM lab_order WHERE order_id = 2;

COMMIT;

-- AFTER COMMIT: value stays changed.
SELECT order_id, priority AS priority_after_commit
FROM lab_order WHERE order_id = 2;
