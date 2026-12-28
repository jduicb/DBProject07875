-- Stage B | Index.sql | PostgreSQL 17
-- Run ONCE on a copy of Stage A with these index names not already present.
-- Capture all 3 EXPLAIN outputs BEFORE, then AFTER. Same SQL exactly.
-- PostgreSQL can choose a Seq Scan even when an index exists.
-- Execution Time varies with caching; compare plans and BUFFERS as well.
-- Do not run on a busy production database.

ANALYZE lab_order;
ANALYZE contains;

-- ================= BEFORE ADDING INDEXES =================
-- I1: highly selective time range and chronological ordering
EXPLAIN (ANALYZE, BUFFERS)
SELECT order_id, ordered_at, patient_id
FROM lab_order
WHERE ordered_at >= TIMESTAMP '2025-03-01 00:00:00'
  AND ordered_at < TIMESTAMP '2025-03-02 00:00:00'
ORDER BY ordered_at;

-- I2: look up orders by patient
EXPLAIN (ANALYZE, BUFFERS)
SELECT order_id, ordered_at, order_status
FROM lab_order WHERE patient_id = 1;

-- I3: search junction table by test (PK starts with order_id)
EXPLAIN (ANALYZE, BUFFERS)
SELECT order_id, test_id, test_status
FROM contains WHERE test_id = 1;

-- ================== CREATE THE 3 INDEXES ==================
-- Support date-range searches that return orders in chronological order.
CREATE INDEX idx_lab_order_ordered_at_b ON lab_order (ordered_at);
-- Support lookup of a patient's orders by patient ID.
CREATE INDEX idx_lab_order_patient_id_b ON lab_order (patient_id);
-- Support searches by test ID alone when the composite primary key starts with the order ID.
CREATE INDEX idx_contains_test_id_b ON contains (test_id);

ANALYZE lab_order;
ANALYZE contains;

-- ================= AFTER ADDING INDEXES =================
-- Same queries and parameters as before
EXPLAIN (ANALYZE, BUFFERS)
SELECT order_id, ordered_at, patient_id
FROM lab_order
WHERE ordered_at >= TIMESTAMP '2025-03-01 00:00:00'
  AND ordered_at < TIMESTAMP '2025-03-02 00:00:00'
ORDER BY ordered_at;

EXPLAIN (ANALYZE, BUFFERS)
SELECT order_id, ordered_at, order_status
FROM lab_order WHERE patient_id = 1;

EXPLAIN (ANALYZE, BUFFERS)
SELECT order_id, test_id, test_status
FROM contains WHERE test_id = 1;

-- Report Execution Time in ms from EACH EXPLAIN ANALYZE result.
-- For more reliable timing repeat 3-5 times per query and compare medians.
-- Do not claim guaranteed speed-ups or fabricate measurements.
