<#
  KYDON - Pixel-Pruefung ueber Weg A (R12.19d), Windows-Seite.

  Wird von scripts/pixel/start-pixel-test.sh (WSL2) automatisch aufgerufen,
  laeuft aber auch allein (Doppelklick auf start-pixel-test.cmd oder in PowerShell).

    .\start-pixel-test.ps1                 # Standard: Port 4173
    .\start-pixel-test.ps1 -Port 4174
    .\start-pixel-test.ps1 -DryRun         # nur pruefen und anzeigen
    .\start-pixel-test.ps1 -Remove         # Weiterleitung aufheben
    .\start-pixel-test.ps1 -Pull           # Exportdateien vom Telefon holen

  Schritte:
    1. Android Platform Tools (adb) finden; fehlen sie: Installation ueber winget
       (nur nach Rueckfrage), sonst Hinweis auf die offizielle Google-Seite.
    2. Pruefen, ob Windows den Server unter http://localhost:<Port> erreicht
       (WSL2: localhostForwarding oder networkingMode=mirrored).
    3. adb devices -> genau ein freigegebenes Telefon.
    4. adb reverse tcp:<Port> tcp:<Port> - das Telefon erreicht http://localhost:<Port>
       (sicherer Kontext: Kamera und Service Worker gehen).
    5. Optional die Pruefseite am Telefon oeffnen; Chrome am Rechner mit
       chrome://inspect/#devices oeffnen.

  Kein Tunnel, keine externe Bereitstellung: alles laeuft ueber das USB-Kabel.
  Absichtlich nur ASCII in dieser Datei (Windows PowerShell 5.1 liest Dateien
  ohne BOM nicht als UTF-8). Anleitung: docs/r12/pixel-test-anleitung.md
#>
[CmdletBinding()]
param(
  [ValidateRange(1024, 65535)][int]$Port = 4173,
  [string]$Serial = '',
  [string]$OpenPath = '/profil/pruefmodus',
  [string]$PullTo = '',
  [switch]$SkipServerCheck,
  [switch]$SkipChrome,
  [switch]$NoInstall,
  [switch]$DryRun,
  [switch]$Remove,
  [switch]$Pull
)

$ErrorActionPreference = 'Stop'
$PlatformToolsUrl = 'https://developer.android.com/tools/releases/platform-tools'

function Say([string]$t) { Write-Host ''; Write-Host "> $t" -ForegroundColor Cyan }
function Ok([string]$t) { Write-Host "  [ok] $t" -ForegroundColor Green }
function Warn([string]$t) { Write-Host "  [!]  $t" -ForegroundColor Yellow }
function Fail([string]$t, [int]$code = 1) { Write-Host "  [x]  $t" -ForegroundColor Red; exit $code }

# ---------------------------------------------------------------------------
# adb finden (PATH, winget-Verknuepfung, Android SDK, Programme)
function Find-Adb {
  $cmd = Get-Command adb -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @()
  if ($env:LOCALAPPDATA) {
    $candidates += Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links\adb.exe'
    $candidates += Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
    $wingetPkgs = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'
    if (Test-Path $wingetPkgs) {
      $found = Get-ChildItem -Path $wingetPkgs -Filter 'adb.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
      if ($found) { $candidates += $found.FullName }
    }
  }
  if ($env:ProgramFiles) { $candidates += Join-Path $env:ProgramFiles 'platform-tools\adb.exe' }
  $candidates += 'C:\platform-tools\adb.exe'
  foreach ($c in $candidates) { if ($c -and (Test-Path $c)) { return $c } }
  return $null
}

function Invoke-Adb([string[]]$AdbArgs) {
  $all = @()
  if ($script:Serial) { $all += @('-s', $script:Serial) }
  $all += $AdbArgs
  if ($DryRun) { Write-Host "  (Trockenlauf) adb $($all -join ' ')"; return '' }
  # adb schreibt Hinweise nach stderr; das ist kein Fehler (Windows PowerShell 5.1 machte sonst eine Ausnahme daraus).
  $ErrorActionPreference = 'Continue'
  $out = & $script:Adb @all 2>&1
  if ($LASTEXITCODE -ne 0) { throw "adb $($all -join ' ') -> $out" }
  return ($out | Out-String).Trim()
}

