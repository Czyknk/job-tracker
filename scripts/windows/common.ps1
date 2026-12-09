# Shared helpers of the Job Tracker scripts for Windows (Windows PowerShell 5.1 or newer).
# Dot-source it: . "$PSScriptRoot\common.ps1"

$ErrorActionPreference = 'Stop'

# The repository folder: scripts\windows is two levels below it
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$AppPort = 8081

function Write-Step([string] $Message) {
    Write-Host "  $Message"
}

function Write-Problem([string] $Message) {
    Write-Host ''
    Write-Host "  $Message" -ForegroundColor Red
}

# Keeps the window open after a problem, so it can be read (shortcuts close their window at the end)
function Wait-BeforeClosing([switch] $NoPause) {
    if (-not $NoPause) {
        Write-Host ''
        Read-Host '  Press Enter to close' | Out-Null
    }
}

function Test-DockerRunning {
    # In Windows PowerShell 5.1 redirected stderr of a program becomes an error, which 'Stop' would turn into an
    # exception; here a failing docker info only means "not running"
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        docker info --format '{{.ServerVersion}}' *> $null
        return $LASTEXITCODE -eq 0
    } catch {
        return $false
    } finally {
        $ErrorActionPreference = $previous
    }
}

function Find-DockerDesktop {
    $candidates = @(
        (Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\Docker Desktop.exe'),
        (Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe')
    )
    return $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}

# Starts Docker Desktop when its engine is not running and waits for it (up to about three minutes)
function Start-DockerIfNeeded {
    if (Test-DockerRunning) {
        return
    }
    $desktop = Find-DockerDesktop
    if (-not $desktop) {
        throw 'Docker Desktop is not installed (or not where it usually is). Install it from docker.com and try again.'
    }
    Write-Step 'Starting Docker Desktop...'
    Start-Process -FilePath $desktop | Out-Null
    $deadline = (Get-Date).AddMinutes(3)
    while (-not (Test-DockerRunning)) {
        if ((Get-Date) -gt $deadline) {
            throw 'Docker Desktop did not start within three minutes. Open it, wait until it says it is running, and try again.'
        }
        Start-Sleep -Seconds 3
    }
}

# docker compose in the repository folder; fails on a non-zero exit code. No param() block on purpose: $args passes
# options such as -d on to docker unchanged.
function Invoke-Compose {
    $arguments = $args
    Push-Location $RepoRoot
    # Compose writes its progress to stderr, which Windows PowerShell 5.1 would show as red errors; it is passed on as
    # plain text, and only the exit code tells whether it worked
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & docker compose @arguments 2>&1 | ForEach-Object { Write-Host "    $_" }
        $exitCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previous
        Pop-Location
    }
    if ($exitCode -ne 0) {
        throw "docker compose $($arguments -join ' ') failed (exit code $exitCode)."
    }
}

# The release this folder has checked out (v0.1.0), or $null for any other commit
function Get-CheckedOutRelease {
    try {
        return Invoke-Git describe --tags --exact-match --match 'v[0-9]*' HEAD | Select-Object -First 1
    } catch {
        return $null
    }
}

# The release this folder has checked out (v0.1.0), else its commit (abc1234)
function Get-CheckedOutName {
    $release = Get-CheckedOutRelease
    if ($release) { return $release }
    return Invoke-Git rev-parse --short HEAD | Select-Object -First 1
}

# The version this folder has checked out decides how the app runs (as use_checked_out_version on Linux). A release
# tag (v0.1.0) runs that release's published images (APP_IMAGE_TAG for docker-compose.yml); any other commit, e.g. one
# from before releases or your own, is built from this folder (docker-compose.build.yml), with the commit and its date
# shown in Settings. Returns the tag, $null when building; then "compose up" needs --build (Invoke-ComposeUp), since
# an image built earlier may come from other code. Call it again after checking out another version.
function Use-CheckedOutVersion {
    $release = Get-CheckedOutRelease
    if ($release) {
        $env:APP_IMAGE_TAG = $release.Substring(1)
        Remove-Item Env:COMPOSE_FILE, Env:APP_VERSION, Env:APP_DATE -ErrorAction SilentlyContinue
        return $release
    }
    Remove-Item Env:APP_IMAGE_TAG -ErrorAction SilentlyContinue
    # Relative to the repository folder, where Invoke-Compose runs; on Windows the files are separated by ;
    $env:COMPOSE_FILE = 'docker-compose.yml;docker-compose.build.yml'
    try {
        $env:APP_VERSION = Invoke-Git rev-parse --short HEAD | Select-Object -First 1
        $env:APP_DATE = Invoke-Git log -1 --format=%cs | Select-Object -First 1
    } catch {
        # Not a git folder: the app shows no version
    }
    return $null
}

# Starts the app, after Use-CheckedOutVersion gave $Release: a release from its images; any other commit built first,
# so an image from other code (a checkout without a build, a release's images replaced by an older build) never runs.
# Unchanged code costs seconds, from the build cache.
function Invoke-ComposeUp([string] $Release) {
    if ($Release) {
        Invoke-Compose up -d --wait
    } else {
        Invoke-Compose up -d --wait --build
    }
}

# The releases on GitHub: their tags, with the commits they point at
function Update-Releases {
    Invoke-Git fetch --quiet --tags --force origin | Out-Null
}

# The newest release this folder knows (v0.2.0), $null while there is none. Pre-releases (v0.2.0-rc.1) are left out:
# they are for trying a version, not for the data you use.
function Get-NewestRelease {
    return Invoke-Git tag --list 'v[0-9]*' --sort=-v:refname | Where-Object { $_ -notmatch '-' } |
        Select-Object -First 1
}

# Whether the checked-out commit is an ancestor of $Release (the release is ahead of it)
function Test-ReleaseAhead([string] $Release) {
    try {
        Invoke-Git merge-base --is-ancestor HEAD $Release | Out-Null
        return $true
    } catch {
        return $false
    }
}

# Whether this folder may move to $Release. Forward always. Otherwise this folder runs code that is not behind the
# release (it followed main before releases existed, or is a fresh clone of main): that is fine as long as the two
# have the same database migrations, since the release could not start on a database a newer migration changed.
function Test-CanMoveTo([string] $Release) {
    if (Test-ReleaseAhead $Release) { return $true }
    try {
        Invoke-Git diff --quiet $Release HEAD -- backend/src/main/resources/db/migration | Out-Null
        return $true
    } catch {
        return $false
    }
}

# The page of a release on GitHub, from the address of origin
function Get-ReleasePage([string] $Release) {
    $url = (Invoke-Git remote get-url origin | Select-Object -First 1) -replace '\.git$', ''
    if ($url -like 'git@github.com:*') { $url = 'https://github.com/' + $url.Substring('git@github.com:'.Length) }
    return "$url/releases/tag/$Release"
}

# The address other devices in the network use: the IPv4 address of the connection with a default gateway (Wi-Fi or
# cable), not the virtual adapters of Docker and WSL
function Get-LanAddress {
    $config = Get-NetIPConfiguration |
        Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' -and $_.InterfaceAlias -notlike 'vEthernet*' } |
        Select-Object -First 1
    if ($config) {
        return ($config.IPv4Address | Select-Object -First 1).IPAddress
    }
    return $null
}

# The address APP_BIND limits the app port to (docker-compose.yml); empty means every address. As for Compose, an
# environment variable wins over .env.
function Get-AppBind {
    if ($env:APP_BIND) { return $env:APP_BIND }
    return Get-DotEnvValue 'APP_BIND' ''
}

# The address other devices open: the network address, or the one APP_BIND names; $null when APP_BIND keeps the app
# to this computer, or without a network
function Get-OtherDevicesAddress {
    $bind = Get-AppBind
    if (-not $bind -or $bind -eq '0.0.0.0' -or $bind -eq '::') { return Get-LanAddress }
    if ($bind -like '127.*' -or $bind -eq '::1' -or $bind -eq 'localhost') { return $null }
    return $bind
}

# A value from the .env file of the repository: the first line that gives it one, without a comment after a space
# (" #") and trimmed; spaces inside are kept, quotes are not removed. $Default when no line gives it a value.
function Get-DotEnvValue([string] $Name, [string] $Default) {
    $file = Join-Path $RepoRoot '.env'
    if (Test-Path $file) {
        foreach ($line in Get-Content $file) {
            if ($line -match "^\s*$Name\s*=\s*(.*)$") {
                $value = ($Matches[1] -replace '\s+#.*$', '').Trim()
                if ($value) { return $value }
            }
        }
    }
    return $Default
}

# git in the repository folder; returns its output lines and fails on a non-zero exit code
function Invoke-Git {
    $arguments = $args
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    Push-Location $RepoRoot
    try {
        $output = & git @arguments 2>&1 | ForEach-Object { "$_" }
        $exitCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previous
        Pop-Location
    }
    if ($exitCode -ne 0) {
        throw "git $($arguments -join ' ') failed: $($output -join ' ')"
    }
    return $output
}

# The services of the app that are running now (db, minio, app, web)
function Get-RunningServices {
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    Push-Location $RepoRoot
    try {
        $services = & docker compose ps --status running --services 2>$null
    } finally {
        $ErrorActionPreference = $previous
        Pop-Location
    }
    return @($services | Where-Object { $_ })
}

# An absolute path, relative to the current folder or to $Base. Invoke-Compose runs in the repository folder, so a
# relative path would mean one folder to New-Item and Test-Path here and another to docker compose cp. The path may not
# exist yet, which Resolve-Path would refuse.
function Get-AbsolutePath([string] $Path, [string] $Base = $PWD.ProviderPath) {
    return [IO.Path]::GetFullPath([IO.Path]::Combine($Base, $Path))
}

# Where backups go, as an absolute path: -Destination (relative to the current folder), else BACKUP_DIR from .env
# (relative to the repository folder, as for Docker Compose), else Documents\Job Tracker backups
function Get-BackupRoot([string] $Destination) {
    if ($Destination) { return Get-AbsolutePath $Destination }
    $configured = Get-DotEnvValue 'BACKUP_DIR' ''
    if ($configured) { return Get-AbsolutePath $configured $RepoRoot }
    return Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Job Tracker backups'
}

# The backups in a folder, newest first
function Get-Backups([string] $Root) {
    if (-not (Test-Path $Root)) { return @() }
    return @(Get-ChildItem -Path $Root -Directory -Filter 'job-tracker_*' |
        Where-Object { Test-Path (Join-Path $_.FullName 'database.dump') } |
        Sort-Object Name -Descending)
}

# "key=value" lines of a backup's info.txt
function Get-BackupInfo([string] $Backup) {
    $info = @{}
    $file = Join-Path $Backup 'info.txt'
    if (Test-Path $file) {
        foreach ($line in Get-Content $file) {
            if ($line -match '^(\w+)=(.*)$') { $info[$Matches[1]] = $Matches[2] }
        }
    }
    return $info
}

# Asks before a step that replaces data; only the word "yes" goes on
function Confirm-Replace([string] $Message) {
    Write-Host ''
    Write-Host "  $Message" -ForegroundColor Yellow
    $answer = Read-Host '  Type yes to go on'
    return $answer -eq 'yes'
}

# A backup of the database (pg_dump) and the uploaded files (mc mirror) into a new dated folder under $Root.
# The database and the storage are started for it when they are not running, and stopped again afterwards.
# Returns the folder.
function New-Backup([string] $Root, [string] $Reason) {
    $bucket = Get-DotEnvValue 'S3_BUCKET' 'job-tracker'
    $running = Get-RunningServices
    Invoke-Compose up -d --wait db minio

    $folder = Join-Path $Root ('job-tracker_' + (Get-Date -Format 'yyyy-MM-dd_HHmmss'))
    try {
        New-Item -ItemType Directory -Force -Path $folder | Out-Null
        # Controlled folder access (Windows Security) blocks new folders in Documents and Desktop without an error,
        # so the folder is checked here, before Docker fails on it with a less helpful message
        if (-not (Test-Path -LiteralPath $folder)) {
            throw ("Could not create the backup folder $folder. If Controlled folder access is on in Windows " +
                'Security, it blocks Documents and Desktop: set BACKUP_DIR in .env to a folder outside them, ' +
                'for example C:\Users\<you>\OneDrive\Job Tracker backups.')
        }
        Write-Step 'Backing up the database...'
        Invoke-Compose exec -T db sh -c 'pg_dump -U $POSTGRES_USER -d $POSTGRES_DB -Fc -f /tmp/job-tracker.dump'
        Invoke-Compose cp db:/tmp/job-tracker.dump (Join-Path $folder 'database.dump')
        Invoke-Compose exec -T db rm -f /tmp/job-tracker.dump

        Write-Step 'Backing up the uploaded files...'
        # Plain files, one per document, so the backup does not depend on the storage's own format
        $export = "mc alias set backup http://localhost:9000 `$MINIO_ROOT_USER `$MINIO_ROOT_PASSWORD > /dev/null && " +
            "rm -rf /tmp/files && mkdir -p /tmp/files && " +
            "if mc ls backup/$bucket > /dev/null 2>&1; then mc mirror --quiet backup/$bucket /tmp/files; fi"
        Invoke-Compose exec -T minio sh -c $export
        Invoke-Compose cp minio:/tmp/files (Join-Path $folder 'files')
        Invoke-Compose exec -T minio rm -rf /tmp/files

        $commit = ''
        try { $commit = (Invoke-Git rev-parse HEAD | Select-Object -First 1) } catch { }
        Set-Content -Path (Join-Path $folder 'info.txt') -Encoding ascii -Value @(
            "created=$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')",
            "reason=$Reason",
            "commit=$commit",
            "bucket=$bucket")
    } catch {
        Remove-Item -Recurse -Force $folder -ErrorAction SilentlyContinue
        throw
    } finally {
        $toStop = @('db', 'minio') | Where-Object { $running -notcontains $_ }
        if ($toStop) { Invoke-Compose stop @toStop }
    }
    return $folder
}

# Replaces the database and the uploaded files with the ones in a backup folder, then starts the whole app again
function Restore-Backup([string] $Backup) {
    $info = Get-BackupInfo $Backup
    $bucket = if ($info['bucket']) { $info['bucket'] } else { Get-DotEnvValue 'S3_BUCKET' 'job-tracker' }

    Write-Step 'Stopping the app...'
    Invoke-Compose stop web app
    Invoke-Compose up -d --wait db minio

    Write-Step 'Restoring the database...'
    Invoke-Compose cp (Join-Path $Backup 'database.dump') db:/tmp/job-tracker.dump
    Invoke-Compose exec -T db sh -c 'pg_restore -U $POSTGRES_USER -d $POSTGRES_DB --clean --if-exists --no-owner /tmp/job-tracker.dump'
    Invoke-Compose exec -T db rm -f /tmp/job-tracker.dump

    Write-Step 'Restoring the uploaded files...'
    Invoke-Compose exec -T minio rm -rf /tmp/files
    $files = Join-Path $Backup 'files'
    if (Test-Path $files) {
        Invoke-Compose cp $files minio:/tmp/files
    } else {
        Invoke-Compose exec -T minio mkdir -p /tmp/files
    }
    # --remove: files added after the backup go, so storage matches the restored database
    $import = "mc alias set backup http://localhost:9000 `$MINIO_ROOT_USER `$MINIO_ROOT_PASSWORD > /dev/null && " +
        "mc mb --ignore-existing backup/$bucket > /dev/null && " +
        "mc mirror --quiet --overwrite --remove /tmp/files backup/$bucket && rm -rf /tmp/files"
    Invoke-Compose exec -T minio sh -c $import

    Write-Step 'Starting the app...'
    Invoke-ComposeUp (Use-CheckedOutVersion)
}
