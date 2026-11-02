-- Stage A: translate existing synthetic data to English, without reinserting rows.
-- Execute only on an already populated hospital database. Safe to rerun.
-- No permanent schema/PK/FK changes. On validation error the transaction rolls back.
\set ON_ERROR_STOP on
BEGIN;

DO $$
BEGIN
  IF (SELECT COUNT(*) FROM PATIENT) <> 2000 OR
     (SELECT COUNT(*) FROM LAB_TECHNICIAN) <> 500 OR
     (SELECT COUNT(*) FROM LAB_TEST) <> 500 OR
     (SELECT COUNT(*) FROM LAB_ORDER) <> 20000 OR
     (SELECT COUNT(*) FROM CONTAINS) <> 40000 THEN
    RAISE EXCEPTION 'Row counts do not match the approved Stage A data set; translation aborted.';
  END IF;
END $$;

-- The 10 hand-authored sample names stay recognizable in English.
UPDATE PATIENT SET full_name = 'Sample Patient ' || CHR(64 + patient_id)
WHERE patient_id BETWEEN 1 AND 10;
UPDATE LAB_TECHNICIAN SET full_name = 'Sample Technician ' || CHR(64 + technician_id)
WHERE technician_id BETWEEN 1 AND 10;

-- Transliterate all existing fictional first and last names (IDs 11+).
CREATE TEMP TABLE translation_given_names (hebrew TEXT PRIMARY KEY, english TEXT NOT NULL) ON COMMIT DROP;
INSERT INTO translation_given_names VALUES
  ('אורי', 'Uri'),
  ('דניאל', 'Daniel'),
  ('נועם', 'Noam'),
  ('איתי', 'Itay'),
  ('יעל', 'Yael'),
  ('תמר', 'Tamar'),
  ('שחר', 'Shahar'),
  ('אילן', 'Ilan'),
  ('מיכאל', 'Michael'),
  ('אייל', 'Eyal'),
  ('רוני', 'Roni'),
  ('עדי', 'Adi'),
  ('יובל', 'Yuval'),
  ('דפנה', 'Dafna'),
  ('עומר', 'Omer'),
  ('ליאור', 'Lior');
CREATE TEMP TABLE translation_family_names (hebrew TEXT PRIMARY KEY, english TEXT NOT NULL) ON COMMIT DROP;
INSERT INTO translation_family_names VALUES
  ('כהן', 'Cohen'),
  ('לוי', 'Levi'),
  ('מזרחי', 'Mizrahi'),
  ('פרידמן', 'Friedman'),
  ('בן דוד', 'Ben David'),
  ('רוזן', 'Rosen'),
  ('אברהם', 'Avraham'),
  ('שפירא', 'Shapira'),
  ('ישראלי', 'Israeli'),
  ('ברק', 'Barak'),
  ('גולדשטיין', 'Goldstein'),
  ('אדרי', 'Edri'),
  ('יצחק', 'Yitzhak'),
  ('רפאלי', 'Refaeli');

UPDATE PATIENT AS p
SET full_name = g.english || ' ' || f.english
FROM translation_given_names AS g, translation_family_names AS f
WHERE p.full_name = g.hebrew || ' ' || f.hebrew;

UPDATE LAB_TECHNICIAN AS t
SET full_name = g.english || ' ' || f.english
FROM translation_given_names AS g, translation_family_names AS f
WHERE t.full_name = g.hebrew || ' ' || f.hebrew;

-- Translate the remaining human-readable categorical fields.
UPDATE PATIENT AS t
SET insurance_provider = m.english
FROM (VALUES
  ('כללית', 'Clalit'),
  ('מכבי', 'Maccabi'),
  ('מאוחדת', 'Meuhedet'),
  ('לאומית', 'Leumit')
) AS m(hebrew, english)
WHERE t.insurance_provider = m.hebrew;

UPDATE LAB_TECHNICIAN AS t
SET specialty = m.english
FROM (VALUES
  ('המטולוגיה', 'Hematology'),
  ('ביוכימיה', 'Biochemistry'),
  ('מיקרוביולוגיה', 'Microbiology'),
  ('אימונולוגיה', 'Immunology'),
  ('כימיה קלינית', 'Clinical Chemistry')
) AS m(hebrew, english)
WHERE t.specialty = m.hebrew;

UPDATE LAB_ORDER AS t
SET requested_department = m.english
FROM (VALUES
  ('מיון', 'Emergency'),
  ('פנימית', 'Internal Medicine'),
  ('כירורגיה', 'Surgery'),
  ('ילדים', 'Pediatrics'),
  ('קרדיולוגיה', 'Cardiology'),
  ('אורתופדיה', 'Orthopedics')
) AS m(hebrew, english)
WHERE t.requested_department = m.hebrew;

