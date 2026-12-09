# One-time setup for everyday use (.\job-tracker setup), from the folder you use the app from:
#   - the shortcuts "Job Tracker" (desktop, Start menu) and "Job Tracker - manage" (Start menu, the menu of actions)
#   - a daily backup at 20:00 (Task Scheduler)
#   - on request, access from other devices in your home network (a firewall rule; asks for administrator rights)
# Running it again is safe: it replaces what it made before.
param(
    # Time of the daily backup
    [string] $BackupAt = '20:00',
    [switch] $NoPause
)

. "$PSScriptRoot\common.ps1"
$Host.UI.RawUI.WindowTitle = 'Job Tracker setup'

try {
    Write-Host ''
    Write-Host '  Job Tracker setup' -ForegroundColor Green
    Write-Host ''

    # A folder that is not on a release yet, such as a fresh clone of main, starts from the newest one, so the app is
    # downloaded rather than built. Only a clean folder on main moves, by the rule of updates; without a release or a
    # connection, it stays as it is.
    if (-not (Get-CheckedOutRelease) -and
        (Invoke-Git rev-parse --abbrev-ref HEAD | Select-Object -First 1) -eq 'main' -and
        -not (Invoke-Git status --porcelain)) {
        try { Update-Releases } catch { }
        $target = Get-NewestRelease
        if ($target -and (Test-CanMoveTo $target)) {
            Invoke-Git checkout --quiet --detach $target | Out-Null
            Write-Host "  This folder now runs the newest release, $target; .\job-tracker update brings later ones." `
                -ForegroundColor Green
            Write-Host ''
        }
    }

    Write-Step 'Shortcuts:'
    & "$PSScriptRoot\create-shortcuts.ps1"
    if ($LASTEXITCODE) { throw 'Creating the shortcuts failed.' }

    Write-Host ''
    Write-Step 'Daily backup:'
    & "$PSScriptRoot\schedule-backup.ps1" -At $BackupAt
    if ($LASTEXITCODE) { throw 'Scheduling the backup failed.' }

    Write-Host ''
    if (-not (Get-OtherDevicesAddress) -and (Get-AppBind)) {
        # No firewall rule to offer: Docker listens on this computer only
        Write-Step "Other devices cannot open it: APP_BIND=$(Get-AppBind) in .env keeps it to this computer."
    } else {
        $answer = Read-Host '  Open Job Tracker to other devices on your home network? (needs administrator rights) [y/N]'
        if ($answer -match '^[yY]') {
            & "$PSScriptRoot\allow-phone-access.ps1"
        } else {
            Write-Step 'Skipped; run .\job-tracker setup again to change it.'
        }
    }

    Write-Host ''
    Write-Host '  Done. Start Job Tracker with its shortcut, or: .\job-tracker start' -ForegroundColor Green
    Wait-BeforeClosing -NoPause:$NoPause
} catch {
    Write-Problem $_.Exception.Message
    Wait-BeforeClosing -NoPause:$NoPause
    exit 1
}
