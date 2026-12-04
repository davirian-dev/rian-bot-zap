@echo off
cd /d "C:\Projetos\rian-bot-zap"
if not exist "assets\temp" mkdir "assets\temp"

:loop
echo [%date% %time%] Iniciando Rian Bot Zap... >> "assets\temp\bot-autostart.log"
node src/index.js >> "assets\temp\bot-autostart.log" 2>&1
echo [%date% %time%] Bot encerrado. Reiniciando em 5 segundos... >> "assets\temp\bot-autostart.log"
timeout /t 5 /nobreak >nul
goto loop
