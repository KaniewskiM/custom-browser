@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Blad: nie znaleziono Node.js. Zainstaluj Node.js i uruchom ponownie.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo Blad: nie znaleziono npm. Sprawdz instalacje Node.js.
  pause
  exit /b 1
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo Instalowanie zaleznosci...
  call npm ci
  if errorlevel 1 (
    echo Blad instalacji zaleznosci.
    pause
    exit /b 1
  )
)
call npm start
if errorlevel 1 (
  echo Aplikacja zakonczyla sie bledem. Uruchom npm start w terminalu.
  pause
  exit /b 1
)
endlocal
