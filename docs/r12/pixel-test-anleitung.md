# Pixel-Prüfung über Weg A — Schritt für Schritt (R12.19d)

Für: **Google Pixel 10 Pro XL** am **Lenovo mit Windows 11 und WSL2
(Ubuntu 24.04)**. Weg A = USB-Kabel und Chrome Remote Debugging; das Telefon
öffnet die App unter `http://localhost:4173`, die Verbindung läuft nur über
das Kabel (`adb reverse`). Kein Tunnel, keine externe Bereitstellung
(Freigabe: `docs/r13/entscheidungen-2026-12-20.md` Punkt 4; Weg B und C
bleiben zurückgestellt).

`localhost` ist für Chrome ein **sicherer Kontext**: Kamera, Service Worker
und Offline-Cache verhalten sich wie unter HTTPS. Eine Heimnetzadresse wie
`http://192.168.…` ginge **nicht** (keine Kamera).

Kurzfassung, wenn alles eingerichtet ist:

```bash
# in WSL2, im Projektordner:
scripts/pixel/start-pixel-test.sh
```

Der Befehl baut, startet den Server, ruft die Windows-Seite auf (adb, Weiterleitung,
Chrome) und öffnet am Telefon den Prüfmodus. Dort: **«Geführter Testablauf»**.

---

## 1. Einmalig: Telefon vorbereiten

1. Pixel: **Einstellungen → Über das Telefon** → sieben Mal auf
   **«Build-Nummer»** tippen, PIN eingeben. «Du bist jetzt Entwickler».
2. **Einstellungen → System → Entwickleroptionen → «USB-Debugging»** an.
3. Empfohlen in den Entwickleroptionen: **«Bildschirm aktiv lassen»** an
   (beim Laden bleibt der Bildschirm an). Für die Akkumessung (Schritt 14)
   später wieder aus und das Kabel abziehen.
4. Ein **Datenkabel** USB-C ↔ USB-C/A bereitlegen (reine Ladekabel gehen nicht).

## 2. Einmalig: Rechner vorbereiten

### 2.1 WSL2 und Ubuntu 24.04

Falls noch nicht vorhanden, in Windows (PowerShell als Administrator):

```powershell
wsl --install -d Ubuntu-24.04
```

Projekt **im Linux-Dateisystem** ablegen (z. B. `~/kydon`), nicht unter
`/mnt/c/…` — das ist um ein Vielfaches schneller.

### 2.2 Node.js und Abhängigkeiten (in WSL)

```bash
cd ~/kydon
scripts/pixel/install-wsl.sh            # Node 22 über nvm, falls nötig; npm ci
```

`--dry-run` zeigt nur, was passieren würde.

### 2.3 Netzwerk WSL2 ↔ Windows

Der Server läuft in WSL2; adb läuft unter Windows. Windows muss den Server
deshalb unter `http://localhost:4173` erreichen. Zwei Wege, beide gehen:

| Modus | Einstellung in `%UserProfile%\.wslconfig` | Bemerkung |
|---|---|---|
| **mirrored** (empfohlen, Windows 11 22H2+) | `[wsl2]`<br>`networkingMode=mirrored` | WSL teilt sich die Netzwerkschnittstellen mit Windows; `localhost` ist in beiden dasselbe. |
| **NAT** (Standard) | `[wsl2]`<br>`localhostForwarding=true` (Standard) | Windows leitet `localhost:<Port>` an WSL weiter. |

Nach einer Änderung: `wsl --shutdown` in PowerShell, WSL neu öffnen. Welcher
Modus aktiv ist, zeigt der Startbefehl (`wslinfo --networking-mode`), und die
Windows-Seite prüft die Erreichbarkeit, bevor sie weitermacht.

Der Server bindet standardmäßig nur an `127.0.0.1` (nicht ins Heimnetz).
Erreicht Windows ihn im NAT-Modus trotzdem nicht: `--host 0.0.0.0` (dann ist
er im virtuellen WSL-Netz sichtbar, nicht im Heimnetz).

### 2.4 adb: unter Windows (empfohlen) oder in WSL

**Empfehlung: adb unter Windows.** Das USB-Gerät gehört Windows; die
Freigabe «USB-Debugging zulassen?» und Chromes `chrome://inspect` sehen das
Telefon direkt. Die Windows-Seite (`start-pixel-test.ps1`) sucht adb und
richtet es ein:

