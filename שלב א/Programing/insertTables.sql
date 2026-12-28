-- Run with PostgreSQL psql, not a generic SQL editor: \ir is a psql command.
-- All three insertion methods run as one transaction.
-- The preflight check avoids accidental duplicate inserts on a rerun.

\set ON_ERROR_STOP on

BEGIN;

-- Abort the entire load if any of the five laboratory tables already contains data.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM PATIENT LIMIT 1)
     OR EXISTS (SELECT 1 FROM LAB_TECHNICIAN LIMIT 1)
     OR EXISTS (SELECT 1 FROM LAB_TEST LIMIT 1)
     OR EXISTS (SELECT 1 FROM LAB_ORDER LIMIT 1)
     OR EXISTS (SELECT 1 FROM CONTAINS LIMIT 1) THEN
    RAISE EXCEPTION 'Data load expects all five project tables to be empty.';
  END IF;
END;
$$;

\ir 01_manual/01_manual.sql
\ir 02_python/02_python_generated.sql
\ir 03_postgres_native/03_postgres_native.sql

COMMIT;
