# Backs up Job Tracker (the "Back up Job Tracker" shortcut, and the daily task from schedule-backup.ps1): the database
# and the uploaded files go into a new dated folder, by default in Documents\Job Tracker backups (or BACKUP_DIR in .env,
# e.g. a OneDrive folder). The newest backups are kept, the oldest removed.
#   powershell -ExecutionPolicy Bypass -File scripts\windows\backup.ps1 [-Destination <folder>] [-Keep 14] [-NoPause]
param(
    # Where the backup folders go (instead of BACKUP_DIR or Documents\Job Tracker backups)
    [string] $Destination,
    # How many backups to keep
    [int] $Keep = 14,
    # Why it was made, noted in the backup's info.txt
    [string] $Reason = 'manual',
    # Do not wait for Enter at the end (for the scheduled task)
    [switch] $NoPause
)

. "$PSScriptRoot\common.ps1"
$Host.UI.RawUI.WindowTitle = 'Job Tracker backup'

try {
    Write-Host ''
    $root = Get-BackupRoot $Destination
    Start-DockerIfNeeded
    $folder = New-Backup $root $Reason

    # Keep the newest ones; the rest go, oldest first
    $old = Get-Backups $root | Select-Object -Skip $Keep
    foreach ($backup in $old) {
        Remove-Item -Recurse -Force $backup.FullName
        Write-Step "Removed the old backup $($backup.Name)"
    }

    Write-Host ''
    Write-Host "  Backed up to $folder" -ForegroundColor Green
    if (-not $NoPause) { Start-Sleep -Seconds 5 }
} catch {
    Write-Problem $_.Exception.Message
    Wait-BeforeClosing -NoPause:$NoPause
    exit 1
}
