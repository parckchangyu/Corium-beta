# Install a repository-scoped runner for a dedicated PRIVATE repository only.
# Run under the existing signed-in Unity Windows user, not as a service/admin.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][ValidatePattern('^[0-9a-f]{40}$')][string]$Revision)
$ErrorActionPreference='Stop'
$owner='parckchangyu'
$source="$owner/Corium-beta"
$ci="$owner/Corium-unity-ci"
$description='CORIUM dedicated local Unity CI (private)'
$gh=Join-Path $env:ProgramFiles 'GitHub CLI\gh.exe'
if (!(Test-Path $gh)) { $gh=(Get-Command gh.exe -ErrorAction Stop).Source }
$login=& $gh api user --jq .login
if ($LASTEXITCODE -ne 0 -or $login -ne $owner) { throw 'Use the previously connected CORIUM GitHub account.' }
$editor=Join-Path $env:ProgramFiles 'Unity\Hub\Editor\6000.6.12f1\Editor\Unity.exe'
if (!(Test-Path $editor)) { throw 'The licensed Unity editor 6000.6.12f1 is missing.' }
$repoJson=& $gh repo view $ci --json nameWithOwner,isPrivate,description,defaultBranchRef 2>$null
if ($LASTEXITCODE -ne 0) {
    & $gh repo create $ci --private --add-readme --description $description --disable-issues --disable-wiki
    if ($LASTEXITCODE -ne 0) { throw 'Private build repo creation failed.' }
    $repoJson=& $gh repo view $ci --json nameWithOwner,isPrivate,description,defaultBranchRef
    if ($LASTEXITCODE -ne 0) { throw 'Cannot verify new repository.' }
}
$info=$repoJson | ConvertFrom-Json
if (!$info.isPrivate -or $info.nameWithOwner -ne $ci -or $info.description -ne $description) { throw 'Refusing to configure a public or unrelated repository.' }
$branch=$info.defaultBranchRef.name
$homeDir=Join-Path $env:LOCALAPPDATA 'CORIUM'
$runner=Join-Path $homeDir 'private-actions-runner'
New-Item -ItemType Directory -Path $runner -Force | Out-Null
$workflow=Join-Path $homeDir 'unity-local.yml'
Invoke-WebRequest -UseBasicParsing -Uri "https://raw.githubusercontent.com/$source/$Revision/tools/unity/private-runner-workflow.yml" -OutFile $workflow
function Set-RepoFile([string]$path,[byte[]]$bytes) {
    $body=@{message="Configure dedicated Unity runner: $path";content=[Convert]::ToBase64String($bytes);branch=$branch}
    $old=& $gh api "repos/$ci/contents/$path" --method GET -f "ref=$branch" 2>$null
    if ($LASTEXITCODE -eq 0) {
        $previous=$old|ConvertFrom-Json
        if ($previous.content -and ([Convert]::FromBase64String($previous.content) -join ',') -eq ($bytes -join ',')) { return }
        $body.sha=$previous.sha
    }
    $tmp=Join-Path $homeDir 'private-ci-api-input.json'
    try {
        $body|ConvertTo-Json -Compress|Set-Content -Encoding ASCII $tmp
        & $gh api --method PUT "repos/$ci/contents/$path" --input $tmp | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Failed to write $path" }
    } finally { Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue }
}
Set-RepoFile '.github/workflows/unity-local.yml' ([IO.File]::ReadAllBytes($workflow))
# Existing request is not overwritten by re-running setup.
$existing=& $gh api "repos/$ci/contents/request.json" --method GET -f "ref=$branch" 2>$null
if ($LASTEXITCODE -ne 0) {
    $initial='{"run":47754399518,"revision":"c71e8c877503f244f08965ec1d35568463329e86"}'
    Set-RepoFile 'request.json' ([Text.Encoding]::UTF8.GetBytes($initial))
}
if (!(Test-Path (Join-Path $runner '.runner'))) {
    if (!(Test-Path (Join-Path $runner 'config.cmd'))) {
        $downloads=& $gh api "repos/$ci/actions/runners/downloads" | ConvertFrom-Json
        if ($LASTEXITCODE -ne 0) { throw 'Runner package metadata unavailable.' }
        $package=$downloads|Where-Object {$_.os -eq 'win' -and $_.architecture -eq 'x64'}|Select-Object -First 1
        if (!$package -or $package.download_url -notmatch '^https://github\.com/actions/runner/releases/download/(v[0-9.]+)/actions-runner-win-x64-[0-9.]+\.zip$') { throw 'Unexpected official runner URL' }
        $tag=$Matches[1]
        $release=& $gh api "repos/actions/runner/releases/tags/$tag" | ConvertFrom-Json
        if ($LASTEXITCODE -ne 0) { throw 'Runner release verification failed' }
        $asset=$release.assets|Where-Object {$_.name -eq $package.filename -and $_.browser_download_url -eq $package.download_url}|Select-Object -First 1
        $digest=[string]$asset.digest
        if ($digest -notmatch '^sha256:([0-9a-fA-F]{64})$') { throw 'Official runner SHA256 not available' }
        $expected=$Matches[1].ToLowerInvariant()
        $zip=Join-Path $homeDir $package.filename
        Invoke-WebRequest -UseBasicParsing -Uri $package.download_url -OutFile $zip
        if ((Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) { throw 'Runner archive checksum mismatch' }
        Expand-Archive -LiteralPath $zip -DestinationPath $runner -Force
        Remove-Item -LiteralPath $zip
    }
    $token=& $gh api --method POST "repos/$ci/actions/runners/registration-token" --jq .token
    if ($LASTEXITCODE -ne 0 -or !$token) { throw 'Runner registration token could not be obtained' }
    Push-Location $runner
    try {
        & .\config.cmd --url "https://github.com/$ci" --token $token --name 'corium-unity-windows' --labels 'corium-unity' --work '_work' --unattended
        if ($LASTEXITCODE -ne 0) { throw 'Runner registration failed' }
    } finally { $token=$null;Pop-Location }
}
$config=Get-Content -Raw (Join-Path $runner '.runner')|ConvertFrom-Json
if ($config.gitHubUrl.TrimEnd('/') -ne "https://github.com/$ci") { throw 'Runner is not registered to the dedicated private repository.' }
$listener=Get-Process Runner.Listener -ErrorAction SilentlyContinue|Where-Object { $_.Path -and $_.Path.StartsWith($runner,[StringComparison]::OrdinalIgnoreCase) }
if (!$listener) { Start-Process -FilePath "$env:SystemRoot\System32\cmd.exe" -ArgumentList '/k','run.cmd' -WorkingDirectory $runner }
Write-Host 'CORIUM private runner configured. Keep its new window open, keep Windows awake and stay signed in to Unity Hub.'
Write-Host "Build and QA: https://github.com/$ci/actions"
$web=Join-Path (Split-Path $editor -Parent) 'Data\PlaybackEngines\WebGLSupport'
if (!(Test-Path $web)) { Write-Warning 'Unity Web Build Support is missing. The runner can prepare scenes, but Web builds need that module.' }
