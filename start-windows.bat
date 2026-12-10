@echo off
REM Starts PalDuo on http://localhost:8080 and opens it in your browser.
cd /d "%~dp0public"
start "" http://localhost:8080
echo PalDuo is running at http://localhost:8080  (close this window to stop)
where py >nul 2>nul && (py -m http.server 8080 & goto :eof)
where python >nul 2>nul && (python -m http.server 8080 & goto :eof)
npx --yes serve -l 8080 .
