# Nachprüfung Behebung 7

Unabhängig, nichts davon gebaut. Stand `3294224e` (`cloud/design-behebung-7`) gegen `ef36417b` (`cloud/design-stand`).
Fertiger Bau, Chromium, nur erfundene Daten, `src/` unverändert.

## Urteil

| Gegenstand | Urteil |
|---|---|
| 001 Start | bestanden |
| 056 Leistungsprofil | bestanden |
| Analyse und Übersicht | bestanden mit Mängeln (N1) |
| Fachlogik «Stärken» | bestanden mit Mängeln (N2, E5 offen) |

Kein Mangel S1 oder S2, der durch diesen Stand neu entsteht.

## E1 bis E5 (aus NACHPRUEFUNG-DESIGN-3)

| Punkt | Ergebnis |
|---|---|
| E1 «schlechter» und «Kein belegter Rückschritt» | behoben: Hinweis mit Grund und Datum, Leersatz weg |
| E2 «Keine offenen Ziele» bei offenem Ziel | behoben, alte Messung und zwei Messverfahren |
| E3 «Setze ein Ziel» trotz Ziel | behoben |
| E4 Abbruch nimmt erreichtes Ziel zurück | behoben |
| E5 Schwerpunkt aus Gruppenvergleich (`requirementGap.ts`) | **offen**, unverändert, in `offen.md` vermerkt; mit heutigen Referenzen laut Nachprüfung 3 nicht sichtbar (hier nicht erneut nachgestellt) |

Datumskorrektur auf einen belegten Tag: drei verschiedene Zeiten, ein Ausgangswert, 001, 013 und 056 zeigen denselben Stand.
Abbruch als erster Versuch: nie Ausgangswert; in der Übersicht als «Abgebrochen» gekennzeichnet.

`staerken.ts` entscheidet jetzt auch das Startziel. Weiter eigenständig: `requirementGap.ts` (E5), die letzte Veränderung
(`recentChanges`, Urteil aus `change.ts`, Ruhen aus `staerken.ts`), Trainer «Verlauf fällt» und Hinweisregel zum Rückgang (in `offen.md`).

## Befunde (alle S3)

- **N1:** Analyse und Übersicht, Feld «Wieder zu testen»: Die Überschrift steht zweimal (Feld und Block), darunter Rückschritt und
  offene Ziele. Das Muster gab es schon; jetzt greift es auch bei ruhenden Hinweisen (`Schwerpunkte.tsx`). Als `test.fail` festgehalten.
- **N2:** «Frag KYDON», «Was hat sich verändert» (`askKydon.ts:108`) ruft `recentChanges` ohne Höchstalter der Trainerperson auf
  und übergeht `ruht`: Ein alter Rückschritt wird ohne Alterskennzeichen genannt. Nur gelesen, nicht nachgestellt; Datei in diesem Stand unverändert.

## Sichtprüfung

001, 056 (Reiter «Entwicklung»), Analyse, Übersicht bei 320, 390 und 1440 px, hell und dunkel, mit ruhendem Ziel und Rückschritt:
kein Querrollen, axe ohne Verstoss. Bilder von 320 hell, 390 dunkel, 1440 hell und dunkel angesehen (oberer Seitenteil), die
übrigen nur maschinell geprüft.

## Prüfläufe

Neu: `abnahme-design-7` (10 Fälle: 9 grün, 1 erwarteter Fehlschlag N1). `abnahme-design-6` aus `cloud/s-design-nachpruefung-3`
(liegt bereits im geprüften Stand, unverändert): 13 von 13 (vorher 8 grün, 5 rot).

Grün ausserdem: `abnahme-design-1` bis `-5`, `gleicher-tag`, `schwerpunktEineQuelle`, `staerken`, `staerken-pruefung`, `startFocus`,
`design-nachpruefung`, `profil-bezug`, `umbau-d5`, `athleteToday`, `loading`; `npm run lint`; `checkLocale` für sieben Sprachen.
Zwei Zeitüberschreitungen unter Last in `design-nachpruefung` (je ein Fall), in der Wiederholung der ganzen Datei 33 von 33.

## Nicht geprüft

Voller Prüflauf, `npm run security` (keine Migration, keine Edge Function), Firefox, WebKit, echte Geräte, Vorlesesoftware,
Tastatur, 200 % an den neuen Zeilen, Inhalt der Übersetzungen, Trainer- und Gruppenansichten über die Oberfläche.
