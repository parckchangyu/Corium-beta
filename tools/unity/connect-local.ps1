# CORIUM U001 - explicitly launched local build, no remote runner or saved Unity credentials.
[CmdletBinding()]
param([string]$ExistingRoot = '')
$ErrorActionPreference = 'Stop'
$repo = 'parckchangyu/Corium-beta'
$run = '47746739129'
$sourceSha = 'ad9dfbc4fc4c9212fcdfb88ee2cc2f13749572ef'
$codeSha = '0086820263d421c9367854f36ecb9068006e60f1'
$artifact = 'corium-u001-unity-source-project'
$baseRoot = Join-Path $env:LOCALAPPDATA 'CORIUM\U001'
if ($ExistingRoot) {
    $root = (Resolve-Path -LiteralPath $ExistingRoot).Path
    if (!(Split-Path $root -Parent).Equals($baseRoot,[StringComparison]::OrdinalIgnoreCase)) { throw 'ExistingRoot must be an immediate CORIUM U001 working folder.' }
} else { $root = Join-Path $baseRoot (Get-Date -Format 'yyyyMMdd-HHmmss') }
New-Item -ItemType Directory -Path $root -Force | Out-Null
$editorRoot = Join-Path $env:ProgramFiles 'Unity\Hub\Editor'
$editor = Join-Path $editorRoot '6000.3.30f1\Editor\Unity.exe'
if (!(Test-Path $editor)) { $editor = Join-Path $editorRoot '6000.6.12f1\Editor\Unity.exe' }
if (!(Test-Path $editor)) { throw 'Unity 6000.3.30f1 or 6000.6.12f1 not found in the standard Hub installation folder.' }
$version = Split-Path (Split-Path (Split-Path $editor -Parent) -Parent) -Leaf
Write-Host "Unity editor: $version. Source is pinned to 6000.3.30f1; any upgrade is restricted to this fresh local copy."
Write-Host "Keep Unity Hub signed in. No Unity credentials will be requested or uploaded."
$gh = Get-Command gh.exe -ErrorAction SilentlyContinue
if ($gh) { $ghExe = $gh.Source } else {
    $ghExe = Join-Path $env:ProgramFiles 'GitHub CLI\gh.exe'
    if (!(Test-Path $ghExe)) {
        $answer = Read-Host 'GitHub CLI is required for downloading the source and reporting status. Install the official GitHub CLI with winget? (y/N)'
        if ($answer -notmatch '^(y|yes)$') { throw 'GitHub CLI installation declined.' }
        & winget install --id GitHub.cli --exact --source winget
        if (!(Test-Path $ghExe)) { throw 'GitHub CLI not found after install. Reopen this script.' }
    }
}
& $ghExe auth status --hostname github.com
if ($LASTEXITCODE -ne 0) {
    & $ghExe auth login --hostname github.com --web --git-protocol https
    if ($LASTEXITCODE -ne 0) { throw 'GitHub browser authorization did not complete.' }
}
function Report-Status([string]$state,[string]$context,[string]$description) {
    # Only fixed non-sensitive status fields; never upload Editor.log or license data.
    & $ghExe api --method POST "repos/$repo/statuses/$codeSha" -f "state=$state" -f "context=$context" -f "description=$description" | Out-Null
    if ($LASTEXITCODE -ne 0) { Write-Warning "GitHub status upload failed ($context); local results are still available." }
}
$ctx = "unity/u001-local-$version"
$webctx = "$ctx-web"
try {
    Write-Host 'Checking the pinned successful source run...'
    $metadata = & $ghExe api "repos/$repo/actions/runs/$run" | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or $metadata.conclusion -ne 'success' -or $metadata.head_sha -ne $sourceSha) { throw 'Pinned source run verification failed.' }
    $bundle = Join-Path $root 'source'
    if (!$ExistingRoot) {
        New-Item -ItemType Directory -Path $bundle | Out-Null
        & $ghExe run download $run --repo $repo --name $artifact --dir $bundle
        if ($LASTEXITCODE -ne 0) { throw 'Source artifact download failed.' }
    }
    $report = Get-Content -Raw (Join-Path $bundle 'package-report.json') | ConvertFrom-Json
    if ($report.milestone -ne 'U001' -or $report.source_commit -ne '31917d3c159c939d18ce5f3079c9c868c9d88529' -or $report.native_triangles -ne 63516 -or $report.parity -notmatch '^PASS:') { throw 'Source report validation failed.' }
    if (!$ExistingRoot) { Expand-Archive -LiteralPath (Join-Path $bundle 'CORIUM-Unity-U001-source.zip') -DestinationPath $root }
    $project = Join-Path $root 'Corium'
    $generated = Join-Path $project 'Assets\Resources\Corium\Generated'
    $fixed = @{
        'coastal.bytes'='57542ef5e2170fb24867eb36a85294dffed448bf767e8adc85f1ba1fa859e398'
        'painted-floor.png'='ece78668d38752c9989f156de6278d679ea7609bd92ecf286fd60aa4b71bc849'
    }
    foreach ($name in @('coastal.bytes','painted-floor.png','stage1.json','baseline.json')) {
        $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $generated $name)).Hash.ToLowerInvariant()
        if ($hash -ne $report.resources.$name -or ($fixed.ContainsKey($name) -and $hash -ne $fixed[$name])) { throw "Resource integrity check failed: $name" }
    }
    # Restore the exact corrected runtime source from its immutable commit.
    $relative = 'unity/Corium/Assets/Corium/Runtime/CoastalPrototype.cs'
    $patch = Join-Path $root 'CoastalPrototype.fixed.cs'
    Invoke-WebRequest -UseBasicParsing -Uri "https://raw.githubusercontent.com/$repo/$codeSha/$relative" -OutFile $patch
    $bytes = [IO.File]::ReadAllBytes($patch)
    $header = [Text.Encoding]::ASCII.GetBytes("blob $($bytes.Length)" + [char]0)
    $digest = [BitConverter]::ToString([Security.Cryptography.SHA1]::Create().ComputeHash([byte[]]($header + $bytes))).Replace('-','').ToLowerInvariant()
    if ($digest -ne '578b04419b487a401844f9abc73c372733b57e59') { throw 'Corrected source Git blob verification failed.' }
    Copy-Item -LiteralPath $patch -Destination (Join-Path $project 'Assets\Corium\Runtime\CoastalPrototype.cs') -Force
    Write-Host "Applied verified CS1503 fix from $codeSha."
    Report-Status 'pending' $ctx 'Local licensed editor compile and scene preparation running'
    $log = Join-Path $root 'unity-prepare.log'
    $args = @('-batchmode','-quit','-accept-apiupdate','-projectPath', ('"' + $project + '"'), '-executeMethod','Corium.Editor.PreparePrototype.Prepare','-logFile', ('"' + $log + '"'))
    Write-Host "Starting Unity locally. Log: $log"
    $p = Start-Process -FilePath $editor -ArgumentList $args -Wait -PassThru
    $scene = Join-Path $project 'Assets\Corium\Generated\CoastalU001.unity'
    if ($p.ExitCode -ne 0 -or !(Test-Path $scene)) { throw "Unity preparation failed (exit $($p.ExitCode)); see local log: $log" }
    Report-Status 'success' $ctx 'Local editor compiled and generated U001 scene'
    Write-Host 'PASS: licensed editor compiled and generated scene.'
} catch {
    Report-Status 'failure' $ctx 'Local source import or scene preparation failed'
    throw
}
$webSupport = Join-Path (Split-Path $editor -Parent) 'Data\PlaybackEngines\WebGLSupport'
if (!(Test-Path $webSupport)) {
    Write-Host 'Web Build Support is not installed. Install it for this editor through Unity Hub before running Web builds.'
    Write-Host "Local project: $project"
    exit 0
}
try {
    Report-Status 'pending' $webctx 'Local Web player build running'
    $log = Join-Path $root 'unity-web.log'
    $args = @('-batchmode','-quit','-accept-apiupdate','-projectPath', ('"' + $project + '"'), '-buildTarget','WebGL','-executeMethod','Corium.Editor.PreparePrototype.BuildWeb','-logFile', ('"' + $log + '"'))
    $p = Start-Process -FilePath $editor -ArgumentList $args -Wait -PassThru
    $out = Join-Path $project 'Build-U001-Web'
    if ($p.ExitCode -ne 0 -or !(Test-Path (Join-Path $out 'index.html')) -or !(Get-ChildItem (Join-Path $out 'Build') -Filter '*.wasm' -Recurse -File | Where-Object Length -gt 0 | Select-Object -First 1)) { throw "Web build failed (exit $($p.ExitCode)); see $log" }
    Report-Status 'success' $webctx 'Local Web player built; browser and device QA pending'
    Write-Host "PASS: Web player at $out"
} catch {
    Report-Status 'failure' $webctx 'Local Web player build failed'
    throw
}
Write-Host "Local project and logs: $root"
