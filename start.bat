@echo off
chcp 65001 >nul
echo Starting ClipCon stack...

set ROOT=c:\Users\Vedsa\Desktop\AI Agents\NexClip
set BACKEND=%ROOT%\backend
set FRONTEND=%ROOT%\frontend
set VENV_PY=%BACKEND%\venv\Scripts\python.exe
set PY_PATH=%ROOT%;%BACKEND%

start "ClipCon Backend :8000" powershell -NoExit -Command "Set-Location '%BACKEND%'; $env:PYTHONPATH='%PY_PATH%'; $env:PYTHONUTF8='1'; Clear-Host; Write-Host '[BACKEND :8000] Starting...' -ForegroundColor Cyan; & '%VENV_PY%' -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
start "ClipCon Celery :worker" powershell -NoExit -Command "Set-Location '%BACKEND%'; $env:PYTHONPATH='%PY_PATH%'; $env:PYTHONUTF8='1'; Clear-Host; Write-Host '[CELERY WORKER] Starting...' -ForegroundColor Yellow; & '%VENV_PY%' -m celery -A app.workers.celery_app worker -Q video,captions,nexearch,celery --loglevel=info --pool=threads --concurrency=8"
start "ClipCon Frontend :3000" powershell -NoExit -Command "Set-Location '%FRONTEND%'; Clear-Host; Write-Host '[FRONTEND :3000] Starting...' -ForegroundColor Blue; npm run dev"
start "Nex Agent :8001" powershell -NoExit -Command "Set-Location '%ROOT%'; $env:PYTHONPATH='%PY_PATH%'; $env:PYTHONUTF8='1'; Clear-Host; Write-Host '[NEX AGENT :8001] Starting...' -ForegroundColor Magenta; & '%VENV_PY%' -m nex_agent.server"
start "Nexearch Engine :8002" powershell -NoExit -Command "Set-Location '%ROOT%'; $env:PYTHONPATH='%PY_PATH%'; $env:PYTHONUTF8='1'; Clear-Host; Write-Host '[NEXEARCH :8002] Starting...' -ForegroundColor Green; & '%VENV_PY%' -m uvicorn nexearch.main:app --reload --host 0.0.0.0 --port 8002"
start "Arc Agent :8003" powershell -NoExit -Command "Set-Location '%ROOT%'; $env:PYTHONPATH='%PY_PATH%'; $env:PYTHONUTF8='1'; Clear-Host; Write-Host '[ARC AGENT :8003] Starting...' -ForegroundColor DarkCyan; & '%VENV_PY%' -m nexearch.arc.server"

echo.
echo [OK] ClipCon services launched:
echo   Backend   -^> http://localhost:8000
echo   Nex Agent -^> http://localhost:8001
echo   Nexearch  -^> http://localhost:8002
echo   Arc Agent -^> http://localhost:8003
echo   Frontend  -^> http://localhost:3000
echo   Celery    -^> (background worker)
echo.
