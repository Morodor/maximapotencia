@echo off
title Autenticacion de Firebase - Maxima Potencia
cls
cd /d "%~dp0"
echo ==============================================================
echo       MAXIMA POTENCIA - INICIO DE SESION DE FIREBASE
echo ==============================================================
echo.
echo Se abrira una ventana en tu navegador web para iniciar sesion
echo con tu cuenta de Google (bayron.quezada@gmail.com).
echo.
call npx firebase login --reauth
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] No se pudo completar el inicio de sesion en Firebase.
    pause
    exit /b %errorlevel%
)
echo.
echo ==============================================================
echo Si viste "Success! Logged in as...", la autenticacion esta lista.
echo Ya puedes cerrar esta ventana, ejecutar desplegar_firebase.bat
echo o regresar al chat para publicar.
echo ==============================================================
pause
