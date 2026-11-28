CREATE OR REPLACE PROCEDURE public.review_patient_orders(p_patient_id integer)
LANGUAGE plpgsql AS $$
DECLARE
    r record;
    v_tests bigint;
    v_done bigint;
    v_state text;
    v_checked timestamptz := clock_timestamp();
    v_reviewed integer := 0;
    v_flagged integer := 0;
BEGIN
    PERFORM 1 FROM public.patient WHERE patient_id = p_patient_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Laboratory patient % does not exist', p_patient_id USING ERRCODE = 'P0002';
    END IF;
    FOR r IN SELECT order_id, order_status FROM public.lab_order
        WHERE patient_id = p_patient_id ORDER BY order_id FOR UPDATE
    LOOP
        SELECT count(*), count(*) FILTER (WHERE test_status = 'completed')
        INTO v_tests, v_done FROM public.contains WHERE order_id = r.order_id;
        IF v_tests = 0 OR (r.order_status = 'completed' AND v_done <> v_tests)
           OR (r.order_status IN ('pending','in_progress') AND v_done = v_tests) THEN
            v_state := 'needs_review';
            v_flagged := v_flagged + 1;
        ELSE
            v_state := 'consistent';
        END IF;
        UPDATE public.lab_order SET review_state = v_state, reviewed_at = v_checked
        WHERE order_id = r.order_id;
        v_reviewed := v_reviewed + 1;
    END LOOP;
    RAISE NOTICE 'Patient %: % orders reviewed; % flagged', p_patient_id, v_reviewed, v_flagged;
END;
$$;
