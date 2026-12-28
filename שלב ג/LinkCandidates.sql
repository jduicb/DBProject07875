-- DO NOT auto-populate the bridge from coincident patient_id values.
-- Candidate discovery only: exact normalized name AND date of birth.
-- Review any returned candidates individually before writing a verified link.
-- Count possible matches on both sides before limiting the list to 200 candidate pairs.
WITH candidates AS (
  SELECT lp.patient_id AS lab_patient_id,
         fp.patient_id AS operating_patient_id,
         lp.full_name AS laboratory_name,
         fp.first_name || ' ' || fp.last_name AS operating_name,
         lp.birth_date AS date_of_birth,
         COUNT(*) OVER (PARTITION BY lp.patient_id) AS operating_matches,
         COUNT(*) OVER (PARTITION BY fp.patient_id) AS laboratory_matches
    FROM public.patient AS lp
    JOIN operating_fdw.patient AS fp
      ON lp.birth_date = fp.date_of_birth
     AND lower(regexp_replace(btrim(lp.full_name), '[[:space:]]+', ' ', 'g'))
         = lower(regexp_replace(btrim(fp.first_name || ' ' || fp.last_name), '[[:space:]]+', ' ', 'g'))
)
SELECT * FROM candidates
 ORDER BY operating_matches, laboratory_matches, lab_patient_id, operating_patient_id
 LIMIT 200;

-- Manually reviewed example of the *syntax* (replace IDs with verified ones):
-- INSERT INTO public.patient_identity_link
--   (lab_patient_id, operating_patient_id, verification_method, verification_note)
-- VALUES
--   (<verified_lab_id>, <verified_surgery_db_patient_id>, 'exact_name_dob',
--    'Verified against both database records');
--
-- When independent evidence of identity exists despite different names,
-- use 'manual_verified' and document the evidence in verification_note.
