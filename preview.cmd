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

if not defined ZX_CODE_WORKBENCH_REPO if exist "%~dp0..\zhixun-server\src\server.ts" for %%I in ("%~dp0..\zhixun-server") do set "ZX_CODE_WORKBENCH_REPO=%%~fI"

rem Use the sibling development market only when no explicit market configuration is set.
if defined ZHIXUN_MARKET_URL goto launch
if defined ZHIXUN_MARKET_TOKEN goto launch
if defined ZHIXUN_MARKET_ORGANIZATION_ID goto launch
if defined ZHIXUN_MARKET_PUBLIC_KEY_FILE goto launch
set "market_public_key=%~dp0..\zhixun-server\.local\market-dev\development-signing-public-key.pem"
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
