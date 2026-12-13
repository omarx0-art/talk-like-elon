@echo off
setlocal enabledelayedexpansion
title Talk Like Elon - Codespaces demo

set "REPO=omarx0-art/talk-like-elon"
set "UI_PORT=3000"
set "API_PORT=8000"
set "CS="

echo ============================================================
echo   Talk Like Elon - one click Codespaces demo
echo ============================================================
echo.

where gh >nul 2>nul
if errorlevel 1 (
  echo [X] GitHub CLI ^(gh^) is not installed.
  echo     Install it from https://cli.github.com then run: gh auth login
  pause
  exit /b 1
)

gh auth status >nul 2>&1
if errorlevel 1 (
  echo [X] GitHub CLI is not logged in. Run: gh auth login
  pause
  exit /b 1
)

echo [1/5] Looking for an existing codespace...
for /f "delims=" %%i in ('gh codespace list -R %REPO% --json name -q ".[0].name" 2^>nul') do set "CS=%%i"

if "!CS!"=="" (
  echo        No codespace yet - creating one ^(2 cores, 8 GB^)...
  for /f "delims=" %%i in ('gh codespace create -R %REPO% -b main -m basicLinux32gb --idle-timeout 60m 2^>nul') do set "CS=%%i"
  if "!CS!"=="" (
    echo [X] Could not create a codespace.
    echo     Try manually: gh codespace create -R %REPO%
    pause
    exit /b 1
  )
) else (
  echo        Found: !CS!
)

echo [2/5] Waking the codespace up...
set /a tries=0
:waitloop
set /a tries+=1
set "ST="
for /f "delims=" %%s in ('gh codespace list -R %REPO% --json state -q ".[0].state" 2^>nul') do set "ST=%%s"
if /i "!ST!"=="Available" goto awake
if !tries! GEQ 40 goto startfail
if /i "!ST!"=="Shutdown" (
  echo        Starting it...
  gh codespace start -c !CS! >nul 2>&1
)
timeout /t 10 >nul
goto waitloop

:startfail
echo [X] The codespace did not become available.
echo     Open it once from https://github.com/codespaces and try again.
pause
exit /b 1

:awake
echo        Ready: !CS!

echo [3/5] Starting the FastAPI service inside the codespace...
gh codespace ssh -c !CS! -- "cd /workspaces/talk-like-elon && bash scripts/start_api.sh"
if errorlevel 1 (
  echo [X] The API did not start. Last log lines:
  gh codespace ssh -c !CS! -- "tail -30 /tmp/uvicorn.log"
  pause
  exit /b 1
)

echo [4/5] Making port %API_PORT% public...
gh codespace ports visibility %API_PORT%:public -c !CS! >nul 2>&1
set "API_URL=https://!CS!-%API_PORT%.app.github.dev"

echo [5/5] Opening the API docs and the web interface...
start "" "%API_URL%/docs"
where python >nul 2>nul
if errorlevel 1 (
  start "" "ui\index.html?api=%API_URL%"
) else (
  start "Talk Like Elon UI server" cmd /c "python -m http.server %UI_PORT% --directory ui"
  timeout /t 2 >nul
  start "" "http://localhost:%UI_PORT%/index.html?api=%API_URL%"
)

echo.
echo   API docs : %API_URL%/docs
echo   Health   : %API_URL%/health
echo   UI       : http://localhost:%UI_PORT%/index.html?api=%API_URL%
echo.
echo   Leave this window open while you demo.
echo   Close the "Talk Like Elon UI server" window to stop the interface.
echo   Run stop_codespace.bat afterwards to free your Codespaces quota.
echo.
pause
