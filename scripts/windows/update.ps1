# Updates Job Tracker to the newest version on GitHub (the "Update Job Tracker" shortcut): a backup first, then the new
# code from the main branch, then the app is rebuilt and started. Database changes (Flyway migrations) run on their own
# when it starts. If the new version does not work, rollback.ps1 goes back to the version and the data from before.
# Run it in the folder you use the app from, which only follows main and is never edited by hand.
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
    $branch = Invoke-Git rev-parse --abbrev-ref HEAD | Select-Object -First 1
    if ($branch -ne 'main') {
        throw "This folder is on the branch '$branch'; updates come from main (git switch main)."
    }

    Write-Step 'Looking for a new version...'
    Invoke-Git fetch --quiet origin main | Out-Null
    $current = Invoke-Git rev-parse --short HEAD | Select-Object -First 1
    $new = @(Invoke-Git log --oneline HEAD..origin/main)
    if ($new.Count -eq 0) {
        Write-Host "  Job Tracker is up to date ($current)." -ForegroundColor Green
        Wait-BeforeClosing -NoPause:$NoPause
        exit 0
    }
    Write-Step "New changes since $($current):"
    foreach ($line in $new) { Write-Step "  $line" }

    Start-DockerIfNeeded
    $backup = New-Backup (Get-BackupRoot '') "update from $current"
    Write-Step "Backed up to $backup"

    Write-Step 'Getting the new version...'
    Invoke-Git merge --ff-only --quiet origin/main | Out-Null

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

    Set-AppVersion
    Write-Step 'Building and starting the new version (a few minutes)...'
    try {
        Invoke-Compose up -d --build --wait
    } catch {
        throw "The new version did not start: $($_.Exception.Message) " +
            'To go back to the previous version and its data, run scripts\windows\rollback.ps1.'
    }

    $updated = Invoke-Git rev-parse --short HEAD | Select-Object -First 1
    Write-Host ''
    Write-Host "  Job Tracker is updated ($current -> $updated) and running: http://localhost:$AppPort" -ForegroundColor Green
    Write-Step 'If something is wrong with it, rollback.ps1 goes back to the previous version and its data.'
    Wait-BeforeClosing -NoPause:$NoPause
} catch {
    Write-Problem $_.Exception.Message
    Wait-BeforeClosing -NoPause:$NoPause
    exit 1
}
