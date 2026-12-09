# Starts Job Tracker for everyday use (the "Job Tracker" shortcut): Docker Desktop if needed, then the app, and opens
# it in the browser. The first start builds the app, which takes a few minutes; later starts take seconds.
#   powershell -ExecutionPolicy Bypass -File scripts\windows\start.ps1 [-NoBrowser] [-NoPause]
param(
    # Do not open the browser at the end
    [switch] $NoBrowser,
    # Do not wait for Enter after a problem (for running it from another script)
    [switch] $NoPause
)

. "$PSScriptRoot\common.ps1"
$Host.UI.RawUI.WindowTitle = 'Job Tracker'

try {
    Write-Host ''
    Write-Host '  Job Tracker' -ForegroundColor Green
    Write-Host ''

    if (-not (Test-Path (Join-Path $RepoRoot '.env'))) {
        throw "There is no .env file in $RepoRoot. Copy .env.example to .env, fill in your account and passwords, and start again."
    }

    Start-DockerIfNeeded
    $release = Use-CheckedOutVersion
    if ($release) {
        Write-Step "Starting Job Tracker $release (the first time it is downloaded, which takes a minute)..."
    } else {
        Write-Step 'Starting the app (the first time it is built, which takes a few minutes)...'
    }
    # --wait returns once every service reports healthy, so the app answers when the browser opens
    Invoke-Compose up -d --wait

    $url = "http://localhost:$AppPort"
    Write-Host ''
    Write-Host "  Job Tracker is running: $url" -ForegroundColor Green
    $lan = Get-OtherDevicesAddress
    if ($lan) {
        Write-Step "On other devices in the same network: http://${lan}:$AppPort"
    } elseif (Get-AppBind) {
        Write-Step "Only this computer can open it (APP_BIND=$(Get-AppBind) in .env)."
    }
    if (-not $NoBrowser) {
        Start-Process $url
    }
    # A moment to read the addresses before the window closes
    Start-Sleep -Seconds 6
} catch {
    Write-Problem $_.Exception.Message
    Write-Step 'The last lines of the app log, if it got that far:'
    try { Invoke-Compose logs --tail 20 app } catch { }
    Wait-BeforeClosing -NoPause:$NoPause
    exit 1
}
