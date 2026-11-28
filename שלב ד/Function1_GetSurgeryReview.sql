CREATE OR REPLACE FUNCTION public.get_surgery_review(
    p_from date, p_to date, p_cursor refcursor DEFAULT 'surgery_review')
RETURNS refcursor LANGUAGE plpgsql AS $$
BEGIN
    IF p_from IS NULL OR p_to IS NULL OR p_from > p_to THEN
        RAISE EXCEPTION 'Invalid date interval: % to %', p_from, p_to
            USING ERRCODE = '22023';
    END IF;
    OPEN p_cursor FOR
        SELECT v.surgery_id, v.scheduled_date, v.surgery_status,
               v.lab_patient_id, v.lab_order_count, v.completed_lab_orders,
               CASE WHEN v.lab_patient_id IS NULL THEN 'identity_unmapped'
                    WHEN v.lab_order_count = 0 THEN 'no_lab_history'
                    WHEN v.completed_lab_orders < v.lab_order_count THEN 'open_lab_history'
                    ELSE 'history_available' END AS review_reason
        FROM public.v_surgeries_with_lab_context v
        WHERE v.scheduled_date BETWEEN p_from AND p_to
          AND v.surgery_status IN ('scheduled', 'in_progress')
        ORDER BY v.scheduled_date, v.surgery_id;
    RETURN p_cursor;
END;
$$;
