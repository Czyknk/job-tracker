# Stops Job Tracker (the "Stop Job Tracker" shortcut). The data stays: it lives in Docker volumes, which are kept.
#   powershell -ExecutionPolicy Bypass -File scripts\windows\stop.ps1 [-NoPause]
param(
    # Do not wait for Enter after a problem
    [switch] $NoPause
)

. "$PSScriptRoot\common.ps1"
$Host.UI.RawUI.WindowTitle = 'Job Tracker'

try {
    Write-Host ''
    if (-not (Test-DockerRunning)) {
        Write-Step 'Docker is not running, so Job Tracker is not running either.'
        Start-Sleep -Seconds 3
        exit 0
    }
    Write-Step 'Stopping Job Tracker...'
    # down removes the containers but keeps the volumes (no -v), so nothing is lost
    Invoke-Compose down
    Write-Host '  Job Tracker is stopped. Your data is kept.' -ForegroundColor Green
    Start-Sleep -Seconds 3
} catch {
    Write-Problem $_.Exception.Message
    Wait-BeforeClosing -NoPause:$NoPause
    exit 1
}
