@echo off
echo.
echo ========================================
echo   🤖 Starting AionMind AI Server
echo ========================================
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js is not installed or not in PATH
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

echo ✅ Node.js found
echo.

REM Check if dependencies are installed
if not exist "node_modules" (
    echo 📦 Installing dependencies...
    call npm install
    echo.
)

REM Start the server
echo 🚀 Starting AionMind server on port 3000...
echo.
echo 📡 Gemini API will be used for AI responses
echo 💬 Chat widget will be available on all dashboards
echo.
echo Press Ctrl+C to stop the server
echo.

node backend/server.js

pause
