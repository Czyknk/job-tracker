# Lets other devices in your home network (a phone, a tablet, another computer) open Job Tracker: a Windows Firewall
# rule that allows incoming connections to port 8081, for private networks only (home), never public ones (cafes,
# airports).
# Run it once; it asks for administrator rights:
#   powershell -ExecutionPolicy Bypass -File scripts\windows\allow-phone-access.ps1
# To remove the rule again:
#   powershell -ExecutionPolicy Bypass -File scripts\windows\allow-phone-access.ps1 -Remove
param(
    [switch] $Remove
)

. "$PSScriptRoot\common.ps1"
$ruleName = "Job Tracker (port $AppPort, home network)"

# With APP_BIND keeping the app to this computer, a rule would let nobody in; asked before administrator rights
if (-not $Remove -and -not (Get-OtherDevicesAddress) -and (Get-AppBind)) {
    Write-Step "Other devices cannot open it: APP_BIND=$(Get-AppBind) in .env keeps it to this computer, so no firewall"
    Write-Step 'rule is added. Remove APP_BIND from .env (or set it to the address on your Wi-Fi) first.'
    exit 0
}

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    # Run again with administrator rights (Windows asks to confirm)
    $arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
    if ($Remove) { $arguments += ' -Remove' }
    Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -Verb RunAs -Wait
    exit
}

try {
    Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue | Remove-NetFirewallRule
    if ($Remove) {
        Write-Host "  Removed the firewall rule '$ruleName'." -ForegroundColor Green
    } else {
        New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow -Protocol TCP `
            -LocalPort $AppPort -Profile Private | Out-Null
        Write-Host "  Added the firewall rule '$ruleName'." -ForegroundColor Green

        # The rule only applies on networks Windows treats as private
        $public = Get-NetConnectionProfile | Where-Object { $_.NetworkCategory -eq 'Public' }
        foreach ($network in $public) {
            Write-Step "Note: '$($network.Name)' ($($network.InterfaceAlias)) is a public network, where the rule does not"
            Write-Step 'apply. For your home Wi-Fi: Settings > Network & internet > Wi-Fi > its properties > Private network.'
        }
        $lan = Get-OtherDevicesAddress
        if ($lan) {
            Write-Step "On other devices in the same network, while Job Tracker runs: http://${lan}:$AppPort"
        }
    }
} catch {
    Write-Problem $_.Exception.Message
}
Wait-BeforeClosing
