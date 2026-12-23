# Übergabe Fremdprüfung (23.12., 22:30 UTC)

**Ziel:** Fehler finden, nicht bestätigen. Keine Behebung; Push nur auf `cloud/abnahme-abgleich`. Bericht: `FREMDPRUEFUNG-P0.md`.

**Stand der Urteile** (jeweils letzter geprüfter Commit, Einzelheiten im Bericht):

| Gegenstand | Commit | Urteil | Offen, bei neuem Commit nachprüfen mit |
|---|---|---|---|
| Stufe 1 | `e850eea8`, dann `e0bb0b35` | Nein | «setzt zurück» (`fremdpruefung-tag-zugleich`), S1a (`fremdpruefung-person-frage`), Zeile 3 der Resteliste |
| Tagesregel, Migration | `34e9f059` | TR1 behoben, kein bekannter Mangel | auf echtem Stapel nur mit einem Konto geprüft (`fremdpruefung-tagesregel-echt`) |
| Tagesregel, Einbau | `36aaefb6` | Nein | TD schwer und still, TB-a mittel bis schwer, TB-b, TE, TB-d (`fremdpruefung-tagesregel-alt`, `-voll`, `-team`) |
| Zweitschrift | `0a6da064` | Nein, Z1 und Z2 behoben | ZN-a, ZN-b mittel und still, ZN-c, ZN-d leicht (`fremdpruefung-nachloeschung`) |
| Nachladen | `330f12f5` | Ja, V9 behoben | leicht: V9a (HTML mit 200), V9b (Stil) (`fremdpruefung-startpaket`) |
| Kasse | `97fee6d5` | K6 behoben | echter Anbieter ungeprüft (`scripts/fremdpruefung/kasse-echt.mjs`) |
| Löschschutz | `a1a482ff` | Nein | L1c (`fremdpruefung-loeschen-echt`) |
| P0-B2 | `a1a482ff` | Nein | L1c auch ohne Migration B (`OHNE_B=1`, E8 und E11) |
| Rückfrage ohne Besitzer | `5d990683` | Nein | BR-a schwer, BR-b mittel, BR-c leicht (`fremdpruefung-besitzer` F1, F3, F7) |
| Kontolöschung KL-1 | `4fb61e28` | Ja mit Rest | KL-g und KL-h (`scripts/fremdpruefung/kl1-echt.mjs` E16, E15), KL-j wackelnder Prüffall |
| Gesundheit | `8defd0a9` | Nein | H1 (`fremdpruefung-gesundheit-*`) |
| SRV-1, App-Teil | `b1f53bfb` | Ja mit Rest | SV-a (`fremdpruefung-srv1-app` SA2, SA3), SV-b alt (SA4) |
| Kennung | `e850eea8` | Ja mit Rest | U1a, U1b (`fremdpruefung-kennung`) |

**Noch offen:** neuer Stand für P0-B2. SRV-1 prüft die Supabase-Sitzung, nicht doppeln.

**KL-1 nachstellen:** `aufbau.sh` auf `ccae8b3d` mit Stand `4fb61e28`; dessen `anbieter.mjs` beenden und `kl1-anbieter.mjs` starten (kennt
Kundensuche und Kassen). Leere Zeilen aus `zugang.env` entfernen. Vor den
Browserfällen den Nachbau zurücksetzen (`/_set` mit `reset`), sonst sperren Reste aus E17 jede Löschung.

**Eingebaute Fehler:** A, F und J bemerkt niemand. Vor einem Ja zu Stufe 1 müssen alle zwölf auffallen; danach drei neue eigene
einbauen. Eigene Fehler nie ins Repository schreiben.

**Lokaler Stapel:** Aufbau mit `scripts/cloud/stapel.sh` (`cloud/p0-a2`), das Produktionsadressen aus den Zeitplänen entfernt. Zusätzlich
das Docker-Netz nach aussen sperren.

**Nachstellen:** `tests/fremdpruefung-*.spec.ts`, Aufruf im Kopf jeder Datei. Echter Stapel: `scripts/cloud/zahlung/aufbau.sh` auf
`ccae8b3d`; Wettlauf: `scripts/fremdpruefung/loeschen-rennen.mjs`.

**Fallen:** Proben gegen die App aus `main` aus einem Arbeitsordner auf `main` starten (Bestand 42 statt 52). Räumungsstand braucht rund
25 s. Chrome schiebt die Fassungsnachfrage kurz nach dem Einrichten auf: 45 s warten.
