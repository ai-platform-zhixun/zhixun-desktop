$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '../../../apps/desktop')
$env:DSH_DESKTOP_PILOT='1'
$env:DSH_DESKTOP_OFFLINE='1'
$env:DSH_DESKTOP_UNSIGNED='1'
$env:DSH_DESKTOP_TARGET_PLATFORM='win32'
$env:DSH_DESKTOP_TARGET_ARCH='x64'
$version = (Get-Content -LiteralPath (Join-Path $PSScriptRoot '../package.json') -Raw | ConvertFrom-Json).version
$env:DSH_DESKTOP_TARGET_BUILD_DIR=(Resolve-Path ".desktop-build/zx-office-$version").Path
$env:ELECTRON_BUILDER_CACHE=(Resolve-Path .desktop-build/electron-builder-cache).Path
$env:ELECTRON_BUILDER_COMPRESSION_LEVEL='3'
$env:DSH_DESKTOP_BUILD_COMMIT=(git rev-parse HEAD)
$env:DSH_DESKTOP_BUILD_DIRTY='1'
$env:DSH_DESKTOP_PLUGINS_MANIFEST=Join-Path $env:DSH_DESKTOP_TARGET_BUILD_DIR 'preview-plugins.json'
$env:npm_config_offline='true'
$env:COREPACK_ENABLE_NETWORK='0'
$env:CSC_IDENTITY_AUTO_DISCOVERY='false'
$log=Join-Path $env:DSH_DESKTOP_TARGET_BUILD_DIR 'package.log'
& ./node_modules/.bin/electron-builder.cmd --config electron-builder.config.mjs --win --x64 --publish never *> $log
$code=$LASTEXITCODE
Get-Content $log -Tail 12
exit $code
