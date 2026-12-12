@echo off
setlocal
pushd "%~dp0......" || exit /b 1
set "candidate=%CD%distzx-code-workbench-candidate-011"
set "installer=%candidate%DCE SUPER HARNESS.exe"
if not exist "%installer%" (
  echo The isolated code workbench installer is missing.
  popd
  exit /b 1
)
for %%I in ("%CD%..zhixun-server") do set "ZX_CODE_WORKBENCH_REPO=%%~fI"
if not exist "%ZX_CODE_WORKBENCH_REPO%srcserver.ts" (
  echo The Zhixun server source directory is missing.
  popd
  exit /b 1
)
set "preview_profile=%candidate%dce-preview-acceptance-workbench"
if not exist "%preview_profile%." mkdir "%preview_profile%"
if not exist "%preview_profile%." (
  popd
  exit /b 1
)
node --import tsx apps/desktop/scripts/preview-pilot.ts --installer "%installer%" --preview-root "%preview_profile%"
set "preview_status=%ERRORLEVEL%"
popd
exit /b %preview_status%
