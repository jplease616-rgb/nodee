param(
    [string]$BuildApiKey = $env:BUILD_SERVER_API_KEY
)

function QuotePath([string]$p) { return $p -replace "'","''" }

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$quotedRoot = QuotePath($root)

Write-Host "Starting backend and frontend in new PowerShell windows..."

# Start backend in a new pwsh window
$backendCmd = "cd '$quotedRoot'; "
if ($BuildApiKey) {
    $escapedKey = $BuildApiKey -replace "'","''"
    # use backtick to avoid expanding $env here so the new process sets the env var
    $backendCmd += "`$env:BUILD_SERVER_API_KEY='$escapedKey'; "
}
$backendCmd += "node server/index.cjs"

Start-Process -FilePath pwsh.exe -ArgumentList "-NoExit","-Command",$backendCmd -WorkingDirectory $root

# Start frontend (Vite) in another new pwsh window
$frontendCmd = "cd '$quotedRoot'; npm run dev"
Start-Process -FilePath pwsh.exe -ArgumentList "-NoExit","-Command",$frontendCmd -WorkingDirectory $root

# Give servers a moment to start, then open the browser
Start-Sleep -Seconds 3
try {
    Start-Process "http://localhost:3000"
} catch {
    Write-Host "Could not open browser automatically. Visit http://localhost:3000 manually."
}

Write-Host "Launched backend and frontend. Check the new terminal windows for logs."
