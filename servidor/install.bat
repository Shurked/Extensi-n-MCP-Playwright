@echo off
echo ================================================
echo   Instalador Navegador por Voz MCP
echo ================================================
echo.

echo [1/3] Instalando dependencias de Node.js...
call npm install

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ERROR: No se pudieron instalar las dependencias
    echo Verifica que Node.js este instalado: node --version
    pause
    exit /b 1
)

echo.
echo [2/3] Descargando navegadores de Playwright...
call npx playwright install chromium

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ERROR: No se pudieron descargar los navegadores
    pause
    exit /b 1
)

echo.
echo [3/3] Verificando instalacion...
echo.

echo ================================================
echo   INSTALACION COMPLETA
echo ================================================
echo.
echo Para iniciar el servidor ejecuta:
echo    npm start
echo.
echo o simplemente abre: start.bat
echo.
pause
