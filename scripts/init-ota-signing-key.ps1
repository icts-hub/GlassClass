param(
  [string]$OutPrivatePem = (Join-Path $env:LOCALAPPDATA "glassclass\ota-signing-private.pem"),
  [switch]$PinToApp
)
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$outDir = Split-Path -Parent $OutPrivatePem
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Force -Path $outDir | Out-Null }

if (Test-Path $OutPrivatePem) {
  throw "Private key already exists at $OutPrivatePem. Remove it manually if you intentionally want to rotate keys."
}

$js = @"
const crypto = require('crypto');
const fs = require('fs');
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'der' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
});
fs.writeFileSync(process.argv[1], privateKey, { mode: 0o600 });
console.log(publicKey.toString('base64'));
"@

$spkiB64 = (& node -e $js $OutPrivatePem).Trim()
if ($LASTEXITCODE -ne 0 -or -not $spkiB64) { throw "Failed to generate RSA-2048 OTA signing keypair" }

Write-Host ""
Write-Host "RSA-2048 OTA Signing Keypair Ready:" -ForegroundColor Green
Write-Host "  Private PEM (keep outside repo): $OutPrivatePem"
Write-Host "  Public SPKI Base64:              $spkiB64"

if ($PinToApp) {
  $stringsPath = Join-Path $root "project\android-app\res\values\strings.xml"
  $xml = Get-Content -Raw -Encoding UTF8 $stringsPath
  $updated = [regex]::Replace($xml, '(<string name="ota_public_key_spki"[^>]*>).*?(</string>)', "`$1$spkiB64`$2")
  $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText($stringsPath, $updated, $utf8NoBom)
  Write-Host "  Pinned public key into project\android-app\res\values\strings.xml" -ForegroundColor Cyan
}

$b64Private = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($OutPrivatePem))
Write-Host ""
Write-Host "Next steps for GitHub Actions OTA signing:" -ForegroundColor Yellow
Write-Host "  1. Add Secret OTA_SIGNING_PRIVATE_KEY_BASE64 (length $($b64Private.Length))"
Write-Host "  2. Run with -PinToApp once and commit res/values/strings.xml (only the PUBLIC key)"
Write-Host "  3. Local signed manifest build: .\build-apk.ps1 -OtaSignKeyPath `"$OutPrivatePem`""
