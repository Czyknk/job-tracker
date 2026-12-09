# Updates Job Tracker to the newest release on GitHub (.\job-tracker update): a backup first, then this folder moves
# to the release (a tag such as v0.2.0), and the app starts from that release's published images. Database changes
# (Flyway migrations) run on their own when it starts. If the new version does not work, .\job-tracker rollback goes
# back to the version and the data from before.
# Run it in the folder you use the app from, which only follows releases and is never edited by hand.
#   powershell -ExecutionPolicy Bypass -File scripts\windows\update.ps1 [-NoPause]
param(
    [switch] $NoPause
)

. "$PSScriptRoot\common.ps1"
$Host.UI.RawUI.WindowTitle = 'Job Tracker update'

try {
    Write-Host ''
    Write-Host '  Job Tracker update' -ForegroundColor Green
    Write-Host ''

    # This folder only runs the app: local changes would be overwritten or block the update
    $changes = Invoke-Git status --porcelain
    if ($changes) {
        throw "This folder has local changes ($RepoRoot). It should only run the app; develop in another folder. " +
            'Undo them (git restore / git clean) and try again.'
    }
    # Updates move this folder from release to release (a detached checkout of a tag). A branch other than main means
    # a folder someone develops in, which an update must not move.
    $branch = Invoke-Git rev-parse --abbrev-ref HEAD | Select-Object -First 1
    if ($branch -ne 'HEAD' -and $branch -ne 'main') {
        throw "This folder is on the branch '$branch'. Updates move it between releases; develop in another folder."
    }

    Write-Step 'Looking for a new release...'
    try {
        Update-Releases
    } catch {
        throw 'Could not reach GitHub to look for a new release. Check the connection and try again.'
    }
    $target = Get-NewestRelease
    $current = Get-CheckedOutName
    if (-not $target) {
        Write-Host "  There is no release yet; Job Tracker stays on $current." -ForegroundColor Green
        Wait-BeforeClosing -NoPause:$NoPause
        exit 0
    }
    $head = Invoke-Git rev-parse HEAD | Select-Object -First 1
    $targetCommit = Invoke-Git rev-parse "$target^{commit}" | Select-Object -First 1
    if ($head -eq $targetCommit) {
        Write-Host "  Job Tracker is up to date ($target)." -ForegroundColor Green
        Wait-BeforeClosing -NoPause:$NoPause
        exit 0
    }
    if (-not (Test-CanMoveTo $target)) {
        Write-Host ("  Job Tracker runs $current, which is newer than the newest release ($target) and changes the " +
            'database.') -ForegroundColor Green
        Write-Step 'It moves to releases with the next one.'
        Wait-BeforeClosing -NoPause:$NoPause
        exit 0
    }
    Write-Step "New release: $target ($(Get-ReleasePage $target))"
    if (Test-ReleaseAhead $target) {
        Write-Step "Changes since $($current):"
        foreach ($line in @(Invoke-Git log --oneline --no-merges "HEAD..$target")) { Write-Step "  $line" }
    }

    Start-DockerIfNeeded
    $backup = New-Backup (Get-BackupRoot '') "update from $current"
    Write-Step "Backed up to $backup"

    Invoke-Git checkout --quiet --detach $target | Out-Null

    # New settings in .env.example that this .env does not have yet (they may have defaults, but worth a look)
    $example = Join-Path $RepoRoot '.env.example'
    $ownEnv = Join-Path $RepoRoot '.env'
    if ((Test-Path $example) -and (Test-Path $ownEnv)) {
        $have = @(Get-Content $ownEnv | ForEach-Object { if ($_ -match '^\s*(\w+)\s*=') { $Matches[1] } })
        $missing = @(Get-Content $example | ForEach-Object { if ($_ -match '^\s*(\w+)\s*=') { $Matches[1] } } |
            Where-Object { $have -notcontains $_ })
        if ($missing.Count -gt 0) {
            Write-Host "  New settings in .env.example, not in your .env: $($missing -join ', ')" -ForegroundColor Yellow
            Write-Step 'The app uses their defaults until you add them.'
        }
    }

    Use-CheckedOutVersion | Out-Null
    Write-Step "Downloading and starting $target..."
    try {
        Invoke-Compose pull --quiet app web
        Invoke-Compose up -d --wait
    } catch {
        throw "The new version did not start: $($_.Exception.Message) " +
            'To go back to the previous version and its data: .\job-tracker rollback'
    }

    Write-Host ''
    Write-Host "  Job Tracker is updated ($current -> $target) and running: http://localhost:$AppPort" -ForegroundColor Green
    Write-Step 'If something is wrong with it, .\job-tracker rollback goes back to the previous version and its data.'
    Wait-BeforeClosing -NoPause:$NoPause
} catch {
    Write-Problem $_.Exception.Message
    Wait-BeforeClosing -NoPause:$NoPause
    exit 1
}
