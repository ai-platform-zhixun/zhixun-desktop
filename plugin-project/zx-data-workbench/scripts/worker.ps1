$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$kit=$env:ZX_ONTO_RESOURCES
if(-not $kit){throw 'Set ZX_ONTO_RESOURCES to the pinned offline kit first.'}
$python=Join-Path $kit '.venv/Scripts/python.exe'
$env:PYTHONPATH="$kit/ontology-dev/pg;$kit/upstream/src;$((Get-Location).Path)/.work"
$env:PYTHONDONTWRITEBYTECODE='1'
& $python scripts/prepare.py
if($LASTEXITCODE){throw 'Source preparation failed'}
& $python tests/engine_test.py
if($LASTEXITCODE){throw 'Worker tests failed'}
& $python -m PyInstaller -F --noconfirm --clean --log-level WARN --name ontology-worker --specpath .work --distpath dist --workpath .work/build --collect-all psycopg_binary --hidden-import sqlalchemy.dialects.postgresql.psycopg --add-data "$kit/openmetadata;openmetadata" --add-data "$((Get-Location).Path)/worker/sample.sql;." worker/engine.py
if($LASTEXITCODE){throw 'Worker build failed'}
