@echo off
rem EzWriting4Dr launcher for Windows. Double-click to build and open http://127.0.0.1:8788
rem To stop: press Ctrl+C in this window, or close it.
cd /d "%~dp0.."
rem Already running (another launcher window is open)? Then just open the browser.
curl -s -o NUL --max-time 2 http://127.0.0.1:8788/ >NUL 2>&1
if not errorlevel 1 (
  echo [EzWriting4Dr] Already running. Opening the browser...
  start "" http://127.0.0.1:8788
  goto :eof
)
if not exist node_modules (
  echo [EzWriting4Dr] First run: installing packages...
  call npm install || goto :fail
)
echo [EzWriting4Dr] Building...
call npm run build || goto :fail
echo [EzWriting4Dr] Opening http://127.0.0.1:8788  (Ctrl+C to stop)
call npm start -- --strictPort --open
goto :eof
:fail
echo [EzWriting4Dr] Failed. Read the error message above.
pause
