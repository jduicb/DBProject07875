# Run from repository root, after real validation. Never commit passwords.
$ErrorActionPreference = 'Stop'
if (-not $env:OPERATING_DB_PASSWORD) { throw 'Set OPERATING_DB_PASSWORD' }
$compose = @('-f','compose.yaml','-f','שלב ג/compose.stage_c.yaml')
$lab = (& docker compose @compose ps -q postgres).Trim()
$or = (& docker compose @compose ps -q operating_db).Trim()
if (-not $lab -or -not $or) { throw 'Both PostgreSQL services must run' }
$dest = 'שלב ד/backup4'
New-Item -ItemType Directory -Force $dest | Out-Null
& docker exec $lab pg_dump -U admin -d my_database -Fc --no-owner --no-privileges -f /tmp/backup4_raw.dump
if ($LASTEXITCODE) { throw 'Lab dump failed' }
& docker exec $lab sh -c "pg_restore -l /tmp/backup4_raw.dump | grep -v ' USER MAPPING ' > /tmp/backup4_public.toc"
if ($LASTEXITCODE) { throw 'TOC filtering failed' }
& docker exec $lab pg_restore --use-list=/tmp/backup4_public.toc --file=/tmp/backup4_lab.sql /tmp/backup4_raw.dump
if ($LASTEXITCODE) { throw 'Lab SQL export failed' }
& docker cp "${lab}:/tmp/backup4_lab.sql" "$dest/backup4_lab.sql"
if ($LASTEXITCODE) { throw 'Lab copy failed' }
& docker exec $or pg_dump -U operating_admin -d operating_rooms -Fc --no-owner --no-privileges -f /tmp/backup4_operating.dump
if ($LASTEXITCODE) { throw 'Remote backup failed' }
& docker cp "${or}:/tmp/backup4_operating.dump" "$dest/backup4_operating.dump"
if ($LASTEXITCODE) { throw 'Remote copy failed' }
& docker exec $lab rm -f /tmp/backup4_raw.dump /tmp/backup4_public.toc /tmp/backup4_lab.sql
Write-Host 'Created backup4 files. Inspect for secrets, restore separately, recreate private USER MAPPING.'
