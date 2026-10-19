-- Expected final row counts after a successful single insertTables.sql run.

WITH table_counts(table_name, actual_count, expected_count) AS (
  SELECT 'patient', COUNT(*), 2000 FROM PATIENT
  UNION ALL SELECT 'lab_technician', COUNT(*), 500 FROM LAB_TECHNICIAN
  UNION ALL SELECT 'lab_test', COUNT(*), 500 FROM LAB_TEST
  UNION ALL SELECT 'lab_order', COUNT(*), 20000 FROM LAB_ORDER
  UNION ALL SELECT 'contains', COUNT(*), 40000 FROM CONTAINS
)
SELECT table_name, actual_count, expected_count,
       CASE WHEN actual_count = expected_count THEN 'PASS' ELSE 'FAIL' END AS result
FROM table_counts
ORDER BY table_name;

-- Orphan checks: each expected result is zero.
SELECT 'order_without_patient' AS check_name, COUNT(*) AS violations
FROM LAB_ORDER o LEFT JOIN PATIENT p ON p.patient_id = o.patient_id
WHERE p.patient_id IS NULL
UNION ALL
SELECT 'order_without_technician', COUNT(*)
FROM LAB_ORDER o LEFT JOIN LAB_TECHNICIAN t ON t.technician_id = o.technician_id
WHERE t.technician_id IS NULL
UNION ALL
SELECT 'contains_without_order', COUNT(*)
FROM CONTAINS c LEFT JOIN LAB_ORDER o ON o.order_id = c.order_id
WHERE o.order_id IS NULL
UNION ALL
SELECT 'contains_without_test', COUNT(*)
FROM CONTAINS c LEFT JOIN LAB_TEST t ON t.test_id = c.test_id
WHERE t.test_id IS NULL;
