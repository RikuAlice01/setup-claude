@echo off
REM cascade.bat - Windows wrapper: runs tools\cascade.sh with Git for Windows bash.
REM Usage:   tools\cascade.bat "feat: short message"
REM Dry run: set "DRY_RUN=1"   then   tools\cascade.bat "msg"   (prints commands only)
REM          then "set DRY_RUN=" to go back to real runs.
REM This file MUST stay CRLF - cmd.exe misreads LF-only batch files.
setlocal
set "GITBASH=%ProgramFiles%\Git\bin\bash.exe"
if not exist "%GITBASH%" (
    echo ERROR: Git for Windows bash not found at "%GITBASH%"
    exit /b 1
)
"%GITBASH%" "%~dp0cascade.sh" %*
exit /b %ERRORLEVEL%
