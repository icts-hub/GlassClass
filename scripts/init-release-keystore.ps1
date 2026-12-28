param(
  [Parameter(Mandatory = $true)]
  [string]$StorePass,
  [string]$Alias = "glassclass",
  [string]$OutPath = "",
  [string]$DName = "CN=GlassClass, OU=Mobile, O=icts-hub, L=XiAn, ST=Shaanxi, C=CN"
)
$ErrorActionPreference = "Stop"

if ($StorePass.Length -lt 6) {
  throw "StorePass must be at least 6 characters."
}
if (-not $OutPath) {
  $dir = Join-Path $env:LOCALAPPDATA "glassclass"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $OutPath = Join-Path $dir "release.keystore"
}
if (Test-Path $OutPath) {
  throw "Keystore already exists at $OutPath (refusing to overwrite an active signing key!)."
}

& keytool -genkeypair -v `
  -keystore $OutPath `
  -storetype PKCS12 `
  -storepass $StorePass `
  -alias $Alias `
  -keypass $StorePass `
  -keyalg RSA -keysize 2048 -validity 10950 `
  -dname $DName

if ($LASTEXITCODE -ne 0) { throw "keytool failed" }

Write-Host ""
Write-Host "=== Release Keystore Created ==="
Write-Host "Path:  $OutPath"
Write-Host "Alias: $Alias"
Write-Host ""
Write-Host "=== Signing Fingerprint ==="
& keytool -list -v -keystore $OutPath -storepass $StorePass -alias $Alias | Select-String "SHA256:|Valid from:"

$b64 = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($OutPath))
$b64Out = "$OutPath.base64.txt"
[System.IO.File]::WriteAllText($b64Out, $b64)
Write-Host ""
Write-Host "=== Next Steps for GitHub Actions OTA Releases ==="
Write-Host "1. Base64 exported locally (DO NOT COMMIT) to: $b64Out"
Write-Host "2. Add these 4 Repository Secrets in GitHub (icts-hub/GlassClass -> Settings -> Secrets -> Actions):"
Write-Host "   - ANDROID_KEYSTORE_BASE64 : contents of $b64Out"
Write-Host "   - ANDROID_KEYSTORE_PASS   : your StorePass"
Write-Host "   - ANDROID_KEY_ALIAS       : $Alias"
Write-Host "   - ANDROID_KEY_PASS        : your StorePass"
Write-Host "3. Local release build command:"
Write-Host "   powershell -ExecutionPolicy Bypass -File .\build-apk.ps1 -KeystorePath `"$OutPath`" -KeyAlias `"$Alias`" -KsPass `"<StorePass>`""
