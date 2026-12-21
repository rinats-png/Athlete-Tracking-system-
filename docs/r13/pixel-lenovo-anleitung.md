# Pixel-Prüfung am Lenovo: Schritt für Schritt (Weg A, USB)

Für: **Lenovo ThinkPad P15 Gen 2** mit Windows 11 und **WSL2 (Ubuntu 24.04)**, Telefon **Google Pixel 10 Pro XL**
per USB-Datenkabel. Alles bleibt auf diesem Rechner und am Kabel: keine Bereitstellung im Netz, kein Konto-Dienst,
keine Kamerabilder werden gespeichert oder übertragen.

Ein gemeinsamer Startbefehl führt durch alles:

```bash
scripts/pixel/start.sh <befehl>
```

Die Befehle in der Reihenfolge, in der Sie sie brauchen:

| Befehl | Was er tut | Wer tut was |
|---|---|---|
| `einrichten` | Node.js prüfen, Projekt-Pakete (`npm ci`), adb | fragt vor einer Installation |
| `usb` | prüft, ob das Telefon erreichbar ist, gibt Hinweise | Sie: Kabel, Telefon entsperren |
| `vorschau` | baut die Prüfversion und startet den lokalen Server | Server läuft, bis Sie Strg+C drücken |
| `kamera` | Kamera-Prüfmodus am Telefon öffnen | Sie: Kamera-Erlaubnis, Bedienung der App |
| `modelle` | Modellvergleich: Offline-Prüfung und Plan | nichts |
| `leistung` | Leistungstest und Dauerlauf am Telefon | Sie: Telefon ruhig halten, Aufgaben beachten |
| `export` | letzten Lauf in einen Ordner kopieren, mit Prüfsummen | nichts |
| `zusammenfassung` | schreibt `zusammenfassung.md` in den Ergebnisordner | nichts |
| `alles` | Abfolge der obigen Schritte (ohne Kamera-Prüfmodus) | Sie bei den Aufgaben der Messung |
| `hilfe` | alle Befehle und Optionen | |

**Probelauf zuerst:** jeder Befehl nimmt `--trocken`. Dann zeigt er nur, was er täte, und ruft nichts auf.

```bash
scripts/pixel/start.sh alles --trocken
```

---

## Schritt 0: Projekt und Branch

Das Projekt in Ubuntu im Linux-Dateisystem anlegen (unter `~/…`, nicht unter `/mnt/c`: das ist deutlich schneller).
Den Branch auschecken, den Sie bekommen haben, und in den Projektordner wechseln:

```bash
cd ~/Athlete-Tracking-system-
git status            # sollte «nothing to commit» zeigen
```

## Schritt 1: Telefon vorbereiten (einmalig)

1. **Einstellungen → Über das Telefon** → siebenmal auf **«Build-Nummer»** tippen, PIN eingeben.
2. **Einstellungen → System → Entwickleroptionen → «USB-Debugging»** einschalten.
3. **Datenkabel** (USB-C) bereitlegen. Reine Ladekabel funktionieren nicht.
4. Akku über 30 %. Telefon **entsperren und entsperrt lassen**.
5. Chrome muss installiert sein. Ein Stativ oder etwas zum Anlehnen bereithalten.

## Schritt 2: WSL2 im «mirrored»-Netzwerk (einmalig)

Der Chrome-Port am Telefon erreicht WSL2 nur in diesem Modus. In Windows die Datei
`%UserProfile%\.wslconfig` anlegen oder ergänzen:

```ini
[wsl2]
networkingMode=mirrored
```

Danach in **Windows-PowerShell**: `wsl --shutdown`, dann Ubuntu wieder öffnen.

## Schritt 3: Einrichten (einmalig)

```bash
scripts/pixel/start.sh einrichten
```

Der Befehl prüft Node.js (mindestens Version 20), installiert die Projekt-Pakete mit `npm ci` (ohne sudo) und sucht
adb.

- **adb fehlt:** der Befehl fragt, ob er `android-tools-adb` per apt installieren soll (das braucht sudo). Nur mit `j`
  wird installiert. Ohne Frage (wenn das Terminal nicht interaktiv ist) installiert er nichts und sagt den Befehl dazu.
  Alternativ können Sie die **Android Platform-Tools für Windows** entpacken; dann nimmt der Befehl `adb.exe`
  (kein sudo nötig, empfohlen).