- adb im `PATH`, in der winget-Ablage, im Android SDK oder unter
  `C:\platform-tools` → wird verwendet.
- fehlt es und gibt es `winget`: nach Rückfrage
  `winget install --id Google.PlatformTools --exact`.
- sonst: Download von der offiziellen Seite
  <https://developer.android.com/tools/releases/platform-tools>
  («SDK Platform-Tools for Windows»), ZIP nach `C:\platform-tools` entpacken.

**Ausweichweg: adb in WSL über usbipd** (nur, wenn adb unter Windows nicht
gehen soll): `winget install usbipd`, dann in PowerShell als Administrator
`usbipd list`, `usbipd bind --busid <ID>`, `usbipd attach --wsl --busid <ID>`;
in WSL `sudo apt install adb`. Nachteile: das Telefon ist dann für Windows
weg (kein `chrome://inspect` unter Windows), nach jedem Abstecken neu
anhängen. Der Startbefehl erkennt diesen Fall nicht automatisch unter WSL;
mit `--no-windows` starten und in WSL selbst `adb reverse tcp:4173 tcp:4173`.
Unter reinem Linux (kein WSL) richtet der Startbefehl `adb reverse` selbst ein.

## 3. Starten

1. Telefon per Kabel anschließen, entsperren. Bei der Rückfrage
   **«USB-Debugging zulassen?»** → «Immer von diesem Computer zulassen» →
   **Zulassen**.
2. In WSL im Projektordner:

   ```bash
   scripts/pixel/start-pixel-test.sh
   ```

   Er macht nacheinander:

   1. Umgebung prüfen (WSL, Node ≥ 20, Abhängigkeiten, Port 4173 frei)
   2. Produktionsbau mit `scripts/pruefbau.sh` (Prüfschalter wie in den
      Prüffällen); prüft, dass MediaPipe-Laufzeit und Modelle lite/full im Bau
      liegen
   3. Server auf Port 4173 (siehe §6 zur Header-Frage)
   4. Header-Probe: zeigt, ob CSP, Permissions-Policy usw. ankommen
   5. Windows-Seite: `scripts/pixel/start-pixel-test.ps1` über
      `powershell.exe` — adb finden, Erreichbarkeit prüfen, `adb devices`,
      `adb reverse tcp:4173 tcp:4173`, Prüfmodus am Telefon öffnen,
      Chrome mit `chrome://inspect/#devices` öffnen
   6. Anweisungen; der Server läuft, bis **Strg+C** (hebt die Weiterleitung auf)

   Optionen: `--port 4174`, `--no-build` (vorhandenen Bau nehmen),
   `--no-windows`, `--dry-run` (nur anzeigen), `--help`.

3. Geht der automatische Aufruf der Windows-Seite nicht (z. B. WSL-Interop
   aus), in Windows im Explorer `\\wsl.localhost\Ubuntu-24.04\home\<name>\kydon\scripts\pixel`
   öffnen und **`start-pixel-test.cmd`** doppelklicken (oder in PowerShell
   `.\start-pixel-test.ps1 -Port 4173`). `-DryRun` zeigt nur an.

## 4. In der App

1. Am Telefon öffnet sich `http://localhost:4173/profil/pruefmodus` (sonst
   von Hand eintippen). Anmelden — am besten mit einem **Testkonto**.
2. Beim ersten «Kamera öffnen» den Zugriff **erlauben**.
3. Kasten **«Geführter Testablauf»**: Schritt antippen, Anleitung lesen,
   Knopf des Schritts tippen, ausführen, dann **Ergebnis** (Bestanden / Mangel /
   Nicht geprüft) und **Notiz**. «Weiter» geht zum nächsten Schritt. Der
   Fortschritt bleibt auf dem Telefon gespeichert, auch nach Neuladen.

