-- Hospital Lab Management | Stage B | PostgreSQL 17
-- Based on the existing schema in Stage A (5 tables).
-- Each SELECT returns >= 3 useful columns; Q1-Q4 have two equivalent forms.
-- SELECTs are limited to 5 rows for report screenshots. Remove LIMIT 5 in GUI.
-- The DML examples below are independent transactions, each ends with ROLLBACK.


-- ======================== 8 SELECTs =======================

-- Q1: מטופלים עם לפחות חמש הזמנות
-- Variant A (JOIN + LEFT JOIN + GROUP BY + HAVING)
-- Count each order once, including orders without tests, toward the five-order minimum.
EXPLAIN (ANALYZE, BUFFERS)
SELECT p.patient_id, p.full_name,
       COUNT(DISTINCT o.order_id) AS order_count,
       COUNT(c.test_id) AS test_count
FROM patient p
JOIN lab_order o ON o.patient_id = p.patient_id
LEFT JOIN contains c ON c.order_id = o.order_id
GROUP BY p.patient_id, p.full_name
HAVING COUNT(DISTINCT o.order_id) >= 5
ORDER BY order_count DESC, p.patient_id
LIMIT 5;

-- Variant B (תתי־שאילתות מתואמות)
-- Use separate counts for orders and tests so multiple tests cannot inflate the order count.
EXPLAIN (ANALYZE, BUFFERS)
SELECT p.patient_id, p.full_name,
       (SELECT COUNT(*) FROM lab_order o
        WHERE o.patient_id = p.patient_id) AS order_count,
       (SELECT COUNT(*) FROM lab_order o
        JOIN contains c ON c.order_id = o.order_id
        WHERE o.patient_id = p.patient_id) AS test_count
FROM patient p
WHERE (SELECT COUNT(*) FROM lab_order o
       WHERE o.patient_id = p.patient_id) >= 5
ORDER BY order_count DESC, p.patient_id
LIMIT 5;


-- Q2: סוגי בדיקות פעילות שמופיעים בהזמנות שהושלמו
-- Variant A (EXISTS)
-- List each active test with at least one completed assignment on a completed order.
EXPLAIN (ANALYZE, BUFFERS)
SELECT t.test_id, t.test_name, t.category, t.standard_price
FROM lab_test t
WHERE t.active = 1
  AND EXISTS (
    SELECT 1
    FROM contains c
    JOIN lab_order o ON o.order_id = c.order_id
    WHERE c.test_id = t.test_id
      AND c.test_status = 'completed'
      AND o.order_status = 'completed'
  )
ORDER BY t.test_id
LIMIT 5;

-- Variant B (JOIN + DISTINCT)
-- List active tests from completed orders, using DISTINCT to remove repeated test types.
EXPLAIN (ANALYZE, BUFFERS)
SELECT DISTINCT t.test_id, t.test_name, t.category, t.standard_price
FROM lab_test t
JOIN contains c ON c.test_id = t.test_id
JOIN lab_order o ON o.order_id = c.order_id
WHERE t.active = 1
  AND c.test_status = 'completed'
  AND o.order_status = 'completed'
ORDER BY t.test_id
LIMIT 5;


-- Q3: טכנאים עם לפחות עשרים הזמנות ומספר המטופלים השונים שטופלו
-- Variant A (צירוף ואז קיבוץ)
-- Group the joined records by technician to count distinct patients across at least 20 orders.
EXPLAIN (ANALYZE, BUFFERS)
SELECT tech.technician_id, tech.full_name, tech.specialty,
       COUNT(*) AS order_count,
       COUNT(DISTINCT p.patient_id) AS patient_count
FROM lab_technician tech
JOIN lab_order o ON o.technician_id = tech.technician_id
JOIN patient p ON p.patient_id = o.patient_id
GROUP BY tech.technician_id, tech.full_name, tech.specialty
HAVING COUNT(*) >= 20
ORDER BY order_count DESC, tech.technician_id
LIMIT 5;

-- Variant B (קיבוץ בתת־שאילתה ואז צירוף)
-- Filter technicians by order count before joining their names and specialties.
EXPLAIN (ANALYZE, BUFFERS)
SELECT tech.technician_id, tech.full_name, tech.specialty,
       s.order_count, s.patient_count
