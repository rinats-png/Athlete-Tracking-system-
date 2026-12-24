# Übergabe Fremdprüfung (24.12., 05:25 UTC)

**Ziel:** Fehler finden, nicht bestätigen. Keine Behebung; Push nur auf `cloud/abnahme-abgleich`. Bericht: `FREMDPRUEFUNG-P0.md`.

**Stand der Urteile** (jeweils letzter geprüfter Commit, Einzelheiten im Bericht):

| Gegenstand | Commit | Urteil | Offen, bei neuem Commit nachprüfen mit |
|---|---|---|---|
| Stufe 1 | `e850eea8`, dann `e0bb0b35` | Nein | «setzt zurück» (`fremdpruefung-tag-zugleich`), S1a (`fremdpruefung-person-frage`), Zeile 3 der Resteliste |
| Tagesregel, Migration | `34e9f059` | TR1 behoben, kein bekannter Mangel | auf echtem Stapel nur mit einem Konto geprüft (`fremdpruefung-tagesregel-echt`) |
| Tagesregel, Einbau (Abgleichkern) | `a044ecf4d`, zusammengeführt `5de3852d8` | Ja für Training und Tagebuch; Gesundheit siehe GZ-1 unten | Prüfhilfe `changeHere` (`sync-besitz:117`, `:139` rot); leicht: ZP, ZL |
| Zweitschrift | `44650b0b` | Ja, ZN-a bis ZN-d behoben | keine |
| Nachladen | `330f12f5` | Ja, V9 behoben | leicht: V9a (HTML mit 200), V9b (Stil) (`fremdpruefung-startpaket`) |
| Kasse | `97fee6d5` | K6 behoben | echter Anbieter ungeprüft (`scripts/fremdpruefung/kasse-echt.mjs`) |
| Löschschutz | `a1a482ff` | Nein | L1c (`fremdpruefung-loeschen-echt`) |
| P0-B2 | `5de3852d8` | L1c und L1d behoben | Löschfunktion selbst lief nicht mit |
| Rückfrage ohne Besitzer, Kontowechsel | `4746ae01` | Nein | TW-d, TW-e behoben; TW-f hoch, TW-g mittel (neu), TW-h leicht (`fremdpruefung-anlagezeit`) |
| Kontowechsel, alle Anlagezeiten | `ccabc333` | Nein | TW-f bis TW-h behoben; TW-j hoch (neu), TW-i mittel, Art. 9 (AZ5); Saat 23 echter Verlust, auf `6b205898` behoben (`fremdpruefung-offene-frage`) |
| Zusammenführung, Serverteil | `d9d67c59` | Ja | INT-1 bis INT-3 behoben |
| Abgleichkern, Gesundheitsschicht | `d9d67c59` (auch `a044ecf4d`) | **Nein** | GZ-1 offen, gleicher Stempel für zwei Fassungen (`fremdpruefung-stempel`) |
| Kontolöschung KL-1 | `4fb61e28` | Ja mit Rest | KL-g und KL-h (`scripts/fremdpruefung/kl1-echt.mjs` E16, E15), KL-j wackelnder Prüffall |
| Körperwerte, Profil, GZ-1 | `f91d8043` | Datenlogik Ja, Einbau Nein | KP-1 Startpaket 1521,9 KB, KP-2 Prüffall anpassen, KP-3 Messergebnis und Trainingseinheit still |
| Kennung je Eintrag (zweite Prüfung) | `d304e49e` | Kein Verlust, wegen KE Nein | KE mittel, Art. 9, auch an `6b205898` (`fremdpruefung-koerperwerte`; läuft nur auf Ständen ab Schema 55 grün) |
| Kennung je Datensatz | `6b205898` | KP-3 mit Einwilligung behoben, insgesamt Nein | MT-1 mittel, still; MT-2 mittel, Art. 9; MT-3 leicht (`fremdpruefung-datensaetze`) |
| Kennungen, Endstand | `97e5a7a2` | Nein | KE, MT-1, MT-2 unverändert rot; Saat 23, offene Frage, Export/Import, 1790 Zufallsläufe grün; ohne Kontowechsel |
| Voller Gerätespeicher | `311457a9e` mit `0f092181c` | Ja mit Rest | SV-a mittel (`fremdpruefung-speichervoll` SV3); nach der Zusammenführung mit dem Kern neu prüfen |
| Gesundheit | `a044ecf4d` | H1 und H2 behoben, nur im Nachbau | echter Stapel (`fremdpruefung-gesundheit-*`) |
| SRV-1, App-Teil | `0b8a24213` | Ja | `alte-app.real.ts` A3 anzupassen |
| Trainerfreigabe TRF-1 | `53094dfef` | Ja, TRF-a behoben | Rechtstext, `npm run security` |
| Kennung | `e850eea8` | Ja mit Rest | U1a, U1b (`fremdpruefung-kennung`) |

**Noch offen:** KE, MT-1, MT-2, KP-1 und KP-2, neue Stände für Kontowechsel (TW-i, TW-j), KL-1, Stufe 1 und Kennung; jeder wird von der Koordination gemeldet.
SRV-1 prüft die Supabase-Sitzung, nicht doppeln.

**KL-1 nachstellen:** `aufbau.sh` auf `ccae8b3d` mit Stand `4fb61e28`; dessen `anbieter.mjs` beenden und `kl1-anbieter.mjs` starten (kennt
Kundensuche und Kassen). Leere Zeilen aus `zugang.env` entfernen. Vor den
Browserfällen den Nachbau zurücksetzen (`/_set` mit `reset`), sonst sperren Reste aus E17 jede Löschung.

**Eingebaute Fehler:** A, F und J fallen seit `64360b4f` auf (davor nicht). Vor einem Ja zu Stufe 1 müssen alle zwölf auffallen; danach drei neue eigene
einbauen. Eigene Fehler nie ins Repository schreiben.

**Lokaler Stapel:** Aufbau mit `scripts/cloud/stapel.sh` (`cloud/p0-a2`), das Produktionsadressen aus den Zeitplänen entfernt. Zusätzlich
das Docker-Netz nach aussen sperren.

**Nachstellen:** `tests/fremdpruefung-*.spec.ts`, Aufruf im Kopf jeder Datei. Echter Stapel: `scripts/cloud/zahlung/aufbau.sh` auf
`ccae8b3d`; Wettlauf: `scripts/fremdpruefung/loeschen-rennen.mjs`.

**Fallen:** Proben gegen die App aus `main` aus einem Arbeitsordner auf `main` starten (Bestand 42 statt 52). Räumungsstand braucht rund
25 s. Chrome schiebt die Fassungsnachfrage kurz nach dem Einrichten auf: 45 s warten.
