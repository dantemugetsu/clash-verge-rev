# rebuild.ps1 — rebuild THIS local Clash Verge fork and reinstall it.
#
# Why this exists: the local fork (branch `local/app-routing`) adds an App
# Routing page + Connections fixes on top of an upstream release. To pick up a
# new upstream version: `git fetch && git rebase <tag>` then run this script.
#
# Usage:
#   pwsh -File rebuild.ps1                 # build + silent install + relaunch
#   pwsh -File rebuild.ps1 -NoInstall      # build only (artifacts under target\release)
#   pwsh -File rebuild.ps1 -Target x86_64-pc-windows-msvc
#
# Prereqs (one-time): Node LTS + pnpm (`npm i -g pnpm`), Rust (rustup, repo pins
# 1.99.1 via rust-toolchain.toml), MSVC Build Tools, WebView2.
# Keep `auto_check_update: false` in verge.yaml or the official updater will
# overwrite this fork. This script never touches git — installing is decoupled
# from syncing upstream.
param(
  [string]$Target = 'x86_64-pc-windows-msvc',
  [switch]$NoInstall
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

# Refresh PATH (node/pnpm/cargo may have been installed after this shell started).
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' +
            [Environment]::GetEnvironmentVariable('Path', 'User') + ';' +
            "$env:APPDATA\npm"

Write-Host "== [1/3] prebuild: stage mihomo sidecars + resources ==" -ForegroundColor Cyan
node scripts/prebuild.mjs $Target
if ($LASTEXITCODE -ne 0) { throw "prebuild failed ($LASTEXITCODE)" }

Write-Host "== [2/3] build: frontend + tauri ==" -ForegroundColor Cyan
# `pnpm build` may exit non-zero at the updater SIGNING step (no private key)
# even though the exe + installer were produced. Treat a produced installer
# as success and ignore that specific failure.
pnpm build
$installer = Get-ChildItem 'target\release\bundle\nsis\Clash Verge_*_x64-setup.exe' -ErrorAction SilentlyContinue |
             Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $installer) {
  $bareExe = Get-Item 'target\release\clash-verge.exe' -ErrorAction SilentlyContinue
  if (-not $bareExe) { throw 'build produced no artifacts — see log above' }
  Write-Warning "No NSIS installer found; bare exe at $($bareExe.FullName). Skipping install."
  return
}
Write-Host "   built: $($installer.FullName)" -ForegroundColor Green

if ($NoInstall) {
  Write-Host "== [3/3] -NoInstall set; stopping before install ==" -ForegroundColor Yellow
  return
}

Write-Host "== [3/3] install + relaunch ==" -ForegroundColor Cyan
# Stop only the GUI (and orphan WebView2 renderers); the system service keeps the tunnel/core running.
Get-Process clash-verge -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Get-Process msedgewebview2 -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 3

$installDir = 'C:\Program Files\Clash Verge'
$installedExe = Join-Path $installDir 'clash-verge.exe'
$builtExe = 'target\release\clash-verge.exe'

# Run the NSIS installer (registers/updates the service + files). NOTE: a silent
# /S re-install is frequently a NO-OP when the app is already present (exits 0 but
# does not replace the exe). We therefore ALWAYS verify and, if needed, copy the
# freshly built exe over the installed one by hash.
$proc = Start-Process -FilePath $installer.FullName -ArgumentList '/S' -PassThru
$proc | Wait-Process -Timeout 180 -ErrorAction SilentlyContinue
Start-Sleep -Seconds 3

if (-not (Test-Path $installedExe)) { throw "Installed exe not found at $installedExe" }

$srcHash = (Get-FileHash $builtExe -Algorithm SHA256).Hash
$dstHash = (Get-FileHash $installedExe -Algorithm SHA256).Hash
if ($srcHash -ne $dstHash) {
  Write-Host "   installer did not replace exe (no-op); copying built exe directly..." -ForegroundColor Yellow
  $copied = $false
  for ($i = 1; $i -le 6; $i++) {
    try { Copy-Item -LiteralPath $builtExe -Destination $installedExe -Force -ErrorAction Stop; $copied = $true; break }
    catch { Write-Host "   copy attempt $i failed: $($_.Exception.Message)" -ForegroundColor DarkYellow; Start-Sleep -Seconds 2 }
  }
  if (-not $copied) { throw "Could not replace $installedExe (run this script from an elevated shell)." }
  $dstHash = (Get-FileHash $installedExe -Algorithm SHA256).Hash
}
if ($srcHash -ne $dstHash) { throw "Installed exe hash still mismatched after copy ($srcHash vs $dstHash)" }
Write-Host "   verified: installed exe == $($srcHash.Substring(0,12))" -ForegroundColor Green

Start-Process $installedExe
Write-Host '== done. Fork installed and relaunched. ==' -ForegroundColor Green
Write-Host '   Reminder: keep auto_check_update OFF so official builds do not overwrite the fork.' -ForegroundColor Yellow
