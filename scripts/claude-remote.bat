@echo off
REM claude-remote.bat — launch a Claude Code session with remote-control
REM   mirroring active, so it shows up in the phone Claude app.
REM
REM Usage:
REM   claude-remote                          run in current dir, label = dir name
REM   claude-remote "C:\path\to\repo"        cd there, label = folder name
REM   claude-remote "C:\path\to\repo" "Foo"  cd there, label = "Foo"

setlocal DisableDelayedExpansion

set "REPO=%~1"
if not defined REPO set "REPO=%CD%"

set "NAME=%~2"
if not defined NAME for %%A in ("%REPO%") do set "NAME=%%~nxA"

if not exist "%REPO%\" (
    setlocal EnableDelayedExpansion
    echo [claude-remote] Path not found: !REPO!
    endlocal
    exit /b 1
)

setlocal EnableDelayedExpansion
echo [claude-remote] Repo:  !REPO!
echo [claude-remote] Label: !NAME!
echo [claude-remote] Launching Claude Code with --remote-control...
echo.
endlocal

cd /d "%REPO%" || exit /b 1
claude --remote-control "%NAME%"
exit /b %ERRORLEVEL%
