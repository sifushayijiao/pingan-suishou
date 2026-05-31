@echo off
title 陈平安 · 随行
echo 🗡️ 正在启动陈平安随行服务...

cd /d "%USERPROFILE%\.openclaw\workspace\custom-ui"

:: Check if port 8899 is already in use
netstat -ano | findstr :8899 >nul 2>&1
if not errorlevel 1 (
    echo ✅ 服务已在运行：http://127.0.0.1:8899
) else (
    echo 📡 启动 Node 服务...
    start /B node server.js
    timeout /t 2 /nobreak >nul
)

:: Open browser
start http://127.0.0.1:8899/

echo.
echo 🗡️ 陈平安 · 随行
echo.
echo 页面已打开，快去看看吧！
echo.
echo 按任意键关闭此窗口（服务仍在后台运行）
pause >nul
