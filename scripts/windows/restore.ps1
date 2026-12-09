# Replaces the data of Job Tracker with a backup: the database and the uploaded files. Everything entered after that
# backup is lost, so it asks first. Without -Backup it takes the newest one.
#   powershell -ExecutionPolicy Bypass -File scripts\windows\restore.ps1 [-Backup <backup folder>] [-Destination <folder>]
param(
    # The backup folder to restore (job-tracker_yyyy-MM-dd_HHmmss)
    [string] $Backup,
    # Where to look for the newest backup (instead of BACKUP_DIR or Documents\Job Tracker backups)
    [string] $Destination,
    # Do not ask; for scripts that already asked
    [switch] $Force,
    [switch] $NoPause
)

. "$PSScriptRoot\common.ps1"
$Host.UI.RawUI.WindowTitle = 'Job Tracker restore'

try {
    if ($Backup) {
        # Relative to the current folder; Restore-Backup passes it to docker compose cp in the repository folder
        $Backup = Get-AbsolutePath $Backup
    } else {
        $root = Get-BackupRoot $Destination
        $newest = Get-Backups $root | Select-Object -First 1
        if (-not $newest) { throw "There is no backup in $root." }
        $Backup = $newest.FullName
    }
    if (-not (Test-Path (Join-Path $Backup 'database.dump'))) {
        throw "$Backup is not a Job Tracker backup (it has no database.dump)."
    }
    $info = Get-BackupInfo $Backup
    if (-not $Force) {
        $question = "This replaces all Job Tracker data with the backup from $($info['created']) ($Backup). " +
            'Everything entered after it is lost.'
        if (-not (Confirm-Replace $question)) {
            Write-Step 'Nothing was changed.'
            Wait-BeforeClosing -NoPause:$NoPause
            exit 0
        }
    }

    Start-DockerIfNeeded
    Restore-Backup $Backup
    Write-Host ''
    Write-Host "  Restored the backup from $($info['created']). Job Tracker is running: http://localhost:$AppPort" -ForegroundColor Green
    Wait-BeforeClosing -NoPause:$NoPause
} catch {
    Write-Problem $_.Exception.Message
    Wait-BeforeClosing -NoPause:$NoPause
    exit 1
}
