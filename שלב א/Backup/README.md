# Backup and restore — Hospital Lab Management

## Backups created

- **Command line, 2026-10-19:** PostgreSQL custom-format backup created using `pg_dump`; its table-data entries were inspected using `pg_restore --list`. This is the older backup from before the English-language data update.
- **pgAdmin 4, 2026-11-02:** `backup_2026-11-02_pgadmin.backup`, size **423,104 bytes**, created from `hospital` after translation into English. The file was copied into Docker and its table-of-contents inspection showed five `TABLE DATA` entries.

The newer binary backup has **not yet been committed to this GitHub repository**. Copy it into this folder and commit only that final backup, not temporary files.

## Restore on a second computer (Windows PowerShell)

1. Set up PostgreSQL (or a Docker container) and obtain `backup_2026-11-02_pgadmin.backup` from the repository after it is added.
2. Create a new, empty destination database. **Do not restore into the original `hospital` database.**

   ```powershell
   docker exec hospital-postgres createdb -U postgres hospital_restore_test
   ```

3. From the repository's root, copy the backup into the container:

   ```powershell
   docker cp ".\שלב א\Backup\backup_2026-11-02_pgadmin.backup" hospital-postgres:/tmp/pgadmin.backup
   ```

4. Restore the dump into the new database:

   ```powershell
   docker exec hospital-postgres pg_restore -U postgres -d hospital_restore_test --no-owner --no-privileges --exit-on-error /tmp/pgadmin.backup
   ```

5. Verify row counts in the restored database:

   ```powershell
   docker exec hospital-postgres psql -U postgres -d hospital_restore_test -c "SELECT 'patient' AS tbl, COUNT(*) FROM patient UNION ALL SELECT 'lab_technician', COUNT(*) FROM lab_technician UNION ALL SELECT 'lab_test', COUNT(*) FROM lab_test UNION ALL SELECT 'lab_order', COUNT(*) FROM lab_order UNION ALL SELECT 'contains', COUNT(*) FROM contains;"
   ```

Expected: patient = 2000; lab_technician = 500; lab_test = 500; lab_order = 20000; contains = 40000 (total 63000).

Capture authentic screenshots showing the successful restore and validation on the **second computer**, then add them to the project's screenshot folder and document the actual result in the main README.

**Status:** Second-computer restoration has not yet been verified. Do not describe it as complete until the restore succeeds.
