param(
  [string]$KeystorePath = "",
  [string]$KeyAlias = "",
  [string]$KsPass = "",
  [string]$KeyPass = "",
  [string]$OtaSignKeyPath = "",
  [string]$OutApk = "",
  [switch]$SkipBundle
)
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$androidDir = Join-Path $root "project\android-app"
$webDir = Join-Path $root "tronclass-redesign"
$buildDir = Join-Path $root "build"
$releaseDir = Join-Path $root "release"
$verPath = Join-Path $root "version.json"
$manifestPath = Join-Path $androidDir "AndroidManifest.xml"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

if (-not (Test-Path $verPath)) { throw "Missing version.json at $verPath" }
$ver = Get-Content -Raw -Encoding UTF8 $verPath | ConvertFrom-Json
$versionName = [string]$ver.versionName
$versionCode = [int]$ver.versionCode
$webVersion = [string]$ver.webVersion
$minNativeCode = if ($ver.minNativeCode) { [int]$ver.minNativeCode } else { $versionCode }
$repo = if ($ver.repo) { [string]$ver.repo } else { "icts-hub/GlassClass" }

# Resolve Release Keystore configuration from CLI params or environment variables
if (-not $KeystorePath -and $env:GLASSCLASS_KEYSTORE_PATH) { $KeystorePath = $env:GLASSCLASS_KEYSTORE_PATH }
if (-not $KsPass -and $env:GLASSCLASS_KEYSTORE_PASS) { $KsPass = $env:GLASSCLASS_KEYSTORE_PASS }
if (-not $KeyAlias -and $env:GLASSCLASS_KEY_ALIAS) { $KeyAlias = $env:GLASSCLASS_KEY_ALIAS }
if (-not $KeyPass -and $env:GLASSCLASS_KEY_PASS) { $KeyPass = $env:GLASSCLASS_KEY_PASS }
if (-not $KeyPass -and $KsPass) { $KeyPass = $KsPass }
if (-not $OtaSignKeyPath -and $env:GLASSCLASS_OTA_SIGN_KEY_PATH) { $OtaSignKeyPath = $env:GLASSCLASS_OTA_SIGN_KEY_PATH }

$isReleaseBuild = ($KsPass -ne "")
if ($isReleaseBuild -and -not $KeystorePath) {
  $KeystorePath = Join-Path $env:LOCALAPPDATA "glassclass\release.keystore"
}
if ($OutApk -eq "") {
  $flavor = if ($isReleaseBuild) { "release" } else { "debug" }
  $OutApk = "release\GlassClass-$versionName-$flavor.apk"
}

