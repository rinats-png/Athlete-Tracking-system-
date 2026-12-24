# Übergabe Arbeitsbereich Design/UX (24.12.2026)

Für eine frische Sitzung. Grundlagen: `docs/masterauftraege/13-DESIGN-UX-2312.md`, `14-DESIGNREFERENZ-2312.md`,
`15-KONTINGENT-2412.md`, `16-ENTSCHEIDUNGEN-2412.md`. Stand je Ansicht: [ANSICHTEN-106.md](ANSICHTEN-106.md).

## Stand

- Arbeitszweig `cloud/design-stand`, geprüfter Bau `13031b78`. **Nicht integriert, nichts abgenommen.**
- 14 von 106 Ansichten umgebaut: die acht mit Vorrang (001, 002, 007, 013, 056, 098, 102, 104) und sechs Trainingsansichten
  (027, 037, 038, 039, 045, 046). Die Trainingsansichten sind noch nicht unabhängig geprüft.
- Urteile der Nichterbauer (`FACHPRUEFUNG-DESIGN.md`, `NACHPRUEFUNG-DESIGN-1.md` bis `-3.md`): 013 und 098 bestanden;
  001, 002, 007, 102, 104 bestanden mit Mängeln; **056 nicht bestanden** (E1, E2). Behebung: `cloud/design-behebung-7` (`3294224e`, E1 bis E4 gebaut, gezielte Fälle grün, unabhängig ungeprüft, noch nicht im Designstand).
- Vergleiche neu erzeugen: `tools/galerie/vergleich/README.md`.
- Die acht Vergleiche Vorher/Referenz/Ist sind dem Betreiber geschickt. Sie enthalten die Referenz und gehören nicht ins Repository.

## Stärken und Schwerpunkte (Entscheid 5)

`src/domain/staerken.ts` soll allein sagen, was Stärke, Rückschritt und offenes Ziel ist; `profilBezug.ts` ergänzt nur Zahlen zur
Anzeige. Testvorschläge (`nextTest.ts`) kennen keinen Gruppenvergleich mehr. Eigener Commit für die Quelle: `3c03ede3`.
Noch nicht erfüllt: `openGoal`, `recentChanges`, `goalRows` und `requirementGap` rechnen selbst (Nachprüfung 3, E1 bis E5).
Für Nutzer anders: Ein offenes Ziel zählt nicht mehr als Schwerpunkt, wenn die letzte Messung veraltet oder unbrauchbar ist.

## Offen

- **Gruppentest und Kiosk** (`useStationSave.ts`, `KioskScreen.tsx`) speichern fest 12:00. Zwei Messungen am selben Tag haben
  dort keine Reihenfolge. Die Erkennung doppelter Einträge braucht dieselbe Zeit; sauber nur mit Eingriff in `src/lib/store`.
- **Auch in `cloud/integration`:** abgebrochene Messungen als Ausgangswert (`incomparableReason`, `diagnosticFocus`) und gleiche
  Messzeiten beim Erfassen. Im Designstand behoben.
- Sechs Mängel der Barrierefreiheit sind nur in `cloud/b-bedienung` behoben (Liste in `docs/offen.md`).
- Vier Fälle in `abnahme-ladezeit` prüfen eine veraltete Überschrift; anpassen darf sie nur ein Nichterbauer nach Freigabe.
- Kleinere Mängel: Satz bestätigen liegt auf kleinen Bildschirmen mit Sicherheitshinweis unter dem Rand; «Lauf starten» doppelt;
  leere Person bekommt auf Start und Profil verschiedene Tests empfohlen; Hauptaktion auf 007 weit unten.
- Ungeprüft: Firefox, WebKit, echte Geräte, Vorlesesoftware, vollständiger Telefonlauf.
- Betreiber: echte Fotos statt gezeichneter Motive, Kennzeichnung von KI-Bildern.

## Zurückgestellt (P2, nicht beginnen)

Übrige 92 Ansichten. Rohbau für 003 bis 006 und 008 bis 011 liegt in `cloud/design-diagnostik-2`, ungesehen und ohne Prüffälle.

## Fallstricke

- `KYDON_DIST` braucht `<dist>.env` neben dem Bau. Nach einem Abbruch nur den Vorschau-Server des eigenen Ports beenden.
- Playwright zeigt ✘ auch bei `test.fail`-Fällen, die wie erwartet scheitern; massgeblich ist die Schlusszeile.
- Startpaket: Grenze 1500 KB, nahe dran. Neue Texte möglichst in `*.extra.json`.
- Neue Messungen liegen im Speicher vorne; bei gleicher Zeit gewinnt sonst die ältere.
- Die Referenzbilder liegen nur in der Sitzung. Eine neue Sitzung lädt sie neu; die Adressen hat die Koordination.
