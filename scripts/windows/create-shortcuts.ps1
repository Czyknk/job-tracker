# Creates the Job Tracker shortcuts, with the app icon, for the folder this script is in (part of .\job-tracker setup):
# "Job Tracker" (starts the app) on the desktop and in the Start menu, and "Job Tracker - manage" (the menu of every
# other action) in the Start menu; both can be pinned to Start or the taskbar. Running it again replaces them.
param(
    # Where the shortcuts go (for trying it out); by default the desktop and the Start menu of the current user
    [string] $DesktopFolder = [Environment]::GetFolderPath('Desktop'),
    [string] $StartMenuFolder = (Join-Path ([Environment]::GetFolderPath('Programs')) 'Job Tracker')
)

. "$PSScriptRoot\common.ps1"

$powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$icon = Join-Path $PSScriptRoot 'job-tracker.ico'
$shell = New-Object -ComObject WScript.Shell

function New-AppShortcut([string] $Folder, [string] $Name, [string] $Command, [string] $Description) {
    New-Item -ItemType Directory -Force -Path $Folder | Out-Null
    $path = Join-Path $Folder "$Name.lnk"
    $shortcut = $shell.CreateShortcut($path)
    $shortcut.TargetPath = $powershell
    # -ExecutionPolicy Bypass for this one script only; the system policy stays as it is
    $shortcut.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $PSScriptRoot 'job-tracker.ps1')`" $Command"
    $shortcut.WorkingDirectory = $RepoRoot
    $shortcut.IconLocation = "$icon,0"
    $shortcut.Description = $Description
    $shortcut.Save()
    Write-Step "Created $path"
}

New-AppShortcut $DesktopFolder 'Job Tracker' 'start' 'Start Job Tracker and open it in the browser'
New-AppShortcut $StartMenuFolder 'Job Tracker' 'start' 'Start Job Tracker and open it in the browser'
New-AppShortcut $StartMenuFolder 'Job Tracker - manage' '' 'Stop, back up, update or restore Job Tracker'

# Shortcuts of earlier versions, now actions in "Job Tracker - manage"
foreach ($old in @('Stop Job Tracker', 'Update Job Tracker', 'Back up Job Tracker')) {
    $path = Join-Path $StartMenuFolder "$old.lnk"
    if (Test-Path $path) {
        Remove-Item $path -Force
        Write-Step "Removed the old shortcut $old"
    }
}

Write-Host ''
Write-Host "  The shortcuts start Job Tracker from $RepoRoot" -ForegroundColor Green
