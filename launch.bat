@echo off
title Dev Kit - Offline Engineering Playbook
cls
echo.
echo ==========================================
echo   Dev Kit - Offline Engineering Playbook
echo ==========================================
echo.

:: Find the bundled Electron executable
set "APP_DIR=%~dp0"
set "ELECTRON_EXE="

:: Check for bundled Electron in release folder
if exist "%APP_DIR%release\win-unpacked\Dev Kit.exe" (
  set "ELECTRON_EXE=%APP_DIR%release\win-unpacked\Dev Kit.exe"
  echo [Dev Kit] Found bundled Electron app.
) else (
  echo [Dev Kit] Could not find bundled Electron executable.
  echo [Dev Kit] Looking for: %APP_DIR%release\win-unpacked\Dev Kit.exe
  echo [Dev Kit] Run: npm run dist to build, or npm run dev to launch dev mode.
  echo.
  pause
  exit /b 1
)

echo.
echo [Dev Kit] Launching Dev Kit application...
echo.

:: Launch the Electron app
start "" "%ELECTRON_EXE%" "%APP_DIR%dist\index.html"

echo.
echo [Dev Kit] App window should have opened.
echo.
echo [Dev Kit] Press any key to close this terminal...
pause
