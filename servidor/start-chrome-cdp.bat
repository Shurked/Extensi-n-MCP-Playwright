@echo off
echo ================================================
echo   Iniciando Chrome con CDP (Remote Debugging)
echo ================================================
echo.
echo IMPORTANTE: Este script:
echo 1. Cierra TODAS las instancias de Chrome
echo 2. Abre Chrome con debugging habilitado
echo 3. Permite que Playwright controle TU Chrome
echo.
echo ================================================
echo.

echo [1/2] Cerrando Chrome...
taskkill /F /IM chrome.exe >nul 2>&1
timeout /t 2 /nobreak >nul

echo [2/2] Iniciando Chrome con CDP en puerto 9222...
echo.

:: Intentar encontrar Chrome en ubicaciones comunes
if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
    echo Usando: C:\Program Files\Google\Chrome\Application\chrome.exe
    start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="%TEMP%\chrome-cdp-profile"
    goto :success
)

if exist "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" (
    echo Usando: C:\Program Files (x86)\Google\Chrome\Application\chrome.exe
    start "" "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="%TEMP%\chrome-cdp-profile"
    goto :success
)

:: Si no se encuentra, intentar con comando chrome directamente
echo Intentando iniciar Chrome desde PATH...
start chrome.exe --remote-debugging-port=9222 --user-data-dir="%TEMP%\chrome-cdp-profile"

:success
echo.
echo ================================================
echo   Chrome iniciado con CDP
echo ================================================
echo.
echo Puerto CDP: 9222
echo.
echo AHORA:
echo 1. Chrome se ha abierto con debugging habilitado
echo 2. Ejecuta: npm start (en otra terminal)
echo 3. El servidor se conectara a ESTE Chrome
echo.
echo ⚠️  NO cierres esta ventana de Chrome mientras uses el servidor
echo ================================================
echo.
pause
