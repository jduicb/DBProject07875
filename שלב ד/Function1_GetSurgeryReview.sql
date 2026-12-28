-- Drop legacy 3-argument signature if present to prevent ambiguous overloading.
DROP FUNCTION IF EXISTS public.get_surgery_review(date, date, refcursor);

-- Open a cursor over active surgeries in the inclusive date range, ordered by review priority.
-- Each row shows what changed since the last refresh. Fetch rows in the same transaction.
CREATE OR REPLACE FUNCTION public.get_surgery_review(
    p_from date,
    p_to date,
    p_cursor refcursor DEFAULT 'surgery_review',
    p_only_actionable boolean DEFAULT false)
RETURNS refcursor LANGUAGE plpgsql AS $$
DECLARE
    v_only_actionable boolean := coalesce(p_only_actionable, false);
BEGIN
    IF p_from IS NULL OR p_to IS NULL OR p_from > p_to
       OR NOT isfinite(p_from) OR NOT isfinite(p_to) THEN
        RAISE EXCEPTION 'Invalid date interval: % to %', p_from, p_to
            USING ERRCODE = '22023';
    END IF;
    -- NULL asks PostgreSQL for a unique portal (used by P1). Never close
    -- a caller's open cursor, even when two reports request the same name.
    IF p_cursor IS NOT NULL AND btrim(p_cursor::text) = '' THEN
        RAISE EXCEPTION 'Cursor name cannot be blank' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (SELECT FROM pg_cursors WHERE name = p_cursor::text) THEN
        RAISE EXCEPTION 'Review cursor % is already open', p_cursor
            USING ERRCODE = '42P03', HINT = 'Close it or pass NULL for an independent cursor.';
    END IF;

    OPEN p_cursor NO SCROLL FOR
        WITH flagged_orders AS (
            SELECT o.patient_id AS lab_patient_id,
                   count(*)::bigint AS flagged_lab_orders
            FROM public.lab_order o
            WHERE o.review_state = 'needs_review'
            GROUP BY o.patient_id
        ),
        classified AS (
            SELECT v.surgery_id,
                   v.scheduled_date,
                   v.surgery_status,
                   v.lab_patient_id,
                   v.lab_order_count,
                   v.completed_lab_orders,
                   coalesce(f.flagged_lab_orders, 0::bigint) AS flagged_lab_orders,
                   CASE
                       WHEN v.lab_patient_id IS NULL THEN 'identity_unmapped'
                       WHEN v.lab_order_count = 0 THEN 'no_lab_history'
                       WHEN v.completed_lab_orders < v.lab_order_count THEN 'open_lab_history'
                       ELSE 'history_available'
                   END AS review_reason
            FROM public.v_surgeries_with_lab_context v
            LEFT JOIN flagged_orders f ON f.lab_patient_id = v.lab_patient_id
            WHERE v.scheduled_date BETWEEN p_from AND p_to
              AND v.surgery_status IN ('scheduled', 'in_progress')
        )
        SELECT c.surgery_id,
               c.scheduled_date,
               c.surgery_status,
               c.lab_patient_id,
               c.lab_order_count,
               c.completed_lab_orders,
               c.flagged_lab_orders,
               c.review_reason,
               CASE
                   WHEN c.surgery_status = 'in_progress'
                        AND (c.review_reason <> 'history_available' OR c.flagged_lab_orders > 0) THEN 1
                   WHEN c.flagged_lab_orders > 0 THEN 1
                   WHEN c.review_reason IN ('open_lab_history', 'no_lab_history') THEN 2
                   WHEN c.review_reason = 'identity_unmapped' THEN 3
                   ELSE 4
               END AS review_priority,
               -- Compare the fields persisted by P1, ignoring refresh time.
               CASE
                   WHEN prior.surgery_id IS NULL THEN 'new'
                   WHEN (c.scheduled_date, c.surgery_status, c.lab_patient_id,
                         c.lab_order_count, c.completed_lab_orders, c.review_reason)
                        IS DISTINCT FROM
                        (prior.scheduled_date, prior.surgery_status, prior.lab_patient_id,
                         prior.lab_order_count, prior.completed_lab_orders, prior.review_reason)
                       THEN 'changed'
                   ELSE 'unchanged'
               END AS snapshot_change
        FROM classified c
        LEFT JOIN public.stage_d_surgery_review prior USING (surgery_id)
        WHERE NOT v_only_actionable
           OR c.review_reason <> 'history_available'
           OR c.flagged_lab_orders > 0
        ORDER BY review_priority, c.scheduled_date, c.surgery_id;
    RETURN p_cursor;
END;
$$;
