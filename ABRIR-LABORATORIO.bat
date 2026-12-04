@echo off
title Laboratorio SK
rem Abre o laboratorio no navegador, sem instalar (sem terminal e sem ponte das IAs: para isso use o .exe).
set "PAG=%~dp0app\index.html"
if not exist "%PAG%" (echo Descompacte o zip inteiro. & pause & exit /b)
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%EDGE%" (start "" "%EDGE%" --app="file:///%PAG:\=/%" & exit /b)
start "" "%PAG%"
