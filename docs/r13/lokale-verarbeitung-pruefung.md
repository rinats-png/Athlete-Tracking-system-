# R13 · Prüfung der lokalen Videoverarbeitung (D11)

Stand: 21.12.2026 · Auftrag D11 · Basis `kydon-redesign` (30ded73) · Verwandt: [`../rechtsfragen-strukturiert.md`](../rechtsfragen-strukturiert.md) Abschnitt 1

**Frage (D11):** Werden Rohvideos ohne Nutzeraktion dauerhaft gespeichert oder übertragen?

**Ergebnis kurz:** Im Quelltext gibt es **keinen Pfad**, über den ein Video ohne Nutzeraktion gespeichert oder hochgeladen wird.
Videos liegen nur als lokale `blob:`-Adresse im Arbeitsspeicher, die beim Verlassen des Bildschirms freigegeben wird. Zwei
Stellen speichern dauerhaft lokal Daten, die aus Kameraaufnahmen stammen, aber keine Bilder sind (Abschnitt 3). Das ist
eine Nutzeraktion bzw. lokal und nicht Gegenstand von D11, muss aber im Text genannt werden.

> **Methode und Grenze:** Statische Suche im Quelltext (`src/`, `supabase/`, `public/`) nach Dateiauswahl, Speicherung,
> Upload, Netzaufrufen und Video-Aufnahme. **Nicht** ausgeführt: Laufzeitprotokoll im Browser (Netzprotokoll ist Teil von
> Auftrag 2 und läuft separat). Keine Videodaten, Testgruppen-Daten oder `/home/user/kydon-daten` gelesen.

## 1. Verarbeitungswege für Video

| Weg | Fundstelle | Befund |
|---|---|---|
| Dateiauswahl Video (Hantelweg) | `src/features/motion/BarPathScreen.tsx` (`accept="video/*"`, `openVideoFile`) | Datei nur lesbar, nicht kopiert |
| Dateiauswahl Video (Sprunganalyse) | `src/features/motion/JumpAnalysisScreen.tsx` | wie oben |
| Objektadresse | `src/lib/videoFrames.ts` (`URL.createObjectURL`, Zeile 69), `src/lib/videoPose.ts` (Zeile 129) | `blob:` nur im Speicher |
| Freigabe | `src/lib/videoFrames.ts` (`URL.revokeObjectURL`, Zeilen 92 und 106); beide Bildschirme schließen das Video beim Verlassen (Kommentar «blob:-Adresse freigeben») | Freigabe vorhanden |
| Live-Kamera | `getUserMedia` in `src/features/workout/CameraCounter.tsx`, `CalibrationScreen.tsx`, `src/features/pruefmodus/MeasurePanels.tsx` | Stream nur am Bildschirm, kein Mitschnitt |
| Aufnahme (`MediaRecorder`) | Suche über `src/`: kein Treffer | keine Videoaufzeichnung |
| Upload in Speicher-Buckets | `supabase/migrations/20260829120700_storage.sql`: Buckets `reports` (nur PDF), `branding` (Bilder), `avatars` (Bilder, öffentlich). Kein Bucket für Video. Suche `storage.from` / `.upload(` in `src/`: kein Treffer. | kein Videoweg |
| Netzaufrufe mit Dateiinhalt | Suche `fetch(`, `FormData`, `new Blob` in `src/`: Treffer nur für Export (JSON, CSV) und Analytik | kein Videoinhalt |
| Modelle | `public/mediapipe/`, `public/models/` werden lokal ausgeliefert (Service-Worker-Cache, `vite.config.ts` Zeile 86–100) | keine Laufzeitladung von Dritten |

**Ausgabe für den Nutzer:** `docs/`-Texte und `texts.ts` (Abschnitt «Kamera und Video (nur auf dem Gerät)») sagen: «Nichts
davon wird hochgeladen … keine Bilder und kein Video.» Der Quelltext stützt das für Video.

## 2. Verarbeitung von Bildern (Nebenbefund)

