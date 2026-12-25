@echo off
rem Pyramids V45
setlocal
title Pyramids - Solver
cd /d "%~dp0" || goto missing
echo Pyramids - Keep this window open while solving.
for %%F in (bricks42.js Ranges.html ranges43.js transfer42.js Transfer42.ps1 Size42.ps1 chartTree42.js legacyModels41.json legacyInput41.js sizing42.js localQueue30.js queueUI30.js Live28.ps1 Streets28.ps1 models28.json Live28.html streetDisplay28.js input28.js liveApp28.js tree28.js Bridge23.ps1 Runner23.ps1 HeadsUp.html Library.html boards.js) do if not exist "%%F" goto missing
if not exist "Rake43.ps1" goto missing
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; foreach($f in Get-ChildItem -LiteralPath . -File -Force | Where-Object Extension -in '.cmd','.ps1','.js','.html'){if((Get-Item -LiteralPath $f.FullName -Stream *).Stream -contains 'Zone.Identifier'){if(Get-Content -LiteralPath $f.FullName -Stream Zone.Identifier | Select-String '^\s*ZoneId\s*=\s*[34]\s*$'){Write-Host $f.Name;exit 23}}};exit 0"
if errorlevel 23 goto flagged
if errorlevel 1 goto failed
echo Opening Pyramids...
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0Bridge23.ps1"
goto failed
:flagged
echo Windows marked these files as Internet downloads.
echo Startup stopped. No Windows security settings were changed.
echo No solve started. You can use Open.html offline.
goto wait
:missing
echo Missing files. Extract the entire ZIP into a new folder first.
goto wait
:failed
echo The local server stopped. Check the message above and any other open Pyramids window.
:wait
echo Press any key to close this message.
pause >nul
exit /b 1
