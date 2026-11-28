CREATE OR REPLACE FUNCTION public.get_patient_lab_summary(p_patient_id integer)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    r record;
    v_patient public.patient%ROWTYPE;
    v_orders bigint := 0;
    v_tests bigint := 0;
    v_done bigint := 0;
    v_missing_price bigint := 0;
    v_cost numeric := 0;
    v_mismatches bigint := 0;
    v_remote_id integer;
    v_surgeries bigint;
    v_link text := 'unmapped';
BEGIN
    SELECT * INTO STRICT v_patient FROM public.patient WHERE patient_id = p_patient_id;
    -- Implicit cursor: one aggregate record per order, including empty orders.
    FOR r IN
        SELECT o.order_id, o.order_status, count(c.test_id) AS tests,
               count(c.test_id) FILTER (WHERE c.test_status = 'completed') AS done,
               count(c.test_id) FILTER (WHERE t.standard_price IS NULL) AS missing_price,
               coalesce(sum(t.standard_price), 0) AS cost
        FROM public.lab_order o
        LEFT JOIN public.contains c ON c.order_id = o.order_id
        LEFT JOIN public.lab_test t ON t.test_id = c.test_id
        WHERE o.patient_id = p_patient_id
        GROUP BY o.order_id, o.order_status
    LOOP
        v_orders := v_orders + 1;
        v_tests := v_tests + r.tests;
        v_done := v_done + r.done;
        v_cost := v_cost + r.cost;
        v_missing_price := v_missing_price + r.missing_price;
        IF r.tests = 0 OR (r.order_status = 'completed' AND r.done <> r.tests)
           OR (r.order_status IN ('pending','in_progress') AND r.done = r.tests) THEN
            v_mismatches := v_mismatches + 1;
        END IF;
    END LOOP;
    SELECT operating_patient_id INTO v_remote_id FROM public.patient_identity_link
    WHERE lab_patient_id = p_patient_id;
    IF FOUND THEN
        IF EXISTS (SELECT 1 FROM operating_fdw.patient WHERE patient_id = v_remote_id) THEN
            v_link := 'verified_link';
            SELECT count(*) INTO v_surgeries FROM operating_fdw.surgery
            WHERE patient_id = v_remote_id;
        ELSE
            v_link := 'orphaned_link';
        END IF;
    END IF;
    RETURN jsonb_build_object('patient_id', v_patient.patient_id, 'orders', v_orders,
        'tests', v_tests, 'completed_tests', v_done, 'known_catalog_price_total', v_cost,
        'tests_without_price', v_missing_price, 'orders_needing_review', v_mismatches,
        'identity_link_state', v_link, 'surgery_count', v_surgeries);
EXCEPTION
    WHEN no_data_found THEN
        RAISE EXCEPTION 'Laboratory patient % does not exist', p_patient_id USING ERRCODE = 'P0002';
END;
$$;