Say '1/5 Android Platform Tools (adb)'
$script:Adb = Find-Adb
if (-not $script:Adb) {
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget -and -not $NoInstall -and -not $DryRun) {
    Warn 'adb nicht gefunden. Installation ueber winget (Paket Google.PlatformTools, Quelle: Google)?'
    $answer = Read-Host '  Jetzt installieren? [j/N]'
    if ($answer -match '^(j|ja|y|yes)$') {
      & winget install --id Google.PlatformTools --exact --accept-source-agreements --accept-package-agreements
      $script:Adb = Find-Adb
    }
  } elseif ($winget -and $DryRun) {
    Write-Host '  (Trockenlauf) winget install --id Google.PlatformTools --exact'
  }
  if (-not $script:Adb -and -not $DryRun) {
    Write-Host "  Bitte die Android SDK Platform Tools von der offiziellen Seite laden:"
    Write-Host "    $PlatformToolsUrl"
    Write-Host "  ZIP entpacken nach C:\platform-tools (dort wird adb.exe gesucht) und erneut starten."
    Fail 'adb fehlt' 2
  }
}
if ($script:Adb) {
  Ok "adb: $($script:Adb)"
  if (-not $DryRun) { Ok ((& $script:Adb version | Select-Object -First 1) -as [string]) }
} else {
  Warn 'adb fehlt (Trockenlauf: weiter mit Platzhalter)'
  $script:Adb = 'adb'
}

# ---------------------------------------------------------------------------
if ($Remove) {
  Say "Weiterleitung aufheben (tcp:$Port)"
  try { Invoke-Adb @('reverse', '--remove', "tcp:$Port") | Out-Null; Ok 'aufgehoben' } catch { Warn "$_" }
  exit 0
}

