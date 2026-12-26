# Google Colab: Eignung für KYDON

Stand: 26.12.2026. Nur gelesen (README, Quelltext, öffentliche Seiten). Nichts installiert, nicht angemeldet, keine Daten übertragen.

## Ergebnis

**Vorerst nicht einrichten.** Der genannte MCP-Server läuft nicht aus unserem Cloud-Container, und keine laufende Aufgabe braucht mehr als 4 Kerne und 15 GB. Einziger Kandidat: ein späterer Lauf mit offenen Bild-Sprach-Modellen.

## colab-mcp

[googlecolab/colab-mcp](https://github.com/googlecolab/colab-mcp), Stand `b9ab389` (01.04.2026), Version 1.0.1, Apache-2.0.

- Brücke zu einem **offenen Colab-Tab**: WebSocket nur auf `localhost`, zugelassen nur die Herkunft `colab.research.google.com` / `colab.google.com`; öffnet den Browser per `webbrowser.open_new` und wartet 60 s (`session.py`, `websocket_server.py`).
- README: Der Client muss «lokal auf dem Gerät» laufen und `notifications/tools/list_changed` können. Braucht `uv` und Python 3.13.
- **Aus dem Cloud-Container: nein.** Es gibt dort keinen Browser mit Anmeldung des Betreibers, und dessen Browser erreicht den `localhost` des Containers nicht.
- Vom Betreiber bräuchte es: einen Agenten auf dem eigenen Rechner, eigener Browser mit Google-Anmeldung, Tab offen halten.

## Alternative: Colab-Kommandozeile

[googlecolab/google-colab-cli](https://github.com/googlecolab/google-colab-cli), Stand `8ba63ff` (15.12.2026), Apache-2.0, Linux/macOS. Für Betrieb ohne Oberfläche gedacht (`colab run`, `colab exec`).

- Anmeldung ohne Browser am Rechner: Adresse öffnen, Code zurück ins Terminal (`auth.py`); oder Application Default Credentials.
- Verlangte Rechte: u. a. `cloud-platform` und `drive.file`. Ein solches Token im Container reicht **weit über Colab hinaus** (alle Google-Cloud-Ressourcen des Kontos).
- Technisch wäre das aus dem Container denkbar (nicht erprobt; `colab.research.google.com` antwortet durch den Proxy, die übrigen Endpunkte sind ungeprüft). Empfehlung: **kein Token an Agentensitzungen geben**. Wenn, dann startet der Betreiber selbst auf dem eigenen Rechner ein vorbereitetes Skript.

## Bedarf

| Aufgabe | Engpass | Gemessen bzw. belegt | Colab nötig? |
|---|---|---|---|
| Wissenschaftliche Massenauswertung (Quellen, Rückzüge, Referenzdaten) | Netzabfragen, Ratenbegrenzung | «wenige Minuten» bis «rund 15 Minuten», 175 MB (`wissenschaft/CLOUD-LAUF.md`) | nein |
| Persona-Simulation (360 Verläufe, 12 Wochen) | CPU | rund 15 s | nein |
| Simulation der Änderungsregel (`scripts/aenderungsregelSim.ts`) | CPU | rund 70 s | nein |
| Bildvergleiche der Oberfläche | Browser | Playwright; kein GPU-Rechenschritt | nein |
| Posenmodelle über 131 Videos | CPU | rund 2 h für alle Modelle, fortsetzbar (`docs/r13/h-vollauf.md`) | nein. Eine GPU änderte zudem die Ergebnisse; gemessen wird bewusst auf CPU |
| Offene Bild-Sprach-Modelle (R13-L) | GPU-Speicher | Qwen3-VL-8B: ab 7,5 GB VRAM vorgesehen (`docs/r13/lokale-vlm.md`) | **hier läge der Nutzen**, nur falls R13 wieder aufgenommen wird |

## Kosten, Bedingungen, Datenabfluss

- Kontingent laut Betreiber 2 000 Einheiten je Monat. Nach Drittquellen: Verfall nach 90 Tagen; T4 rund 1,2–2, A100 rund 10–15 Einheiten je Stunde; abgerechnet wird, solange die Maschine läuft ([Beispiel](https://flaviocopes.com/google-ai-ultra-gpus/)). Nicht gegen eine Google-Seite bestätigt. Keine Zusatzkäufe; Sitzungen immer beenden.
- [FAQ](https://research.google.com/colaboratory/faq.html): höchstens 12 h Laufzeit, Maschinen werden bei Leerlauf gelöscht. SSH und Fernsteuerung sind ohne bezahltes Guthaben untersagt; mit positivem Guthaben entfällt diese Beschränkung.
- [Nutzungsbedingungen](https://research.google.com/colaboratory/tos_v6.html): keine Klausel zu Agenten oder Automatik gefunden; Kontozugang teilen oder Dritten verschaffen ist untersagt. Ob ein Agent mit dem Token des Betreibers darunterfällt, ist **offen**. Seiten nur als Auszug gelesen.
- Datenabfluss: Code, Dateien und Ausgaben liegen auf Google-Rechnern. Die Datenschutzerklärung wurde **nicht** geprüft.

## Falls später doch

1. Nur öffentliche, offen lizenzierte oder synthetische Daten; bei Videos zuerst abstrahierte Bilder (Skelette). Lizenz und Namensnennung je Datensatz (`docs/r13/attribution.md`); die gesperrte Testgruppe bleibt gesperrt.
2. Nie: Nutzer-, Gesundheits- oder Produktionsdaten, Schlüssel, `.env`, Zugänge zum Repository, kein Einbinden von Google Drive.
3. Der Betreiber führt aus; der Agent liefert Skript, Eingabeliste mit Prüfsummen und Auswertung.
4. Vor jedem Lauf Schätzung in Einheiten, danach `colab usage` und `colab stop`.
