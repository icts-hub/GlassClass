param(
  [ValidateSet("patch", "minor", "major", "web")]
  [string]$Bump = "patch",
  [string]$Notes = "",
  [string]$Channel = ""
)
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$verPath = Join-Path $root "version.json"
$manifestPath = Join-Path $root "project\android-app\AndroidManifest.xml"

if (-not (Test-Path $verPath)) { throw "Missing version.json at $verPath" }
$v = Get-Content -Raw -Encoding UTF8 $verPath | ConvertFrom-Json

$parts = ($v.versionName -split '\.') | ForEach-Object { [int]$_ }
while ($parts.Count -lt 3) { $parts += 0 }
$wParts = ($v.webVersion -split '\.') | ForEach-Object { [int]$_ }
while ($wParts.Count -lt 4) { $wParts += 0 }

if ($Bump -eq "major") {
  $parts[0] += 1; $parts[1] = 0; $parts[2] = 0
  $v.versionName = "$($parts[0]).$($parts[1]).$($parts[2])"
  $v.versionCode = [int]$v.versionCode + 1
  $v.webVersion = "$($v.versionName).1"
  $v.minNativeCode = [int]$v.versionCode
} elseif ($Bump -eq "minor") {
  $parts[1] += 1; $parts[2] = 0
  $v.versionName = "$($parts[0]).$($parts[1]).$($parts[2])"
  $v.versionCode = [int]$v.versionCode + 1
  $v.webVersion = "$($v.versionName).1"
  $v.minNativeCode = [int]$v.versionCode
} elseif ($Bump -eq "patch") {
  $parts[2] += 1
  $v.versionName = "$($parts[0]).$($parts[1]).$($parts[2])"
  $v.versionCode = [int]$v.versionCode + 1
  $v.webVersion = "$($v.versionName).1"
} elseif ($Bump -eq "web") {
  $wParts[3] += 1
  $v.webVersion = "$($parts[0]).$($parts[1]).$($parts[2]).$($wParts[3])"
}

if ($Channel -ne "") { $v.channel = $Channel }
if ($Notes -ne "") { $v.releaseNotes = $Notes }

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($verPath, ($v | ConvertTo-Json -Depth 6) + "`n", $utf8NoBom)

$manifestText = [System.IO.File]::ReadAllText($manifestPath, $utf8NoBom)
$manifestText = [regex]::Replace($manifestText, 'android:versionCode="\d+"', "android:versionCode=`"$($v.versionCode)`"")
$manifestText = [regex]::Replace($manifestText, 'android:versionName="[^"]+"', "android:versionName=`"$($v.versionName)`"")
[System.IO.File]::WriteAllText($manifestPath, $manifestText, $utf8NoBom)

Write-Host "Bumped ($Bump): v$($v.versionName) (code $($v.versionCode)) / web $($v.webVersion)"
