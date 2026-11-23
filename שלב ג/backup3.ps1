# Run from repository root only AFTER integration and testing.
# Produces a safe-to-review SQL laboratory dump (without FDW USER MAPPING)
# and a separate custom-format dump of the Operating Rooms DB.
# Do not publish any unredacted raw dump containing a USER MAPPING password.
$ErrorActionPreference = 'Stop'
if (-not $env:OPERATING_DB_PASSWORD) { throw 'Set OPERATING_DB_PASSWORD to run Compose' }
$compose = @('-f', 'compose.yaml', '-f', 'שלב ג/compose.stage_c.yaml')
$labCid = (& docker compose @compose ps -q postgres).Trim()
$orCid = (& docker compose @compose ps -q operating_db).Trim()
if (-not $labCid -or -not $orCid) { throw 'Both PostgreSQL services must be running' }

& docker exec $labCid pg_dump -U admin -d my_database -Fc --no-owner --no-privileges -f /tmp/backup3_raw.dump
if ($LASTEXITCODE -ne 0) { throw 'Local lab backup failed' }
# pg_restore's TOC can exclude the complete USER MAPPING item while keeping
# every table, view, data row, extension, foreign table and server definition.
& docker exec $labCid sh -c "pg_restore -l /tmp/backup3_raw.dump | grep -v ' USER MAPPING ' > /tmp/backup3_public.toc"
if ($LASTEXITCODE -ne 0) { throw 'TOC filtering failed' }
& docker exec $labCid pg_restore --use-list=/tmp/backup3_public.toc --file=/tmp/backup3_lab.sql /tmp/backup3_raw.dump
if ($LASTEXITCODE -ne 0) { throw 'Safe lab SQL export failed' }
& docker cp "${labCid}:/tmp/backup3_lab.sql" 'שלב ג/backup3_lab.sql'
if ($LASTEXITCODE -ne 0) { throw 'Could not download safe lab backup' }

& docker exec $orCid pg_dump -U operating_admin -d operating_rooms -Fc --no-owner --no-privileges -f /tmp/backup3_operating.dump
if ($LASTEXITCODE -ne 0) { throw 'Operating Rooms backup failed' }
& docker cp "${orCid}:/tmp/backup3_operating.dump" 'שלב ג/backup3_operating.dump'
if ($LASTEXITCODE -ne 0) { throw 'Could not download operating rooms backup' }
Write-Host 'Created backup3_lab.sql (FDW mapping removed) + backup3_operating.dump.'
Write-Host 'Restore both databases separately and then recreate the private user mapping.'
