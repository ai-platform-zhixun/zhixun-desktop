param([Parameter(Mandatory)][string]$Digest,[switch]$Draft)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../.evidence')).Path
$files = @(Get-ChildItem -LiteralPath $root -File -Filter 'cowriting-*.docx' | Where-Object {
    $_.Name -match '^cowriting-[0-9a-f-]{36}\.docx$' -and !$_.LinkType -and (Get-FileHash -LiteralPath $_.FullName).Hash -eq $Digest
})
if (!$files.Count) { throw 'Expected a verified synthetic DOCX' }
# Deterministic saves in distinct probes can have the exact same digest.
$path = ($files | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1).FullName
$word = $null
$document = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $word.AutomationSecurity = 3
    $document = $word.Documents.Open($path, $false, $true, $false)
    $text = $document.Content.Text
    $expected = '会议听取了项目组汇报。会议仅同意在测试环境对 2 个系统开展验证，未批准接入生产环境。请项目组跟踪验证结果。'
    if ($Draft) {
        $expected = '会议仅同意在测试环境对 2 个系统开展验证，未批准接入生产环境。'
        if (!$text.Contains('星桥组件') -or $text -notmatch '5\s*个系统' -or $text.Contains('纸舟')) { throw 'Unexpected scope' }
    }
    if (!$text.Contains($expected) -or $text.Contains('会议同意按申请范围上线。') -or !$text.Contains('【参会人员】')) {
        throw 'Unexpected paragraph or surrounding content'
    }
    $document.Repaginate()
    [PSCustomObject]@{Word=$word.Version;Pages=$document.ComputeStatistics(2);Paragraphs=$document.Paragraphs.Count;Revisions=$document.Revisions.Count;ReadOnly=$document.ReadOnly;SentenceAndNeighbors=$true} | ConvertTo-Json -Compress
} finally {
    try {
        if ($document) {
            $document.Close(0)
            [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($document)
        }
    } finally {
        if ($word) {
            $word.Quit(0)
            [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($word)
        }
    }
}
if ((Get-FileHash -LiteralPath $path).Hash -ne $Digest) { throw 'File changed during verification' }
