-- Lock the patient's current orders and tests, then update only changed review classifications.
-- Repeating the review on unchanged data leaves the audit log untouched.
CREATE OR REPLACE PROCEDURE public.review_patient_orders(p_patient_id integer)
LANGUAGE plpgsql AS $$
DECLARE
    v_ids integer[];
    v_checked timestamptz;
    v_flagged bigint;
    v_changed bigint;
BEGIN
    PERFORM 1 FROM public.patient WHERE patient_id = p_patient_id FOR KEY SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Laboratory patient % does not exist', p_patient_id USING ERRCODE = 'P0002';
    END IF;

    -- Freeze this run's worklist. Orders arriving later belong to the next run.
    SELECT ARRAY(SELECT order_id FROM public.lab_order
                 WHERE patient_id = p_patient_id ORDER BY order_id FOR UPDATE)
    INTO v_ids;
    IF cardinality(v_ids) = 0 THEN
        RAISE NOTICE 'Patient %: no orders to review', p_patient_id;
        RETURN;
    END IF;
    -- Parent locks block new FK references, not edits to existing test rows.
    PERFORM 1 FROM public.contains WHERE order_id = ANY(v_ids)
        ORDER BY order_id, test_id FOR SHARE;
    v_checked := clock_timestamp();

    -- Reuse F2's classification and audit only transitions, never a repeated review.
    WITH decisions AS MATERIALIZED (
        SELECT order_id, target_state AS state
        FROM public.stage_d_order_diagnostics
        WHERE patient_id = p_patient_id AND order_id = ANY(v_ids)
    ), changed AS (
        UPDATE public.lab_order o SET review_state = d.state, reviewed_at = v_checked
        FROM decisions d
        WHERE o.order_id = d.order_id AND o.review_state IS DISTINCT FROM d.state
        RETURNING o.order_id
    )
    SELECT count(*) FILTER (WHERE state = 'needs_review'), (SELECT count(*) FROM changed)
    INTO v_flagged, v_changed FROM decisions;

    RAISE NOTICE 'Patient %: % orders reviewed; % flagged; % changed',
        p_patient_id, cardinality(v_ids), v_flagged, v_changed;
END;
$$;
