# Gegenprüfung `cloud/b-formelfehler` (N1 bis N11)

Stand 23.12.2026, geprüft an `f5facbee`, mit eigenen Zahlen und im Browser. Die Befunde stammen aus [EXTERNER-ABGLEICH.md](EXTERNER-ABGLEICH.md), die Behebung nicht. **Nicht abgenommen.**

| Punkt | Urteil | Eigenes Beispiel |
|---|---|---|
| N1 Lücke in den Runden | Ja | 30/28/24/leer/20: Hinweis und kein Vergleich; 0 Aktionen zählen als Angabe, eine fehlende letzte Runde nicht als Lücke |
| N2 Wingate | Ja | Spitze 500, Mittel 900: Hinweis und kein Vergleich; 900/650/500 und dreimal 900 ohne Hinweis |
| N3 Sprungserie | Ja | 5 Sprünge, 2000 cm: Hinweis; 10 Sprünge: Grenze zwischen 1226 und 1227 cm. Als KYDON-Festlegung gekennzeichnet |
| N4 Höhenmeter | **Nein, Rest** | neue Eingabe richtig (200 m und 201 Höhenmeter gesperrt, 200 nicht); eine alte Messung zeigt weiter «Steigung 750» |
| N5 Drop Jump | Ja | nur Kontaktzeit: Grund steht da |
| N6 Schlag- und Tritttest | Ja | 30 gesamt, 40 in 30 s: Hinweis; 30/30 ohne |
| N7 Kohlenhydrate | Ja | 59 g in 120 min liegt darunter, 60 g nicht |
| N8 Strain | Ja | 60/480/300/0/420/90/600 → 2520 |
| N9 verneinte Laufnamen | Ja | «Locker ohne Tempovorgabe» nicht hart, «Kein Stress, Tempo 5 km» hart |
| N10 Sprungprofil | Ja | Last ohne Höhe und Höhe ohne Last: Hinweis |
| N11 Grappling-Zirkel | Ja | 10 Runden + 30: keine Gesamtzahl, kein Vergleich; 9 + 2 → 29 bleibt |
| T1, T3, T4, T7 | Ja | T7 im Browser gesehen, die Namen in der Sprachdatei |
| T2 schwächere Seite | **Nein, Rest** | Ergebnisseite richtig, Vorschau bei der Eingabe weiter «Spitzenkraft» |
| Schlüssel 06 | Ja | es zählt der zuletzt gemessene Test |
| Schlüssel 33 | Ja | 5/4/3 ergibt keine Schwelle; 2/4/4/6 ergibt die erste Stufe mit 4 |

**Zu beheben**

- N4: In `storedRules.ts` fehlen `uphill_run_test` und `downhill_run_test`. Deshalb bleiben unmögliche Altwerte in der Anzeige.
- T2: `TestRunScreen.tsx:469` benutzt den neuen Namen nicht.

**Hinweise ohne Nein**

- N7: 29,5 steht gerundet als «30 g/h» neben «unter der Spanne» (30 bis 60).
- N9: «Ohne Tempo, Schwelle 20 min» gilt neu als nicht hart. «Lauf ohne jedes Tempo», «Pas de seuil» und «Nicht Tempo, locker» gelten weiter als hart.
- 33: 4/4/5 mmol/l ergibt keine Schwelle, obwohl die Kurve danach steigt.

Läufe: 355 Prüffälle, Typprüfung und acht Sprachdateien grün. Kein Volllauf.
