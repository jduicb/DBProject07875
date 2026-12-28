-- Refresh the saved surgery reviews for the requested dates and remove stale entries in that range.
-- Unchanged rows keep their previous check time.
CREATE OR REPLACE PROCEDURE public.refresh_surgery_review(p_from date, p_to date)
LANGUAGE plpgsql AS $$
DECLARE
    c refcursor;
    r record;
    v_checked timestamptz;
    v_seen integer[] := '{}';
    v_added integer := 0;
    v_changed integer := 0;
    v_removed integer;
BEGIN
    -- Serialize writers before comparing the live data with the last snapshot.
    LOCK TABLE public.stage_d_surgery_review IN SHARE ROW EXCLUSIVE MODE;
    v_checked := clock_timestamp();
    -- F1 validates the range and opens a private cursor on the full report.
    -- No overlap with an open cursor owned by a caller in this transaction.
    c := public.get_surgery_review(p_from, p_to, NULL, false);
    LOOP
        FETCH c INTO r;
        EXIT WHEN NOT FOUND;
        v_seen := array_append(v_seen, r.surgery_id);
        CASE r.snapshot_change
            WHEN 'new' THEN v_added := v_added + 1;
            WHEN 'changed' THEN v_changed := v_changed + 1;
            WHEN 'unchanged' THEN CONTINUE;
        END CASE;

        INSERT INTO public.stage_d_surgery_review AS q
            (surgery_id, scheduled_date, surgery_status, lab_patient_id,
             lab_order_count, completed_lab_orders, review_reason, checked_at)
        VALUES (r.surgery_id, r.scheduled_date, r.surgery_status, r.lab_patient_id,
                r.lab_order_count, r.completed_lab_orders, r.review_reason, v_checked)
        ON CONFLICT (surgery_id) DO UPDATE SET
            scheduled_date = excluded.scheduled_date, surgery_status = excluded.surgery_status,
            lab_patient_id = excluded.lab_patient_id, lab_order_count = excluded.lab_order_count,
            completed_lab_orders = excluded.completed_lab_orders,
            review_reason = excluded.review_reason, checked_at = excluded.checked_at;
    END LOOP;
    CLOSE c;

    -- Set membership, not a wall-clock comparison, decides which rows expired.
    -- An empty result clears only the requested interval.
    DELETE FROM public.stage_d_surgery_review q
    WHERE q.scheduled_date BETWEEN p_from AND p_to
      AND NOT EXISTS (SELECT FROM unnest(v_seen) AS seen(id) WHERE seen.id = q.surgery_id);
    GET DIAGNOSTICS v_removed = ROW_COUNT;
    RAISE NOTICE 'Surgery review: % added, % changed, % unchanged, % stale rows removed',
        v_added, v_changed, cardinality(v_seen) - v_added - v_changed, v_removed;
EXCEPTION
    WHEN foreign_key_violation THEN
        RAISE EXCEPTION 'Review refresh aborted: patient link changed or is invalid' USING ERRCODE = '23503';
END;
$$;
