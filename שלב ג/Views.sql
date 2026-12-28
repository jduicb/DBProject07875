-- Stage C / method B: two meaningful cross-department views.
-- Run on the laboratory DB AFTER Integrate.sql and RemoteReader.sql.
-- Both are read-only ordinary views. No tables are copied or rebuilt.

-- View 1 (Laboratory perspective): each lab order, technician and patient's
-- mapped OR history. Aggregation prevents multiplying the lab orders by the
-- number of surgeries. NULL history means 'no verified link' or 'no surgery'.
-- Check operating_patient_id before interpreting a zero surgery count.
CREATE OR REPLACE VIEW public.v_lab_orders_with_surgical_history AS
WITH operating_history AS (
    SELECT s.patient_id AS operating_patient_id,
           COUNT(*)::bigint AS surgery_count,
           COUNT(*) FILTER (WHERE s.status = 'completed')::bigint AS completed_surgeries,
           MAX(s.actual_date) AS latest_surgery_date
      FROM operating_fdw.surgery AS s
     GROUP BY s.patient_id
)
SELECT o.order_id,
       o.ordered_at,
       o.order_status,
       o.priority,
       o.requested_department,
       p.patient_id AS lab_patient_id,
       p.full_name AS patient_name,
       t.technician_id,
       t.full_name AS technician_name,
       link.operating_patient_id,
       COALESCE(h.surgery_count, 0::bigint) AS surgery_count,
       COALESCE(h.completed_surgeries, 0::bigint) AS completed_surgeries,
       h.latest_surgery_date
  FROM public.lab_order AS o
  JOIN public.patient AS p ON p.patient_id = o.patient_id
  JOIN public.lab_technician AS t ON t.technician_id = o.technician_id
  LEFT JOIN public.patient_identity_link AS link ON link.lab_patient_id = p.patient_id
  LEFT JOIN operating_history AS h ON h.operating_patient_id = link.operating_patient_id;

-- View 2 (Operating Rooms perspective): surgery, room, lead surgeon and lab
-- order statistics of the SAME verified patient. This is PATIENT-level context,
-- not a claim that any particular lab order is associated with a given surgery.
-- A missing lab_patient_id means the lab history is unknown even when lab_order_count is zero.
CREATE OR REPLACE VIEW public.v_surgeries_with_lab_context AS
WITH laboratory_history AS (
    SELECT o.patient_id AS lab_patient_id,
           COUNT(*)::bigint AS lab_order_count,
           COUNT(*) FILTER (WHERE o.order_status = 'completed')::bigint
               AS completed_lab_orders,
           MAX(o.ordered_at) AS last_lab_order_date
      FROM public.lab_order AS o
     GROUP BY o.patient_id
)
SELECT s.surgery_id,
       s.procedure_name,
       s.scheduled_date,
       s.actual_date,
       s.status AS surgery_status,
       s.priority AS surgery_priority,
       r.room_number,
       fp.patient_id AS operating_patient_id,
       fp.first_name || ' ' || fp.last_name AS operating_patient_name,
       staff.first_name || ' ' || staff.last_name AS lead_surgeon_name,
       link.lab_patient_id,
       lp.full_name AS laboratory_patient_name,
       COALESCE(lh.lab_order_count, 0::bigint) AS lab_order_count,
       COALESCE(lh.completed_lab_orders, 0::bigint) AS completed_lab_orders,
       lh.last_lab_order_date
  FROM operating_fdw.surgery AS s
  JOIN operating_fdw.patient AS fp ON fp.patient_id = s.patient_id
  JOIN operating_fdw.operating_room AS r ON r.room_id = s.room_id
  JOIN operating_fdw.medical_staff AS staff ON staff.staff_id = s.lead_surgeon_id
  LEFT JOIN public.patient_identity_link AS link ON link.operating_patient_id = fp.patient_id
  LEFT JOIN public.patient AS lp ON lp.patient_id = link.lab_patient_id
  LEFT JOIN laboratory_history AS lh ON lh.lab_patient_id = link.lab_patient_id;

-- ----------------------- Evidence: sample 10 rows -----------------------
SELECT * FROM public.v_lab_orders_with_surgical_history ORDER BY order_id LIMIT 10;
SELECT * FROM public.v_surgeries_with_lab_context ORDER BY surgery_id LIMIT 10;

-- ----------------------- Two queries per view --------------------------
-- Q1 / laboratory: order volume by status and patient surgical history.
SELECT order_status,
       (operating_patient_id IS NOT NULL) AS verified_patient_link,
       COUNT(*) AS lab_order_count,
       COUNT(*) FILTER (WHERE surgery_count > 0) AS orders_with_surgical_history
  FROM public.v_lab_orders_with_surgical_history
 GROUP BY order_status, (operating_patient_id IS NOT NULL)
 ORDER BY order_status, verified_patient_link DESC;

-- Q2 / laboratory: busiest lab technicians with their patients' surgery history.
SELECT technician_id, technician_name,
       COUNT(*) AS handled_lab_orders,
       COUNT(*) FILTER (WHERE surgery_count > 0) AS linked_orders_with_surgery_history,
       COUNT(DISTINCT lab_patient_id) AS distinct_lab_patients
  FROM public.v_lab_orders_with_surgical_history
 GROUP BY technician_id, technician_name
 ORDER BY handled_lab_orders DESC, technician_id
 LIMIT 10;

-- Q3 / operating rooms: cases by surgery status and linked lab coverage.
SELECT surgery_status,
       COUNT(*) AS surgeries,
       COUNT(*) FILTER (WHERE lab_patient_id IS NOT NULL) AS matched_patients_surgeries,
       COUNT(*) FILTER (WHERE lab_order_count > 0) AS surgeries_with_lab_history
  FROM public.v_surgeries_with_lab_context
 GROUP BY surgery_status
 ORDER BY surgeries DESC, surgery_status;

-- Q4 / operating rooms: active and truly upcoming surgery schedule, with lab context.
-- 'in_progress' surgeries are always included; 'scheduled' only if date >= today.
SELECT surgery_id, scheduled_date, surgery_status,
       operating_patient_name, room_number, lead_surgeon_name,
       lab_order_count, completed_lab_orders, last_lab_order_date
  FROM public.v_surgeries_with_lab_context
 WHERE surgery_status = 'in_progress'
    OR (surgery_status = 'scheduled' AND scheduled_date >= CURRENT_DATE)
 ORDER BY scheduled_date ASC, surgery_id
 LIMIT 10;
