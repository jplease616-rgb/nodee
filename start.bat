@echo off
REM start.bat - Windows launcher for the project
REM Usage:
REM   start.bat                -> uses BUILD_SERVER_API_KEY from environment if set
REM   start.bat your_key_here  -> passes the key to start.ps1

SETLOCAL
SET ROOT_DIR=%~dp0
REM remove trailing backslash
IF "%ROOT_DIR:~-1%"=="\" SET ROOT_DIR=%ROOT_DIR:~0,-1%

IF "%1"=="" (
  powershell -NoExit -ExecutionPolicy Bypass -File "%ROOT_DIR%\start.ps1"
) ELSE (
  powershell -NoExit -ExecutionPolicy Bypass -File "%ROOT_DIR%\start.ps1" -BuildApiKey "%~1"
)

ENDLOCAL