FROM lab_technician tech
JOIN (
    SELECT o.technician_id, COUNT(*) AS order_count,
           COUNT(DISTINCT p.patient_id) AS patient_count
    FROM lab_order o
    JOIN patient p ON p.patient_id = o.patient_id
    GROUP BY o.technician_id
    HAVING COUNT(*) >= 20
) s ON s.technician_id = tech.technician_id
ORDER BY s.order_count DESC, tech.technician_id
LIMIT 5;


-- Q4: הזמנות שמחירן הכולל גדול מהממוצע של מחירי ההזמנות
-- Variant A (CTE ותת־שאילתה לממוצע)
-- Compare each order total with the mean of orders that have tests, treating missing prices as zero.
EXPLAIN (ANALYZE, BUFFERS)
WITH order_totals AS (
    SELECT o.order_id, o.ordered_at, p.full_name AS patient_name,
           SUM(COALESCE(t.standard_price, 0)) AS total_price
    FROM lab_order o
    JOIN patient p ON p.patient_id = o.patient_id
    JOIN contains c ON c.order_id = o.order_id
    JOIN lab_test t ON t.test_id = c.test_id
    GROUP BY o.order_id, o.ordered_at, p.full_name
)
SELECT order_id, ordered_at, patient_name,
       ROUND(total_price, 2) AS total_price
FROM order_totals
WHERE total_price > (SELECT AVG(total_price) FROM order_totals)
ORDER BY total_price DESC, order_id
LIMIT 5;

-- Variant B (פונקציית חלון לממוצע)
-- Use a window function to compare each order total to the average across all totals.
EXPLAIN (ANALYZE, BUFFERS)
SELECT order_id, ordered_at, patient_name,
       ROUND(total_price, 2) AS total_price
FROM (
    SELECT totals.*, AVG(total_price) OVER () AS avg_order_price
    FROM (
        SELECT o.order_id, o.ordered_at, p.full_name AS patient_name,
               SUM(COALESCE(t.standard_price, 0)) AS total_price
        FROM lab_order o
        JOIN patient p ON p.patient_id = o.patient_id
        JOIN contains c ON c.order_id = o.order_id
        JOIN lab_test t ON t.test_id = c.test_id
        GROUP BY o.order_id, o.ordered_at, p.full_name
    ) totals
) scored
WHERE total_price > avg_order_price
ORDER BY total_price DESC, order_id
LIMIT 5;


-- Q5: התפלגות הזמנות ובדיקות לפי שנה, חודש וסטטוס
-- Count orders with tests and their test assignments by month and status for patients with a recorded insurer.
SELECT EXTRACT(YEAR FROM o.ordered_at)::int AS order_year,
       EXTRACT(MONTH FROM o.ordered_at)::int AS order_month,
       o.order_status,
       COUNT(DISTINCT o.order_id) AS order_count,
       COUNT(c.test_id) AS test_count
FROM lab_order o
JOIN patient p ON p.patient_id = o.patient_id
JOIN contains c ON c.order_id = o.order_id
WHERE p.insurance_provider IS NOT NULL
GROUP BY EXTRACT(YEAR FROM o.ordered_at),
         EXTRACT(MONTH FROM o.ordered_at), o.order_status
ORDER BY order_year DESC, order_month DESC, order_status
LIMIT 5;


-- Q6: פירוט הזמנות בימים 1–7 בכל חודש, כולל מטופל, טכנאי, כמות בדיקות ומחיר
-- Summarize tests and catalog costs for orders placed in the first seven days of each month.
SELECT o.order_id, o.ordered_at,
       p.full_name AS patient_name,
       tech.full_name AS technician_name,
       COUNT(c.test_id) AS test_count,
       ROUND(SUM(COALESCE(t.standard_price, 0)), 2) AS total_price
FROM lab_order o
JOIN patient p ON p.patient_id = o.patient_id
JOIN lab_technician tech ON tech.technician_id = o.technician_id
JOIN contains c ON c.order_id = o.order_id
JOIN lab_test t ON t.test_id = c.test_id
WHERE EXTRACT(DAY FROM o.ordered_at) BETWEEN 1 AND 7
GROUP BY o.order_id, o.ordered_at, p.full_name, tech.full_name
ORDER BY o.ordered_at DESC, o.order_id
LIMIT 5;


