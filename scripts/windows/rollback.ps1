# Undoes the last update: the folder goes back to the version from before it (a release's images are downloaded,
# any other commit is built), and the data to the backup update.ps1 made just before updating. Anything entered since
# that update is lost, so it asks first.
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
    $branch = Invoke-Git rev-parse --abbrev-ref HEAD | Select-Object -First 1
    if ($branch -ne 'HEAD' -and $branch -ne 'main') {
        throw "This folder is on the branch '$branch'. Rollback moves it between versions; develop in another folder."
    }

    $current = Get-CheckedOutName
    try {
        $previous = Invoke-Git describe --tags --exact-match --match 'v[0-9]*' $info['commit'] | Select-Object -First 1
    } catch {
        $previous = $info['commit'].Substring(0, 7)
    }
    $question = "This goes back from version $current to $previous and to the data from $($info['created']). " +
        'Everything entered since then is lost.'
    if (-not $Force -and -not (Confirm-Replace $question)) {
        Write-Step 'Nothing was changed.'
        Wait-BeforeClosing -NoPause:$NoPause
        exit 0
    }

    Start-DockerIfNeeded
    Write-Step "Going back to version $previous..."
    Invoke-Git checkout --quiet --detach $info['commit'] | Out-Null
    if (Use-CheckedOutVersion) {
        Write-Step "Downloading $previous..."
        Invoke-Compose pull --quiet app web
    } else {
        Write-Step 'Building the previous version (a few minutes)...'
        Invoke-Compose build
    }
    Restore-Backup $backup.FullName

    Write-Host ''
    Write-Host "  Back on version $previous with the data from $($info['created']): http://localhost:$AppPort" -ForegroundColor Green
    Write-Step 'The next update brings the newest release again; wait for a fix if it was the broken one.'
    Wait-BeforeClosing -NoPause:$NoPause
} catch {
    Write-Problem $_.Exception.Message
    Wait-BeforeClosing -NoPause:$NoPause
    exit 1
}
