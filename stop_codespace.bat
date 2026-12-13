@echo off
setlocal enabledelayedexpansion
title Talk Like Elon - stop Codespace

set "REPO=omarx0-art/talk-like-elon"
set "CS="

for /f "delims=" %%i in ('gh codespace list -R %REPO% --json name -q ".[0].name" 2^>nul') do set "CS=%%i"

if "!CS!"=="" (
  echo No codespace found for %REPO%.
  pause
  exit /b 0
)

echo Stopping !CS! ...
gh codespace stop -c !CS!
echo.
echo Done - this codespace is no longer using your free minutes.
pause
