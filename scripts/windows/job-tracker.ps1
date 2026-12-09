# Job Tracker on Windows: one command for everything, run through job-tracker.cmd in the repository folder.
#   .\job-tracker                  a menu of the actions below
#   .\job-tracker <command> [...]  start | stop | backup | restore [backup folder] | update | rollback | setup | help
# Each command is one of the scripts next to this one; scripts/linux/job-tracker.sh does the same on Linux.
param(
    [string] $Command,
    [Parameter(ValueFromRemainingArguments = $true)] [string[]] $Rest
)

$commands = [ordered]@{
    start    = @{ Script = 'start.ps1';    Text = 'Start Job Tracker and open it in the browser' }
    stop     = @{ Script = 'stop.ps1';     Text = 'Stop Job Tracker (the data is kept)' }
    backup   = @{ Script = 'backup.ps1';   Text = 'Back up the data now' }
    update   = @{ Script = 'update.ps1';   Text = 'Back up, then update to the newest version' }
    restore  = @{ Script = 'restore.ps1';  Text = 'Restore a backup (the newest, or a folder you give)' }
    rollback = @{ Script = 'rollback.ps1'; Text = 'Undo the last update: the previous version and its data' }
    setup    = @{ Script = 'setup.ps1';    Text = 'Set up shortcuts, the daily backup and network access (once)' }
}

function Show-Help {
    Write-Host ''
    Write-Host '  Job Tracker' -ForegroundColor Green
    Write-Host '  Usage: .\job-tracker [command]   (without a command: a menu)'
    Write-Host ''
    foreach ($name in $commands.Keys) {
        Write-Host ('    {0,-9} {1}' -f $name, $commands[$name].Text)
    }
    Write-Host ''
}

function Invoke-JobTrackerCommand([string] $Name, [string[]] $Arguments) {
    $script = Join-Path $PSScriptRoot $commands[$Name].Script
    # Splatting an array would pass "-NoPause" as a plain value, so the options become named parameters, read against
    # the script's own parameters: a switch takes no value, any other option the word after it. Words without a dash
    # stay positional (restore's backup folder).
    $parameters = (Get-Command $script).Parameters
    $named = @{}
    $positional = @()
    for ($i = 0; $i -lt $Arguments.Count; $i++) {
        $token = $Arguments[$i]
        if ($token -match '^-(\w+)$' -and $parameters.ContainsKey($Matches[1])) {
            $parameter = $Matches[1]
            if ($parameters[$parameter].SwitchParameter) {
                $named[$parameter] = $true
            } elseif ($i + 1 -lt $Arguments.Count) {
                $i++
                $named[$parameter] = $Arguments[$i]
            }
        } else {
            $positional += $token
        }
    }
    & $script @positional @named
}

if ($Command) {
    $name = $Command.ToLowerInvariant()
    if ($name -in @('help', '-h', '--help', '/?')) {
        Show-Help
        exit 0
    }
    if (-not $commands.Contains($name)) {
        Write-Host "  Unknown command '$Command'." -ForegroundColor Red
        Show-Help
        exit 1
    }
    Invoke-JobTrackerCommand $name $Rest
    exit $LASTEXITCODE
}

# No command: a menu, until it is closed
$Host.UI.RawUI.WindowTitle = 'Job Tracker'
$names = @($commands.Keys)
while ($true) {
    Clear-Host
    Write-Host ''
    Write-Host '  Job Tracker' -ForegroundColor Green
    Write-Host ''
    for ($i = 0; $i -lt $names.Count; $i++) {
        Write-Host ('    {0}  {1}' -f ($i + 1), $commands[$names[$i]].Text)
    }
    Write-Host '    Q  Close'
    Write-Host ''
    $choice = Read-Host '  Choose'
    if ($choice -match '^[qQ]?$') {
        break
    }
    $index = 0
    if ([int]::TryParse($choice, [ref] $index) -and $index -ge 1 -and $index -le $names.Count) {
        Write-Host ''
        Invoke-JobTrackerCommand $names[$index - 1] @()
        Write-Host ''
        Read-Host '  Press Enter to return to the menu' | Out-Null
    }
}
