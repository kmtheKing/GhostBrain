@echo off
title GhostBrain Core Engine v0.0.1
cd /d "%~dp0"

echo ====================================================================
echo               GHOSTBRAIN CORE ENGINE (v0.0.1)                      
echo     Local-First Second Brain - Vector + FTS5 Hybrid Search         
echo ====================================================================
echo.

echo [Pre-Flight] Resetting any existing Electron background instances...
taskkill /F /IM electron.exe /T >nul 2>&1

rem Ensure Electron runs in full Electron GUI mode, NOT Node mode
set "ELECTRON_RUN_AS_NODE="

if "%RELAY_URL%"=="" set RELAY_URL=wss://ghostbrain-relay.kamalmoayed.workers.dev
if "%RELAY_SESSION_ID%"=="" set RELAY_SESSION_ID=default-vault-session

rem Route Vulkan explicitly to NVIDIA GeForce RTX 3050 GPU (hiding Intel UHD 128MB)
if "%VK_ICD_FILENAMES%"=="" (
    for /d %%D in ("C:\Windows\System32\DriverStore\FileRepository\nv*") do (
        if exist "%%D\nv-vk64.json" (
            set "VK_ICD_FILENAMES=%%D\nv-vk64.json"
            set "VK_DRIVER_FILES=%%D\nv-vk64.json"
        )
    )
)

if not exist "apps\desktop\out\main\index.js" (
    echo [Setup] Building packages and desktop bundle...
    call pnpm build
    if %errorlevel% neq 0 (
        echo [Error] Build failed. Please check error output above.
        pause
        exit /b 1
    )
)

echo [Launch] Starting GhostBrain Desktop Window...
set "ELECTRON_BIN=%~dp0node_modules\.pnpm\electron@35.7.5\node_modules\electron\dist\electron.exe"
if not exist "%ELECTRON_BIN%" (
    if exist "%~dp0apps\desktop\node_modules\electron\dist\electron.exe" (
        set "ELECTRON_BIN=%~dp0apps\desktop\node_modules\electron\dist\electron.exe"
    )
)

if exist "%ELECTRON_BIN%" (
    cd /d "%~dp0apps\desktop"
    "%ELECTRON_BIN%" .
) else (
    cd /d "%~dp0apps\desktop"
    call npx electron .
)

if %errorlevel% neq 0 (
    echo.
    echo [Notice] Electron exited with code %errorlevel%.
    pause
)
