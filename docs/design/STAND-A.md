# Designumsetzung Teil A: Athlet, Diagnostik, Ergebnisse, Profil

Zweig `cloud/design-a`, Ausgang `cloud/design-stand` (ef36417b). Nichts abgenommen, keine unabhängige Prüfung.
Nur Chromium, Demobestand. Referenzen liegen privat.

## Übernommen
- `design-behebung-7`: E1–E4; dazu aus `abnahme-design-7` N1 (doppelte Überschrift) und N2 (alte Rückschritte bei «Fragen» mit Stand) behoben. E5: Wissenschaftsauftrag.
- Prüfläufe: `abnahme-a11y` und `bedienung` 53/53 (Stand vor N1/N2); `abnahme-design-6`, `-7`, `schwerpunktEineQuelle`, `ask` 39/39.
- `b-bedienung`: Seitentitel, Fokus nach Seitenwechsel, Athletenwahl, Beleg- und Neuigkeitenfenster; CSV bei 320 px. Der Blatt-Fokus aus dem Designstand bleibt, keine zweite Fassung.
- `design-diagnostik-2`: Rohbau 003–006, 008–011.

## Stand je Ansicht (nach der Nachprüfung, noch nicht erneut fremd geprüft)

Eigene Einschätzung bei 390 px hell. Ausgang ist die Zählung der Nachprüfung (15/24/2).

### umgesetzt (17)
002, 004, 006, 009, 016, 018, 021, 022, 025, 057, 068, 069, 080, 082, 083, 086, 090.

### teilweise (24): was zur Referenz fehlt
| Nr. | jetzt ergänzt | fehlt noch |
|---|---|---|
| 003 | – | Foto-Titelkarte mit letztem Ergebnis, Umschalter «Für Judo / Alle», kurze Zeilen statt Testkarten |
| 005 | Vorschaubilder | Titelkarte «Testauswahl», eigene Fortschrittskarte, Abschnitt «Weitere Tests» |
| 007 | Karte «Seit der letzten Messung» (nur früherer Wert, kein Urteil) | Prozentzahl, Umschalter Entwicklung/Ziele/Vergleich, «Was sagt der Unterschied?» |
| 008 | – | Auswahlfelder, Suche und Vorschlagszeilen statt Häkchenliste |
| 010 | Vorschaubilder | Verlaufskarte oben, Zeilenform; Vorschlagsdatum liegt in der Demo in der Vergangenheit |
| 011 | – | Umschalter «Ohne Geräte», Fortschrittskarte, kurze Zeilen |
| 012 | Angaben als Karte, Taste «Anleitung öffnen» | Zeilen mit Symbolen, «Alle Abbruchhinweise»; Reihenfolge |
| 014, 015 | Messungszeilen unter der Kurve | Testname als Titel, «Test wechseln» statt Auswahlfeld |
| 017 | Tagebuchzeile des Tags | Raster ohne Linien, Einheit mit Namen und Bild |
| 019 | – | Umschalter Ziele/Vergleich, Schwerpunktwahl |
| 026 | «Demnächst wieder messen» | Zeile «Vergleich noch offen», Wettkampfzeile |
| 054 | Balken der erfassten Tage | Vergleich und Tagebuch als Zeilen statt Kacheln und Bildkarte |
| 055 | Tagesstand als Skalen, Schlaf, Gewicht | das Blatt öffnet weiterhin sofort (bestehende Fälle verlangen es) |
| 058 | – | Ton als Zeile, Reihenfolge der Gruppen |
| 070 | – | Formular in Zeilenform |
| 071 | Tagesleiste gemeinsam | Eingabe als Skalenkarten |
| 074 | Taste «Tagebuch öffnen» | Kacheln Schlaf/Energie/Gewicht, «Vergleich noch offen» |
| 075 | Tagesleiste | Energiekarte dunkel, Mahlzeiten als Zeilen, Ballaststoffkachel |
| 077 | – | Bereiche als Zeilen |
| 078 | Monatskalender (Tag legt Wettkampf an) | Taste in der Titelkarte |
| 079 | – | Zeilen «Vorhanden» und «Offene Messungen» |
| 084 | – | Foto-Titelkarte, Verlaufszeile |
| 087 | Sportartzeilen | «Sportart ergänzen», Titel mit vollem Namen; Sprungleiste steht oben |

### offen (0)

### unverändert
076, 085; 089, 091–094 (Preise, Rechtstexte: nur nach Rückfrage). 020, 072, 073, 081, 088, 095, 097, 099–106: nicht gesichtet oder nicht Teil A.

## Befunde
F1–F5, F7, F8 behoben; F6-Rest behoben («Handdynamome-ter» wird jetzt getrennt).

## Prüfläufe (nur Chromium, Telefonprojekt)
- Betroffene Fälle dieser Runde (36 Dateien): 413 grün, 20 übersprungen.
- `design-a.spec.ts` (betroffene Routen) und `abnahme-design-a.spec.ts`: 14/14.
- `tsc -b`, `checkLocale` für 7 Sprachen: stimmig.
- Nicht gelaufen: Gesamtlauf, `abnahme-a11y`, `npm run security` (keine Migration/Funktion).
