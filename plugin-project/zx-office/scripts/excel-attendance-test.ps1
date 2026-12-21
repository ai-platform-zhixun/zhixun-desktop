param([Parameter(Mandatory)][ValidatePattern('^attendance-\d+\.xlsx$')][string]$Sample)
$ErrorActionPreference='Stop'
$lab=(Resolve-Path -LiteralPath "$PSScriptRoot\..\.evidence").Path
$source=Get-Item -LiteralPath (Join-Path $lab $Sample)
if($source.LinkType -or $source.DirectoryName -ne $lab){throw 'Unexpected synthetic workbook'}
if(Get-Process -Name EXCEL -ErrorAction SilentlyContinue){throw 'An Excel session is already active'}
$expected=Get-Content -LiteralPath "$lab\attendance-e03\expected.json" -Raw |ConvertFrom-Json
$before=(Get-FileHash -LiteralPath $source.FullName).Hash
$excel=$books=$book=$sheets=$sheet=$data=$fn=$minutes=$ids=$state=$null
try{
  $excel=New-Object -ComObject Excel.Application
  $excel.Visible=$false
  $excel.DisplayAlerts=$false
  $excel.AutomationSecurity=3
  $books=$excel.Workbooks
  $book=$books.Open($source.FullName,0,$true)
  if(!$book.ReadOnly){throw 'Expected read-only mode'}
  $sheets=$book.Worksheets
  $sheet=$sheets.Item('合并明细')
  $end=$expected.rows+1
  $data=$sheet.Range("A2:J$end")
  $values=$data.Value2
  $fn=$excel.WorksheetFunction
  $minutes=$sheet.Range("F2:F$end")
  $ids=$sheet.Range("A2:A$end")
  $state=$sheet.Range("E2:E$end")
  $sum=$fn.Sum($minutes)
  $rows=$fn.CountA($state)
  $blank=$fn.CountBlank($minutes)
  $missing=$fn.CountBlank($ids)
  if($sum -ne $expected.minutes -or $rows -ne $expected.rows -or $blank -ne $expected.states.缺卡 -or $missing -ne $expected.empty){throw 'Excel totals differ'}
  foreach($entry in $expected.states.PSObject.Properties){
    if($fn.CountIf($state,$entry.Name) -ne $entry.Value){throw 'Status count differs'}
  }
  if($values[1,1] -isnot [string] -or $values[1,1] -cne '00001' -or $values[$expected.rows,1] -cne '99999' -or $values[$expected.rows,10] -ne 3102){throw 'Identifier or lineage differs'}
  $receipt=[ordered]@{file=$Sample;excel=$excel.Version;rows=$rows;minutes=$sum;missingPunches=$blank;emptyId=$missing;firstId=$values[1,1];lastId=$values[$expected.rows,1];sha256=$before}
}finally{
  try{if($book){$book.Close($false)}}finally{
    if($excel){$excel.Quit()}
    foreach($item in @($minutes,$ids,$state,$fn,$data,$sheet,$sheets,$book,$books,$excel)){
      if($null -ne $item){[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($item)}
    }
  }
}
if((Get-FileHash -LiteralPath $source.FullName).Hash -ne $before){throw 'Workbook changed'}
$receipt|ConvertTo-Json
