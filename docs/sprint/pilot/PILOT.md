# Gezielte KI-Pilotrollen (AP-19)

Stand: 22.12.2026. **Vorbereitet, nicht durchgeführt.** Alle Rollen sind erfunden. Die Ergebnisse sind keine echte Nutzerforschung.

Vorgaben: `docs/masterauftraege/01-UMSETZUNGSAUFTRAG.md` §G (8 Athleten, 4 Coaches), `02-SPRINTAUFTRAG.md` §16. Abnahmematrix G7.

## Quellen der Befunde

- `docs/sprint/AUDIT-PRODUKT.md`: A1–A20 (= Befunde 1–20).
- `docs/audit/abnahme.md`: M1–M13. `docs/audit/abnahme_p0.md`: G1–G15, §2, §3.
- `docs/r11/ux-ui.md`: U1–U5 (behoben, nur Rückfallprobe).
- Persona-Berichte früherer Kampagnen wurden im Repository **nicht gefunden** (nur Verweise in den Aufträgen). Falls sie ausserhalb vorliegen, vor dem Start ergänzen.

Manche Befunde können inzwischen behoben sein. Vor dem Lauf je Befund den geprüften Commit festhalten; der Pilot prüft den Zustand, er setzt ihn nicht voraus.

## Regeln für den Lauf

1. Je Rolle eine frische Instanz ohne Vorwissen, gleiche Modellfamilie, festes Budget (Vorschlag: 40 Bedienschritte oder 20 Minuten); Verbrauch notieren.
2. Die Instanz bekommt **nur** «Rollenkarte», Gerät, URL und fiktiven Zugang. Nie die Spalten «Bezug» und «Erfolg», keine Klickwege, keinen Quelltext. Der Auswerter ist eine andere Instanz oder ein Mensch.
3. Prüfbau lokal (`npm run build`, `npm run preview`, Planschalter `preview`), synthetischer Bestand (Helfer: `tests/helpers.ts`, `tests/trainerDemo.ts`). Keine Produktion, keine echten Konten.
4. Erstversuch und Wiederholung getrennt ausweisen. War ein unbeeinflusster Durchlauf nicht möglich, so vermerken.
5. Bildschirmfoto je Befund. Was nur an einem echten Gerät oder Server prüfbar ist, heisst «ungeprüft».

## Die zwölf Rollen

| Rolle | Rollenkarte (an die Instanz) | Gerät | Bezug (nur Auswerter) | Erfolg (nur Auswerter) |
|---|---|---|---|---|
| P01 | Anfängerin, 19, will ohne Geräte fit werden. Richte die App ein, finde einen passenden ersten Test und sag, was du dafür brauchst. | 320×640, hell, de | A1, A11, A13, A18 | Test gewählt, Material und Dauer richtig benannt; kein Senkrechtumbruch, kein abgeschnittener Text, keine widersprüchliche Materialangabe |
| P02 | Judoka, 28, Mann. Trag 2800 m im 12-Minuten-Lauf ein und erkläre, wie gut das ist; hol dir einen Bericht. | 390×844, dunkel, de | M1, M3, A3 | Dieselbe Vergleichsgruppe und Stufe in Ergebnis, Einseiter, Bericht, Profil |
| P03 | Sprinterin, 24. Trag zwei 10-m-Sprints ein (1,95 s, später 1,91 s). Bist du schneller geworden, und wie stehst du zu anderen? | 375×812, da | M4–M7, M5 | Richtung richtig verstanden, Hundertstel sichtbar, Zielabstand nicht 0; Streuung nicht verwechselt |
| P04 | Kraftdreikämpfer, 41, trainiert selbst und will nur messen. Trag Bestleistungen ein, plane eine Wiederholung, ohne Training oder Abo zu starten. | 412×915, en | M10, N1, Abnahmepfad Diagnostik | Ziel erreicht ohne Plan/Kauf; keine Kampfsportvorlage als passender Plan |
| P05 | Schwimmer, 16. Finde deine Disziplin (Freistil) und einen Test; schau, was du seit dem letzten Mal verändert hast. | 360×780, fr | A4, A9, A10, A18, M10 | Sport in der ersten Suche gefunden; keine Laufhinweise; Veränderung auf Übersicht und Verlauf gleich gedeutet |
| P06 | Läuferin, 58, Lesebrille, grosse Darstellung. Was zeigt dein Leistungsprofil, wo fehlt dir etwas? | 390×844, 200 % Zoom, nb | A2, A3, A19 | Alle Achsen zuordenbar; «gemessen» und «mit Referenz» richtig unterschieden |
| P07 | Judoka, 33, mit älteren SJFT-Werten. Führe den SJFT samt Uhr aus und vergleiche mit früher. | 390×844, nl | §3a, §3b, A4, N3 | Uhr 95 s mit Pausen; alter Wert auf jeder gezeigten Ansicht gekennzeichnet; kein Falschvergleich |
| P08 | Hobbysportler, 67, nur Tastatur. Mach einen Check-in, trag einen Griffkraftwert ein (vertippe dich dabei beim Datum und beim Wert). | 1280×800, Tastatur, sv | M2, M11, A20 | Unmöglicher Wert (4000 kg) und leeres Datum mit verständlicher Meldung; Eingaben bleiben, Speichern geht |
| C01 | Personal Trainerin, 29, neu, ohne Athleten. Leg deine erste Person an und öffne ihr Profil. | 320×640, de | A5, A6, A7, P12-06/07 | Sichtbare Schaltfläche, Anlage ohne Suche im Profil, Profil direkt offen |
| C02 | Judotrainer, 45, drei Athleten. Teste Griffkraft mit allen und sag, wer wo im Team steht. | 390×844, es | A7, A16, M11, M13 | Keine Fehlzuordnung; Trainer nicht im Rang; Tabelle und Leiste verstanden |
| C03 | Vereinscoach, 52, 24 Personen aus zwei Sportarten. Plane einen Testtag mit Stationen, eine Person fehlt, eine wiederholt. | 820×1180 Tablet, Querformat, en | P12-09, Testtag | Nenner im Bericht stimmt, keine doppelte Messung; fehlendes Vereinsmodell als solches benannt |
| C04 | Athletiktrainer, 37, räumt auf. Archiviere eine Person, hole sie zurück, ohne etwas zu verlieren; prüfe auf zweitem Gerät. | 320×640 und 1440×900, de | A6, A8, G7, G15 | Kein Fehlgriff auf Löschen; Rückkehr vollständig; Abgleich nur gegen Attrappe/lokalen Stack, so ausgewiesen |

Nicht je Rolle abgedeckt, beim Auswerter mitzuprüfen: A12, A14, A15, A17 (Katalogdurchgang bei 320 und 1280 px).

## Befundformat

`Rolle | Route | Breite/Sprache | Erst/Wiederholung | Schritte | erwartet | beobachtet | Schwere | Bezug | Foto`

Schwere wie im Produktaudit: P1 blockiert oder führt in die Irre (dazu Datenverlust, falsche Zuordnung oder Bewertung), P2 deutlich störend, P3 Feinschliff.

Bestanden je Rolle: Aufgabe ohne Hilfe gelöst, Kernaussage richtig wiedergegeben, kein neuer P1.
