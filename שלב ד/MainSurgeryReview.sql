-- Administrative metadata persists on COMMIT; no writes to foreign tables.
BEGIN;
DO $$
DECLARE
    v_to date;
    v_from date;
    v_cursor refcursor;
    r record;
    i integer := 0;
BEGIN
    SELECT max(scheduled_date) INTO v_to FROM operating_fdw.surgery
    WHERE status IN ('scheduled','in_progress');
    IF v_to IS NULL THEN RAISE EXCEPTION 'No dated active surgeries'; END IF;
    v_from := v_to - 6;
    v_cursor := public.get_surgery_review(v_from, v_to, 'main_surgery_cursor');
    LOOP
        FETCH v_cursor INTO r;
        EXIT WHEN NOT FOUND;
        RAISE NOTICE 'Surgery %, date %, reason %', r.surgery_id, r.scheduled_date, r.review_reason;
        i := i + 1;
        EXIT WHEN i = 5;
    END LOOP;
    CLOSE v_cursor;
    CALL public.refresh_surgery_review(v_from, v_to);
END;
$$;
SELECT surgery_id, scheduled_date, lab_patient_id, lab_order_count, review_reason, checked_at
FROM public.stage_d_surgery_review ORDER BY checked_at DESC, surgery_id LIMIT 10;
COMMIT;
