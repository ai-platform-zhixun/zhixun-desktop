@echo off
setlocal DisableDelayedExpansion
set "installer=%~dp0dist\dce-super-harness\DCE SUPER HARNESS.exe"
if not exist "%installer%" (
  echo Windows installer is missing.
  echo "%installer%"
  pause
  exit /b 1
)

call "%~dp0apps\desktop\preview-pilot.cmd" --menu --installer "%installer%"
set "preview_result=%ERRORLEVEL%"
if not "%preview_result%"=="0" pause
exit /b %preview_result%
