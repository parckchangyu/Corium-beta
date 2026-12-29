@echo off
setlocal
cd /d "%~dp0"
if not defined UNITY_EDITOR set "UNITY_EDITOR=%ProgramFiles%\Unity\Hub\Editor\6000.3.30f1\Editor\Unity.exe"
if not exist "%UNITY_EDITOR%" (
  echo Unity 6000.3.30f1 is required. Set UNITY_EDITOR to the full path to Unity.exe.
  exit /b 2
)
if not exist "Assets\Resources\Corium\Rules.txt" (
  echo Prepare the source project first or use the assembled CORIUM-Unity-2.000.zip.
  exit /b 3
)
"%UNITY_EDITOR%" -batchmode -quit -projectPath "%CD%" -buildTarget WebGL -executeMethod Corium.V2.Editor.CoriumBuild.BuildWeb -logFile "%CD%\Build-Web.log"
if errorlevel 1 (
  echo Build failed. See Build-Web.log
  exit /b 1
)
if not exist "Build-Web\index.html" exit /b 4
echo CORIUM 2.000 Web build complete. Serve the Build-Web directory over HTTP.
