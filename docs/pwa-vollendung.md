# PWA vollenden (D13)

Stand: 21.12.2026 · Auftrag D13 · Basis `kydon-redesign` (30ded73)
Verwandt: [native-vorbereitung.md](native-vorbereitung.md) (Store-Hülle), [store-weg.md](store-weg.md), [push.md](push.md)

## 1. Geprüfter Stand

Geprüft durch Produktionsbau (`npm run build`, 21.12.2026, Exit 0) und Quelltext:

| Punkt | Stand | Beleg |
|---|---|---|
| Manifest | erzeugt: `name`, `short_name`, `start_url /`, `scope /`, `display standalone`, `lang de`, `orientation portrait`, Farben Sand `#F6F4F0`, drei Symbole (192, 512, 512 maskable) | `vite.config.ts` (Zeilen 63–82), `dist/manifest.webmanifest` |
| Link zum Manifest | in `index.html` gesetzt | `dist/index.html` |
| Symbole | `apple-touch-icon.png` 180×180, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (mit 20 % Sicherheitsrand), `favicon.svg` | `public/` (per `file` geprüft) |
| Service Worker | `vite-plugin-pwa`, `registerType: 'prompt'`, eigene Registrierung mit stündlicher Prüfung und Übernahme beim Bildschirmwechsel | `vite.config.ts` (Zeile 53 ff.), `src/lib/pwaUpdate.ts` |
| Vorab-Zwischenspeicher | 453 Einträge, rund 12,6 MB; Testbilder, Übungsbilder, Modelle, Ansagen ausgenommen | `dist/sw.js`, `vite.config.ts` (`globIgnores`) |
| Laufzeit-Zwischenspeicher | `/testbilder/` und `/uebungen/` (CacheFirst, beim ersten Ansehen); `/mediapipe/` und `/models/` (CacheFirst); `/voice/` (eigener Cache) | `dist/sw.js`, `vite.config.ts` (Zeilen 96–110) |
| Push-Worker | `public/push-sw.js` über `importScripts` eingebunden | `vite.config.ts` (Zeile 126) |
| Sicherheitskopfzeilen | `public/_headers` (CSP, Permissions-Policy für Kamera, Mikrofon, Bluetooth) | `public/_headers` |

## 2. Offene Punkte

| # | Punkt | Warum | Umsetzung | Zuständig | Aufwand |
|---|---|---|---|---|---|
| P1 | **Installation.** Es gibt keine Installationshilfe: kein `beforeinstallprompt`-Handler, kein Hinweis «Zum Home-Bildschirm». Nur `appinstalled` wird gezählt (`src/features/shared/usePageTracking.ts`). | Ohne Hinweis bleibt die Installation unbekannt. Auf iOS ist sie für Push nötig (`src/lib/push.ts`, Zustand `needs_install`). | Installationshinweis mit Prompt-Aufruf auf Android/Desktop, Anleitung auf iOS. Neue Texte in **8 Sprachen**. | T, B (Text) | klein |
| P2 | **Manifest-Felder.** Fehlen: `id` (stabile Kennung), `screenshots` (reichere Installationsdialoge), `description` ist vorhanden, `categories`. | `id` verhindert Doppelinstallation bei Änderung von `start_url`. | `id: '/'` und `screenshots` in `vite.config.ts`; Screenshots aus `npm run mockups`. | T | klein |
| P3 | **iOS-Startbilder.** Kein `apple-touch-startup-image`. | Beim Start der Home-Bildschirm-App erscheint ein weißer Bildschirm. Ob das bei den gewählten Farben stört, ist nicht am Gerät geprüft. | Startbilder für gängige Größen erzeugen (`@capacitor/assets` oder Skript); nur nach Gerätetest. | T | mittel |
| P4 | **Offline-Abdeckung je Messart unvollständig.** Vorhanden: Training offline mit Neuladen (`tests/r11-integritaet.spec.ts`, Zeile 204) und Netz-Aus-Fälle in `tests/r12PerformanceLecks.spec.ts` (Zeile 318). Nicht belegt: welche Testbatterien, Kamerazählung und Auswertungen ohne Netz laufen. | §19 Regel 3: «Messen funktioniert ohne Netz». | Je Messart ein Prüffall mit `context.setOffline(true)`; Ergebnis im Netzprotokoll von Auftrag 2. | T | mittel |
| P5 | **Update-Prüffall.** `src/lib/pwaUpdate.ts` hat Prüfmodus-Hooks, aber keinen dokumentierten Prüffall für «neue Fassung wird beim Bildschirmwechsel übernommen». | Fehlerfall: alte Fassung bleibt stehen. | Prüffall, der `hasPendingUpdate` und `applyPendingUpdate` nutzt. | T | klein |
| P6 | **Stimmen (`/voice/`).** Ausgenommen vom Vorab-Zwischenspeicher, im Laufzeit-Cache nur für die gewählte Sprache. | Offline-Ansage der Stimme nach erstem Start nicht geprüft. | Netzprotokoll im Offline-Lauf (Auftrag 2). | T | klein |
| P7 | **Speicherhaltung auf iOS.** Der Bestand liegt in `localStorage` und IndexedDB. | Safari kann Website-Speicher löschen, wenn die Website längere Zeit nicht genutzt wird. Ob das für die Home-Bildschirm-App gilt, ist hier nicht belegt. Für die Store-Fassung ist das das Hauptrisiko (`docs/native-app.md`, Phase 2 Punkt 1). | Im Gerätetest prüfen; Export als Sicherung nennen. | T, U | mittel |
| P8 | **Keine Hintergrundsynchronisation.** Die Synchronisation läuft nur bei geöffneter App. | Auf iOS gibt es keine Hintergrundaufgaben im Browser. | Im Text und in der Oberfläche nicht versprechen. | B | klein |
| P9 | **Erinnerungen auf iOS** nur als installierte Web-App (`src/lib/push.ts`). | Die Zustimmung ist erst nach Installation möglich. | P1 abschließen. | T | – |

## 3. iOS-Besonderheiten (Stand meines Wissens, am Gerät nicht geprüft)

- Kein `beforeinstallprompt`; die Installation läuft über das Teilen-Menü.
- Web Bluetooth fehlt (`src/lib/bluetoothHr.ts` nennt das). Die Brustgurt-Messung braucht die native Fassung.
- Vibration fehlt (`src/lib/endSignal.ts` hat den Ersatz über Ton und Bild).
- Kamera, Mikrofon und Standort laufen in der Home-Bildschirm-App mit eigenen Rechten. Die Zustimmung ist je App nötig.
- Push nur für die installierte App (siehe P9).
- Speicherlöschung (P7).

Diese Punkte sind aus Herstellerdokumentation und Erfahrung bekannt, aber nicht an einem Gerät belegt (Kennzeichnung **U**).
Ein Gerätetest ist nötig, bevor sie als Tatsache gelten.

## 4. Reihenfolge

1. P4 (Offline je Messart) und P5 (Update-Prüffall): ohne sie ist die PWA nicht vollendet.
2. P2 (Manifest) und P1 (Installation, 8 Sprachen).
3. P3 und P7 nach Gerätetest.

## 5. Nicht geändert

- Keine Änderung am Service Worker, am Manifest oder an Texten in dieser Runde. Die Punkte sind Aufgaben für die nächste Umsetzungsrunde (Umfang: Entscheidung des Betreibers zu D13).
