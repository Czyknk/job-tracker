# Creates the Job Tracker shortcuts, with the app icon, for the folder this script is in: "Job Tracker" on the desktop
# and both "Job Tracker" and "Stop Job Tracker" in the Start menu (where they can be pinned to Start or the taskbar).
# Run it once, from the folder you use the app from (not the one you develop in):
#   powershell -ExecutionPolicy Bypass -File scripts\windows\create-shortcuts.ps1
# Running it again replaces the shortcuts, e.g. after moving the folder.
param(
    # Where the shortcuts go (for trying it out); by default the desktop and the Start menu of the current user
    [string] $DesktopFolder = [Environment]::GetFolderPath('Desktop'),
    [string] $StartMenuFolder = (Join-Path ([Environment]::GetFolderPath('Programs')) 'Job Tracker')
)

. "$PSScriptRoot\common.ps1"

$powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$icon = Join-Path $PSScriptRoot 'job-tracker.ico'
$shell = New-Object -ComObject WScript.Shell

function New-AppShortcut([string] $Folder, [string] $Name, [string] $Script, [string] $Description) {
    New-Item -ItemType Directory -Force -Path $Folder | Out-Null
    $path = Join-Path $Folder "$Name.lnk"
    $shortcut = $shell.CreateShortcut($path)
    $shortcut.TargetPath = $powershell
    # -ExecutionPolicy Bypass for this one script only; the system policy stays as it is
    $shortcut.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $PSScriptRoot $Script)`""
    $shortcut.WorkingDirectory = $RepoRoot
    $shortcut.IconLocation = "$icon,0"
    $shortcut.Description = $Description
    $shortcut.Save()
    Write-Step "Created $path"
}

New-AppShortcut $DesktopFolder 'Job Tracker' 'start.ps1' 'Start Job Tracker and open it in the browser'
New-AppShortcut $StartMenuFolder 'Job Tracker' 'start.ps1' 'Start Job Tracker and open it in the browser'
New-AppShortcut $StartMenuFolder 'Stop Job Tracker' 'stop.ps1' 'Stop Job Tracker (the data is kept)'
New-AppShortcut $StartMenuFolder 'Update Job Tracker' 'update.ps1' 'Back up, then update Job Tracker to the newest version'
New-AppShortcut $StartMenuFolder 'Back up Job Tracker' 'backup.ps1' 'Back up the Job Tracker data now'

Write-Host ''
Write-Host "  The shortcuts start Job Tracker from $RepoRoot" -ForegroundColor Green
