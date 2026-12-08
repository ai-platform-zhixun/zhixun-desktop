$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).ProviderPath
$destination = [IO.Directory]::CreateDirectory((Join-Path $root 'release')).FullName
$stagingName = 'dsh-skills-manager-pack-' + [guid]::NewGuid().ToString('N')
$staging = Join-Path $destination $stagingName

node (Join-Path $PSScriptRoot 'build.mjs')
if ($LASTEXITCODE -ne 0) {
    throw "技能管理器构建失败，退出码 $LASTEXITCODE。"
}

try {
    [IO.Directory]::CreateDirectory($staging) | Out-Null
    $dependency = & (Join-Path $PSScriptRoot 'pack-fflate.ps1') -Destination $staging
    $packJson = npm pack $root --offline --ignore-scripts --pack-destination $staging --json
    if ($LASTEXITCODE -ne 0) {
        throw "技能管理器离线打包失败，退出码 $LASTEXITCODE。"
    }
    $fileName = ($packJson | ConvertFrom-Json).filename
    if (-not $fileName -or $fileName -cne [IO.Path]::GetFileName($fileName) -or -not $fileName.EndsWith('.tgz')) {
        throw "npm 未返回有效的技能管理器归档文件名。"
    }
    # The desktop manifest accepts a hyphen in the relative artifact path. Keep the package version intact.
    $archive = Join-Path $destination $fileName.Replace('+', '-')
    $dependencyArchive = Join-Path $destination (Split-Path -Leaf $dependency)
    [IO.File]::Move($dependency, $dependencyArchive, $true)
    [IO.File]::Move((Join-Path $staging $fileName), $archive, $true)
    Write-Output $archive, $dependencyArchive
} finally {
    if (Test-Path -LiteralPath $staging) {
        $checked = (Resolve-Path -LiteralPath $staging).ProviderPath
        if ((Split-Path -Parent $checked) -ne $destination -or (Split-Path -Leaf $checked) -ne $stagingName) {
            throw "技能管理器打包暂存目录不在预期路径中：$checked"
        }
        Remove-Item -LiteralPath $checked -Recurse -Force
    }
}
