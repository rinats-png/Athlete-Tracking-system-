# Abgleich in WebKit, Firefox und Chromium

Stand 23.12.2026, Zweig `cloud/s-abgleich-browser`, App-Stand `b27c19ad` (vor «ein Platz je Konto»). Gegen den nachgestellten Server geprüft: **keine Abnahme**.

**Playwright-WebKit ist nicht Safari auf dem Gerät.** Speicherräumung nach sieben Tagen, der Betrieb vom Startbildschirm und das Verhalten im Hintergrund lassen sich hier nicht prüfen.

## Aufbau

- **Echte Verbindung:** Playwright-WebKit fängt keine Anfragen mehr ab, sobald der Service Worker die Seite steuert. Der Prüfserver läuft deshalb zusätzlich als https-Server auf demselben Rechner (`KYDON_ECHTER_SERVER`). Chromium läuft als Gegenprobe mit.
- **Ohne Service Worker:** `KYDON_OHNE_SW=1`, mit abgefangenen Anfragen.

## Ergebnis des Laufs 51397992629

| Teil | grün | rot |
|---|---|---|
| WebKit, echte Verbindung 1 / 2 / 3 | 60 / 69 / 71 | 13 / 4 / 1 |
| Chromium, echte Verbindung 1 / 2 / 3 | 61 / 69 / alle | 12 / 4 / 0 |
| WebKit ohne Service Worker | 104 | 1 |

## Ursache je rotem Fall

| Fall | Art | Ursache | Stand |
|---|---|---|---|
| 16 Fälle zum Kontowechsel in `sync-abmelden`, in beiden Browsern gleich | Prüfaufbau | Der echte Prüfserver meldete das zweite Konto als das erste an | behoben; Chromium `sync-abmelden` 36 von 36, WebKit `sync-abmelden` und `fremdpruefung-einheit` je zweimal, 102 von 102 (Lauf 51409182497) |
| `fremdpruefung-einheit` B6 | Prüfaufbau | Das Löschen des Kontos beantwortete nur die Umleitung, nicht der echte Server | behoben, WebKit 8 von 8 |
| `sync-abmelden` «nur am Profil», `sync-konflikte` «Ungesendetes bleibt als eigene Sicherung» | Prüfaufbau | Die Seite «ohne App» lieferte unter dem Service Worker doch die App; ein Dienst je Fall statt je Konto | behoben, WebKit je 8 von 8 |
| `sync-konflikte` «ohne Netz zählt das Profil», selten | **App** | Fiel das Netz zwischen dem ersten Zeichnen und dem Anmelden des Lauschers aus, blieb der Stand «wartet» statt «ohne Netz» | behoben auf `cloud/b-kontosicht`, eigener Fall; dass genau das in WebKit geschah, ist naheliegend, nicht gemessen |
| `sync-zuordnung` Video | Browserunterschied | Playwright-WebKit hat keinen `MediaRecorder` | offen, am Gerät nachprüfen |
| Firefox, 4 Fälle (`NS_BINDING_ABORTED`) | offen | nicht belegt | offen |

In der App dadurch gefunden: Die Lizenztexte (`/third-party-notices.txt`) waren mit Service Worker nicht erreichbar, auch in der ausgelieferten Fassung. Behoben auf `cloud/b-kontosicht`.
