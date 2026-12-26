@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "QUALT_PROJECT_DIR=%~dp0"
title QUALT - Lacivert Tasarimi Baslat

echo.
echo QUALT - Cache ve lacivert tasarim
echo Calistirilan klasor: %CD%
echo.
if not exist "backend\compose.demo.yml" goto missing
if not exist "frontend\dist\index.html" goto missing

docker info >nul 2>&1
if errorlevel 1 (
  echo Docker Desktop acik degil veya henuz hazir degil.
  echo Docker Desktop'i acip bu dosyayi yeniden calistir.
  pause
  exit /b 1
)

docker image inspect qualt-automations:local >nul 2>&1
if errorlevel 1 (
  echo Uygulama imaji hazirlaniyor. Bu ilk seferde zaman alabilir.
  docker compose -f backend\compose.demo.yml build web
  if errorlevel 1 goto failed
)

echo Yeni proje klasoru Docker'a baglaniyor...
docker compose -f backend\compose.demo.yml up -d --force-recreate web worker scheduler
if errorlevel 1 goto failed

echo Sitenin ve yeni derlemenin hazir olmasi bekleniyor...
powershell -NoProfile -Command "$local=Get-Content -LiteralPath (Join-Path $env:QUALT_PROJECT_DIR 'frontend\dist\index.html') -Raw; $expected=([regex]::Match($local,'assets/index-[A-Za-z0-9_-]+\.js')).Value; if(!$expected){exit 1}; for($i=0;$i -lt 40;$i++){try{$r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5180/' -TimeoutSec 2; if($r.StatusCode -eq 200 -and $r.Content.Contains($expected)){exit 0}}catch{}; Start-Sleep -Seconds 1}; exit 1"
if errorlevel 1 goto waiting

start "" "http://127.0.0.1:5180/"
echo.
echo Yeni derleme dogrulandi. Site tarayicida acildi.
echo Eski goruntu kalirsa Ctrl + F5 tuslarina bas.
echo Ogrenci: demo.student@obs.test
echo Sifre: DemoPass123!
echo.
pause
exit /b 0

:missing
echo Dosyalar eksik. ZIP'i tamamen cikart ve BASLAT.cmd dosyasini proje icinden ac.
pause
exit /b 1

:waiting
echo Yeni sayfa henuz dogrulanamadi. Asagidaki web logunu kontrol edelim:
docker compose -f backend\compose.demo.yml logs --tail=30 web
echo Bu pencerenin ekran goruntusunu paylasabilirsin.
pause
exit /b 1

:failed
echo Baslatma tamamlanamadi. Yukaridaki hata mesajinin ekran goruntusunu paylas.
pause
exit /b 1
