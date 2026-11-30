-- Stage C / Method B: Stage B Regression Check (exact Q1-Q8 SELECTs from Stage B).
-- Run in the integrated laboratory database (my_database) AFTER Integrate.sql and Views.sql.
-- Purpose: satisfy Stage C requirement #7 ("verify that previous stage queries still work
-- on the integrated database"). Because operating_fdw lives in a separate schema, all
-- five original laboratory tables in schema public remain intact and unambiguous.

SET search_path TO public;

-- Q1: Patients with at least 5 lab orders (Variant A from Stage B)
SELECT p.patient_id, p.full_name,
       COUNT(DISTINCT o.order_id) AS order_count,
       COUNT(c.test_id) AS test_count
FROM public.patient p
JOIN public.lab_order o ON o.patient_id = p.patient_id
LEFT JOIN public.contains c ON c.order_id = o.order_id
GROUP BY p.patient_id, p.full_name
HAVING COUNT(DISTINCT o.order_id) >= 5
ORDER BY order_count DESC, p.patient_id
LIMIT 5;

-- Q2: Active lab tests appearing in completed orders (Variant A: EXISTS)
SELECT t.test_id, t.test_name, t.category, t.standard_price
FROM public.lab_test t
WHERE t.active = 1
  AND EXISTS (
    SELECT 1
    FROM public.contains c
    JOIN public.lab_order o ON o.order_id = c.order_id
    WHERE c.test_id = t.test_id
      AND c.test_status = 'completed'
      AND o.order_status = 'completed'
  )
ORDER BY t.test_id
LIMIT 5;

-- Q3: Technicians with at least 20 orders and distinct patient count (Variant A)
SELECT tech.technician_id, tech.full_name, tech.specialty,
       COUNT(*) AS order_count,
       COUNT(DISTINCT p.patient_id) AS patient_count
FROM public.lab_technician tech
JOIN public.lab_order o ON o.technician_id = tech.technician_id
JOIN public.patient p ON p.patient_id = o.patient_id
GROUP BY tech.technician_id, tech.full_name, tech.specialty
HAVING COUNT(*) >= 20
ORDER BY order_count DESC, tech.technician_id
LIMIT 5;

-- Q4: Lab orders with total price above average order price (Variant A: CTE)
WITH order_totals AS (
    SELECT o.order_id, o.ordered_at, p.full_name AS patient_name,
           SUM(COALESCE(t.standard_price, 0)) AS total_price
    FROM public.lab_order o
    JOIN public.patient p ON p.patient_id = o.patient_id
    JOIN public.contains c ON c.order_id = o.order_id
    JOIN public.lab_test t ON t.test_id = c.test_id
    GROUP BY o.order_id, o.ordered_at, p.full_name
)
SELECT order_id, ordered_at, patient_name,
       ROUND(total_price, 2) AS total_price
FROM order_totals
WHERE total_price > (SELECT AVG(total_price) FROM order_totals)
ORDER BY total_price DESC, order_id
LIMIT 5;

-- Q5: Monthly order and test distribution by status (for insured patients)
SELECT EXTRACT(YEAR FROM o.ordered_at)::int AS order_year,
       EXTRACT(MONTH FROM o.ordered_at)::int AS order_month,
       o.order_status,
       COUNT(DISTINCT o.order_id) AS order_count,
       COUNT(c.test_id) AS test_count
FROM public.lab_order o
JOIN public.patient p ON p.patient_id = o.patient_id
JOIN public.contains c ON c.order_id = o.order_id
WHERE p.insurance_provider IS NOT NULL
GROUP BY EXTRACT(YEAR FROM o.ordered_at),
         EXTRACT(MONTH FROM o.ordered_at), o.order_status
ORDER BY order_year DESC, order_month DESC, order_status
LIMIT 5;

-- Q6: Order details for days 1-7 of each month
SELECT o.order_id, o.ordered_at,
       p.full_name AS patient_name,
       tech.full_name AS technician_name,
       COUNT(c.test_id) AS test_count,
       ROUND(SUM(COALESCE(t.standard_price, 0)), 2) AS total_price
FROM public.lab_order o
JOIN public.patient p ON p.patient_id = o.patient_id
JOIN public.lab_technician tech ON tech.technician_id = o.technician_id
JOIN public.contains c ON c.order_id = o.order_id
JOIN public.lab_test t ON t.test_id = c.test_id
WHERE EXTRACT(DAY FROM o.ordered_at) BETWEEN 1 AND 7
GROUP BY o.order_id, o.ordered_at, p.full_name, tech.full_name
ORDER BY o.ordered_at DESC, o.order_id
LIMIT 5;

-- Q7: Popular tests by department and completed test counts
SELECT COALESCE(o.requested_department, 'Unknown') AS department,
       t.test_name, t.category,
       COUNT(*) AS requested_count,
       COUNT(*) FILTER (WHERE c.test_status = 'completed') AS completed_count
FROM public.lab_order o
JOIN public.contains c ON c.order_id = o.order_id
JOIN public.lab_test t ON t.test_id = c.test_id
WHERE o.order_status IN ('completed', 'in_progress')
GROUP BY COALESCE(o.requested_department, 'Unknown'),
         t.test_id, t.test_name, t.category
ORDER BY requested_count DESC, department, t.test_name
LIMIT 5;

-- Q8: Test completion percentage per lab technician
SELECT tech.technician_id, tech.full_name, tech.specialty,
       COUNT(c.test_id) AS total_tests,
       COUNT(c.test_id) FILTER (WHERE c.test_status = 'completed') AS completed_tests,
       COALESCE(ROUND(
           100.0 * COUNT(c.test_id) FILTER (WHERE c.test_status = 'completed')
           / NULLIF(COUNT(c.test_id), 0), 2), 0) AS completion_pct
FROM public.lab_technician tech
LEFT JOIN public.lab_order o ON o.technician_id = tech.technician_id
LEFT JOIN public.contains c ON c.order_id = o.order_id
GROUP BY tech.technician_id, tech.full_name, tech.specialty
ORDER BY completion_pct DESC, total_tests DESC, tech.technician_id
LIMIT 5;
