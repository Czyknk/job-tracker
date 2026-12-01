# Undoes the last update: the code goes back to the version from before it, and the data to the backup update.ps1
# made just before updating. Anything entered since that update is lost, so it asks first.
#   powershell -ExecutionPolicy Bypass -File scripts\windows\rollback.ps1 [-Destination <folder>] [-NoPause]
param(
    # Where the backups are (instead of BACKUP_DIR or Documents\Job Tracker backups)
    [string] $Destination,
    # Do not ask; for scripts that already asked
    [switch] $Force,
    [switch] $NoPause
)

. "$PSScriptRoot\common.ps1"
$Host.UI.RawUI.WindowTitle = 'Job Tracker rollback'

try {
    $root = Get-BackupRoot $Destination
    # The newest backup update.ps1 made before an update
    $backup = Get-Backups $root | Where-Object { (Get-BackupInfo $_.FullName)['reason'] -like 'update from *' } |
        Select-Object -First 1
    if (-not $backup) {
        throw "There is no backup from an update in $root, so there is nothing to roll back to."
    }
    $info = Get-BackupInfo $backup.FullName
    if (-not $info['commit']) {
        throw "The backup $($backup.Name) does not say which version it was made with."
    }
    $changes = Invoke-Git status --porcelain
    if ($changes) {
        throw "This folder has local changes ($RepoRoot); undo them (git restore / git clean) and try again."
    }

    $current = Invoke-Git rev-parse --short HEAD | Select-Object -First 1
    $previous = $info['commit'].Substring(0, 7)
    $question = "This goes back from version $current to $previous and to the data from $($info['created']). " +
        'Everything entered since then is lost.'
    if (-not $Force -and -not (Confirm-Replace $question)) {
        Write-Step 'Nothing was changed.'
        Wait-BeforeClosing -NoPause:$NoPause
        exit 0
    }

    Start-DockerIfNeeded
    Write-Step "Going back to version $previous..."
    Invoke-Git reset --hard --quiet $info['commit'] | Out-Null
    Set-AppVersion
    Write-Step 'Building the previous version (a few minutes)...'
    Invoke-Compose build
    Restore-Backup $backup.FullName

    Write-Host ''
    Write-Host "  Back on version $previous with the data from $($info['created']): http://localhost:$AppPort" -ForegroundColor Green
    Write-Step 'The next update.ps1 brings the newest version again; wait for a fix if it was the broken one.'
    Wait-BeforeClosing -NoPause:$NoPause
} catch {
    Write-Problem $_.Exception.Message
    Wait-BeforeClosing -NoPause:$NoPause
    exit 1
}
