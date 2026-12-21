@echo off
setlocal
cd /d "%~dp0..\.." || exit /b 1
set "INSTALLER=%CD%\apps\desktop\.desktop-build\ontology-012\delivery\DCE SUPER HARNESS.exe"
if not exist "%INSTALLER%" (
  echo Missing ontology pilot. See plugin-project\zx-data-workbench\README.md
  pause
  exit /b 1
)
node --import tsx apps/desktop/scripts/preview-pilot.ts --installer "%INSTALLER%"
if errorlevel 1 pause
