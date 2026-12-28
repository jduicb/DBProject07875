-- Execute on the Operating Rooms database (operating_rooms) as its admin.
-- Use a distinct read-only user for the FDW. CHANGE THE PLACEHOLDER PASSWORD
-- to the same secure value you put in Integrate.sql, but do not commit secrets.
-- If the role already exists, this script updates its password and grants.
-- Create the reader login only if missing so existing role memberships survive a rerun.
DO $do$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'operating_reader') THEN
     CREATE ROLE operating_reader LOGIN;
  END IF;
END;
$do$;
ALTER ROLE operating_reader PASSWORD 'REPLACE_WITH_OPERATING_READER_PASSWORD';
GRANT CONNECT ON DATABASE operating_rooms TO operating_reader;
GRANT USAGE ON SCHEMA public TO operating_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO operating_reader;
-- Future table additions (as the current schema owner):
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO operating_reader;
