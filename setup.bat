@echo off
REM Dermi - instalasi ulang otomatis: membuat venv baru dan memasang semua library.
cd /d "%~dp0"
echo ==========================================
echo  Dermi - instalasi library
echo ==========================================

set PY=
if exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" set PY="%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not defined PY where py >nul 2>nul && set PY=py -3.12
if not defined PY where python >nul 2>nul && set PY=python
if not defined PY goto nopython
echo Python yang dipakai: %PY%
%PY% --version

if exist venv echo Menghapus venv lama...
if exist venv rmdir /s /q venv

echo.
echo [1/4] Membuat venv baru...
%PY% -m venv venv
if errorlevel 1 goto fail
call venv\Scripts\activate.bat
python -m pip install --upgrade pip

echo.
echo [2/4] Memasang PyTorch versi CPU...
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
if errorlevel 1 goto fail

echo.
echo [3/4] Memasang TensorFlow, Flask, dan library lain. Ini bisa 5-10 menit...
pip install -r requirements.txt
if errorlevel 1 goto fail

echo.
echo [4/4] Mengecek semua library...
python -c "import flask, keras, torch, timm, ultralytics; print('Semua library OK. Keras', keras.__version__, '- Torch', torch.__version__)"
if errorlevel 1 goto fail

echo.
echo Selesai! Sekarang double-click run.bat untuk menjalankan Dermi.
pause
exit /b 0

:nopython
echo Python 3.12 tidak ditemukan. Install dulu dengan perintah: winget install Python.Python.3.12
pause
exit /b 1

:fail
echo.
echo Instalasi gagal. Screenshot jendela ini dan kirim ke Claude.
pause
exit /b 1