# Step 0: Sync modular bundle.js if builder exists
$bundleBuilder = Join-Path $root "scripts\build-bundle.mjs"
if (-not $SkipBundle -and (Test-Path $bundleBuilder) -and (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "[0/7] Sync modular bundle.js..."
  & node $bundleBuilder
  if ($LASTEXITCODE -ne 0) { throw "build-bundle.mjs failed" }
}

# Sync AndroidManifest.xml with version.json (single source of truth)
$manifestText = [System.IO.File]::ReadAllText($manifestPath, $utf8NoBom)
$syncedManifest = [regex]::Replace($manifestText, 'android:versionCode="\d+"', "android:versionCode=`"$versionCode`"")
$syncedManifest = [regex]::Replace($syncedManifest, 'android:versionName="[^"]+"', "android:versionName=`"$versionName`"")
if ($syncedManifest -ne $manifestText) {
  [System.IO.File]::WriteAllText($manifestPath, $syncedManifest, $utf8NoBom)
}

# Resolve Android SDK (supports local Windows SDK & GitHub Actions runners)
$sdkCandidates = @(@($env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, (Join-Path $env:LOCALAPPDATA "Android\Sdk")) | Where-Object { $_ -and (Test-Path $_) })
if ($sdkCandidates.Count -eq 0) { throw "Android SDK not found (set ANDROID_HOME or install Android SDK)" }
$sdk = [string]$sdkCandidates[0]

$btRoot = Join-Path $sdk "build-tools"
$btDir = Get-ChildItem -Path $btRoot -Directory | Sort-Object Name -Descending | Where-Object { $_.Name -match "^(35|36|34)\." } | Select-Object -First 1
if (-not $btDir) { $btDir = Get-ChildItem -Path $btRoot -Directory | Sort-Object Name -Descending | Select-Object -First 1 }
if (-not $btDir) { throw "Android build-tools not found under $btRoot" }
$buildTools = $btDir.FullName

$platCandidates = @(@("android-35", "android-36", "android-34") | ForEach-Object { Join-Path $sdk "platforms\$_\android.jar" } | Where-Object { Test-Path $_ })
if ($platCandidates.Count -eq 0) { throw "Android platform android.jar (API 34-36) not found under $sdk\platforms" }
$androidJar = [string]$platCandidates[0]

$aapt2 = Join-Path $buildTools "aapt2.exe"
$d8 = Join-Path $buildTools "d8.bat"
$zipalign = Join-Path $buildTools "zipalign.exe"
$apksigner = Join-Path $buildTools "apksigner.bat"

if (Test-Path $buildDir) { Remove-Item -Recurse -Force $buildDir }
New-Item -ItemType Directory -Force -Path "$buildDir\gen", "$buildDir\obj", "$buildDir\dex", $releaseDir | Out-Null

Write-Host "[1/7] aapt2 compile (v$versionName / code $versionCode / web $webVersion / $(if ($isReleaseBuild) {'RELEASE'} else {'DEBUG'}))..."
& $aapt2 compile --dir "$androidDir\res" -o "$buildDir\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "[2/7] aapt2 link..."
& $aapt2 link -o "$buildDir\base.apk" -I $androidJar --manifest $manifestPath -R "$buildDir\res.zip" --java "$buildDir\gen" --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "[3/7] javac..."
$javaFiles = @(Get-ChildItem -Path "$androidDir\java" -Recurse -Filter *.java | ForEach-Object { $_.FullName })
$genFiles = @(Get-ChildItem -Path "$buildDir\gen" -Recurse -Filter *.java | ForEach-Object { $_.FullName })
& javac --release 17 -encoding UTF-8 -cp $androidJar -d "$buildDir\obj" @($javaFiles + $genFiles)
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "[4/7] d8..."
$classFiles = @(Get-ChildItem -Path "$buildDir\obj" -Recurse -Filter *.class | ForEach-Object { $_.FullName })
& $d8 --lib $androidJar --min-api 24 --output "$buildDir\dex" @classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "[5/7] Pack classes.dex & assets (forward-slash paths)..."
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$webAssets = [ordered]@{
  "index.html"      = "$webDir\index.html"
  "glass.css"       = "$webDir\glass.css"
  "bundle.js"       = "$webDir\bundle.js"
  "app.js"          = "$webDir\app.js"
  "version.json"    = $verPath
  "cover-light.jpg" = "$webDir\cover-light.jpg"
  "cover-dark.jpg"  = "$webDir\cover-dark.jpg"
  "app-icon.png"    = "$webDir\app-icon.png"
}

$zip = [System.IO.Compression.ZipFile]::Open("$buildDir\base.apk", [System.IO.Compression.ZipArchiveMode]::Update)
try {
  $filesToAdd = [ordered]@{
    "classes.dex"                      = "$buildDir\dex\classes.dex"
    "assets/eams-extract.js"           = "$webDir\eams-extract.js"
    "assets/eams-exam-extract.js"      = "$webDir\eams-exam-extract.js"
    "assets/eams-grade-extract.js"     = "$webDir\eams-grade-extract.js"
    "assets/eams-free-room-extract.js" = "$webDir\eams-free-room-extract.js"
    "assets/eams-find.js"              = "$webDir\eams-find.js"
    "assets/eams-query.js"             = "$webDir\eams-query.js"
    "assets/qr-decoder.js"             = "$webDir\qr-decoder.js"
  }
  foreach ($k in $webAssets.Keys) {
    $filesToAdd["assets/www/$k"] = $webAssets[$k]
  }
  foreach ($entryName in $filesToAdd.Keys) {
    $srcPath = $filesToAdd[$entryName]
    if (-not (Test-Path $srcPath)) { throw "Missing file: $srcPath" }
    $existing = $zip.GetEntry($entryName)
    if ($existing) { $existing.Delete() }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $srcPath, $entryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
} finally {
  $zip.Dispose()
}

Write-Host "[6/7] zipalign & sign..."
& $zipalign -f -p 4 "$buildDir\base.apk" "$buildDir\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

$outPath = if ([System.IO.Path]::IsPathRooted($OutApk)) { $OutApk } else { Join-Path $root $OutApk }
$debugKs = Join-Path $releaseDir "debug.keystore"
if ($isReleaseBuild) {
  if (-not (Test-Path $KeystorePath)) { throw "Release keystore not found at: $KeystorePath (run scripts\init-release-keystore.ps1 first)" }
  $signArgs = @("sign", "--ks", $KeystorePath, "--ks-pass", "pass:$KsPass", "--key-pass", "pass:$KeyPass")
  if ($KeyAlias -ne "") { $signArgs += @("--ks-key-alias", $KeyAlias) }
  $signArgs += @("--out", $outPath, "$buildDir\aligned.apk")
  & $apksigner @signArgs
} else {
  if (-not (Test-Path $debugKs)) {
    & keytool -genkeypair -v -keystore $debugKs -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=GlassClass Debug, OU=Dev, O=Local, L=NA, ST=NA, C=CN" | Out-Null
  }
  & $apksigner sign --ks $debugKs --ks-pass pass:android --key-pass pass:android --out $outPath "$buildDir\aligned.apk"
}
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }

& $apksigner verify --verbose $outPath
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

Write-Host "[7/7] Build Web OTA bundle & ota-manifest.json..."
$webBundleName = "GlassClass-web-$webVersion.zip"
$webBundlePath = Join-Path $releaseDir $webBundleName
if (Test-Path $webBundlePath) { Remove-Item -Force $webBundlePath }
$wzip = [System.IO.Compression.ZipFile]::Open($webBundlePath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($k in $webAssets.Keys) {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($wzip, $webAssets[$k], $k, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
} finally {
  $wzip.Dispose()
}

$apkFileName = [System.IO.Path]::GetFileName($outPath)
$apkHash = (Get-FileHash -Algorithm SHA256 -Path $outPath).Hash.ToLowerInvariant()
$apkSize = (Get-Item $outPath).Length
$webHash = (Get-FileHash -Algorithm SHA256 -Path $webBundlePath).Hash.ToLowerInvariant()
$webSize = (Get-Item $webBundlePath).Length
$tagBase = "https://github.com/$repo/releases/download/v$versionName"

$otaManifest = [ordered]@{
  schema        = 1
  repo          = $repo
  channel       = if ($ver.channel) { [string]$ver.channel } else { "stable" }
  signing       = if ($isReleaseBuild) { "release" } else { "debug" }
  versionName   = $versionName
  versionCode   = $versionCode
  webVersion    = $webVersion
  minNativeCode = $minNativeCode
  publishedAt   = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
  changelog     = if ($ver.releaseNotes) { [string]$ver.releaseNotes } else { "" }
  forceUpdate   = $false
  apk           = [ordered]@{
    name   = $apkFileName
    url    = "$tagBase/$apkFileName"
    sha256 = $apkHash
    size   = $apkSize
  }
  web           = [ordered]@{
    name   = $webBundleName
    url    = "$tagBase/$webBundleName"
    sha256 = $webHash
    size   = $webSize
  }
}

if ($OtaSignKeyPath -and (Test-Path $OtaSignKeyPath)) {
  $payload = "v1|$repo|$versionName|$versionCode|$webVersion|$minNativeCode|$apkHash|$webHash"
  $signJs = "const c=require('crypto'),f=require('fs');const k=f.readFileSync(process.argv[1],'utf8');console.log(c.sign('RSA-SHA256',Buffer.from(process.argv[2],'utf8'),k).toString('base64'));"
  $sigB64 = (& node -e $signJs $OtaSignKeyPath $payload).Trim()
  if ($LASTEXITCODE -ne 0 -or -not $sigB64) { throw "Failed to sign ota-manifest.json" }
  $otaManifest["sigAlg"] = "SHA256withRSA"
  $otaManifest["signature"] = $sigB64
  Write-Host "Manifest signed with RSA-2048 (SHA256withRSA)."
}

$otaManifestPath = Join-Path $releaseDir "ota-manifest.json"
[System.IO.File]::WriteAllText($otaManifestPath, ($otaManifest | ConvertTo-Json -Depth 6) + "`n", $utf8NoBom)

Write-Host "APK ready:      $outPath ($apkSize bytes, sha256: $($apkHash.Substring(0,12))...)"
Write-Host "Web OTA ready:  $webBundlePath ($webSize bytes, sha256: $($webHash.Substring(0,12))...)"
Write-Host "Manifest ready: $otaManifestPath"
