# Starts the website on Windows. Used by start-windows.cmd.
#
# Finds Node.js 22.12 or newer: first a copy kept in this folder (.runtime\), then one installed on the
# computer. If neither is there, it offers to download the official Node.js LTS from nodejs.org into
# .runtime\, checks it against nodejs.org's published SHA-256 checksums, and uses it from there.
# Nothing is installed system-wide and no admin rights are needed.
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Rest)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $Root
$NodeLine = 'v24'
$Arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
$Runtime = Join-Path $Root ".runtime\node-win-$Arch"

function Test-Node([string]$Exe) {
  try {
    & $Exe -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)" 2>$null
    return $LASTEXITCODE -eq 0
  } catch { return $false }
}

function Get-PortableNode {
  $base = "https://nodejs.org/dist/latest-$NodeLine.x"
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ("brighton-node-" + [Guid]::NewGuid())
  New-Item -ItemType Directory -Path $tmp | Out-Null
  try {
    Write-Host "Downloading Node.js ($NodeLine LTS) for win-$Arch from nodejs.org ..."
    $sums = (Invoke-WebRequest -UseBasicParsing "$base/SHASUMS256.txt").Content
    $line = ($sums -split "`n") | Where-Object { $_ -match "node-v[0-9.]+-win-$Arch\.zip$" } | Select-Object -First 1
    if (-not $line) { throw "nodejs.org has no download for win-$Arch." }
    $expected, $file = $line.Trim() -split '\s+'
    $zip = Join-Path $tmp $file
    Invoke-WebRequest -UseBasicParsing "$base/$file" -OutFile $zip
    $actual = (Get-FileHash -Algorithm SHA256 $zip).Hash.ToLower()
    if ($actual -ne $expected.ToLower()) { throw "The download did not match nodejs.org's checksum, so it was not used." }
    Expand-Archive -Path $zip -DestinationPath $tmp
    $dir = Join-Path $tmp ($file -replace '\.zip$', '')
    if (Test-Path $Runtime) { Remove-Item -Recurse -Force $Runtime }
    New-Item -ItemType Directory -Path (Join-Path $Runtime 'node_modules') | Out-Null
    Copy-Item (Join-Path $dir 'node.exe') $Runtime
    Copy-Item (Join-Path $dir 'LICENSE') $Runtime
    Copy-Item -Recurse (Join-Path $dir 'node_modules\npm') (Join-Path $Runtime 'node_modules\npm')
    Write-Host "Node.js saved in .runtime\ (checksum verified). It will be reused next time, even offline."
  } finally {
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  }
}

$Node = $null
$portable = Join-Path $Runtime 'node.exe'
$system = Get-Command node -ErrorAction SilentlyContinue
if ((Test-Path $portable) -and (Test-Node $portable)) { $Node = $portable }
elseif ($system -and (Test-Node $system.Source)) { $Node = $system.Source }
else {
  Write-Host "This computer doesn't have Node.js 22.12 or newer, which the website needs to run."
  $answer = if ($env:BRIGHTON_AUTO_NODE -eq '1') { 'y' } else { Read-Host 'Download it into this folder now (a download of about 50 MB; nothing is installed on the computer)? [Y/n]' }
  if ($answer -eq '' -or $answer -match '^[Yy]') {
    try { Get-PortableNode; $Node = $portable } catch { Write-Host $_.Exception.Message -ForegroundColor Red }
  }
  if (-not $Node) { Write-Host 'Install Node.js LTS from https://nodejs.org, then run this file again.'; exit 1 }
}

& $Node (Join-Path $Root 'scripts\portable\start.mjs') @Rest
exit $LASTEXITCODE
