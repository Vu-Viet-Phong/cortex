param(
  [switch]$Prod
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting Cortex Backend (http://127.0.0.1:8000)..." -ForegroundColor Cyan
$b = Start-Process -FilePath "python" -ArgumentList "-m", "uvicorn", "backend.app.main:app", "--host", "127.0.0.1", "--port", "8000" -WorkingDirectory $root -PassThru

$frontDir = Join-Path $root "frontend"
if ($Prod) {
  Write-Host "Building & starting Cortex Frontend in production mode (http://127.0.0.1:3000)..." -ForegroundColor Green
  Push-Location $frontDir
  npm.cmd run build
  Pop-Location
  $f = Start-Process -FilePath "npm.cmd" -ArgumentList "run", "start", "--", "-H", "127.0.0.1", "-p", "3000" -WorkingDirectory $frontDir -PassThru
} else {
  Write-Host "Starting Cortex Frontend dev server (http://127.0.0.1:3000)..." -ForegroundColor Green
  $f = Start-Process -FilePath "npm.cmd" -ArgumentList "run", "dev" -WorkingDirectory $frontDir -PassThru
}

Write-Host "Cortex is running at http://127.0.0.1:3000 ! Press Enter to stop..." -ForegroundColor Yellow
Read-Host | Out-Null

Stop-Process -Id $b.Id -ErrorAction SilentlyContinue
Stop-Process -Id $f.Id -ErrorAction SilentlyContinue