| Nr. | Schritt | Was die App selbst erfasst |
|---|---|---|
| 1 | Kamera-Grundfunktion | Durchgang: Kamera, Bildrate, Erkennungsrate, Modell |
| 2 | Front- und Rückkamera | welche Kameras liefen (vorn/hinten) |
| 3 | Skelettdarstellung | Anteil der Bilder mit Person, Sichtbarkeit |
| 4–8 | Kniebeugen, Liegestütze, Bizepscurls, Ausfallschritte, Schulterdrücken | **Prüfer trägt die tatsächliche Zahl ein**; App vergleicht mit der gezählten Zahl (erkannt / tatsächlich / zu viel / zu wenig) |
| 9 | Fehlerhafte Kameraperspektiven | je Perspektive ein Durchgang; Aufstellhilfe, Verluste |
| 10 | Verdeckungen | Durchgang, Erkennungsanteil |
| 11 | Trackingverlust | Zahl und Dauer der Verluste |
| 12 | Wiederholtes Öffnen und Schließen | Zähler der Zyklen (mind. 20), ob Kamera und Erkennung jedes Mal liefen, JS-Speicher beim Schließen (nur Chrome, grob gerundet; sonst «nicht verfügbar») |
| 13 | Modellvergleich lite/full/heavy | Messwerte des Kastens «Kameraleistung» (lite/full × GPU/CPU); **heavy ist im Bau nicht enthalten** und steht als «nicht verfügbar» |
| 14 | Leistungsaufnahme und Wärme | ob Akku, CPU-Druck, JS-Speicher im Browser verfügbar sind; Werte der jüngsten Messung (§5c). **Temperatur gibt der Browser nicht heraus** — nie geschätzt |

Hinweise:

- Bei 4–8 **−1/+1 nicht benutzen**: die Abweichung ist das Ergebnis.
- Schritt 14: Messung nach `docs/r12/echtgeraete-pruefmodus.md` §5c (Kabel ab,
  10 min Kamerazählung oder fünf Videoanalysen), danach mit Kabel zurück und
  «Angebot des Browsers prüfen». Werte von außen (nur mit Kabel, vor und nach
  der Messung) gehören in die Notiz:
  `adb shell dumpsys battery` (Temperatur in Zehntelgrad) und
  `adb shell dumpsys thermalservice`.
- Mitschauen am Rechner: Chrome `chrome://inspect/#devices` → beim Telefon
  **«inspect»** (Konsole, Netzwerk, Speicher).

## 5. Export auf den Rechner holen und ablegen

1. In der App im Ablauf **«Ablauf als JSON»** (alle Prüfmodus-Daten samt
   Ablauf) und **«Ablauf als CSV»** (eine Zeile je Schritt) tippen. Die
   Dateien landen am Telefon unter **Downloads**
   (`kydon-pruefablauf-<Zeit>.json/.csv`; die bisherigen Exporte heißen
   `kydon-pruefmodus-…`).
