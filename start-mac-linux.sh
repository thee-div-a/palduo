#!/bin/sh
# Starts PalDuo on http://localhost:8080 and opens it in your browser.
cd "$(dirname "$0")/public" || exit 1
URL="http://localhost:8080"
( sleep 1; (command -v open >/dev/null && open "$URL") || (command -v xdg-open >/dev/null && xdg-open "$URL") ) &
echo "PalDuo is running at $URL  (press Ctrl+C to stop)"
if command -v python3 >/dev/null; then python3 -m http.server 8080; else npx --yes serve -l 8080 .; fi