-- Q7: בדיקות נפוצות לפי מחלקה וכמות הבדיקות שהושלמו
-- Compare test demand and completions by department for orders in progress or already completed.
SELECT COALESCE(o.requested_department, 'Unknown') AS department,
       t.test_name, t.category,
       COUNT(*) AS requested_count,
       COUNT(*) FILTER (WHERE c.test_status = 'completed') AS completed_count
FROM lab_order o
JOIN contains c ON c.order_id = o.order_id
JOIN lab_test t ON t.test_id = c.test_id
WHERE o.order_status IN ('completed', 'in_progress')
GROUP BY COALESCE(o.requested_department, 'Unknown'),
         t.test_id, t.test_name, t.category
ORDER BY requested_count DESC, department, t.test_name
LIMIT 5;


-- Q8: אחוז השלמת בדיקות לכל טכנאי
-- Calculate the share of completed tests per technician, reporting zero when no tests are assigned.
SELECT tech.technician_id, tech.full_name, tech.specialty,
       COUNT(c.test_id) AS total_tests,
       COUNT(c.test_id) FILTER (WHERE c.test_status = 'completed') AS completed_tests,
       COALESCE(ROUND(
           100.0 * COUNT(c.test_id) FILTER (WHERE c.test_status = 'completed')
           / NULLIF(COUNT(c.test_id), 0), 2), 0) AS completion_pct
FROM lab_technician tech
LEFT JOIN lab_order o ON o.technician_id = tech.technician_id
LEFT JOIN contains c ON c.order_id = o.order_id
GROUP BY tech.technician_id, tech.full_name, tech.specialty
ORDER BY completion_pct DESC, total_tests DESC, tech.technician_id
LIMIT 5;


-- ======================== 3 UPDATE + 3 DELETE =======================
-- IMPORTANT: run each BEGIN ... ROLLBACK block in isolation for screenshots.


-- U1: UPDATE: קביעת עדיפות גבוהה להזמנות דוגמה של מטופלי Maccabi
-- Give Maccabi orders in the ID range 1-10 top priority, skipping orders already at that level.
BEGIN;
-- BEFORE
SELECT o.order_id, p.full_name, o.priority
FROM lab_order o JOIN patient p ON p.patient_id = o.patient_id
WHERE o.order_id BETWEEN 1 AND 10 AND p.insurance_provider = 'Maccabi'
ORDER BY o.order_id;
-- UPDATE (expected example matches: orders 2 and 6)
UPDATE lab_order o SET priority = 1
FROM patient p
WHERE o.patient_id = p.patient_id
  AND p.insurance_provider = 'Maccabi'
  AND o.order_id BETWEEN 1 AND 10
  AND o.priority <> 1
RETURNING o.order_id, o.priority AS new_priority;
-- AFTER
SELECT o.order_id, p.full_name, o.priority
FROM lab_order o JOIN patient p ON p.patient_id = o.patient_id
WHERE o.order_id BETWEEN 1 AND 10 AND p.insurance_provider = 'Maccabi'
ORDER BY o.order_id;
ROLLBACK;


-- U2: UPDATE: העלאת מחיר 10% לבדיקות המשויכות להזמנות 1, 4, 7
-- Raise known test prices by 10% for the completed orders among IDs 1, 4 and 7.
BEGIN;
-- BEFORE
SELECT test_id, test_name, standard_price
FROM lab_test WHERE test_id IN
(SELECT test_id FROM contains WHERE order_id IN (1, 4, 7))
ORDER BY test_id;
-- UPDATE
UPDATE lab_test t
SET standard_price = ROUND(t.standard_price * 1.10, 2)
WHERE t.standard_price IS NOT NULL
  AND t.test_id IN (
    SELECT c.test_id FROM contains c
    JOIN lab_order o ON o.order_id = c.order_id
    WHERE o.order_id IN (1, 4, 7)
      AND o.order_status = 'completed'
  )
