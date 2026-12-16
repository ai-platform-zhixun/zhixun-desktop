param([Parameter(Mandatory)][string]$Sample, [switch]$CompleteDeck)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath "$PSScriptRoot\..\.evidence").Path
if($Sample -notmatch '^slides-[0-9]+\.pptx$'){throw 'Only synthetic PPTX samples are supported'}
$file=Get-Item -LiteralPath (Join-Path $root $Sample)
if($file.LinkType -or $file.DirectoryName -ne $root){throw 'Unexpected path'}
if(Get-Process POWERPNT -ErrorAction SilentlyContinue){throw 'A separate PowerPoint session is open'}
$hash=(Get-FileHash -LiteralPath $file.FullName).Hash
$app=$deck=$slide=$shape=$range=$null
try {
  $app=New-Object -ComObject PowerPoint.Application
  $app.AutomationSecurity=3
  $deck=$app.Presentations.Open($file.FullName,-1,0,0)
  if($CompleteDeck){
    if($deck.Slides.Count -ne 4){throw 'Expected exactly four slides'}
    for($page=1;$page -le $deck.Slides.Count;$page++){
      $slide=$deck.Slides.Item($page)
      $slide.Export((Join-Path $root "$Sample-page-$page.png"),'PNG',800,450)
      $edited=$false
      for($i=1;$i -le $slide.Shapes.Count;$i++){
        $shape=$slide.Shapes.Item($i)
        if($shape.HasTextFrame -ne -1 -or $shape.TextFrame.HasText -ne -1){continue}
        $range=$shape.TextFrame.TextRange
        if(!$range.Text.Trim()){continue}
        $range.Text="可编辑测试 $page"
        if($shape.TextFrame.TextRange.Text -ne "可编辑测试 $page"){throw 'Text edit failed'}
        $edited=$true
        break
      }
      if(!$edited){throw "No editable text on slide $page"}
      Write-Output "PASS editable text on slide $page"
    }
  }else{
  if($deck.Slides.Count -ne 3){throw 'Expected exactly three slides'}
  $slide=$deck.Slides.Item(3)
  $text=@()
  $edited=$false
  for($i=1;$i -le $slide.Shapes.Count;$i++){
    $shape=$slide.Shapes.Item($i)
    if($shape.HasTextFrame -eq -1 -and $shape.TextFrame.HasText -eq -1){
      $range=$shape.TextFrame.TextRange
      $text+=$range.Text
      if($range.Text.Contains('交付复盘')){
        $range.Text='复盘标题编辑测试'
        $edited=$true
        if($shape.TextFrame.TextRange.Text -ne '复盘标题编辑测试'){throw 'Text edit failed'}
      }
    }
  }
  if(!$edited){throw 'No editable title found'}
  if(($text -join '') -notmatch '交付复盘' -or ($text -join '') -notmatch '试运行'){throw 'Slide text missing'}
  Write-Output "PASS PowerPoint opened 3 slides, editable third slide ($($text.Count) text shapes)"
  }
} finally {
  if($deck){$deck.Saved=-1;$deck.Close()}
  if($app -and $app.Presentations.Count -eq 0){$app.Quit()}
  foreach($value in @($range,$shape,$slide,$deck,$app)){
    if($value -and [Runtime.InteropServices.Marshal]::IsComObject($value)){
      [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($value)
    }
  }
}
if((Get-FileHash -LiteralPath $file.FullName).Hash -ne $hash){throw 'Sample changed'}
Write-Output "PASS original SHA256 unchanged $hash"
