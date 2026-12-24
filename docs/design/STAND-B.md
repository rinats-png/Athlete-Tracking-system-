# Stand Design Teil B (Training, Timer, Sätze, Pläne, Coach)

Zweig `cloud/design-b`, Ausgang `cloud/design-stand` (`ef36417b`). Vom Erbauer geprüft, unabhängig ungeprüft, nichts abgenommen.
Vorlagen: private Referenzbilder der Sitzung (nicht im Repository).

## Geändert

| Ansicht | Änderung |
|---|---|
| 104 | «Lauf starten» steht nicht mehr doppelt (Rest V3) |
| 098, Kopfzeile (Trainer) | Personennamen brechen auf zwei Zeilen um statt «Alex …» |
| 024 | Vorlage umgesetzt: Personenkarte mit Anzahl, zwei Bildkacheln, Auswertungen und Team verwalten als Zeilen |
| 032, 036, 043, 053 (leer) | Seitenkopf, eine Hinweiskarte, eine Haupttaste (`features/shared/EmptyScreen.tsx`); 043 zusätzlich «Selbst zusammenstellen» |
| 045 | «Schnell starten» (Lauf, Runden); Hinweis ohne Plan steht vor den Wegen |
| 061 (leer) | Bildkarte mit Taste, «So geht’s» in drei Schritten |

Gemeinsame Komponenten unter `components/` sind unverändert.

## Offen

- Nicht nach Vorlage umgebaut: 023, 028 bis 031, 033, 035, 040 bis 044, 047 bis 052, 059, 060, 062 bis 067, 072, 088, 095, 096.
  043, 032 und 036 sind nur im Leerzustand angeglichen; 027, 037 bis 039, 046 stammen aus dem Designstand.
- Motive sind die vorhandenen der App, keine Fotos wie in der Vorlage.
- 104, N4: Bei 320×568 und im Querformat liegt «Satz bestätigen» unter dem Rand, wenn ein Sicherheitshinweis steht. Bewusst: erst der Hinweis, dann die Taste.
- 046 «Zuletzt trainiert» zeigt keine reinen Ausdauereinheiten; dafür müsste `src/lib/store` geändert werden.
