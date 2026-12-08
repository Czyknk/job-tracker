# Backs Job Tracker up every day with Windows Task Scheduler (task "Job Tracker backup", for the current user, no
# administrator rights needed). A backup missed while the computer was off runs at the next start.
#   powershell -ExecutionPolicy Bypass -File scripts\windows\schedule-backup.ps1 [-At 20:00]
# To remove the task:
#   powershell -ExecutionPolicy Bypass -File scripts\windows\schedule-backup.ps1 -Remove
param(
    # Time of day, e.g. 20:00
    [string] $At = '20:00',
    [switch] $Remove
)

. "$PSScriptRoot\common.ps1"
$taskName = 'Job Tracker backup'

try {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
    if ($Remove) {
        Write-Host "  Removed the task '$taskName'." -ForegroundColor Green
        exit 0
    }
    $powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $PSScriptRoot 'backup.ps1')`" -NoPause -Reason daily"
    $action = New-ScheduledTaskAction -Execute $powershell -Argument $arguments -WorkingDirectory $RepoRoot
    $trigger = New-ScheduledTaskTrigger -Daily -At $At
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries
    Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings `
        -Description "Backs up Job Tracker from $RepoRoot" | Out-Null
    Write-Host "  Job Tracker is backed up every day at $At to $(Get-BackupRoot '')." -ForegroundColor Green
} catch {
    Write-Problem $_.Exception.Message
    exit 1
}
