[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Plugins', 'Package', 'Debug', 'Preview')]
    [string] $Action,
    [string] $PackageCacheDir,
    [string] $PrimaryRuntimeDir,
    [string] $ElectronDir,
    [switch] $Compile
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).ProviderPath
$pluginProjects = Join-Path $root 'plugin-project'
$target = Join-Path $root 'apps/desktop/.desktop-build/targets/win-x64'
$previous = @{}
& node (Join-Path $PSScriptRoot 'link-office.mjs')
if ($LASTEXITCODE -ne 0) { throw '检查同级 zhixun-plugin 中的文档工作台' }

function Set-BuildEnvironment([string] $Name, [string] $Value) {
    if (-not $previous.ContainsKey($Name)) {
        $previous[$Name] = [Environment]::GetEnvironmentVariable($Name, 'Process')
    }
    [Environment]::SetEnvironmentVariable($Name, $Value, 'Process')
}

function Invoke-WorkspaceCommand([string] $Directory, [string] $Executable, [string[]] $Arguments) {
    Push-Location -LiteralPath $Directory
    try {
        & $Executable @Arguments
        if ($LASTEXITCODE -ne 0) {
            throw "$Executable exited with code $LASTEXITCODE in $Directory"
        }
    } finally {
        Pop-Location
    }
}

function Get-ExistingDirectory([string] $Path, [string] $Label) {
    if (-not (Test-Path -LiteralPath $Path -PathType Container)) {
        throw "$Label directory is missing: $Path"
    }
    return (Resolve-Path -LiteralPath $Path).ProviderPath
}

try {
    Set-BuildEnvironment 'npm_config_offline' 'true'
    Set-BuildEnvironment 'npm_config_registry' 'http://127.0.0.1:9/'
    Set-BuildEnvironment 'CARGO_NET_OFFLINE' 'true'
    switch ($Action) {
        'Plugins' {
            $sidebar = Join-Path $pluginProjects 'dsh-better-sidebar-original'
            Invoke-WorkspaceCommand $sidebar 'node' @('scripts/build.mjs')
            New-Item -ItemType Directory -Path (Join-Path $sidebar 'release') -Force | Out-Null
            Invoke-WorkspaceCommand $sidebar 'npm' @('pack', '--offline', '--ignore-scripts', '--pack-destination', 'release')
            Invoke-WorkspaceCommand (Join-Path $pluginProjects 'dsh-context') 'node' @('scripts/build.mjs', '--pack')
            Invoke-WorkspaceCommand (Join-Path $pluginProjects 'dsh-skills-manager-original') 'pwsh' @('-NoProfile', '-File', 'scripts/pack-release.ps1')
            $drawer = Join-Path $pluginProjects 'dsh-worktable/01_content'
            New-Item -ItemType Directory -Path (Join-Path $pluginProjects 'dsh-worktable/release') -Force | Out-Null
            Invoke-WorkspaceCommand $drawer 'npm.cmd' @('run', 'build')
            Invoke-WorkspaceCommand $drawer 'npm.cmd' @('pack', '--offline', '--ignore-scripts', '--pack-destination', '../release')
            $office = Join-Path $pluginProjects 'zx-office'
            Invoke-WorkspaceCommand $office 'npm.cmd' @('run', 'native:sheets')
            Invoke-WorkspaceCommand $office 'npm.cmd' @('run', 'engine')
            Invoke-WorkspaceCommand $office 'npm.cmd' @('run', 'pack:offline')
            Invoke-WorkspaceCommand $office 'node' @('scripts/portable-test.mjs', '--packaged')
            Invoke-WorkspaceCommand $root 'node' @('scripts/verify-workbench-lifecycle.mjs')
            Invoke-WorkspaceCommand (Join-Path $pluginProjects 'zx-mnemon') 'node' @('scripts/build.mjs')
            Invoke-WorkspaceCommand (Join-Path $pluginProjects 'dsh-market-pro') 'node' @('scripts/build.mjs', '--pack')
            Invoke-WorkspaceCommand $root 'python' @('scripts/verify-offline-archives.py', '--desktop', '--layout')
        }
        'Package' {
            if (-not $PackageCacheDir -or -not $PrimaryRuntimeDir) {
                throw 'Package requires -PackageCacheDir and -PrimaryRuntimeDir for the local Windows runtime.'
            }
            $packageCache = Get-ExistingDirectory $PackageCacheDir 'Package cache'
            Set-BuildEnvironment 'DSH_DESKTOP_PACKAGE_CACHE_DIR' $packageCache
            $builderCache = Join-Path $packageCache 'electron-builder-cache'
            if (Test-Path -LiteralPath $builderCache -PathType Container) {
                Set-BuildEnvironment 'ELECTRON_BUILDER_CACHE' $builderCache
            }
            Set-BuildEnvironment 'DSH_DESKTOP_PILOT_PRIMARY_RUNTIME_DIR' (Get-ExistingDirectory $PrimaryRuntimeDir 'Primary runtime')
            Set-BuildEnvironment 'DSH_DESKTOP_OFFLINE' '1'
            Set-BuildEnvironment 'npm_config_verify_deps_before_run' 'false'
            Invoke-WorkspaceCommand $root 'python' @('scripts/verify-offline-archives.py', '--desktop', '--layout')
            Invoke-WorkspaceCommand $root 'pnpm' @('--config.verify-deps-before-run=false', 'run', 'package:desktop:win:x64:pilot')
        }
        'Debug' {
            if (-not $PrimaryRuntimeDir) { $PrimaryRuntimeDir = Join-Path $target 'runtime/primary-runtime' }
            if (-not $ElectronDir) { $ElectronDir = Join-Path $target 'electron' }
            $electron = Get-ExistingDirectory $ElectronDir 'Electron'
            if (-not (Test-Path -LiteralPath (Join-Path $electron 'electron.exe') -PathType Leaf)) {
                throw "Electron executable is missing under $electron"
            }
            Set-BuildEnvironment 'ELECTRON_OVERRIDE_DIST_PATH' $electron
            Set-BuildEnvironment 'DSH_DESKTOP_PRIMARY_RUNTIME_DIR' (Get-ExistingDirectory $PrimaryRuntimeDir 'Primary runtime')
            Set-BuildEnvironment 'DSH_DESKTOP_OPEN_DEVTOOLS' '0'
            Set-BuildEnvironment 'npm_config_verify_deps_before_run' 'false'
            $task = if ($Compile) { 'dev:desktop' } else { 'start:desktop' }
            Invoke-WorkspaceCommand $root 'pnpm' @('--config.verify-deps-before-run=false', 'run', $task)
        }
        'Preview' {
            Invoke-WorkspaceCommand $root (Join-Path $root 'apps/desktop/preview-pilot.cmd') @()
        }
    }
} finally {
    foreach ($name in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process')
    }
}
