@echo off
rem penfree launcher for Windows. Double-click to build and open http://127.0.0.1:8788
rem To stop: press Ctrl+C in this window, or close it.
cd /d "%~dp0.."
if not exist node_modules (
  echo [penfree] First run: installing packages...
  call npm install || goto :fail
)
echo [penfree] Building...
call npm run build || goto :fail
echo [penfree] Opening http://127.0.0.1:8788  (Ctrl+C to stop)
call npm start -- --strictPort --open
goto :eof
:fail
echo [penfree] Failed. Read the error message above.
pause
