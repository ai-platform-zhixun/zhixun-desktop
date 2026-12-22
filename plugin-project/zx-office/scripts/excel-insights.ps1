param([Parameter(Mandatory)][string]$Sample)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath "$PSScriptRoot\..\.evidence").Path
if($Sample -notmatch '^(insights|daily-(60000|100000))-[0-9]{13}\.xlsx$'){throw 'Only synthetic samples'}
$size=$Matches[2]
$file=Get-Item -LiteralPath (Join-Path $root $Sample)
if($file.LinkType -or $file.DirectoryName -ne $root){throw 'Unexpected sample'}
if(Get-Process EXCEL -ErrorAction SilentlyContinue){throw 'A separate Excel session is already open'}
$hash=(Get-FileHash -LiteralPath $file.FullName).Hash
$excel=$book=$sheet=$chart=$one=$two=$null
try{
  $excel=New-Object -ComObject Excel.Application
  $excel.Visible=$false
  $excel.DisplayAlerts=$false
  $excel.AutomationSecurity=3
  $book=$excel.Workbooks.Open($file.FullName,0,$true)
  $excel.CalculateFull()
  "$Sample Excel $($excel.Version) $($book.Worksheets.Count) sheets"
  if($size){
    $oracle=Get-Content -LiteralPath (Join-Path $root "large-$size.json") -Raw|ConvertFrom-Json
    $sheet=$book.Worksheets.Item('按日趋势')
    $chart=$sheet.ChartObjects(1).Chart
    $one=$chart.SeriesCollection(1)
    if($one.Points().Count -ne 31 -or $book.Worksheets.Item('考勤').Cells.Item(([int]$size+1),9).Value2 -ne 333){throw 'Incomplete tail'}
    for($i=0;$i -lt 31;$i++){
      if($sheet.Cells.Item(($i+2),1).Value2 -ne $oracle.daily[$i][0] -or
        @($one.Values)[$i] -ne $oracle.daily[$i][1]){throw "Daily mismatch $i"}
    }
    "PASS 31 daily totals, tail and native chart"
  }else{
    $expected=@('41,36,22','10,40','10,30,35','30,20,50','70,30','8,2,5','70,90,60','80,150')
    if($book.Worksheets.Count -ne 9){throw 'Unexpected sheet count'}
    for($i=2;$i -le 9;$i++){
      $sheet=$book.Worksheets.Item($i)
      if($sheet.ChartObjects().Count -ne 1){throw "G0$i chart missing"}
      $chart=$sheet.ChartObjects(1).Chart
      $one=$chart.SeriesCollection(1)
      $values=@($one.Values) -join ','
      "G0$i $($chart.ChartTitle.Text) $($one.ChartType) $values $($one.Formula)"
      if($values -ne $expected[$i-2]){throw "G0$i values mismatch"}
      if($i -eq 2 -and !$chart.Axes(1).ReversePlotOrder){throw 'Ranking order reversed'}
      if($i -eq 3 -and $chart.ChartTitle.Text -notmatch '缺2月'){throw 'No missing-month notice'}
      if($i -eq 7 -and (@($one.XValues) -join ',') -ne '10,30,20'){throw 'Scatter X mismatch'}
      if($i -ge 8){
        $two=$chart.SeriesCollection(2)
        $values=@($two.Values) -join ','
        "Second $($two.ChartType) group $($two.AxisGroup) $values"
        if($i -eq 8 -and $values -ne '85,75,80'){throw 'Radar mismatch'}
        if($i -eq 9 -and ($values -ne '0.8,0.5' -or $two.AxisGroup -ne 2)){throw 'Combination mismatch'}
      }
    }
    'PASS G02-G09 native chart series'
  }
}finally{
  try{if($book){$book.Close($false)}}finally{
    if($excel){$excel.Quit()}
    foreach($item in @($two,$one,$chart,$sheet,$book,$excel)){
      if($item){[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($item)}
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
  }
}
if((Get-FileHash -LiteralPath $file.FullName).Hash -ne $hash){throw 'File changed'}
'PASS SHA256 unchanged'
