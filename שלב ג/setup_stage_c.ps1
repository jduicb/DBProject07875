# Run from the original repository root, after copying this directory as 'שלב ג'.
# Docker Desktop and Docker Compose are required.
# Example: $env:OPERATING_DB_PASSWORD = 'choose-long-random-password'
#          .\"שלב ג"\setup_stage_c.ps1
$ErrorActionPreference = 'Stop'
if (-not $env:OPERATING_DB_PASSWORD) {
    throw "Set OPERATING_DB_PASSWORD in your PowerShell session before running."
}
$compose = @('-f', 'compose.yaml', '-f', 'שלב ג/compose.stage_c.yaml')
& docker compose @compose up -d --wait postgres operating_db
if ($LASTEXITCODE -ne 0) { throw 'Docker Compose failed' }
$cid = (& docker compose @compose ps -q operating_db).Trim()
if (-not $cid) { throw 'Could not locate operating_db container' }
# Do not overwrite an existing restored dataset.
$exists = (& docker exec $cid psql -U operating_admin -d operating_rooms -tAc "SELECT to_regclass('public.surgery') IS NOT NULL").Trim()
if ($LASTEXITCODE -ne 0) { throw 'Could not query remote DB readiness. Retry after it is healthy.' }
if ($exists -eq 't') {
    Write-Host 'Operating Rooms schema already exists; skipping restore.'
} else {
    & docker cp 'שלב ג/source_assets/operating_rooms_source.backup' "${cid}:/tmp/operating_rooms_source.backup"
    if ($LASTEXITCODE -ne 0) { throw 'Could not copy Operating Rooms source backup' }
    & docker exec $cid pg_restore -U operating_admin -d operating_rooms --no-owner --no-privileges --exit-on-error '/tmp/operating_rooms_source.backup'
    if ($LASTEXITCODE -ne 0) { throw 'Operating Rooms restore failed' }
    Write-Host 'Operating Rooms backup restored into a separate database.'
}
$labCid = (& docker compose @compose ps -q postgres).Trim()
if ($labCid) {
    $labReady = (& docker exec $labCid psql -U admin -d my_database -tAc "SELECT to_regclass('public.lab_order') IS NOT NULL").Trim()
    if ($labReady -ne 't') {
        Write-Warning 'Existing laboratory tables not found: restore your Stage B backup2.dump into my_database before Integrate.sql.'
    }
}
Write-Host ''
Write-Host 'Next: copy RemoteReader.sql to RemoteReader.local.sql, replace its password placeholder,'
Write-Host 'run on operating_rooms (localhost:5433) using pgAdmin.'
Write-Host 'Then copy Integrate.sql to Integrate.local.sql, replace the same password placeholder,'
Write-Host 'run on your EXISTING laboratory database (localhost:5432).'
Write-Host 'Run Views.sql, LinkCandidates.sql, Verify.sql in the laboratory database.'
