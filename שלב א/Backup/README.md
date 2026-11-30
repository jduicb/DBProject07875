# Backup and Restore — Hospital Lab Management (Stage A)

> Back to [Main README](../../README.md) · [Stage A Report](../דוח%20שלב%20א.md)

## Backups Created

1. **Command line (`pg_dump`), 2026-10-19:** Custom-format PostgreSQL backup created before the English data update and verified with `pg_restore --list`. No separate binary file or screenshot from that earlier run is stored in the repository.
2. **pgAdmin 4, 2026-11-02:** [`backup_2026-11-02_pgadmin.backup`](backup_2026-11-02_pgadmin.backup) (**423,104 bytes**), created from the `hospital` database after translating all sample data to English. The file is committed in this folder, and `pg_restore --list` verified five `TABLE DATA` entries (`patient`, `lab_technician`, `lab_test`, `lab_order`, `contains`).

## Second-Computer Restore Verification

A full restore from `backup_2026-11-02_pgadmin.backup` into a separate database (`hospital_restore_test`) was performed on a second machine and verified all **63,000 rows** (`patient`: 2,000, `lab_technician`: 500, `lab_test`: 500, `lab_order`: 20,000, `contains`: 40,000). The restore screenshot is linked in [`../דוח שלב א.md`](../דוח%20שלב%20א.md) via a GitHub Attachments URL; no local copy of that image is stored in the repository.

## Restore Procedure (Windows PowerShell)

> **Environment note:** The original Stage A commands used container `hospital-postgres` and user `postgres`. In the repository's current [`compose.yaml`](../../compose.yaml), the PostgreSQL 18 container is `postgres_db` and the user is `admin`.

1. Create a new, empty destination database (do not overwrite an active database):

   ```powershell
   docker exec postgres_db createdb -U admin hospital_restore_test
   ```

2. From the repository root, copy the backup file into the container:

   ```powershell
   docker cp ".\שלב א\Backup\backup_2026-11-02_pgadmin.backup" postgres_db:/tmp/pgadmin.backup
   ```

3. Restore the dump into the new database:

   ```powershell
   docker exec postgres_db pg_restore -U admin -d hospital_restore_test --no-owner --no-privileges --exit-on-error /tmp/pgadmin.backup
   ```

4. Verify row counts in the restored database:

   ```powershell
   docker exec postgres_db psql -U admin -d hospital_restore_test -c "SELECT 'patient' AS tbl, COUNT(*) FROM patient UNION ALL SELECT 'lab_technician', COUNT(*) FROM lab_technician UNION ALL SELECT 'lab_test', COUNT(*) FROM lab_test UNION ALL SELECT 'lab_order', COUNT(*) FROM lab_order UNION ALL SELECT 'contains', COUNT(*) FROM contains;"
   ```

Expected totals: `patient` = 2,000; `lab_technician` = 500; `lab_test` = 500; `lab_order` = 20,000; `contains` = 40,000 (**63,000** total).
