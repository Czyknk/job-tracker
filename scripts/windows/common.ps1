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
