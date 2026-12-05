@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Instale o Node.js 22 ou superior e abra este arquivo novamente.
  pause
  exit /b 1
)
choice /c IT /m "I para Instagram ou T para TikTok"
if errorlevel 255 goto falha
if errorlevel 2 (
  set "SOCIAL_REDE=tiktok"
) else (
  set "SOCIAL_REDE=instagram"
)
if not exist "node_modules\playwright\package.json" (
  call npm install --no-audit --no-fund
  if errorlevel 1 goto falha
)
call npx --no-install playwright install chromium
if errorlevel 1 goto falha
node painel.mjs "%SOCIAL_REDE%"
if errorlevel 1 goto falha
exit /b 0

:falha
echo Nao foi possivel abrir o painel. Confira a mensagem acima.
pause
exit /b 1
