-- Run in pgAdmin or psql. Assertions abort on failure. All demo writes roll back.
BEGIN;
-- Check cursor results, repeat refreshes, order validation and audit behavior with a temporary order.
DO $$
DECLARE
    v_patient integer;
    v_tech integer;
    v_order integer := -2147483000;
    v_audit bigint;
    v_summary jsonb;
    v_to date;
    v_cursor refcursor;
    r record;
    v_expected bigint;
    v_actual bigint := 0;
BEGIN
    SELECT min(patient_id) INTO v_patient FROM public.patient;
    SELECT min(technician_id) INTO v_tech FROM public.lab_technician;
    IF v_patient IS NULL OR v_tech IS NULL THEN RAISE EXCEPTION 'Missing source data'; END IF;
    IF EXISTS (SELECT 1 FROM public.lab_order WHERE order_id = v_order) THEN
        RAISE EXCEPTION 'Demo order ID occupied';
    END IF;
    -- F1 invalid dates: prove actual exception and catch exact SQLSTATE.
    BEGIN
        PERFORM public.get_surgery_review(DATE '2027-02-01', DATE '2027-01-01');
        RAISE EXCEPTION 'F1 should reject reversed dates';
    EXCEPTION WHEN invalid_parameter_value THEN RAISE NOTICE 'PASS F1 invalid dates'; END;
    SELECT max(scheduled_date) INTO v_to FROM operating_fdw.surgery WHERE status IN ('scheduled','in_progress');
    IF v_to IS NULL THEN RAISE EXCEPTION 'No active surgeries'; END IF;
    v_cursor := public.get_surgery_review(v_to - 6, v_to, 'verify_surgery_cursor');
    LOOP FETCH v_cursor INTO r; EXIT WHEN NOT FOUND; v_actual := v_actual + 1; END LOOP;
    CLOSE v_cursor;
    SELECT count(*) INTO v_expected FROM public.v_surgeries_with_lab_context
        WHERE scheduled_date BETWEEN v_to - 6 AND v_to AND surgery_status IN ('scheduled','in_progress');
    IF v_actual <> v_expected OR v_actual = 0 THEN RAISE EXCEPTION 'F1 row mismatch'; END IF;
    RAISE NOTICE 'PASS F1 cursor rows: %', v_actual;
    -- F1 optional actionable filter + administrative priority column check.
    v_actual := 0;
    v_cursor := public.get_surgery_review(v_to - 6, v_to, 'verify_actionable_cursor', true);
    LOOP
        FETCH v_cursor INTO r;
        EXIT WHEN NOT FOUND;
        IF r.review_priority NOT BETWEEN 1 AND 3 OR r.flagged_lab_orders < 0 THEN
            RAISE EXCEPTION 'F1 unexpected actionable row: priority=%, flagged=%',
                r.review_priority, r.flagged_lab_orders;
        END IF;
        v_actual := v_actual + 1;
    END LOOP;
    CLOSE v_cursor;
    RAISE NOTICE 'PASS F1 actionable filter rows: %', v_actual;
    CALL public.refresh_surgery_review(v_to - 6, v_to);
    CALL public.refresh_surgery_review(v_to - 6, v_to);
    SELECT count(*) INTO v_actual FROM public.stage_d_surgery_review WHERE scheduled_date BETWEEN v_to - 6 AND v_to;
    IF v_actual <> v_expected THEN RAISE EXCEPTION 'P1 queue mismatch'; END IF;
    RAISE NOTICE 'PASS P1 refresh and repeat: %', v_actual;
    -- F2 baseline + empty demo order, which must be flagged by P2.
    v_summary := public.get_patient_lab_summary(v_patient);
    v_expected := (v_summary->>'orders')::bigint;
    INSERT INTO public.lab_order(order_id, ordered_at, priority, order_status, patient_id, technician_id)
    VALUES(v_order, now(), 3, 'pending', v_patient, v_tech);
    v_summary := public.get_patient_lab_summary(v_patient);
    IF (v_summary->>'orders')::bigint <> v_expected + 1 THEN RAISE EXCEPTION 'F2 order count mismatch'; END IF;
    RAISE NOTICE 'PASS F2 summary: %', v_summary;
    -- Trigger 1: invalid value, NULL state, and timestamp; rollback only failing statements.
    BEGIN
        UPDATE public.lab_order SET review_state = 'invalid' WHERE order_id = v_order;
        RAISE EXCEPTION 'Trigger should reject invalid state';
    EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS T1 invalid state'; END;
    BEGIN
        UPDATE public.lab_order SET review_state = NULL WHERE order_id = v_order;
        RAISE EXCEPTION 'Trigger should reject NULL state';
    EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS T1 null state'; END;
    BEGIN
        UPDATE public.lab_order SET review_state = 'consistent' WHERE order_id = v_order;
        RAISE EXCEPTION 'Trigger should reject missing timestamp';
    EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS T1 missing timestamp'; END;
    SELECT count(*) INTO v_audit FROM public.stage_d_order_review_audit WHERE order_id = v_order;
    CALL public.review_patient_orders(v_patient);
    IF NOT EXISTS (SELECT 1 FROM public.lab_order WHERE order_id = v_order AND review_state = 'needs_review' AND reviewed_at IS NOT NULL) THEN
        RAISE EXCEPTION 'P2 failed to flag empty order';
    END IF;
    RAISE NOTICE 'PASS P2 flags empty order';
    IF (SELECT count(*) FROM public.stage_d_order_review_audit WHERE order_id = v_order) <> v_audit + 1 THEN
        RAISE EXCEPTION 'T2 audit row missing';
    END IF;
    UPDATE public.lab_order SET review_state = review_state WHERE order_id = v_order;
    IF (SELECT count(*) FROM public.stage_d_order_review_audit WHERE order_id = v_order) <> v_audit + 1 THEN
        RAISE EXCEPTION 'T2 logged a no-op';
    END IF;
    RAISE NOTICE 'PASS T2 audit and no-op';
END;
$$;
SELECT * FROM public.stage_d_order_review_audit WHERE order_id = -2147483000 ORDER BY audit_id;
SELECT order_id, review_state, reviewed_at FROM public.lab_order WHERE order_id = -2147483000;
ROLLBACK;
-- Sequence gaps are normal after rollback; rows and metadata changes are rolled back.
