@echo off
rem Abre Voces en Accion en Chrome o Edge (el microfono funciona al abrir el archivo local)
start "" chrome "%~dp0index.html" 2>nul || start "" msedge "%~dp0index.html" 2>nul || start "" "%~dp0index.html"