| Weg | Fundstelle | Befund |
|---|---|---|
| Körperfoto (Gesundheitsbereich) | `src/features/health/PhotoPanel.tsx`, `src/lib/photo.ts` (`preparePhoto`, `dataUrl`) | Foto wird als Data-URL verkleinert; lokal als `photo:…`-Eintrag gespeichert |
| Synchronisation Körperfotos | `src/lib/supabase/healthSync.ts` und `src/lib/health/crypto.ts`: Kommentar sagt, Kennung stumm, Inhalt verschlüsselt | Pfad nicht vollständig nachverfolgt; **zu prüfen**, ob Bildinhalt je unverschlüsselt übertragen wird |
| Ergebnisfoto | `src/features/diagnostics/ResultScreen.tsx` (`preparePhoto`, max 1024 px) | lokal |

## 3. Dauerhaft lokal gespeicherte Kameradaten

| Speicher | Fundstelle | Inhalt | Umfang |
|---|---|---|---|
| `localStorage` `kydon.pruefmodus.v1` | `src/lib/camera/deviceCheckStore.ts` (Zeilen 21–23, 29–54) | Läufe der Prüfmodus-Messung; bei aktiviertem Rohdaten-Schalter (`deviceCheck.run.raw`) auch Körperpunkt-Rohdaten je Bild (`kydon.pose.raw` v2) | höchstens 100 Läufe und 1 MB |
| `localStorage` `kydon.pruefmodus.ruhe.v1` | `src/lib/camera/deviceCheckStore.ts` (Zeile 89) | Ruhe-Aufnahmen mit Rohdaten | eigene Grenze |

Keine Bilder und keine Videoinhalte: Die Rohdaten sind Koordinaten (33 Körperpunkte, Sichtbarkeit, Zeitstempel). Das
Format enthält ein Feld `image` mit Punktkoordinaten, keine Pixel (`src/lib/camera/telemetry.ts`, Zeilen 174–178, 425–428).
Der Schalter ist standardmäßig aus (`src/features/pruefmodus/DeviceCheckScreen.tsx`, Zeile 80: `useState(false)`).

**Befund:** Der Rohdaten-Schalter legt Körperpunkte dauerhaft im Browser ab, bis der Nutzer löscht. Das ist nutzergesteuert
und lokal, aber der Text sollte es nennen (heute: «keine Bilder und kein Video»; das stimmt, ist aber unvollständig).
Vorschlag: im Hilfstext des Schalters und in der Datenschutzerklärung den Speicherort nennen. **Nicht geändert** (Text,
Juristenvorbehalt).

## 4. Übertragung

- Der einzige Netzweg für Telemetrie ist `track` (`src/lib/analytics.ts`, Zeilen 111–126, `sendBeacon` oder fetch). Die
  Übergabe enthält Ereignisse; der Quelltext des Aufrufs zeigt keine Frame-Daten. Gesamter Inhalt der Ereignisse
  nicht vollständig geprüft (Umfang in `src/lib/analytics.ts` und Prüffall `tests/analytics*.spec.ts`).
- Prüfmodus-Export (`src/lib/camera/deviceCheck.ts`, Zeile 374: `raw_frames` als Anzahl) ist eine Datei, die der Nutzer
  selbst speichert. Kein Upload gefunden.

## 5. Bewertung gegen D11

| Forderung D11 | Stand |
|---|---|
| Lokale Verarbeitung als Standard | erfüllt (Quelltext) |
| Keine automatische dauerhafte Speicherung von Rohvideos | erfüllt: Videos nur als `blob:`, freigegeben |
| Keine automatische Übertragung von Rohvideos | erfüllt: kein Upload-Pfad |
| Körperpunkte und Fotos bewusst behandeln | offen: Rohdaten-Schalter und Fotosynchronisation (Abschnitt 2 und 3) |

## 6. Offen

1. Laufzeitbeleg: Netzprotokoll mit Videoauswahl (Teil von Auftrag 2) bestätigt die Liste oben.
2. Fotosynchronisation: prüfen, ob der Bildinhalt vor dem Versand verschlüsselt wird (`healthSync.ts`).
3. Hilfstext und Datenschutzerklärung zum Rohdaten-Schalter (Juristenvorbehalt, siehe `rechtsfragen-strukturiert.md`).
4. Betreiber: Soll der Rohdaten-Schalter für Athleten sichtbar bleiben (Entscheidung zur Datenminimierung)?
