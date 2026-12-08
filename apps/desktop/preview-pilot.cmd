@echo off
setlocal
pushd "%~dp0..\.." || exit /b 1
if /I "%CD:~0,2%"=="C:" (
  echo Zhixun preview requires a checkout on a drive other than C:.
  popd
  exit /b 1
)
set "preview_temp=%CD%\apps\desktop\.desktop-build\preview-tmp"
if not exist "%preview_temp%\." mkdir "%preview_temp%"
if not exist "%preview_temp%\." (
  popd
  exit /b 1
)
set "TEMP=%preview_temp%"
set "TMP=%preview_temp%"
set "TMPDIR=%preview_temp%"
if "%~1"=="" (
  node --import tsx apps/desktop/scripts/preview-pilot.ts --menu
) else (
  node --import tsx apps/desktop/scripts/preview-pilot.ts %*
)
set "preview_result=%ERRORLEVEL%"
if not "%preview_result%"=="0" if "%~1"=="" pause
popd
exit /b %preview_result%