2. In Windows: `scripts\pixel\start-pixel-test.cmd -Pull` — holt alle
   `kydon-pruefmodus-*` und `kydon-pruefablauf-*` aus `/sdcard/Download` per
   `adb pull` nach `Dokumente\KYDON-Pixel-Test\<Datum>\` (anderer Ort:
   `-PullTo <Ordner>`).
   Alternativ: Telefon im Explorer öffnen (USB-Modus «Dateiübertragung») →
   `Download`.
3. **Ablage:** die Dateien zurückgeben (z. B. als Anhang); **nicht** ins
   Repository legen (Messdaten eines Menschen, wenn auch ohne Video). Dazu
   eine Notiz: Telefon, Android- und Chrome-Fassung (zeigt der Prüfmodus
   unter «Gerät»), Raumtemperatur, Besonderheiten.

## 6. Server und Auslieferungsheader

Die echte Auslieferung setzt die Header aus `public/_headers` (CSP,
Permissions-Policy für Kamera/Mikrofon/Standort, COOP, CORP …). Der
Startbefehl nimmt den **auslieferungsnahen Prüfserver aus R12.19h**, sobald er
im Projekt liegt (gesucht: `scripts/pruefserver.mjs`,
`scripts/r12/pruefserver.mjs`, `scripts/auslieferung/pruefserver.mjs`,
`scripts/serveDist.mjs`, oder ausdrücklich `KYDON_PIXEL_SERVER=<Skript>`;
Aufruf `node <Skript> --dist <DIR> --port <PORT> --host <ADR>`).

**Stand jetzt (R12.19d): dieser Server ist noch nicht im Projekt.** Der
Startbefehl nimmt deshalb `vite preview` und sagt das beim Start deutlich:
**`vite preview` liefert die Header aus `public/_headers` nicht aus.** Was am
Telefon dann geht, kann unter den echten Auslieferungsbedingungen trotzdem
scheitern (genau der Befund aus R12.19: Videoanalyse ging in Tests, nicht in
der Auslieferung). Die Header-Probe im Schritt 4 zeigt, welche Header
tatsächlich ankommen. Nach dem Merge von R12.19h ist nichts weiter zu tun,
falls sein Skript einen der Namen oben trägt — sonst `KYDON_PIXEL_SERVER`
setzen oder die Kandidatenliste in `start-pixel-test.sh` ergänzen.

## 7. Fehlerbehebung

| Zeichen | Ursache | Abhilfe |
|---|---|---|
| `Port 4173 ist belegt` | Server läuft schon (anderes Terminal) | dort Strg+C, oder `--port 4174` (Windows-Seite bekommt den Port automatisch) |
| Windows-Seite: `http://localhost:4173 nicht erreichbar` | WSL-Netz leitet nicht weiter | `.wslconfig` (§2.3), `wsl --shutdown`; im NAT-Modus `--host 0.0.0.0` |
| `adb fehlt` | Platform Tools nicht installiert | winget-Rückfrage mit «j» beantworten oder ZIP nach `C:\platform-tools` (§2.4) |
| `kein Geraet` | USB-Debugging aus, Ladekabel, Telefon gesperrt | §1; anderes Kabel; Telefon entsperren |
| `unauthorized` | Freigabe nicht bestätigt | am Telefon «USB-Debugging zulassen?» → Zulassen; sonst Entwickleroptionen → «USB-Debugging-Autorisierungen widerrufen», Kabel neu |
| `offline` | Verbindung hängt | Kabel neu stecken; `adb kill-server` |
| `Mehrere Geraete` | Emulator oder zweites Telefon | `start-pixel-test.cmd -Serial <Kennung>` (Kennung aus `adb devices`) |
| Seite lädt nicht am Telefon | Weiterleitung weg (Kabel ab, adb neu gestartet) | Windows-Seite erneut: `start-pixel-test.cmd` |
| Kamera: «Zugriff verweigert» | Berechtigung abgelehnt | Schloss-Symbol in der Adressleiste → Berechtigungen → Kamera → Zulassen, neu öffnen |
| Kamera: «Die Erkennung läuft auf diesem Gerät nicht» | Modell oder MediaPipe-Laufzeit fehlt im Bau | Startbefehl bricht in Schritt 2 ab, wenn sie fehlen; `npm ci`, neu bauen |
| Alte Fassung trotz neuem Bau | Service Worker hält die alte | Chrome am Telefon: Seite neu laden; notfalls Website-Einstellungen → Daten löschen |
| PowerShell: «Ausführung von Skripts ist deaktiviert» | Ausführungsrichtlinie | `start-pixel-test.cmd` nehmen (setzt `-ExecutionPolicy Bypass` nur für diesen Aufruf) |
| `chrome://inspect` zeigt das Telefon nicht | adb läuft in WSL (usbipd) | Empfehlung §2.4: adb unter Windows |

## 8. Was hier geprüft ist und was nicht

- `start-pixel-test.sh`: Syntax (`bash -n`), Trockenlauf und echter
  Serverstart mit Header-Probe in der Entwicklungsumgebung (Linux ohne WSL,
  ohne Telefon). Nicht geprüft: WSL-Erkennung und der Aufruf der
  Windows-Seite (kein Windows vorhanden).
- `start-pixel-test.ps1` / `.cmd`: nur sorgfältig gelesen; eine
  PowerShell zum Prüfen der Syntax gab es in der Entwicklungsumgebung nicht.
  Erster Lauf am Lenovo bitte mit `-DryRun`.
- Geführter Ablauf in der App: Prüffälle `tests/pixelProtocol.spec.ts`
  (rein) und `tests/pixelProtocolCamera.spec.ts` (künstliche Kamera,
  inklusive 20 Zyklen Öffnen/Schließen). Die künstliche Kamera zeigt keinen
  Menschen — ob richtig gezählt wird, zeigt nur das Pixel.