- **Node.js fehlt oder ist zu alt:** `scripts/pixel/install-wsl.sh` richtet Node.js 22 ein. Den Befehl dort bewusst
  starten; `einrichten` selbst installiert Node nicht.

## Schritt 4: USB-Verbindung prüfen

Telefon per Kabel anschließen und entsperren. Dann:

```bash
scripts/pixel/start.sh usb
```

Erwartet: `✔ Gerät bereit: Pixel_10_Pro_XL …`. Die Seriennummer wird nicht angezeigt und nicht gespeichert.

**Was Sie sehen und was zu tun ist:**

| Meldung | Abhilfe |
|---|---|
| `Kein Gerät sichtbar` | Datenkabel prüfen (kein reines Ladekabel), Telefon entsperren, USB-Debugging an. Unter WSL2 zeigt der Befehl die usbipd-Schritte an. |
| `Gerät nicht autorisiert` | Am Telefon «USB-Debugging zulassen?» → **«Immer von diesem Computer zulassen»** → Zulassen. |
| `Gerät offline` | Kabel neu stecken; `adb kill-server`, dann erneut. |
| `Mehrere Geräte angeschlossen` | Mit `--seriennummer <Kennung>` das Pixel wählen (Kennungen stehen in `adb devices`). |
| `nicht ein Pixel 10 Pro XL` | Der Ablauf läuft, aber die Entwicklungsziele bleiben «nicht gemessen». |
| `adb nicht gefunden` | Schritt 3. |

**usbipd, falls adb.exe nicht genutzt wird:** Nur nötig, wenn Windows das Telefon nicht selbst an WSL weitergibt. In
Windows-PowerShell **als Administrator**:

```powershell
usbipd list                          # Pixel suchen, BUSID merken
usbipd bind --busid <BUSID>          # einmalig
usbipd attach --wsl --busid <BUSID>  # bei jedem Anschließen
```

Danach in Ubuntu erneut `scripts/pixel/start.sh usb`. Ist adb.exe unter Windows installiert, brauchen Sie usbipd nicht.

## Schritt 5: Prüfversion bauen

```bash
scripts/pixel/start.sh vorschau --nur-bau
```

Das baut dieselbe Version, die auch die Messung verwendet (`scripts/pruefbau.sh`). Das dauert beim ersten Mal ein bis
zwei Minuten. Die Modelldateien liegen im Projekt (`public/models`), der Bau braucht sie nicht aus dem Netz.

## Schritt 6: Kamera-Prüfmodus (Sichtprüfung)

Zwei WSL-Terminals öffnen.

**Terminal A** (Server, bleibt offen):

```bash
scripts/pixel/start.sh vorschau
```

**Terminal B:**

```bash
scripts/pixel/start.sh kamera
```

Der Befehl richtet `adb reverse` ein und öffnet Chrome auf dem Telefon mit `http://localhost:4173/`. Die Verbindung
läuft nur über das Kabel.

Am Telefon:

1. Beim ersten Mal «Kamera zulassen?» → **«Bei Nutzung der App zulassen»**.
2. In der App: **Profil → Gerätecheck** (der Prüfmodus).
3. Den Ablauf durchgehen. Hier geht es um Sichtprüfung: Unsicherheitsstufe, Kalibrierung, Satzabschluss, Dashboard.

Wenn Sie fertig sind: in Terminal B `scripts/pixel/start.sh kamera --aufheben`, in Terminal A **Strg+C**.

## Schritt 7: Modellvergleich

```bash
scripts/pixel/start.sh modelle
```

Das prüft den Modellvergleich ohne Daten und ohne Rechenlast und zeigt den Plan des nächsten Laufs. Die echten Posenläufe
laufen über die gemeinsame Rechensperre des Projekts und dauern lange:

```bash
scripts/pixel/start.sh modelle --voll     # nur, wenn der Lauf jetzt gestartet werden soll
```

Gesperrte Testgruppen bleiben gesperrt; das regelt der Modellvergleich selbst.

## Schritt 8: Leistungsbenchmark am Gerät

Telefon **fest** hinstellen, auf einen ruhigen Raum richten. Niemand im Bild, außer wenn der Ablauf es verlangt.

```bash
scripts/pixel/start.sh leistung
```

Der Ablauf dauert etwa 10 bis 15 Minuten, zuerst den Leistungstest (2 bis 4 Minuten), dann den Dauerlauf (6 Minuten,
einstellbar mit `--dauer MIN`). Er schreibt **«AUFGABE»** mit Zeitmarke ins Terminal, sobald Sie etwas tun sollen,
mit einem Signalton. Sonst passiert nichts, außer Warten.

