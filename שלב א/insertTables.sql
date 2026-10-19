-- Entry point for the approved three-method data load.
-- Run with psql -f; relative include is resolved from this file.
-- The implementation and generated data are in Programing/.
\set ON_ERROR_STOP on
\ir Programing/insertTables.sql
