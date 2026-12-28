BEGIN;
-- Preview and apply the review for the lowest patient ID with orders, then report pending changes.
DO $$
DECLARE
    v_patient integer;
    v_summary jsonb;
BEGIN
    SELECT min(patient_id) INTO v_patient FROM public.lab_order;
    IF v_patient IS NULL THEN RAISE EXCEPTION 'No laboratory orders'; END IF;
    v_summary := public.get_patient_lab_summary(v_patient);
    RAISE NOTICE 'Patient summary: %', v_summary;
    CALL public.review_patient_orders(v_patient);
    RAISE NOTICE 'Remaining classification changes: %',
        public.get_patient_lab_summary(v_patient)->>'pending_review_changes';
END;
$$;
SELECT order_id, patient_id, order_status, review_state, reviewed_at
FROM public.lab_order WHERE patient_id = (SELECT min(patient_id) FROM public.lab_order)
ORDER BY order_id;
-- Last ten transitions for the selected patient, including previous runs.
SELECT audit_id, order_id, old_state, new_state, changed_at
FROM public.stage_d_order_review_audit JOIN public.lab_order USING (order_id)
WHERE patient_id = (SELECT min(patient_id) FROM public.lab_order)
ORDER BY audit_id DESC LIMIT 10;
COMMIT;
