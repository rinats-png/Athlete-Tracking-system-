# Gegenprüfung Startpaket, `cloud/b-startpaket @ 2f01712f`

23.12.2026, lokal, Chromium, Platzhalter-Server. Unabhängig von der bauenden Sitzung, kein Produktcode geändert.
Zu beurteilen ist der Zuwachs seit `025db4a0` («Teil 2», im Code nur `7b000492`).

**Übernahme: nein, bis B1 behoben ist (zwei Zeilen). Danach ja.**
**Auslieferung: nein, solange B1 offen ist. Darüber hinaus steht aus Sicht dieser Punkte nichts im Weg.**

## Offen

- **B1 · hoch, hält auf.** In sechs Sprachen (fr, es, sv, da, nb, nl) stehen 31 Texte wieder auf Englisch. Beispiel
  Französisch, Bankdrücken: «After warm-up, at most three to five heavy singles …» statt «Après échauffement, au plus
  trois à cinq singles lourds …». Auf der Preisseite: «Club and federation» statt «Club et fédération».
  - Betroffen: Durchführungshinweise (Bankdrücken, Kniebeuge, Kreuzheben, Reissen, Stossen, Beep-Test, Standweitsprung
    und andere), Aufwärmen, Wiederholabstand, Vermerk zur Handzeit, Vermerk zum geschätzten 1RM, Vereins- und
    Gewerbeprofil der Preisseite.
  - Ursache: `src/i18n/contentRegistry.ts` zählt die Module auf, deren `{ de, en }`-Texte übersetzt werden. Die
    verschobenen Texte liegen jetzt in `data/protocolTexts.ts` und `data/pricingOffers.ts`; beide fehlen in der Liste.
  - Am Bildschirm verglichen, 6 Seiten in 8 Sprachen, `025db4a0` gegen `2f01712f`: in den sechs Sprachen je 5 von 6
    Seiten anders, Deutsch und Englisch gleich.
  - Kein Prüffall merkt es: `i18n.spec.ts` ist grün (23 bestanden).
  - Probe: Mit den beiden Einträgen in der Liste sind wieder alle 2 436 Texte erfasst wie auf `025db4a0` (ohne sie
    2 405). Das Startpaket wächst dadurch um 135 B. Dazu gehört ein Prüffall, der verlorene Texte bemerkt.
- **B2 · klein, nicht aus diesem Zweig.** Lädt jemand ohne Netz neu, während die App gerade auf eine neue Fassung
  wechselt, bleibt die Seite einmal leer; beim zweiten Neuladen ist sie da, auch ohne Netz. Gesehen in 1 von 2
  gezielten Läufen, dort von einem Bau ohne Startpaket aus.

## Die vier Fragen

| Frage | Teil 2 |
|---|---|
| 1. Validierung unverändert, im fertigen Bau? | **Ja** |
| 2. Verändert Code ein geteiltes Objekt? | **Nein, mit einer folgenlosen Ausnahme** aus Teil 1 (Übersetzung) |
| 3. Nachladen: ohne Netz, Fassungswechsel, Abbruch? | **In Ordnung**, keine falsche oder leere Einordnung |
| 4. Startmenge und Startzeit kleiner? | Menge **ja**, 13,5 KB (3 %); Zeit nur auf langsamer Leitung und wenig |

**1. Validierung.** Alle 7 247 Deklarationen des Quelltexts vor und nach Teil 2 verglichen: 185 liegen woanders, keine hat
einen anderen Inhalt (eine Kommentarzeile ausgenommen). Grenzwerte und Meldungen aus `validation.ts` sind damit dieselben.
Dazu Bestand und Planimport im fertigen Bau, ohne Startpaket gegen `2f01712f` gegen die Entwicklungsfassung:

| Eingaben | Fälle | davon gültig | Abweichungen |
|---|---|---|---|
| Bestand mit Werten an, unter und über den Grenzen, samt Fehlermeldungen | 111 868 | 57 961 | 0 |
| Bestände jeder Fassungsnummer | 954 | nicht gezählt | 0 |
| Plandateien | 2 373 | 384 | 0 |
| Alte und beschädigte Bestände in der App geöffnet, danach Speicher und Quarantäne verglichen | 272 | nicht gezählt | 0 |

Die Bestände sind erzeugt, keine echten alten Dateien. Der JSON-Schema-Baustein ist seit `025db4a0` unverändert.

**2. Geteilte Objekte.** Alle Referenzen tief eingefroren und so gebaut: 26 615 Einordnungen gerechnet und 159 Ergebnisseiten
geöffnet, kein Schreibversuch, alles gleich. Die Probe lief nur auf Deutsch. Die Ausnahme steht im früheren Bericht
(`docs/pruefung-startpaket.md`, `88425b2b`): `augmentContent` schreibt Übersetzungen in die geteilten Texte; gleiche Texte
bekommen dieselbe Übersetzung. Teil 2 legt keinen veränderlichen Zustand in die neuen Dateien, und jedes der neuen und
geänderten Module lässt sich auch als erstes laden, trotz der gegenseitigen Einbindung.

**3. Nachladen.** Geprüft mit dem Archiv und mit den neuen Teilpaketen (`protocolTexts`, `pricingOffers`,
`performanceAssess`, `analyticsCompare`):

