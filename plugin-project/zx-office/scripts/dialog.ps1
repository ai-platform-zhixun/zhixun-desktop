param([Parameter(Mandatory)][string]$Path, [int]$OwnerPid = 0)
$ErrorActionPreference='Stop'
$lab = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\.evidence')).Path
$target = [IO.Path]::GetFullPath($Path)
if ([IO.Path]::GetDirectoryName($target) -ne $lab -or [IO.Path]::GetExtension($target) -notin @('.docx','.xlsx','.pptx')) {
  throw 'Only synthetic Word, Excel and PPT samples under .evidence are supported'
}
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$version = (Get-Content -LiteralPath (Join-Path $PSScriptRoot '../package.json') -Raw | ConvertFrom-Json).version
$pluginRoot = Join-Path $PSScriptRoot '..'
if (!$OwnerPid -and $env:ZX_OFFICE_TEST_PLUGIN_ROOT) {
  $pluginRoot = (Resolve-Path -LiteralPath $env:ZX_OFFICE_TEST_PLUGIN_ROOT).Path
  $manifest = Get-Content -LiteralPath (Join-Path $pluginRoot 'package.json') -Raw | ConvertFrom-Json
  if ($manifest.name -ne 'zx-office' -or $manifest.version -ne $version) { throw 'Unexpected editor version' }
}
$runtime = (Resolve-Path -LiteralPath (Join-Path $pluginRoot "runtime\native-brand-$version\shell")).Path
$processes = @(Get-CimInstance Win32_Process -Filter "Name='electron.exe'" | Where-Object {
  (!$OwnerPid -or $_.ParentProcessId -eq $OwnerPid) -and
    $_.CommandLine -and $_.CommandLine.Contains($runtime) -and $_.CommandLine.Contains('--web-only') -and !$_.CommandLine.Contains('--type=')
})
if($processes.Count -ne 1){throw 'Expected exactly one zx-office editor process'}
$condition = [System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ProcessIdProperty,[int]$processes[0].ProcessId)
$scope = [System.Windows.Automation.TreeScope]
$root = [System.Windows.Automation.AutomationElement]::RootElement
for ($i=0;$i -lt 32;$i++) {
  $dlg = @($root.FindAll($scope::Children,$condition) | Where-Object { $_.Current.ClassName -eq '#32770' -and $_.Current.IsEnabled })
  if($dlg.Count -eq 1 -and !$dlg[0].Current.IsOffscreen -and $dlg[0].Current.Name) {break}
  Start-Sleep -Milliseconds 250
}
if($dlg.Count -ne 1 -or $dlg[0].Current.IsOffscreen -or !$dlg[0].Current.Name){throw 'No unique visible native dialog'}
Start-Sleep -Milliseconds 1500
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class OfficeDialog {
 [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr parent,int id);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string title);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h,int msg, IntPtr wp,string text);
 [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h,int msg,IntPtr wp,IntPtr lp);
}
"@
$hwnd=[IntPtr]$dlg[0].Current.NativeWindowHandle
$box=[OfficeDialog]::GetDlgItem($hwnd,1148)
$ok=[OfficeDialog]::GetDlgItem($hwnd,1)
if ($box -eq [IntPtr]::Zero -and $ok -ne [IntPtr]::Zero) {
  $field=$dlg[0].FindFirst($scope::Descendants,[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::AutomationIdProperty,'1001'))
  if ($null -ne $field -and $field.Current.ClassName -eq 'Edit') {
    $handle = [IntPtr]$field.Current.NativeWindowHandle
    if ($handle -eq [IntPtr]::Zero -or -not [OfficeDialog]::SendMessage($handle,12,[IntPtr]::Zero,$target).ToInt64()) {throw 'No filename handle'}
    Start-Sleep -Milliseconds 300
    if (-not [OfficeDialog]::PostMessage($hwnd,273,[IntPtr]1,$ok)) {throw 'Save selection rejected'}
    Write-Output 'Native save selection submitted'
    exit 0
  }
}
if ($box -eq [IntPtr]::Zero -or $ok -eq [IntPtr]::Zero) {
  Write-Output $dlg[0].Current.Name
  $dlg[0].FindAll($scope::Descendants,[System.Windows.Automation.Condition]::TrueCondition) | Where-Object {$_.Current.ClassName -in 'Edit','Button','ComboBox','ComboBoxEx32'} | ForEach-Object { $_.Current.ClassName+' '+$_.Current.AutomationId }
  throw "Unexpected file dialog ($box / $ok)"
}
$edit=[OfficeDialog]::FindWindowEx($box,[IntPtr]::Zero,'Edit',$null)
if ($edit -eq [IntPtr]::Zero) { $edit=$box }
if (-not [OfficeDialog]::SendMessage($edit,12,[IntPtr]::Zero,$target).ToInt64()) {throw 'Name rejected'}
Start-Sleep -Milliseconds 300
if (-not [OfficeDialog]::PostMessage($hwnd,273,[IntPtr]1,$ok)) {throw 'Selection failed'}
Write-Output 'Native file selection submitted'
