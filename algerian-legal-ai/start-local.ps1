$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$python = Join-Path $root '.venv\Scripts\python.exe'
$interface = Join-Path $root 'interface'
$npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
$logs = Join-Path $root 'logs'

if (-not (Test-Path -LiteralPath $python)) {
    throw 'Python environment missing. Create .venv and install the project extras from docs/DEVELOPMENT.md.'
}
if (-not $npm -or -not (Test-Path -LiteralPath (Join-Path $interface 'node_modules'))) {
    throw 'Arena dependencies missing. Install npm dependencies with npm ci from interface/.'
}
if (-not (Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue)) {
    throw 'PostgreSQL is not listening on port 5432. Start the configured local PostgreSQL service first.'
}

New-Item -ItemType Directory -Path $logs -Force | Out-Null
$env:PYTHONPATH = Join-Path $root 'src'

if (-not (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue)) {
    Start-Process -FilePath $python `
        -ArgumentList @('-m', 'uvicorn', 'legalai.api.app:app_factory', '--factory', '--host', '127.0.0.1', '--port', '8000') `
        -WorkingDirectory $root -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logs 'fastapi.log') `
        -RedirectStandardError (Join-Path $logs 'fastapi-error.log') | Out-Null
    Write-Output 'Started FastAPI. Startup logs: logs/fastapi.log and logs/fastapi-error.log'
} else {
    Write-Output 'FastAPI is already listening on port 8000.'
}

if (-not (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue)) {
    Start-Process -FilePath $npm.Source -ArgumentList @('run', 'dev') `
        -WorkingDirectory $interface -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logs 'arena.log') `
        -RedirectStandardError (Join-Path $logs 'arena-error.log') | Out-Null
    Write-Output 'Started Arena. Startup logs: logs/arena.log and logs/arena-error.log'
} else {
    Write-Output 'Arena is already listening on port 3000.'
}

Write-Output 'Arena: http://localhost:3000/  |  FastAPI: http://127.0.0.1:8000/docs'
