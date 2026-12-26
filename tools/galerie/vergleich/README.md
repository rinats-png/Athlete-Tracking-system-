# Vergleichstafeln der acht Referenzansichten

Spalten: **A** ursprüngliche App (Referenzordner `before`), **B** Entwurf (`after`),
**C** unabhängig bewerteter Stand (001–056 `de71aef61`, 098–104 `6925bdb06`),
**D** korrigierter, wählbarer Stand. Dazu die Belastungsfälle (nur C und D):
098 bei 130 % Grundschrift, 104 bei 130 % und auf 320×640.
Referenz und Ausgaben gehören **nicht ins Repository**.

```bash
R=<referenzordner mit before/ und after/>  A=<ausgabe ausserhalb>
tools/galerie/vergleich/lauf.sh $R $A                      # A–C
OHNE_C=1 tools/galerie/vergleich/lauf.sh $R $A <stand>     # D ergänzen (Commit, Zweig oder fertiger Bau)
NUR=104,104-130 OHNE_C=1 tools/galerie/vergleich/lauf.sh $R $A <stand>   # nur diese neu
```

Ergebnis: `001.png` … `104-320.png`, `vergleich.html` (mobil nutzbar, ohne Netz),
`uebersicht.pdf`; jede Datei unter 10 MB. Zwischenstände liegen in `_arbeit/`
(ein vorhandener Bau desselben Stands wird wiederverwendet). `_arbeit/<C|D>/<name>.json`
listet Querscrollen, abgeschnittene Texte, verdeckte und zu kleine Ziele.

C und D bekommen denselben Bestand (`acht.aufnahme.ts`, aus dem Arbeitsbaum des
Werkzeugs), dieselbe Uhr (23.12.2026, 19:00), 390×844, Deutsch, hell. A und B
sind die Bilder der Referenz, ihr Bestand lässt sich nicht nachstellen.
Ein Belastungsfall wird **rot**, solange sein bestätigter Bedienungsfehler besteht;
der Vermerk steht auch auf der Tafel.

## Layout-Helfer

`tests/layoutPruefung.ts`: verdeckte Trefferflächen, Querscrollen,
abgeschnittene Texte, mitten im Wort umbrochene Wörter, Zielgrössen; dazu
Schriftvergrösserung und Bildschirmtastatur. Ein leerer Befund ist keine Abnahme.
Selbsttest ohne Bau:

```bash
npx playwright test -c tools/galerie/vergleich/pw.config.ts layoutPruefung --workers=1
```
