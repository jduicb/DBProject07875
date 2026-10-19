-- Display all rows from each project table.
-- Run after createTables.sql (and after inserts when data becomes available).

SELECT * FROM PATIENT ORDER BY patient_id;
SELECT * FROM LAB_TECHNICIAN ORDER BY technician_id;
SELECT * FROM LAB_ORDER ORDER BY order_id;
SELECT * FROM LAB_TEST ORDER BY test_id;
SELECT * FROM CONTAINS ORDER BY order_id, test_id;
