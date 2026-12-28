@echo off
setlocal DisableDelayedExpansion
set "ZX_WORD_EVIDENCE=1"
set "installer=%~dp0dist\dce-super-harness\DCE SUPER HARNESS.exe"
if not exist "%installer%" (
  echo Windows installer is missing.
  echo "%installer%"
  pause
  exit /b 1
)

rem A linked checkout can live outside the workspace that owns the development server.
set "server_root=%~dp0..\zhixun-server"
if not exist "%server_root%\." if exist "%~dp0.git" if not exist "%~dp0.git\HEAD" (
  for /f "delims=" %%G in ('git -C "%~dp0." rev-parse "--path-format=absolute" --git-common-dir 2^>nul') do (
    for %%I in ("%%G\..\..\zhixun-server") do set "server_root=%%~fI"
  )
)
if not defined ZX_CODE_WORKBENCH_REPO if exist "%server_root%\src\server.ts" for %%I in ("%server_root%") do set "ZX_CODE_WORKBENCH_REPO=%%~fI"

rem The development database pair stays beside the shared plugin source.
rem Prefer the complete 1.0.44 monthly simulation only for automatic local resolution.
if not defined ZHIXUN_HR_DATA_DIR if not defined ZHIXUN_HR_PYTHON for %%I in ("%server_root%\..\zhixun-plugin\plugins\zx-hr-profile\data") do (
  if exist "%%~fI\monthly\engine\hr-data.duckdb" if exist "%%~fI\monthly\engine\hr-profile.duckdb" if exist "%%~fI\python\Scripts\python.exe" (
    set "ZHIXUN_HR_PREVIEW_FALLBACK=1"
    set "ZHIXUN_HR_DATA_DIR=%%~fI\monthly"
    set "ZHIXUN_HR_PYTHON=%%~fI\python\Scripts\python.exe"
  )
)
if not defined ZHIXUN_HR_DATA_DIR if not defined ZHIXUN_HR_PYTHON set "ZHIXUN_HR_PREVIEW_FALLBACK=1"
if not defined ZHIXUN_HR_DATA_DIR for %%I in ("%server_root%\..\zhixun-plugin\plugins\zx-hr-profile\data") do (
  if exist "%%~fI\engine\hr-data.duckdb" if exist "%%~fI\engine\hr-profile.duckdb" set "ZHIXUN_HR_DATA_DIR=%%~fI"
)
if defined ZHIXUN_HR_DATA_DIR if not defined ZHIXUN_HR_PYTHON (
  if exist "%ZHIXUN_HR_DATA_DIR%\python\Scripts\python.exe" set "ZHIXUN_HR_PYTHON=%ZHIXUN_HR_DATA_DIR%\python\Scripts\python.exe"
)
if defined ZHIXUN_HR_DATA_DIR if not defined ZHIXUN_HR_PYTHON (
  for /f "delims=" %%P in ('where.exe python.exe 2^>nul') do (
    if not defined ZHIXUN_HR_PYTHON set "ZHIXUN_HR_PYTHON=%%~fP"
  )
)

rem Use the sibling development market only when no explicit market configuration is set.
if defined ZHIXUN_MARKET_URL goto launch
if defined ZHIXUN_MARKET_TOKEN goto launch
if defined ZHIXUN_MARKET_ORGANIZATION_ID goto launch
if defined ZHIXUN_MARKET_PUBLIC_KEY_FILE goto launch
set "market_public_key=%server_root%\.local\market-dev\development-signing-public-key.pem"
if not exist "%market_public_key%" goto launch
for %%I in ("%market_public_key%") do set "ZHIXUN_MARKET_PUBLIC_KEY_FILE=%%~fI"
set "ZHIXUN_MARKET_URL=http://127.0.0.1:4318"
set "ZHIXUN_MARKET_TOKEN=zhixun-dev-finance-only"
set "ZHIXUN_MARKET_ORGANIZATION_ID=zhixun-test"

:launch
if /I not "%~1"=="--direct" goto menu
call "%~dp0apps\desktop\preview-pilot.cmd" --installer "%installer%"
goto finish

:menu
call "%~dp0apps\desktop\preview-pilot.cmd" --menu --installer "%installer%"

:finish
set "preview_result=%ERRORLEVEL%"
if not "%preview_result%"=="0" pause
exit /b %preview_result%