RETURNING t.test_id, t.test_name, t.standard_price AS new_price;
-- AFTER
SELECT test_id, test_name, standard_price
FROM lab_test WHERE test_id IN
(SELECT test_id FROM contains WHERE order_id IN (1, 4, 7))
ORDER BY test_id;
ROLLBACK;


-- U3: UPDATE: סימון בדיקות בתהליך מתוך הזמנות דוגמה כבוצעו
-- Record a demo result only when both the test and its selected order are in progress.
BEGIN;
-- BEFORE
SELECT order_id, test_id, test_status, result_summary
FROM contains WHERE order_id IN (2, 5, 8)
ORDER BY order_id, test_id;
-- UPDATE
UPDATE contains c
SET test_status = 'completed', result_summary = 'Demo result verified'
WHERE c.order_id IN (2, 5, 8)
  AND c.test_status = 'in_progress'
  AND EXISTS (
    SELECT 1 FROM lab_order o
    WHERE o.order_id = c.order_id AND o.order_status = 'in_progress'
  )
RETURNING c.order_id, c.test_id, c.test_status AS new_status, c.result_summary;
-- AFTER
SELECT order_id, test_id, test_status, result_summary
FROM contains WHERE order_id IN (2, 5, 8)
ORDER BY order_id, test_id;
ROLLBACK;


-- D1: DELETE: מחיקת בדיקות ממתינות מהזמנה 3
-- Remove pending test assignments from order 3 only if the order itself is still pending.
BEGIN;
-- BEFORE
SELECT c.order_id, c.test_id, c.test_status
FROM contains c WHERE c.order_id = 3 ORDER BY c.test_id;
-- DELETE
DELETE FROM contains c
WHERE c.order_id = 3
  AND c.test_status = 'pending'
  AND EXISTS (
    SELECT 1 FROM lab_order o
    WHERE o.order_id = c.order_id AND o.order_status = 'pending'
  )
RETURNING c.order_id, c.test_id, c.test_status;
-- AFTER
SELECT c.order_id, c.test_id, c.test_status
FROM contains c WHERE c.order_id = 3 ORDER BY c.test_id;
ROLLBACK;


-- D2: DELETE: מחיקת בדיקות ממתינות מהזמנות 6 ו־9
-- Join orders 6 and 9 to their test assignments and remove only pairs where both are pending.
BEGIN;
-- BEFORE
SELECT c.order_id, c.test_id, c.test_status
FROM contains c WHERE c.order_id IN (6, 9) ORDER BY c.order_id, c.test_id;
-- DELETE with USING join
DELETE FROM contains c
USING lab_order o
WHERE o.order_id = c.order_id
  AND o.order_id IN (6, 9)
  AND o.order_status = 'pending'
  AND c.test_status = 'pending'
RETURNING c.order_id, c.test_id, c.test_status;
-- AFTER
SELECT c.order_id, c.test_id, c.test_status
FROM contains c WHERE c.order_id IN (6, 9) ORDER BY c.order_id, c.test_id;
ROLLBACK;


-- D3: DELETE: מחיקת הזמנה ממתינה וישנה ללא בדיקות
-- Delete the demo order only if it predates 2026, is pending and has no assigned tests.
BEGIN;
-- Create a temporary-for-this-transaction demo order with no tests.
-- It will never persist, even if the DELETE matches.
INSERT INTO lab_order
(order_id, ordered_at, priority, order_status, requested_department, patient_id, technician_id)
VALUES (9000001, TIMESTAMP '2025-01-01 08:00:00', 3, 'pending', 'Demo', 1, 1);
-- BEFORE
SELECT o.order_id, o.ordered_at, o.order_status, p.full_name AS patient_name
FROM lab_order o JOIN patient p ON p.patient_id = o.patient_id
WHERE o.order_id = 9000001;
-- DELETE with a correlated NOT EXISTS
DELETE FROM lab_order o
WHERE o.order_id = 9000001
  AND o.order_status = 'pending'
  AND o.ordered_at < DATE '2026-01-01'
  AND NOT EXISTS (SELECT 1 FROM contains c WHERE c.order_id = o.order_id)
RETURNING o.order_id, o.ordered_at, o.order_status;
-- AFTER
SELECT o.order_id, o.ordered_at, o.order_status
FROM lab_order o WHERE o.order_id = 9000001;
ROLLBACK;
