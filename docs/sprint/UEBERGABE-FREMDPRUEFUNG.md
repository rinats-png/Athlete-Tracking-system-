# Übergabe Fremdprüfung (23.12., 20:30 UTC)

**Ziel:** Fehler finden, nicht bestätigen. Keine Behebung; Push nur auf `cloud/abnahme-abgleich`. Bericht: `FREMDPRUEFUNG-P0.md`.

**Stand der Urteile** (jeweils letzter geprüfter Commit, Einzelheiten im Bericht):

| Gegenstand | Commit | Urteil | Offen, bei neuem Commit nachprüfen mit |
|---|---|---|---|
| Stufe 1 | `e850eea8`, dann `e0bb0b35` | Nein | «setzt zurück» (`fremdpruefung-tag-zugleich`), S1a (`fremdpruefung-person-frage`), Zeile 3 der Resteliste |
| Tagesregel, Migration | `34e9f059` | TR1 behoben, kein bekannter Mangel | Einbau in den Abgleich, Teambestand mit Widerruf (`fremdpruefung-tagesregel-echt`) |
| Zweitschrift | `b672f1e1` | Nein | Z2, Z3a, Z1 leicht (`fremdpruefung-zweitschrift`) |
| Nachladen | `60ebbc06` | Nein | V9 (`fremdpruefung-nachladen404`) |
| Kasse | `97fee6d5` | K6 behoben | echter Anbieter ungeprüft (`scripts/fremdpruefung/kasse-echt.mjs`) |
| Löschschutz | `a1a482ff` | Nein | L1c (`fremdpruefung-loeschen-echt`) |
| Gesundheit | `8defd0a9` | Nein | H1 (`fremdpruefung-gesundheit-*`) |
| Kennung | `e850eea8` | Ja mit Rest | U1a, U1b (`fremdpruefung-kennung`) |

**Noch nicht freigegeben, Commit abwarten:** Kontolöschung KL-1 (Abbruch, verlorene Antwort, zwei Fenster, Teaminhaber), P0-B2, SRV-1.

**Eingebaute Fehler:** A, F und J bemerkt niemand. Vor einem Ja zu Stufe 1 müssen alle zwölf auffallen; danach drei neue eigene
einbauen. Eigene Fehler nie ins Repository schreiben.

**Lokaler Stapel:** Aufbau mit `scripts/cloud/stapel.sh` (`cloud/p0-a2`), das Produktionsadressen aus den Zeitplänen entfernt. Zusätzlich
das Docker-Netz nach aussen sperren.

**Nachstellen:** `tests/fremdpruefung-*.spec.ts`, Aufruf im Kopf jeder Datei. Echter Stapel: `scripts/cloud/zahlung/aufbau.sh` auf
`ccae8b3d`; Wettlauf: `scripts/fremdpruefung/loeschen-rennen.mjs`.

**Fallen:** Proben gegen die App aus `main` aus einem Arbeitsordner auf `main` starten (Bestand 42 statt 52). Räumungsstand braucht rund
25 s. Chrome schiebt die Fassungsnachfrage kurz nach dem Einrichten auf: 45 s warten.
