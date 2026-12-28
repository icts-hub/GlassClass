param(
  [ValidateSet("web", "patch", "minor", "major", "none")]
  [string]$Bump = "patch",
  [string]$Notes = "",
  [string]$KeystorePath = "",
  [string]$KeyAlias = "",
  [string]$KsPass = "",
  [string]$KeyPass = "",
  [string]$OtaSignKeyPath = "",
  [switch]$SkipPush
)
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$gh = "C:\Program Files\GitHub CLI\gh.exe"
if (-not (Test-Path $gh)) { $gh = "gh" }

Set-Location $root

if ($Bump -ne "none") {
  Write-Host "[1/6] Bumping version ($Bump)..." -ForegroundColor Cyan
  $bumpArgs = @("-ExecutionPolicy", "Bypass", "-File", (Join-Path $root "scripts\bump-version.ps1"), "-Bump", $Bump)
  if ($Notes -ne "") { $bumpArgs += @("-Notes", $Notes) }
  & powershell @bumpArgs
  if ($LASTEXITCODE -ne 0) { throw "bump-version.ps1 failed" }
}

$ver = Get-Content -Raw -Encoding UTF8 (Join-Path $root "version.json") | ConvertFrom-Json
$tag = "v$($ver.versionName)"
$repo = if ($ver.repo) { [string]$ver.repo } else { "icts-hub/GlassClass" }

Write-Host "[2/6] Syncing frontend modules & running all unit test suites..." -ForegroundColor Cyan
& node (Join-Path $root "scripts\build-bundle.mjs")
if ($LASTEXITCODE -ne 0) { throw "build-bundle.mjs failed" }

Push-Location (Join-Path $root "tronclass-redesign")
try {
  $failed = 0
  $total = 0
  Get-ChildItem -Filter '*.test.js' | Sort-Object Name | ForEach-Object {
    $total++
    & node $_.FullName | Out-Null
    if ($LASTEXITCODE -ne 0) {
      $failed++
      Write-Error "Test failed: $($_.Name)"
    }
  }
  Write-Host "  Unit tests: $($total - $failed)/$total passed" -ForegroundColor Green
  if ($failed -gt 0) { throw "$failed unit test suites failed; aborting release" }
} finally {
  Pop-Location
}

Write-Host "[3/6] Building signed APK, Web OTA ZIP & ota-manifest.json..." -ForegroundColor Cyan
$buildArgs = @("-ExecutionPolicy", "Bypass", "-File", (Join-Path $root "build-apk.ps1"))
if ($KeystorePath)   { $buildArgs += @("-KeystorePath", $KeystorePath) }
if ($KeyAlias)       { $buildArgs += @("-KeyAlias", $KeyAlias) }
if ($KsPass)         { $buildArgs += @("-KsPass", $KsPass) }
if ($KeyPass)        { $buildArgs += @("-KeyPass", $KeyPass) }
if ($OtaSignKeyPath) { $buildArgs += @("-OtaSignKeyPath", $OtaSignKeyPath) }
& powershell @buildArgs
if ($LASTEXITCODE -ne 0) { throw "build-apk.ps1 failed" }

$manifest = Get-Content -Raw -Encoding UTF8 (Join-Path $root "release\ota-manifest.json") | ConvertFrom-Json
$apkPath = Join-Path $root ("release\" + $manifest.apk.name)
$webPath = Join-Path $root ("release\" + $manifest.web.name)
$manPath = Join-Path $root "release\ota-manifest.json"
if (-not (Test-Path $apkPath) -or -not (Test-Path $webPath) -or -not (Test-Path $manPath)) {
  throw "Missing release artifacts under release/"
}

if ($SkipPush) {
  Write-Host "SkipPush set. Local artifacts ready for $tag (Web $($ver.webVersion))." -ForegroundColor Yellow
  exit 0
}

Write-Host "[4/6] Committing version & source changes..." -ForegroundColor Cyan
& git add -A
$st = & git status --porcelain
if ($st) {
  $msg = if ($Bump -eq "web") { "release: web ota $($ver.webVersion)" } else { "release: $tag (web $($ver.webVersion))" }
  & git commit -m $msg
  if ($LASTEXITCODE -ne 0) { throw "git commit failed" }
}

if ($Bump -ne "web") {
  $hasTag = & git tag -l $tag
  if (-not $hasTag) {
    & git tag -a $tag -m "GlassClass $tag (Web $($ver.webVersion))"
    if ($LASTEXITCODE -ne 0) { throw "git tag failed" }
  }
}

Write-Host "[5/6] Pushing main branch & tags to GitHub..." -ForegroundColor Cyan
& git push origin main
if ($LASTEXITCODE -ne 0) { throw "git push origin main failed" }
if ($Bump -ne "web") {
  & git push origin $tag
  if ($LASTEXITCODE -ne 0) { throw "git push origin $tag failed" }
}

Write-Host "[6/6] Publishing GitHub Release OTA assets ($tag)..." -ForegroundColor Cyan
$relBody = "## GlassClass $tag (Web $($ver.webVersion))`n`n$($ver.releaseNotes)`n`n### OTA Artifacts`n- **APK**: ``$($manifest.apk.name)`` (SHA-256: ``$($manifest.apk.sha256)``)`n- **Web Hot-Update**: ``$($manifest.web.name)`` (SHA-256: ``$($manifest.web.sha256)``)`n- **OTA Manifest**: ``ota-manifest.json``"
$exists = $true
& $gh release view $tag -R $repo 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { $exists = $false }

if ($exists) {
  & $gh release upload $tag $apkPath $webPath $manPath -R $repo --clobber
  if ($LASTEXITCODE -ne 0) { throw "gh release upload failed" }
  & $gh release edit $tag -R $repo --notes $relBody --latest
} else {
  & $gh release create $tag $apkPath $webPath $manPath -R $repo --title "GlassClass $tag (Web $($ver.webVersion))" --notes $relBody --latest
  if ($LASTEXITCODE -ne 0) { throw "gh release create failed" }
}

Write-Host ""
Write-Host "Published OTA Release: https://github.com/$repo/releases/tag/$tag" -ForegroundColor Green
Write-Host "Feed URL: https://github.com/$repo/releases/latest/download/ota-manifest.json" -ForegroundColor Green
