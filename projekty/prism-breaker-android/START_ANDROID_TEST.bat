@echo off
setlocal
cd /d "%~dp0"
echo === Prism Breaker - Android test setup ===
where node >nul 2>nul
if errorlevel 1 goto missingnode
where npm >nul 2>nul
if errorlevel 1 goto missingnode
node -e "if (+process.versions.node.split('.')[0] < 22) process.exit(1)"
if errorlevel 1 goto missingnode
echo Installing matching Capacitor 8 dependencies...
if exist package-lock.json (
  call npm ci
) else (
  call npm install
)
if errorlevel 1 goto failed
if not exist android\gradlew.bat (
  if exist android (
    echo An incomplete android directory exists. Inspect it before retrying.
    goto failed
  )
  call npm run android:add
  if errorlevel 1 goto failed
)
call npm run android:sync
if errorlevel 1 goto failed
echo Opening Android Studio. Wait for Gradle sync and select a device.
call npm run android:open
if errorlevel 1 goto failed
echo Setup commands completed. No APK or AAB has been built yet.
pause
exit /b 0

:missingnode
echo Install Node.js 22 or newer and reopen this window, then retry.
pause
exit /b 1

:failed
echo Setup failed. Copy the error above. Do not delete the original game.
pause
exit /b 1
