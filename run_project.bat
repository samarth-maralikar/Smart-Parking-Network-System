@echo off
echo ==========================================
echo   Smart Parking System - Starter Script
echo ==========================================
echo.

:: 1. Start the Node.js Server in a new window
echo [1/2] Starting Backend Server...
start "Smart Parking Server" cmd /c "node server.js"

:: 2. Start the Python Bridge in a new window
echo [2/2] Starting Python Bridge...
echo Note: Make sure your Arduino is connected to the correct COM port in bridge.py
start "Smart Parking Bridge" cmd /c "python bridge.py"

echo.
echo ==========================================
echo Project is launching!
echo.
echo - Dashboard: http://localhost:3000
echo - Check the separate terminal windows for logs.
echo ==========================================
pause
