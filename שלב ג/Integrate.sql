-- Stage C / method B: PostgreSQL Foreign Tables + a local identity link.
-- Run in the EXISTING laboratory database (my_database), NOT in operating_rooms.
-- Prerequisite: restore the Operating Rooms source DB into a separate PostgreSQL
-- database reachable as operating_db:5432/operating_rooms and grant read-only
-- permission to the role operating_reader (see RemoteReader.sql).
-- WARNING: Replace REPLACE_WITH_OPERATING_READER_PASSWORD locally before running.
-- Do NOT commit the filled-in password, and do not publish an unredacted dump
-- that includes PostgreSQL USER MAPPING passwords.
-- Run once via pgAdmin/psql. Existing five laboratory tables are left untouched.

BEGIN;

CREATE EXTENSION IF NOT EXISTS postgres_fdw;
CREATE SCHEMA IF NOT EXISTS operating_fdw;

-- Connect to the operating room service over the Docker network for read-only queries.
CREATE SERVER IF NOT EXISTS operating_rooms_server
    FOREIGN DATA WRAPPER postgres_fdw
    OPTIONS (
       host 'operating_db',
       port '5432',
       dbname 'operating_rooms',
       updatable 'false'
    );

-- A separate user mapping is required for every local role that queries FDW.
CREATE USER MAPPING IF NOT EXISTS FOR CURRENT_USER
    SERVER operating_rooms_server
    OPTIONS (
      user 'operating_reader',
      password 'REPLACE_WITH_OPERATING_READER_PASSWORD'
    );

-- Import table DEFINITIONS ONLY; underlying records remain in the other DB.
-- The imported foreign tables are placed in a separate schema to avoid name
-- collisions (both databases contain a table named patient).
IMPORT FOREIGN SCHEMA public
    LIMIT TO (
      patient, medical_staff, surgeon, nurse, operating_room,
      equipment, equipment_service, surgery, surgery_team
    )
    FROM SERVER operating_rooms_server
    INTO operating_fdw;

-- The local bridge represents a manually verified SAME-PATIENT relationship.
-- Laboratory patient_id and Operating Rooms patient_id are independent keys:
-- matching integers is NEVER proof that two rows represent one person.
CREATE TABLE IF NOT EXISTS public.patient_identity_link (
    lab_patient_id       integer PRIMARY KEY
                         REFERENCES public.patient(patient_id)
                         ON UPDATE CASCADE ON DELETE CASCADE,
    operating_patient_id integer NOT NULL UNIQUE,
    verification_method  varchar(24) NOT NULL
                         CHECK (verification_method IN ('exact_name_dob', 'manual_verified')),
    verification_note    text,
    verified_at          timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_manual_verification_note
      CHECK (verification_method <> 'manual_verified'
             OR nullif(btrim(verification_note), '') IS NOT NULL)
);

-- PostgreSQL cannot create a normal FK across two independent databases.
-- On INSERT/UPDATE, validate remote existence and (for exact-name method)
-- also compare date of birth and normalized full name.
-- Return the proposed link or raise an exception before an invalid match is stored.
CREATE OR REPLACE FUNCTION public.check_patient_identity_link()
RETURNS trigger
LANGUAGE plpgsql AS $function$
DECLARE
    foreign_row record;
    local_row record;
BEGIN
    SELECT first_name, last_name, date_of_birth
      INTO foreign_row
      FROM operating_fdw.patient
     WHERE patient_id = NEW.operating_patient_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Operating Rooms patient % does not exist', NEW.operating_patient_id
          USING ERRCODE = 'foreign_key_violation';
    END IF;

    IF NEW.verification_method = 'exact_name_dob' THEN
        SELECT full_name, birth_date
          INTO local_row
          FROM public.patient
         WHERE patient_id = NEW.lab_patient_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Laboratory patient % does not exist', NEW.lab_patient_id
              USING ERRCODE = 'foreign_key_violation';
        END IF;

        IF local_row.birth_date IS DISTINCT FROM foreign_row.date_of_birth
           OR lower(regexp_replace(btrim(local_row.full_name), '[[:space:]]+', ' ', 'g'))
              IS DISTINCT FROM
              lower(regexp_replace(btrim(foreign_row.first_name || ' ' || foreign_row.last_name),
                                   '[[:space:]]+', ' ', 'g'))
        THEN
            RAISE EXCEPTION 'Patient identity mismatch for laboratory ID % and operating ID %',
                            NEW.lab_patient_id, NEW.operating_patient_id
              USING ERRCODE = 'check_violation';
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_check_patient_identity_link ON public.patient_identity_link;
-- Recheck the link on insert and whenever either patient ID or the verification method is updated.
CREATE TRIGGER trg_check_patient_identity_link
  BEFORE INSERT OR UPDATE OF lab_patient_id, operating_patient_id, verification_method
  ON public.patient_identity_link
  FOR EACH ROW EXECUTE FUNCTION public.check_patient_identity_link();

COMMIT;

-- Basic smoke check (connects to the other database).
SELECT (SELECT COUNT(*) FROM public.patient) AS laboratory_patients,
       (SELECT COUNT(*) FROM operating_fdw.patient) AS operating_patients,
       (SELECT COUNT(*) FROM operating_fdw.surgery) AS foreign_surgeries;