| Lage | Was erscheint |
|---|---|
| Ohne Netz, bevor das Teil je geladen war | Hinweis «braucht einmal eine Verbindung»; mit Netz geht es ohne Neuladen weiter |
| Ohne Netz nach dem ersten Laden | alles wie online, 28 Ergebnisse |
| Verbindung bricht einmal ab | lädt von selbst neu, Ergebnis erscheint |
| Verbindung bricht immer ab | Fehleransicht ohne Ladeschleife; «Neu laden» hilft, sobald es wieder geht |
| Halbe Datei | allgemeine Fehleransicht; «Neu laden» hilft |
| Neue Fassung auf dem Server, alte Dateinamen in der offenen App | lädt von selbst neu, Ergebnis erscheint; mit Zwischenspeicher läuft die alte Fassung weiter |

Der gespeicherte Bestand blieb bei den Abbrüchen der neuen Teile unverändert. Stark gebremst wechselte die Seite bei 28 Ergebnissen
nur von leer auf fertig, nie auf einen Zwischenstand.

**4. Menge und Zeit.** Gleiche Bedingungen, abwechselnd gemessen, je 12 Läufe, Prozessor vierfach gebremst:

| | `025db4a0` | `2f01712f` |
|---|---|---|
| Startpaket roh | 1 490 036 B | 1 450 522 B |
| gzip / brotli | 456 508 / 376 821 B | 442 997 / 366 027 B |
| Skripte samt Vorrat für die Leiste, gzip | 710 462 B | 697 605 B |
| Überschrift sichtbar, 1,6 Mbit/s, 150 ms: Median (mittlere Hälfte; alle) | 3 771 ms (3 651–3 821; 3 522–3 917) | 3 554 ms (3 515–3 684; 3 386–3 901) |
| Überschrift sichtbar, Leitung ungebremst | 1 066 ms (981–1 204; 864–1 501) | 1 072 ms (951–1 111; 815–1 336) |

Paarweise auf langsamer Leitung im Median 143 ms früher, in 8 von 12 Paaren; ungebremst kein messbarer Unterschied. Beide Teile
zusammen gegen denselben Stand ohne Startpaket: gzip 466 941 → 442 997 B (−5 %), auf langsamer Leitung im Median 196 ms
früher, in 12 von 12 Paaren. Dafür laden einzelne Bildschirme mehr nach: Testdurchführung 78 → 83 KB, Ergebnis
93 → 99 KB, Verlauf 62 → 68 KB; insgesamt 15 Dateien mehr. Auf der Maschine liefen andere Arbeiten mit.

## Referenzen, Feld für Feld

Ohne Startpaket gegen `2f01712f`, beide gebaut, dazu die ungebaute Fassung. Geprüft wird jedes Feld: Werte, Geschlecht,
Alter, Gruppe, n, Quelle samt DOI im Quellentext, Lizenz, Hinweise. Die Einheit gehört zum Test, nicht zur Referenzzeile.

| Bestand | Zeilen | Felder | Abweichungen |
|---|---|---|---|
| Aktive Vergleiche | 567 | 21 339 | 0 |
| Zurückgehaltene | 194 | 1 526 | 0 |
| Archiv | 179 | 7 278 | 0 |
| Lücken | 22 | 61 | 0 |

- **Am Bildschirm:** 159 Ergebnisse aus allen 22 Tests mit Referenz; jede der 117 Gruppen erscheint mit ihrer
  Quellenangabe, jede Seite ist Wort für Wort gleich wie ohne Startpaket. Der DOI steht als Text da, nicht als Link, wie vorher.
- **Fundstelle:** Seite oder Tabelle der Quelle stand schon vor dem Startpaket nicht im ausgelieferten Bestand.
- **Bauabbruch:** Drei Gegenproben brechen den Bau ab: Lizenztext in einer geteilten Konstante geändert, Verweis auf eine
  falsche Konstante, ein Referenzwert um 0,1 verschoben. Belegt auf `75143ac4`; das Bauskript ist dort und in
  `025db4a0` und `2f01712f` dasselbe.

## `75143ac4` gegen `b3ce3e2c`

Bestätigt: Geändert sind nur `tests/mathe-nachpruefung.spec.ts` und `tests/runsDashboard.spec.ts`. Verloren ging nichts.

## Prüffälle

676 von 676 bestanden: alle 20 von Teil 2 geänderten Prüfdateien und 14 weitere (Sprachen, ohne Netz, Ladezeit, Referenzpaket,
Bewertung, Pläne, Wiederherstellung). K-043 ist darin ein erwarteter Fehlschlag. B1 fällt in keinem dieser Fälle auf.

Typprüfung ohne Befund.

## Teil B, `cloud/b-k3-rest @ 29021938`

Entfallen, prüft eine andere Sitzung. Bis dahin nur gelesen, nichts ausgeführt: Der Prüffall B3 hat jetzt alle Pflichtfelder,
der Aufruf in `umbau-d5:133` ein Profil, und die drei geänderten oder neuen Texte stehen in allen acht Sprachen.

## Nicht geprüft

- Zusammenführung von `2f01712f` mit dem Abgleich-Zweig; laut `offen.md` gibt es Konflikte in sechs Dateien.
- Volle Prüfsammlung; Firefox, Safari und echte Geräte.
- Erstes Laden unter der echten Auslieferung (Netlify). Der eigene Server bildet nur nach, dass fehlende Dateien die
  Startseite liefern.
- Eingefrorene Referenzen in anderen Sprachen als Deutsch und ausserhalb der Ergebnisseite; dafür der frühere Bericht.
