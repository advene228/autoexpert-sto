@echo off
title AutoExpert Server
cd /d "%~dp0backend"
start "" "http://localhost:3000"
node src/server.js
pause
