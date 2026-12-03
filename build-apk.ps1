param(
  [string]$KsPass = "",
  [string]$OutApk = "release\GlassClass-0.16.12-debug.apk"
)
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$androidDir = Join-Path $root "project\android-app"
$webDir = Join-Path $root "tronclass-redesign"
$buildDir = Join-Path $root "build"
$releaseDir = Join-Path $root "release"

$sdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
$buildTools = Join-Path $sdk "build-tools\35.0.0"
$androidJar = Join-Path $sdk "platforms\android-35\android.jar"
$aapt2 = Join-Path $buildTools "aapt2.exe"
$d8 = Join-Path $buildTools "d8.bat"
$zipalign = Join-Path $buildTools "zipalign.exe"
$apksigner = Join-Path $buildTools "apksigner.bat"

if (Test-Path $buildDir) { Remove-Item -Recurse -Force $buildDir }
New-Item -ItemType Directory -Force -Path "$buildDir\gen", "$buildDir\obj", "$buildDir\dex", $releaseDir | Out-Null

Write-Host "[1/6] aapt2 compile..."
& $aapt2 compile --dir "$androidDir\res" -o "$buildDir\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "[2/6] aapt2 link..."
& $aapt2 link -o "$buildDir\base.apk" -I $androidJar --manifest "$androidDir\AndroidManifest.xml" -R "$buildDir\res.zip" --java "$buildDir\gen" --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "[3/6] javac..."
$javaFiles = @(Get-ChildItem -Path "$androidDir\java" -Recurse -Filter *.java | ForEach-Object { $_.FullName })
$genFiles = @(Get-ChildItem -Path "$buildDir\gen" -Recurse -Filter *.java | ForEach-Object { $_.FullName })
& javac --release 17 -encoding UTF-8 -cp $androidJar -d "$buildDir\obj" @($javaFiles + $genFiles)
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "[4/6] d8..."
$classFiles = @(Get-ChildItem -Path "$buildDir\obj" -Recurse -Filter *.class | ForEach-Object { $_.FullName })
& $d8 --lib $androidJar --min-api 24 --output "$buildDir\dex" @classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "[5/6] Pack classes.dex & assets (forward-slash paths)..."
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open("$buildDir\base.apk", [System.IO.Compression.ZipArchiveMode]::Update)
try {
  $filesToAdd = @{
    "classes.dex"            = "$buildDir\dex\classes.dex"
    "assets/www/index.html"       = "$webDir\index.html"
    "assets/www/glass.css"        = "$webDir\glass.css"
    "assets/www/bundle.js"        = "$webDir\bundle.js"
    "assets/www/app.js"           = "$webDir\app.js"
    "assets/www/cover-light.jpg"  = "$webDir\cover-light.jpg"
    "assets/www/cover-dark.jpg"   = "$webDir\cover-dark.jpg"
    "assets/www/app-icon.png"     = "$webDir\app-icon.png"
    "assets/eams-extract.js"      = "$webDir\eams-extract.js"
    "assets/eams-exam-extract.js" = "$webDir\eams-exam-extract.js"
    "assets/eams-find.js"    = "$webDir\eams-find.js"
    "assets/eams-query.js"   = "$webDir\eams-query.js"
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

Write-Host "[6/6] zipalign & sign..."
& $zipalign -f -p 4 "$buildDir\base.apk" "$buildDir\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

$outPath = Join-Path $root $OutApk
$debugKs = Join-Path $releaseDir "debug.keystore"
if ($KsPass -ne "") {
  $ks = Join-Path $env:LOCALAPPDATA "glassclass\release.keystore"
  & $apksigner sign --ks $ks --ks-pass "pass:$KsPass" --out $outPath "$buildDir\aligned.apk"
} else {
  if (-not (Test-Path $debugKs)) {
    & keytool -genkeypair -v -keystore $debugKs -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=GlassClass Debug, OU=Dev, O=Local, L=NA, ST=NA, C=CN" | Out-Null
  }
  & $apksigner sign --ks $debugKs --ks-pass pass:android --key-pass pass:android --out $outPath "$buildDir\aligned.apk"
}
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }

& $apksigner verify --verbose $outPath
Write-Host "APK ready: $outPath"