# ---------------------------------------------------------------------------
if ($Pull) {
  Say 'Exportdateien vom Telefon holen (Ordner Download)'
  if (-not $PullTo) { $PullTo = Join-Path ([Environment]::GetFolderPath('MyDocuments')) ("KYDON-Pixel-Test\" + (Get-Date -Format 'yyyy-MM-dd')) }
  if (-not $DryRun) { New-Item -ItemType Directory -Force -Path $PullTo | Out-Null }
  $list = Invoke-Adb @('shell', 'ls', '/sdcard/Download/')
  $files = @($list -split "`r?`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ -match '^kydon-(pruefmodus|pruefablauf)-.*\.(json|csv)$' })
  if ($files.Count -eq 0 -and -not $DryRun) { Fail 'Keine kydon-pruefmodus-* / kydon-pruefablauf-* Dateien in /sdcard/Download gefunden. Zuerst in der App exportieren.' 4 }
  foreach ($f in $files) { Invoke-Adb @('pull', "/sdcard/Download/$f", (Join-Path $PullTo $f)) | Out-Null; Ok $f }
  Ok "abgelegt in: $PullTo"
  Write-Host '  Hinweis: Die Dateien enthalten Messdaten der Technik, keine Videos. Nicht ins Repository legen.'
  exit 0
}

# ---------------------------------------------------------------------------
Say "2/5 Server unter http://localhost:$Port von Windows aus"
if ($SkipServerCheck -or $DryRun) {
  Warn 'uebersprungen'
} else {
  $reached = $false
  foreach ($i in 1..10) {
    try {
      $r = Invoke-WebRequest -Uri "http://localhost:$Port/" -UseBasicParsing -TimeoutSec 3
      if ($r.StatusCode -eq 200) { $reached = $true; break }
    } catch { Start-Sleep -Milliseconds 500 }
  }
  if (-not $reached) {
    Write-Host '  Windows erreicht den Server in WSL2 nicht unter localhost. Moeglichkeiten:'
    Write-Host '   a) Laeuft scripts/pixel/start-pixel-test.sh in WSL noch?'
    Write-Host '   b) %UserProfile%\.wslconfig pruefen - unter [wsl2] entweder'
    Write-Host '        localhostForwarding=true     (Standard im NAT-Modus)'
    Write-Host '      oder'
    Write-Host '        networkingMode=mirrored      (Windows 11 22H2+, empfohlen)'
    Write-Host '      danach in PowerShell: wsl --shutdown, WSL neu starten.'
    Write-Host '   c) Im NAT-Modus hilft manchmal: start-pixel-test.sh --host 0.0.0.0'
    Fail "http://localhost:$Port nicht erreichbar" 3
  }
  Ok 'erreichbar'
}

# ---------------------------------------------------------------------------
Say '3/5 Telefon (adb devices)'
if (-not $DryRun) {
  & $script:Adb start-server | Out-Null
  $lines = @(& $script:Adb devices | Select-Object -Skip 1 | Where-Object { $_.Trim() -ne '' })
  $ready = @($lines | Where-Object { $_ -match "`tdevice$" } | ForEach-Object { ($_ -split "`t")[0] })
  $unauth = @($lines | Where-Object { $_ -match "`tunauthorized$" })
  $offline = @($lines | Where-Object { $_ -match "`toffline$" })
  if ($unauth.Count -gt 0) { Warn 'Telefon nicht freigegeben: am Pixel die Rueckfrage "USB-Debugging zulassen?" bestaetigen (Haken "Immer zulassen").' }
  if ($offline.Count -gt 0) { Warn 'Telefon "offline": Kabel neu stecken; am Pixel USB-Modus "Dateiuebertragung" waehlen.' }
  if ($Serial) {
    if ($ready -notcontains $Serial) { Fail "Geraet $Serial nicht bereit. Bereit: $($ready -join ', ')" 4 }
  } elseif ($ready.Count -eq 1) {
    $script:Serial = $ready[0]
  } elseif ($ready.Count -eq 0) {
    Write-Host '  Kein Telefon bereit. Am Pixel:'
    Write-Host '   - Einstellungen > Ueber das Telefon > 7x auf "Build-Nummer" (Entwickleroptionen an)'
    Write-Host '   - Einstellungen > System > Entwickleroptionen > "USB-Debugging" an'
    Write-Host '   - USB-Kabel (Datenkabel) anschliessen, Rueckfrage bestaetigen'
    Fail 'kein Geraet' 4
  } else {
    Fail "Mehrere Geraete: $($ready -join ', ') - bitte mit -Serial <Kennung> waehlen." 4
  }
  $model = Invoke-Adb @('shell', 'getprop', 'ro.product.model')
  $android = Invoke-Adb @('shell', 'getprop', 'ro.build.version.release')
  Ok "Geraet $($script:Serial): $model, Android $android"
  if ($model -notmatch 'Pixel 10 Pro XL') { Warn "Erwartet: Pixel 10 Pro XL (gemeldet: $model). Weiter moeglich, im Protokoll vermerken." }
} else {
  Write-Host '  (Trockenlauf) adb devices'
}

# ---------------------------------------------------------------------------
Say "4/5 Portweiterleitung: adb reverse tcp:$Port tcp:$Port"
Invoke-Adb @('reverse', "tcp:$Port", "tcp:$Port") | Out-Null
if (-not $DryRun) {
  $rev = Invoke-Adb @('reverse', '--list')
  if ($rev -notmatch "tcp:$Port") { Fail "Weiterleitung nicht aktiv: $rev" 5 }
  Ok "aktiv - am Telefon: http://localhost:$Port"
}

# ---------------------------------------------------------------------------
Say '5/5 Chrome'
$url = "http://localhost:$Port$OpenPath"
try {
  Invoke-Adb @('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', $url, 'com.android.chrome') | Out-Null
  if (-not $DryRun) { Ok "am Telefon geoeffnet: $url" }
} catch {
  Warn "Konnte Chrome am Telefon nicht oeffnen - bitte von Hand: $url"
}
if (-not $SkipChrome) {
  $chrome = $null
  foreach ($c in @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe")) {
    if ($c -and (Test-Path $c)) { $chrome = $c; break }
  }
  if ($DryRun) {
    Write-Host "  (Trockenlauf) $chrome chrome://inspect/#devices"
  } elseif ($chrome) {
    Start-Process -FilePath $chrome -ArgumentList 'chrome://inspect/#devices'
    Ok 'Chrome am Rechner: chrome://inspect/#devices (dort beim Telefon auf "inspect")'
  } else {
    Warn 'Chrome nicht gefunden - in Chrome oder Edge von Hand oeffnen: chrome://inspect/#devices (Edge: edge://inspect/#devices)'
  }
}

Write-Host ''
Write-Host 'Bereit. Das Kabel stecken lassen. Weiter in der App: Pruefmodus > "Gefuehrter Testablauf".'
Write-Host "Am Ende: start-pixel-test.cmd -Pull   (holt die Exportdateien), Aufheben: start-pixel-test.cmd -Remove"
exit 0
