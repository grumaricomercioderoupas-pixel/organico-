@echo off
setlocal
cd /d "%~dp0" || goto falha
if /i "%~1"=="instagram" goto instagram
if /i "%~1"=="tiktok" goto tiktok
choice /c IT /m "I para Instagram ou T para TikTok"
if errorlevel 255 goto falha
if errorlevel 2 goto tiktok

:instagram
set "SOCIAL_REDE=instagram"
goto iniciar

:tiktok
set "SOCIAL_REDE=tiktok"

:iniciar
if not exist "%~dp0runtime\node.exe" goto desenvolvimento
if not exist "%~dp0electron\electron.exe" goto incompleto
"%~dp0runtime\node.exe" "%~dp0desktop.mjs" "%SOCIAL_REDE%"
if errorlevel 1 goto falha
exit /b 0

:desenvolvimento
where node >nul 2>&1
if errorlevel 1 goto incompleto
node "%~dp0desktop.mjs" "%SOCIAL_REDE%"
if errorlevel 1 goto falha
exit /b 0

:incompleto
echo Extraia todos os arquivos do ZIP de Windows antes de abrir.
pause
exit /b 1

:falha
echo O painel nao abriu. Confira a mensagem acima.
pause
exit /b 1
