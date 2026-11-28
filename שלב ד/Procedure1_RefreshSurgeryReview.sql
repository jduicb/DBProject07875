CREATE OR REPLACE PROCEDURE public.refresh_surgery_review(p_from date, p_to date)
LANGUAGE plpgsql AS $$
DECLARE
    -- Explicit cursor; parameter values are bound when OPEN is executed.
    c CURSOR FOR SELECT v.surgery_id, v.scheduled_date, v.surgery_status,
        v.lab_patient_id, v.lab_order_count, v.completed_lab_orders
        FROM public.v_surgeries_with_lab_context v
        WHERE v.scheduled_date BETWEEN p_from AND p_to
          AND v.surgery_status IN ('scheduled','in_progress')
        ORDER BY v.surgery_id;
    r record;
    v_reason text;
    v_checked timestamptz := clock_timestamp();
    v_count integer := 0;
    v_removed integer;
BEGIN
    IF p_from IS NULL OR p_to IS NULL OR p_from > p_to THEN
        RAISE EXCEPTION 'Invalid date interval' USING ERRCODE = '22023';
    END IF;
    -- Serialize refreshes of this local snapshot to avoid conflicting deletions.
    LOCK TABLE public.stage_d_surgery_review IN SHARE ROW EXCLUSIVE MODE;
    OPEN c;
    LOOP
        FETCH c INTO r;
        EXIT WHEN NOT FOUND;
        IF r.lab_patient_id IS NULL THEN v_reason := 'identity_unmapped';
        ELSIF r.lab_order_count = 0 THEN v_reason := 'no_lab_history';
        ELSIF r.completed_lab_orders < r.lab_order_count THEN v_reason := 'open_lab_history';
        ELSE v_reason := 'history_available';
        END IF;
        INSERT INTO public.stage_d_surgery_review AS q
            (surgery_id, scheduled_date, surgery_status, lab_patient_id,
             lab_order_count, completed_lab_orders, review_reason, checked_at)
        VALUES (r.surgery_id, r.scheduled_date, r.surgery_status, r.lab_patient_id,
                r.lab_order_count, r.completed_lab_orders, v_reason, v_checked)
        ON CONFLICT (surgery_id) DO UPDATE SET
            scheduled_date = excluded.scheduled_date, surgery_status = excluded.surgery_status,
            lab_patient_id = excluded.lab_patient_id, lab_order_count = excluded.lab_order_count,
            completed_lab_orders = excluded.completed_lab_orders,
            review_reason = excluded.review_reason, checked_at = excluded.checked_at;
        v_count := v_count + 1;
    END LOOP;
    CLOSE c;
    DELETE FROM public.stage_d_surgery_review
    WHERE scheduled_date BETWEEN p_from AND p_to AND checked_at IS DISTINCT FROM v_checked;
    GET DIAGNOSTICS v_removed = ROW_COUNT;
    RAISE NOTICE 'Surgery review: % refreshed; % stale rows removed', v_count, v_removed;
EXCEPTION
    WHEN foreign_key_violation THEN
        RAISE EXCEPTION 'Review refresh aborted: patient link changed or is invalid' USING ERRCODE = '23503';
END;
$$;
