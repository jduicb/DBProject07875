-- Additional regression tests for the four routines. Run on restored project data.
-- No remote writes. Test records and changes roll back; sequence gaps are normal.
BEGIN;
-- Exercise all four surgery classifications and verify that repeat reviews avoid duplicate writes.
DO $$
DECLARE
    pid constant integer := -991811;
    tech integer := (SELECT min(technician_id) FROM public.lab_technician);
    s record;
    r record;
    c refcursor;
    j jsonb;
    seen boolean;
    stamp timestamptz;
    audit_before bigint;
BEGIN
    BEGIN
        PERFORM public.get_surgery_review(current_date, 'infinity');
        RAISE EXCEPTION 'Infinite interval accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        CALL public.refresh_surgery_review(current_date, current_date - 1);
        RAISE EXCEPTION 'Inverted refresh interval accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM public.get_patient_lab_summary(pid);
        RAISE EXCEPTION 'Demo patient already exists or missing patient accepted';
    EXCEPTION WHEN no_data_found THEN NULL;
    END;
    BEGIN
        CALL public.review_patient_orders(pid);
        RAISE EXCEPTION 'P2 accepted a missing patient';
    EXCEPTION WHEN no_data_found THEN NULL;
    END;
    RAISE NOTICE 'PASS invalid intervals and missing patients';

    SELECT v.surgery_id, v.scheduled_date AS day, v.operating_patient_id AS remote_id
    INTO STRICT s FROM public.v_surgeries_with_lab_context v
    WHERE v.surgery_status = 'scheduled' AND v.lab_patient_id IS NULL AND v.scheduled_date IS NOT NULL
    ORDER BY v.scheduled_date DESC, v.surgery_id LIMIT 1;
    DELETE FROM public.stage_d_surgery_review WHERE surgery_id = s.surgery_id;
    c := public.get_surgery_review(s.day, s.day, 'stage_d_probe');
    BEGIN
        PERFORM public.get_surgery_review(s.day, s.day, c);
        RAISE EXCEPTION 'Duplicate cursor name accepted';
    EXCEPTION WHEN duplicate_cursor THEN NULL;
    END;
    CALL public.refresh_surgery_review(s.day, s.day);
    seen := false;
    LOOP
        FETCH c INTO r;
        EXIT WHEN NOT FOUND;
        IF r.surgery_id = s.surgery_id THEN
            seen := r.snapshot_change = 'new' AND r.review_reason = 'identity_unmapped';
        END IF;
    END LOOP;
    CLOSE c;
    IF seen IS NOT TRUE THEN RAISE EXCEPTION 'Caller cursor lost its original snapshot'; END IF;
    SELECT checked_at INTO STRICT stamp FROM public.stage_d_surgery_review WHERE surgery_id = s.surgery_id;
    CALL public.refresh_surgery_review(s.day, s.day);
    IF stamp IS DISTINCT FROM (SELECT checked_at FROM public.stage_d_surgery_review WHERE surgery_id = s.surgery_id)
        THEN RAISE EXCEPTION 'Repeated refresh rewrote an unchanged row'; END IF;
    RAISE NOTICE 'PASS cursor isolation, new surgery and stable repeat';

    INSERT INTO public.patient(patient_id, full_name, birth_date)
    SELECT pid, first_name || ' ' || last_name, date_of_birth FROM operating_fdw.patient WHERE patient_id = s.remote_id;
    INSERT INTO public.patient_identity_link(lab_patient_id, operating_patient_id, verification_method)
    VALUES (pid, s.remote_id, 'exact_name_dob');
    CALL public.review_patient_orders(pid);
    j := public.get_patient_lab_summary(pid);
    IF NOT (j @> '{"orders":0, "identity_link_state":"verified_link", "pending_review_changes":0}')
       OR (j->>'surgery_count')::int IS DISTINCT FROM
          (SELECT count(*) FROM operating_fdw.surgery WHERE patient_id = s.remote_id)
       THEN RAISE EXCEPTION 'Incorrect linked summary: %', j; END IF;
    c := public.get_surgery_review(s.day, s.day, NULL, true);
    seen := false;
    LOOP
        FETCH c INTO r;
        EXIT WHEN NOT FOUND;
        IF r.surgery_id = s.surgery_id THEN
            seen := r.snapshot_change = 'changed' AND r.review_reason = 'no_lab_history' AND r.review_priority = 2;
        END IF;
    END LOOP;
    CLOSE c;
    IF seen IS NOT TRUE THEN RAISE EXCEPTION 'Changed link not reported'; END IF;
    CALL public.refresh_surgery_review(s.day, s.day);
    IF NOT EXISTS (SELECT FROM public.stage_d_surgery_review WHERE surgery_id = s.surgery_id
                   AND lab_patient_id = pid AND review_reason = 'no_lab_history')
       THEN RAISE EXCEPTION 'Link change not persisted'; END IF;
    RAISE NOTICE 'PASS verified link, changed snapshot and patient without orders';

    INSERT INTO public.lab_test(test_id, test_name, category, specimen_type, standard_price, active)
    VALUES (pid,'Test A','Demo','Demo',NULL,1), (pid-1,'Test B','Demo','Demo',12.50,1);
    INSERT INTO public.lab_order(order_id, patient_id, technician_id, ordered_at, priority, order_status)
    VALUES (pid,pid,tech,now(),1,'pending'), (pid-1,pid,tech,now(),1,'completed'),
           (pid-2,pid,tech,now(),1,'in_progress'), (pid-3,pid,tech,now(),1,'completed');
    INSERT INTO public.contains(order_id, test_id, test_status, result_summary)
    VALUES (pid-1,pid,'pending',''), (pid-1,pid-1,'completed','OK'),
           (pid-2,pid-1,'completed','OK'), (pid-3,pid-1,'completed','OK');
    j := public.get_patient_lab_summary(pid);
    IF NOT (j @> '{"orders":4,"tests":4,"completed_tests":3,"tests_without_price":1,
                    "known_catalog_price_total":37.50,"orders_needing_review":3,"empty_orders":1,
                    "premature_completions":1,"awaiting_closure":1,"pending_review_changes":4}')
       THEN RAISE EXCEPTION 'Unexpected issue breakdown: %', j; END IF;
    SELECT count(*) INTO audit_before FROM public.stage_d_order_review_audit WHERE order_id BETWEEN pid-3 AND pid;
    CALL public.review_patient_orders(pid);
    CALL public.review_patient_orders(pid);
    IF (SELECT count(*) FROM public.stage_d_order_review_audit WHERE order_id BETWEEN pid-3 AND pid) <> audit_before + 4
       OR (SELECT count(*) FROM public.lab_order WHERE patient_id = pid AND review_state = 'needs_review') <> 3
       OR (public.get_patient_lab_summary(pid)->>'pending_review_changes')::int IS DISTINCT FROM 0
       THEN RAISE EXCEPTION 'Preview mismatch or duplicate audit'; END IF;
    RAISE NOTICE 'PASS three issue types, prices, preview and repeat without duplicate audit';

    UPDATE public.contains SET test_status = 'completed' WHERE order_id = pid-1 AND test_id = pid;
    j := public.get_patient_lab_summary(pid);
    IF NOT (j @> '{"orders_needing_review":2,"pending_review_changes":1,"premature_completions":0}')
       THEN RAISE EXCEPTION 'Expected a single correction: %', j; END IF;
    CALL public.review_patient_orders(pid);
    IF (SELECT count(*) FROM public.stage_d_order_review_audit WHERE order_id BETWEEN pid-3 AND pid) <> audit_before + 5
       OR NOT EXISTS (SELECT FROM public.lab_order WHERE order_id = pid-1 AND review_state = 'consistent')
       THEN RAISE EXCEPTION 'Correction did not cause exactly one transition'; END IF;
    c := public.get_surgery_review(s.day, s.day, NULL, true);
    seen := false;
    LOOP
        FETCH c INTO r;
        EXIT WHEN NOT FOUND;
        IF r.surgery_id = s.surgery_id THEN
            seen := r.review_reason = 'open_lab_history' AND r.review_priority = 1 AND r.flagged_lab_orders = 2;
        END IF;
    END LOOP;
    CLOSE c;
    IF seen IS NOT TRUE THEN RAISE EXCEPTION 'P2 flags not reflected in F1'; END IF;
    RAISE NOTICE 'PASS single correction, audit transition and F1 priority';

    INSERT INTO public.contains(order_id, test_id, test_status, result_summary)
    VALUES (pid,pid,'completed','OK');
    UPDATE public.lab_order SET order_status = 'completed' WHERE patient_id = pid;
    CALL public.review_patient_orders(pid);
    c := public.get_surgery_review(s.day, s.day, NULL, false);
    seen := false;
    LOOP
        FETCH c INTO r;
        EXIT WHEN NOT FOUND;
        IF r.surgery_id = s.surgery_id THEN
            seen := r.review_reason = 'history_available' AND r.review_priority = 4 AND r.flagged_lab_orders = 0;
        END IF;
    END LOOP;
    CLOSE c;
    IF seen IS NOT TRUE THEN RAISE EXCEPTION 'Completed history not recognized'; END IF;
    c := public.get_surgery_review(s.day, s.day, NULL, true);
    LOOP
        FETCH c INTO r;
        EXIT WHEN NOT FOUND;
        IF r.surgery_id = s.surgery_id THEN RAISE EXCEPTION 'Clean surgery passed action filter'; END IF;
    END LOOP;
    CLOSE c;
    RAISE NOTICE 'PASS clean history excluded by actionable filter';

    INSERT INTO public.stage_d_surgery_review
    VALUES (pid, DATE '1800-01-01','scheduled',NULL,0,0,'identity_unmapped',now()),
           (pid-1, DATE '1800-01-02','scheduled',NULL,0,0,'identity_unmapped',now());
    CALL public.refresh_surgery_review(DATE '1800-01-01', DATE '1800-01-01');
    IF EXISTS (SELECT FROM public.stage_d_surgery_review WHERE surgery_id = pid)
       OR NOT EXISTS (SELECT FROM public.stage_d_surgery_review WHERE surgery_id = pid-1)
       THEN RAISE EXCEPTION 'Stale cleanup crossed interval boundary'; END IF;
    RAISE NOTICE 'PASS empty interval removes stale rows in range only';
END;
$$;
ROLLBACK;
