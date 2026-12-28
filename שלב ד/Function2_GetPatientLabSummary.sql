-- Return a JSONB summary of one patient's orders, tests, known prices and identity link.
-- Count orders with issues separately from orders whose saved classification would change.
CREATE OR REPLACE FUNCTION public.get_patient_lab_summary(p_patient_id integer)
RETURNS jsonb LANGUAGE plpgsql STABLE AS $$
DECLARE
    v_patient public.patient%ROWTYPE;
    r public.stage_d_order_diagnostics%ROWTYPE;
    v_orders bigint := 0;
    v_tests bigint := 0;
    v_done bigint := 0;
    v_missing_price bigint := 0;
    v_cost numeric := 0;
    v_empty bigint := 0;
    v_premature bigint := 0;
    v_awaiting bigint := 0;
    v_changes bigint := 0;
    v_remote_id integer;
    v_surgeries bigint;
    v_link text := 'unmapped';
BEGIN
    SELECT * INTO STRICT v_patient FROM public.patient WHERE patient_id = p_patient_id;
    -- One snapshot for the report. Count issues separately from the number
    -- of rows whose stored classification would change if P2 ran now.
    FOR r IN SELECT * FROM public.stage_d_order_diagnostics WHERE patient_id = p_patient_id
    LOOP
        v_orders := v_orders + 1;
        v_tests := v_tests + r.tests;
        v_done := v_done + r.done;
        v_cost := v_cost + r.cost;
        v_missing_price := v_missing_price + r.missing_price;
        CASE
            WHEN r.issue IS NULL THEN NULL;
            WHEN r.issue = 'empty_order' THEN v_empty := v_empty + 1;
            WHEN r.issue = 'premature_completion' THEN v_premature := v_premature + 1;
            WHEN r.issue = 'awaiting_closure' THEN v_awaiting := v_awaiting + 1;
            ELSE RAISE EXCEPTION 'Unknown order issue: %', r.issue;
        END CASE;
        IF r.review_state IS DISTINCT FROM r.target_state THEN
            v_changes := v_changes + 1;
        END IF;
    END LOOP;

    SELECT operating_patient_id INTO v_remote_id FROM public.patient_identity_link
    WHERE lab_patient_id = p_patient_id;
    IF FOUND THEN
        -- A missing remote patient is different from a patient with zero surgeries.
        SELECT count(s.surgery_id) INTO v_surgeries
        FROM operating_fdw.patient p
        LEFT JOIN operating_fdw.surgery s ON s.patient_id = p.patient_id
        WHERE p.patient_id = v_remote_id
        GROUP BY p.patient_id;
        v_link := CASE WHEN FOUND THEN 'verified_link' ELSE 'orphaned_link' END;
    END IF;

    RETURN jsonb_build_object(
        'patient_id', v_patient.patient_id, 'orders', v_orders, 'tests', v_tests,
        'completed_tests', v_done, 'known_catalog_price_total', v_cost,
        'tests_without_price', v_missing_price,
        'orders_needing_review', v_empty + v_premature + v_awaiting,
        'identity_link_state', v_link, 'surgery_count', v_surgeries,
        'empty_orders', v_empty, 'premature_completions', v_premature,
        'awaiting_closure', v_awaiting, 'pending_review_changes', v_changes);
EXCEPTION
    WHEN no_data_found THEN
        RAISE EXCEPTION 'Laboratory patient % does not exist', p_patient_id USING ERRCODE = 'P0002';
END;
$$;
