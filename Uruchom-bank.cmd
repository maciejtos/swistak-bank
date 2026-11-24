@echo off
cd /d "%~dp0"
where node >nul 2>nul
if not errorlevel 1 (
 node tools/launch-bank.cjs
) else if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" (
 "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" tools/launch-bank.cjs
) else (
 echo Zainstaluj Node.js 24 LTS lub nowszy: https://nodejs.org/
)
if errorlevel 1 pause
