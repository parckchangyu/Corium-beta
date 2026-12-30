@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"
rem An explicit editor takes precedence over auto-detected Hub installs.
for %%V in (6000.7.1f1 6000.6.12f1 6000.3.30f1) do (
  if not defined UNITY_EDITOR if exist "%ProgramFiles%\Unity\Hub\Editor\%%V\Editor\Unity.exe" if exist "%ProgramFiles%\Unity\Hub\Editor\%%V\Editor\Data\PlaybackEngines\WebGLSupport\" set "UNITY_EDITOR=%ProgramFiles%\Unity\Hub\Editor\%%V\Editor\Unity.exe"
)
if not exist "%UNITY_EDITOR%" (
  echo Install Unity 6000.7.1f1, 6000.6.12f1 or 6000.3.30f1 with Web Build Support, or set UNITY_EDITOR to the full path to Unity.exe.
  exit /b 2
)
for %%E in ("%UNITY_EDITOR%") do if not exist "%%~dpEData\PlaybackEngines\WebGLSupport\" (
  echo Install Web Build Support for the selected editor in Unity Hub.
  exit /b 2
)
if not exist "Assets\Resources\Corium\Rules.txt" (
  echo Prepare the source project first or use the assembled CORIUM-Unity-2.000.zip.
  exit /b 3
)
echo Building CORIUM 2.000 with "%UNITY_EDITOR%"
"%UNITY_EDITOR%" -batchmode -accept-apiupdate -quit -projectPath "%CD%" -buildTarget WebGL -executeMethod Corium.V2.Editor.CoriumBuild.BuildWeb -logFile "%CD%\Build-Web.log"
if errorlevel 1 (
  echo Build failed. See Build-Web.log
  exit /b 1
)
findstr /L /C:"CORIUM_WEB_BUILD_OK 2.000" "Build-Web.log" >nul || exit /b 4
if not exist "Build-Web\index.html" exit /b 4
echo CORIUM 2.000 Web build complete. Serve the Build-Web directory over HTTP.
