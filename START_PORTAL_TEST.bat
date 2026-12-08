@echo off
cd /d "%~dp0"
title Gierki - lokalny serwer testowy
start "Gierki - lokalny serwer" /D "%~dp0" cmd /k python -m http.server 8000 --bind 127.0.0.1
timeout /t 1 /nobreak >nul
start "" "http://127.0.0.1:8000/index.html"
