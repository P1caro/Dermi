@echo off
REM Dermi - double-click untuk menjalankan web dan membukanya di browser.
cd /d "%~dp0"

if not exist "venv\Scripts\python.exe" (
    echo Folder venv belum ada. Jalankan langkah instalasi pertama dulu, lihat README.md.
    pause
    exit /b 1
)

echo Menjalankan Dermi... browser akan terbuka dalam beberapa detik.
echo Tutup jendela ini atau tekan Ctrl+C untuk mematikan server.
start "" cmd /c "timeout /t 6 >nul & start http://127.0.0.1:5000"
"venv\Scripts\python.exe" app.py
pause
