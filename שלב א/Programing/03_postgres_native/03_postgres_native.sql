-- Method 3: PostgreSQL-native set-based data generation with generate_series.
-- Adds: 19,000 orders and 38,000 links (two distinct tests per order).
-- Run after methods 1 and 2, so all referenced patients, technicians and tests exist.

INSERT INTO LAB_ORDER
  (order_id, ordered_at, priority, order_status, requested_department, patient_id, technician_id)
SELECT
  g AS order_id,
  TIMESTAMP '2025-01-01 08:00:00' + ((g * 37) % 500000) * INTERVAL '1 minute',
  (g % 3) + 1,
  CASE (g % 3)
    WHEN 0 THEN 'completed'
    WHEN 1 THEN 'in_progress'
    ELSE 'pending'
  END,
  CASE
    WHEN (g % 11) = 0 THEN NULL
    WHEN (g % 4) = 0 THEN 'Emergency'
    WHEN (g % 4) = 1 THEN 'Internal Medicine'
    WHEN (g % 4) = 2 THEN 'Surgery'
    ELSE 'Pediatrics'
  END,
  ((g * 37) % 2000) + 1,
  ((g * 11) % 500) + 1
FROM generate_series(1001, 20000) AS g;

INSERT INTO CONTAINS (order_id, test_id, test_status, result_summary)
SELECT
  o.order_id,
  ((o.order_id * 17 + v.seq) % 500) + 1,
  state.test_status,
  CASE
    WHEN state.test_status = 'completed' THEN 'Fictional result within normal range'
    ELSE 'Result not yet available'
  END
FROM LAB_ORDER AS o
CROSS JOIN (VALUES (0), (1)) AS v(seq)
CROSS JOIN LATERAL (
  SELECT CASE
    WHEN o.order_status = 'completed' THEN 'completed'
    WHEN o.order_status = 'in_progress' AND v.seq = 0 THEN 'completed'
    WHEN o.order_status = 'in_progress' THEN 'in_progress'
    ELSE 'pending'
  END AS test_status
) AS state
WHERE o.order_id BETWEEN 1001 AND 20000;
