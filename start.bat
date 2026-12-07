@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js ist nicht installiert oder nicht im Pfad.
  echo Bitte die LTS-Version von https://nodejs.org installieren und start.bat danach erneut starten.
  start "" https://nodejs.org
  pause
  exit /b 1
)
if not exist dist\index.html (
  echo Der Ordner dist fehlt. Bitte das komplette ZIP entpacken, nicht nur einzelne Dateien.
  pause
  exit /b 1
)
node scripts\serve.mjs --open
echo.
echo Der Schach-Coach wurde beendet.
pause