- **Terminal A bitte schließen**, bevor Sie `leistung` starten: beide Wege brauchen den Port 4173.
- Abbrechen mit **Strg+C**: der Ablauf schreibt, was bis dahin gemessen ist, und räumt `adb reverse` wieder auf.

## Schritt 9: Export und Zusammenfassung

```bash
scripts/pixel/start.sh export
scripts/pixel/start.sh zusammenfassung
```

- `export` kopiert den neuesten Lauf nach `<Datenordner>/_export/pixel/<Lauf>/` (Datenordner: `~/kydon-daten`, sonst
  `KYDON_DATEN`; Ziel: `KYDON_EXPORT`), mit einer Datei
  `SHA256SUMS`. Ins Repository wird nichts kopiert; das lehnt der Befehl ab.
- `zusammenfassung` schreibt `zusammenfassung.md` in den Ergebnisordner: Ziele mit Begründung, Abschnitte,
  Aufgaben und die **offenen Punkte**. Dort steht, was nicht gemessen ist, auch wenn das Ergebnis gut aussieht.

Einen Befehl für alles statt Schritt 4 bis 9 einzeln: `scripts/pixel/start.sh alles` (ohne Kamera-Prüfmodus).

## Schritt 10: Ergebnisse zurückgeben

Den ganzen Ordner (wenige hundert KB) des Laufs zurückgeben. Ordner (unter dem Datenordner, Vorgabe `~/kydon-daten`):

```text
<Datenordner>/_ergebnisse/pixel/<Datum>_<Zeit>/
```

Dazu eine Notiz: Raumtemperatur, Kabel angeschlossen (ja, immer), Besonderheiten. **Nicht ins Repository legen.**

Der Ordner enthält `pixel-messung.json`, `pixel-messung.csv`, `bericht.md`, `zusammenfassung.md`, den Export der App
und `lauf.log`. Keine Videos, keine Kamerabilder, keine Seriennummer.

Dashboard ansehen:

```bash
KYDON_BERICHTE=<Ergebnisordner>:docs/r13 node tools/motion-validation/dashboard/serve.mjs
# dann http://127.0.0.1:5180
```

---

## Fehlerbilder

| Zeichen | Abhilfe |
|---|---|
| `Vorschau-Server läuft nicht` (bei kamera) | Terminal A: `scripts/pixel/start.sh vorschau`. |
| `Port 4173 ist schon belegt` | Den anderen Server beenden (Terminal A oder der Handablauf). Oder `--port <N>` bei allen Befehlen. |
| `Chrome Remote Debugging nicht erreichbar` | `networkingMode=mirrored` (Schritt 2) und `wsl --shutdown`. |
| `Im Bau fehlt …` | `scripts/pixel/start.sh einrichten`, dann `vorschau --nur-bau`. |
| `Kein Messergebnis gefunden` (bei export, zusammenfassung) | Erst `leistung` ausführen, oder `--ordner <Ordner>`. |
| Abschnitt `fehlgeschlagen` im Bericht | Nur diesen Abschnitt wiederholen: `scripts/pixel/pixel-messung.sh --abschnitte <name>`. |
| `Kamera … nicht zugelassen` | Chrome → Schloss-Symbol → Berechtigungen → Kamera → Zulassen. |
| Die Zählung zählt zu wenig oder zu viel | Ist ein Messergebnis: nicht beschönigen, im Bericht lassen. Die Zahl, die Sie nach jeder Übung nennen, geht in den Bericht. |

Die Liste der Fehlerbilder des Ablaufs selbst steht in `docs/r13/pixel-pruefung.md` §8.

## Was dieser Ablauf nicht kann

- Keine Messung ohne Kabel (Akku und Wärme über die Zeit bleiben von Hand, siehe `docs/r12/echtgeraete-pruefmodus.md` §5c).
- Keine Aussage über andere Telefone oder andere Personen. Ein Gerät, eine Chrome-Version, ein Raum.
- Die Bewegungen selbst macht ein Mensch. Das Entsperren des Telefons und die Kamera-Erlaubnis beim ersten Mal ebenso.
- Weg B und Weg C (Zugriff über Adresse im Netz) sind nicht vorbereitet und brauchen eine gesonderte Freigabe.
