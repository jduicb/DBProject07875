-- Verify FDW integration and the two views from the local laboratory DB.
-- Returns *real* counts. Save screenshots/exports as evidence in the report.
-- The first query also checks that the imported foreign tables are present.
SELECT foreign_table_schema, foreign_table_name, foreign_server_name
  FROM information_schema.foreign_tables
 WHERE foreign_table_schema = 'operating_fdw'
 ORDER BY foreign_table_name;

-- Both source systems remain separately stored; data access is live.
SELECT 'laboratory.patient' AS relation, COUNT(*) AS records FROM public.patient
UNION ALL SELECT 'laboratory.lab_order', COUNT(*) FROM public.lab_order
UNION ALL SELECT 'laboratory.lab_test', COUNT(*) FROM public.lab_test
UNION ALL SELECT 'laboratory.lab_technician', COUNT(*) FROM public.lab_technician
UNION ALL SELECT 'laboratory.contains', COUNT(*) FROM public.contains
UNION ALL SELECT 'operating_fdw.patient', COUNT(*) FROM operating_fdw.patient
UNION ALL SELECT 'operating_fdw.surgery', COUNT(*) FROM operating_fdw.surgery
UNION ALL SELECT 'operating_fdw.medical_staff', COUNT(*) FROM operating_fdw.medical_staff
UNION ALL SELECT 'operating_fdw.operating_room', COUNT(*) FROM operating_fdw.operating_room
UNION ALL SELECT 'verified_links', COUNT(*) FROM public.patient_identity_link;

-- Broken links may arise if an Operating Rooms record was later deleted;
-- unlike the laboratory FK, this cross-database reference is not a real FK.
SELECT l.lab_patient_id, l.operating_patient_id
  FROM public.patient_identity_link AS l
  LEFT JOIN operating_fdw.patient AS p ON p.patient_id = l.operating_patient_id
 WHERE p.patient_id IS NULL;

-- Compare each view count with its source total to detect missing or duplicated rows.
SELECT 'v_lab_orders_with_surgical_history' AS view_name, COUNT(*) AS row_count
  FROM public.v_lab_orders_with_surgical_history
UNION ALL
SELECT 'v_surgeries_with_lab_context', COUNT(*)
  FROM public.v_surgeries_with_lab_context;

SELECT * FROM public.v_lab_orders_with_surgical_history ORDER BY order_id LIMIT 10;
SELECT * FROM public.v_surgeries_with_lab_context ORDER BY surgery_id LIMIT 10;

-- Original Stage B SELECTs (Queries.sql Q1-Q8) should be run on this same
-- laboratory database unchanged after integration. This step does NOT
-- mutate/drop any of the original laboratory tables.
