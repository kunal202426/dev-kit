@echo off
title Dev Kit - Offline Engineering Playbook
cls
echo.
echo ==========================================
echo   Dev Kit - Offline Engineering Playbook
echo ==========================================
echo.

:: First, try to refresh content from source Markdown
echo [Dev Kit] Refreshing content from source Markdown...
npm run build:content >nul 2>&1
if errorlevel 1 (
  echo [Warning] Content build had issues, but continuing anyway...
)

:: Check if the packaged Electron app exists
set "APP_DIR=%~dp0"
set "ELECTRON_EXE="

if exist "%APP_DIR%release\win-unpacked\Dev Kit.exe" (
  set "ELECTRON_EXE=%APP_DIR%release\win-unpacked\Dev Kit.exe"
  echo [Dev Kit] Using packaged Electron app.
) else (
  echo [Dev Kit] Packaged app not found.
  echo [Dev Kit] Running in dev mode (requires Vite dev server)...
  echo.
  echo [Dev Kit] This will start Vite dev server + Electron.
  echo [Dev Kit] Make sure port 5173 is available.
  echo.
  :: Run dev mode
  npm run dev
  exit /b %ERRORLEVEL%
)

echo.
echo [Dev Kit] Launching Dev Kit application...
echo.

:: Launch the packaged Electron app
start "" "%ELECTRON_EXE%" "%APP_DIR%dist\index.html"

echo.
echo [Dev Kit] App window should have opened.
echo.
echo [Dev Kit] This terminal will close in 5 seconds...
timeout /t 5 >nul
echo.
