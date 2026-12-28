-- OPTIONAL CONTROLLED DEMO, NOT PART OF REQUIRED FDW SETUP.
-- Use only if your original sample databases have no real same-patient matches
-- and your lecturer permits adding clearly identified *synthetic* integration data.
-- This does not pretend that previously unrelated source records are identical.
-- It copies ONE existing synthetic Operating Rooms patient (who has a surgery)
-- into ONE NEW laboratory patient record, creates a new lab order/test row,
-- and links those records. Original rows remain unchanged.
-- Default ROLLBACK means no change is persisted. For an intentional demo,
-- review results, then change ROLLBACK to COMMIT at the end.
BEGIN;
-- Create a matching lab patient and order for one unlinked patient with a surgery.
DO $seed$
DECLARE
    r record;
    new_lab_patient_id integer;
    new_order_id integer;
    chosen_technician_id integer;
    chosen_test_id integer;
BEGIN
    SELECT fp.patient_id, fp.first_name, fp.last_name, fp.date_of_birth
      INTO r
      FROM operating_fdw.patient AS fp
     WHERE EXISTS (SELECT 1 FROM operating_fdw.surgery AS s
                    WHERE s.patient_id = fp.patient_id)
       AND NOT EXISTS (SELECT 1 FROM public.patient_identity_link AS l
                       WHERE l.operating_patient_id = fp.patient_id)
     ORDER BY fp.patient_id
     LIMIT 1;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'No unlinked Operating Rooms patient with a surgery exists';
    END IF;

    SELECT technician_id INTO chosen_technician_id
      FROM public.lab_technician WHERE active = 1
     ORDER BY technician_id LIMIT 1;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'No active laboratory technician available';
    END IF;
    SELECT test_id INTO chosen_test_id
      FROM public.lab_test WHERE active = 1
     ORDER BY test_id LIMIT 1;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'No active laboratory test available';
    END IF;

    SELECT COALESCE(MAX(patient_id), 0) + 1 INTO new_lab_patient_id
      FROM public.patient;
    SELECT COALESCE(MAX(order_id), 0) + 1 INTO new_order_id
      FROM public.lab_order;

    INSERT INTO public.patient(patient_id, full_name, birth_date, phone, insurance_provider)
    VALUES (new_lab_patient_id, r.first_name || ' ' || r.last_name, r.date_of_birth,
            NULL, 'Integration demo - synthetic');

    INSERT INTO public.patient_identity_link
      (lab_patient_id, operating_patient_id, verification_method, verification_note)
    VALUES (new_lab_patient_id, r.patient_id, 'exact_name_dob',
            'STAGE_C_CONTROLLED_SYNTHETIC_DEMO');

    INSERT INTO public.lab_order
      (order_id, ordered_at, priority, order_status,
       requested_department, patient_id, technician_id)
    VALUES (new_order_id, CURRENT_TIMESTAMP, 2, 'pending',
            'Operating Rooms - synthetic demo', new_lab_patient_id, chosen_technician_id);

    INSERT INTO public.contains(order_id, test_id, test_status, result_summary)
    VALUES (new_order_id, chosen_test_id, 'pending',
            'Synthetic integration demo; no real result');

    RAISE NOTICE 'Created synthetic same-patient demo: lab_patient=%, operating_patient=%, lab_order=%',
                 new_lab_patient_id, r.patient_id, new_order_id;
END;
$seed$;
SELECT * FROM public.v_lab_orders_with_surgical_history
 WHERE patient_name IN (
    SELECT full_name FROM public.patient WHERE insurance_provider = 'Integration demo - synthetic'
 )
 ORDER BY order_id DESC LIMIT 5;
SELECT * FROM public.v_surgeries_with_lab_context
 WHERE lab_patient_id IN (
    SELECT patient_id FROM public.patient WHERE insurance_provider = 'Integration demo - synthetic'
 )
 ORDER BY surgery_id LIMIT 5;
ROLLBACK;  -- Replace with COMMIT explicitly only when you want to persist demo rows.
