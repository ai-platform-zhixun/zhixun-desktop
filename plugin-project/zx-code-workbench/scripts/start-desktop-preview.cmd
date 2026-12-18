@echo off
setlocal
node "%~dp0package-desktop.mjs" --preview
exit /b %ERRORLEVEL%