UPDATE LAB_TEST AS t
SET category = m.english
FROM (VALUES
  ('המטולוגיה', 'Hematology'),
  ('ביוכימיה', 'Biochemistry'),
  ('מיקרוביולוגיה', 'Microbiology'),
  ('אימונולוגיה', 'Immunology'),
  ('אנדוקרינולוגיה', 'Endocrinology')
) AS m(hebrew, english)
WHERE t.category = m.hebrew;

UPDATE LAB_TEST AS t
SET specimen_type = m.english
FROM (VALUES
  ('דם', 'Blood'),
  ('שתן', 'Urine'),
  ('רוק', 'Saliva')
) AS m(hebrew, english)
WHERE t.specimen_type = m.hebrew;

-- Keep each predefined test's medical meaning, and give generated tests clear labels.
UPDATE LAB_TEST
SET test_name = CASE test_id
  WHEN 1 THEN 'Complete Blood Count'
  WHEN 2 THEN 'Glucose'
  WHEN 3 THEN 'Creatinine'
  WHEN 4 THEN 'Sodium'
  WHEN 5 THEN 'Potassium'
  WHEN 6 THEN 'CRP'
  WHEN 7 THEN 'TSH'
  WHEN 8 THEN 'Vitamin D'
  WHEN 9 THEN 'Liver Enzymes'
  WHEN 10 THEN 'Urine Culture'
  ELSE 'Test ' || category || ' ' || LPAD(test_id::TEXT, 3, '0')
END
WHERE test_name ~ '[א-ת]';

UPDATE CONTAINS AS t
SET result_summary = m.english
FROM (VALUES
  ('תוצאה לדוגמה בטווח התקין', 'Sample result within normal range'),
  ('תוצאה פיקטיבית בטווח התקין', 'Fictional result within normal range'),
  ('טרם התקבלה תוצאה', 'Result not yet available')
) AS m(hebrew, english)
WHERE t.result_summary = m.hebrew;

-- Fail and roll back if any Hebrew text is left in the user-facing fields.
DO $$
DECLARE remaining BIGINT;
BEGIN
  SELECT COALESCE(SUM(n),0) INTO remaining FROM (
    SELECT COUNT(*) AS n FROM PATIENT WHERE CONCAT_WS(' ',full_name,phone,insurance_provider) ~ '[א-ת]'
    UNION ALL SELECT COUNT(*) FROM LAB_TECHNICIAN WHERE CONCAT_WS(' ',full_name,specialty) ~ '[א-ת]'
    UNION ALL SELECT COUNT(*) FROM LAB_ORDER WHERE CONCAT_WS(' ',order_status,requested_department) ~ '[א-ת]'
    UNION ALL SELECT COUNT(*) FROM LAB_TEST WHERE CONCAT_WS(' ',test_name,category,specimen_type) ~ '[א-ת]'
    UNION ALL SELECT COUNT(*) FROM CONTAINS WHERE CONCAT_WS(' ',test_status,result_summary) ~ '[א-ת]'
  ) AS counts;
  IF remaining <> 0 THEN
    RAISE EXCEPTION 'Translation incomplete: % rows still contain Hebrew. ROLLBACK.', remaining;
  END IF;
END $$;
COMMIT;

-- Post-change verification, including row counts and Hebrew text remaining.
SELECT 'PATIENT' AS table_name, COUNT(*) AS row_count FROM PATIENT
UNION ALL SELECT 'LAB_TECHNICIAN',COUNT(*) FROM LAB_TECHNICIAN
UNION ALL SELECT 'LAB_ORDER',COUNT(*) FROM LAB_ORDER
UNION ALL SELECT 'LAB_TEST',COUNT(*) FROM LAB_TEST
UNION ALL SELECT 'CONTAINS',COUNT(*) FROM CONTAINS;
SELECT
  (SELECT COUNT(*) FROM PATIENT WHERE CONCAT_WS(' ',full_name,insurance_provider) ~ '[א-ת]') +
  (SELECT COUNT(*) FROM LAB_TECHNICIAN WHERE CONCAT_WS(' ',full_name,specialty) ~ '[א-ת]') +
  (SELECT COUNT(*) FROM LAB_ORDER WHERE CONCAT_WS(' ',order_status,requested_department) ~ '[א-ת]') +
  (SELECT COUNT(*) FROM LAB_TEST WHERE CONCAT_WS(' ',test_name,category,specimen_type) ~ '[א-ת]') +
  (SELECT COUNT(*) FROM CONTAINS WHERE CONCAT_WS(' ',test_status,result_summary) ~ '[א-ת]') AS remaining_hebrew_rows;
