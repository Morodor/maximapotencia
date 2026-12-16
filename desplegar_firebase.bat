@echo off
title Desplegar Maxima Potencia - Firebase Rules y Hosting
cls
cd /d "%~dp0"
echo ==============================================================
echo       COMPILANDO Y PUBLICANDO EN MAXIMAPOTENCIA.WEB.APP
echo ==============================================================
echo.
call npm run build
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Fallo la compilacion web (npm run build).
    pause
    exit /b %errorlevel%
)
echo.
echo Publicando Firestore Rules y Firebase Hosting...
set NODE_TLS_REJECT_UNAUTHORIZED=0
call npx firebase deploy --only firestore:rules,hosting
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Fallo el despliegue en Firebase.
    echo Si la sesion expiro, ejecuta primero reautenticar_firebase.bat.
    pause
    exit /b %errorlevel%
)
echo.
echo ==============================================================
echo Despliegue completado con exito en maximapotencia.web.app
echo ==============================================================
pause
