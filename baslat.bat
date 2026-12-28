@echo off
chcp 65001 >nul
title Giveaway Discord Bot
color 0B
cd /d "%~dp0"

:start
cls
echo.
echo   Giveaway Discord Bot baslatiliyor...
echo.

if not exist ".env" (
    echo   [HATA] .env dosyasi bulunamadi!
    echo   Lutfen .env.example dosyasini .env olarak kopyalayip doldurun.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo   [KURULUM] Bagimliliklar kuruluyor...
    call npm install
    if errorlevel 1 (
        echo.
        echo   [HATA] npm install basarisiz oldu!
        pause
        exit /b 1
    )
    echo.
)

echo   [DERLEME] TypeScript derleniyor...
call npm run build >nul 2>&1
if errorlevel 1 (
    echo   [HATA] Derleme hatasi! Detaylar:
    echo.
    call npm run build
    echo.
    pause
    exit /b 1
)

cls
node dist/index.js

echo.
echo   ----------------------------------------------
echo   [BILGI] Bot kapandi. 5 saniye icinde yeniden baslatilacak...
echo   [BILGI] Durdurmak icin CTRL+C tuslayin veya pencereyi kapatin.
echo.
timeout /t 5 /nobreak >nul
goto start
