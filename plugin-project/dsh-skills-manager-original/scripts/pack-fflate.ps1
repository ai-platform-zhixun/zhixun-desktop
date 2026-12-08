[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [string]$Destination,

    [string]$PackageDirectory = (Join-Path $PSScriptRoot '../node_modules/fflate')
)

$ErrorActionPreference = 'Stop'
$expectedVersion = (Get-Content -LiteralPath (Join-Path $PSScriptRoot '../package.json') -Raw | ConvertFrom-Json).dependencies.fflate
$source = (Resolve-Path -LiteralPath $PackageDirectory).ProviderPath
$manifest = Get-Content -LiteralPath (Join-Path $source 'package.json') -Raw | ConvertFrom-Json
if ($manifest.name -cne 'fflate' -or $manifest.version -cne $expectedVersion) {
    throw "需要本地 fflate@$expectedVersion，收到 $($manifest.name)@$($manifest.version)。"
}

$linkedEntry = Get-ChildItem -LiteralPath $source -Recurse -Force |
    Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint } |
    Select-Object -First 1
if ($linkedEntry) {
    throw "fflate 目录包含重解析点：$($linkedEntry.FullName)"
}

$destinationPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)
$sourcePrefix = $source.TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
if ($destinationPath -eq $source -or $destinationPath.StartsWith($sourcePrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw '归档输出目录必须位于 fflate 源目录之外。'
}
$output = (Resolve-Path -LiteralPath ([IO.Directory]::CreateDirectory($destinationPath).FullName)).ProviderPath
$stagingName = 'dsh-fflate-pack-' + [guid]::NewGuid().ToString('N')
$staging = Join-Path $output $stagingName
$package = Join-Path $staging 'package'
$fileName = "fflate-$expectedVersion.tgz"
$archive = Join-Path $output $fileName

try {
    [IO.Directory]::CreateDirectory($package) | Out-Null
    # npm pack records shared inodes as tar hard links. Copy the pnpm store files first.
    Get-ChildItem -LiteralPath $source -Force | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination $package -Recurse
    }
    npm pack $package --offline --ignore-scripts --pack-destination $staging --json | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "fflate 离线打包失败，退出码 $LASTEXITCODE。"
    }
    [IO.File]::Move((Join-Path $staging $fileName), $archive, $true)
    Write-Output $archive
} finally {
    if (Test-Path -LiteralPath $staging) {
        $checkedStaging = (Resolve-Path -LiteralPath $staging).ProviderPath
        if ((Split-Path -Parent $checkedStaging) -ne $output -or (Split-Path -Leaf $checkedStaging) -ne $stagingName) {
            throw "fflate 打包暂存目录不在预期路径中：$checkedStaging"
        }
        Remove-Item -LiteralPath $checkedStaging -Recurse -Force
    }
}
