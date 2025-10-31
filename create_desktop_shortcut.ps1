<#
create_desktop_shortcut.ps1

Creates a shortcut (.lnk) on the current user's Desktop that points to the project's start script.

Usage:
  # create shortcut to start.bat with default name
  .\create_desktop_shortcut.ps1

  # create shortcut to start.ps1 with custom name
  .\create_desktop_shortcut.ps1 -Target start.ps1 -Name "My App Shortcut"

Note: This script must be run on Windows with PowerShell and will create a .lnk file on the user's Desktop.
#>

param(
    [string]$Target = 'start.bat',
    [string]$Name = 'Node.js App',
    [switch]$Force
)

try {
    $root = Split-Path -Parent $MyInvocation.MyCommand.Path
    $targetPath = Join-Path $root $Target
    if (-not (Test-Path $targetPath)) {
        Write-Error "Target file not found: $targetPath"
        exit 2
    }

    $desktop = [Environment]::GetFolderPath('Desktop')
    $shortcutPath = Join-Path $desktop ($Name + '.lnk')

    if ((Test-Path $shortcutPath) -and -not $Force) {
        Write-Host "Shortcut already exists at $shortcutPath. Use -Force to overwrite."
        exit 0
    }

    $WshShell = New-Object -ComObject WScript.Shell
    $shortcut = $WshShell.CreateShortcut($shortcutPath)
    $shortcut.TargetPath = $targetPath
    $shortcut.WorkingDirectory = $root
    $shortcut.WindowStyle = 1
    $shortcut.IconLocation = "$targetPath,0"
    $shortcut.Save()

    Write-Host "Shortcut created: $shortcutPath"
} catch {
    Write-Error "Failed to create shortcut: $_"
    exit 1
}
