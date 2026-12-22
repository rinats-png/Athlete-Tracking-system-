# Einbauplan für Zulieferungen der Referenzdatenbank

Stand 22.12.2026, Entwurf der Referenzsitzung. **Eingebaut ist bisher nur der Kraftdreikampf** ([EINBAU.md](../EINBAU.md)): Entstehung, Fundweise und
Altersregel stehen dort im Feld `herkunft`, die Angaben zum Wettkampf als Messvarianten. Der Plan sagt den liefernden Sitzungen, was ein
Gruppenwert mitbringen muss, und hält fest, was die App dafür noch lernen muss. Grundlage: [EIGENE-REFERENZDATENBANK.md](../EIGENE-REFERENZDATENBANK.md).

## Was je Gruppe geliefert wird

| Angabe | Regel |
|---|---|
| Entstehung | genau eine: `empirisch` (aus Einzelwerten ausgezählt) oder `modelliert` (aus einer Kurve oder aus Mittel und Streuung) |
| Fundweise | genau eine: `publiziert` (so in der Quelle gedruckt) oder `eigene_auswertung` (von uns aus freien Rohdaten gerechnet) |
| Test und Kennzahl | Kennung aus dem Testkatalog; passt der Ablauf nicht genau, die Abweichung nennen statt zuordnen |
| Personen und Werte | beide Zahlen getrennt; ein Wert je Person, sonst die Zählregel nennen (Jahresbestzeit, letzter Start) |
| Alter | Grenzen in vollendeten Jahren und die Altersregel der Quelle, siehe unten |
| Geschlecht, Sportart, Niveau, Gewichtsklasse | nur, was die Quelle wirklich trennt; Klassen mit Jahr und Verband |
| Merkmale der Messung | Bahnlänge, Stil, Zeitnahme, Anlauf, Wettkampf oder Training; `unbekannt` ist eine gültige Angabe |
| Versuche und Wertung | Zahl der Versuche und was zählt: Bestwert, Mittel oder Median |
| Gerät | Bauart und Einstellung, soweit sie den Wert beeinflussen |
| Stellung in der Testreihe | einzeln und ausgeruht oder nach anderen Tests; bei Reihen die Reihenfolge |
| Stützstellen | nur besetzte; nichts über den Rand hinaus fortsetzen, nichts zwischen Altersgruppen einschieben |
| `hausvorschlag` | bei eigener Auswertung: `keine`, `orientierung` (ab 30 Personen), `median` (ab 50), `quartile` (ab 120), `p10p90` (ab 200), `p5p95` (ab 400). Die App rechnet die Stufe selbst aus der Personenzahl ([Regel](../GRUPPENGROESSEN.md)) und bricht beim Bau ab, wenn beide sich widersprechen |
| `orientierung` | bei 30–49 Personen: `{median, ki95}`; `p50` bleibt dann `null` |
| `ki95` | unter 120 Personen Pflicht für `p50`: Im Intervall sagt die App «im Bereich der Mitte» statt eines Abstands |
| `zeigen_alter` | `[von, bis]` in vollendeten Jahren, wo die Quelle die Altersgruppe offen lässt oder nur einen Teil trägt. Fehlt es bei einer einseitig offenen Gruppe, wird nichts gezeigt |
| `publiziert_zeigen` | bei veröffentlichten Werten: `keine`, `orientierung` (Mittel, Streuung oder Median, ohne Rang und Stufe), `median` (ab 50), `quartile` (ab 120), `p10p90` (ab 200), `p5p95` (ab 400). Fehlt das Feld, wird nichts gezeigt |
| `zusammengerechnet` | gesetzt, wenn die Datensitzung Teilgruppen einer Quelle vereinigt hat; die Anzeige muss es nennen |
| Herkunft | Quelle, Fassung, Abrufdatum, Prüfsumme, Lizenz mit Fundstelle, Skript |

Keine Namen, keine Kennungen, keine Einzelwerte. Ohne erlaubende Lizenz bleibt es bei der Fundstelle.

## (a) Entstehung und Fundweise

`ReferenceEntry` bekommt zwei Felder, die Bewertungsbasis nennt die Entstehung in einem Wort. Sie ersetzen `method` nicht: `method` sagt, wie die App
rechnet, die Entstehung sagt, woher der Wert kommt. Bestehende Einträge erhalten beide aus der Lesung, nicht aus einer Vermutung; Dodds 2014 ist zum Beispiel
modelliert und zugleich publiziert. Die Angabe steht am Eintrag und nicht an der Messung, eine Migration ist dafür nicht nötig.

## (b) Merkmale

| Merkmal | In der App | Was fehlt |
|---|---|---|
| Schwimmstil | eigener Test je Lage | nichts |
| Bahnlänge 25/50 m | freiwillige Angabe bei Freistil, Pflichtzahl bei den Lagen | nichts |
| Wettkampf oder Training | freiwillige Angabe `raceTime` | «Jahresbestzeit» als eigene Aussage: Eine beliebige Wettkampfzeit fällt gegen Jahresbestzeiten zu schlecht aus |
| Zeitnahme | Messverfahren (Lichtschranke, Stoppuhr, App) | nichts für den Bestand; vollautomatische Zeitnahme erst, wenn eine Quelle sie verlangt |
| Anlauf, fliegender Sprint | nur als Hinweis in der Anleitung | Zahlenfeld in Metern, das Reihen trennt |
| Wettkampfversuch | Maximalkraft: `liftEvent`, dazu `liftGear` und `dopingTested` | Gewichtheben |
| Versuchszahl und Wertung | Versuche und Auswahl (Bestwert, Median) werden gespeichert | Abgleich mit der Quelle vor dem Vergleich; beim 3RM-Kreuzheben zum Beispiel höchstens zwei Versuche |
| Gerät | teils als Messverfahren | je Test entscheiden, sobald eine Quelle es verlangt |
| Vorermüdung | nichts | Angabe «ausgeruht» oder «nach anderen Tests»; ohne sie kein Vergleich mit Werten aus einer Testreihe |
| Historische Gewichtsklasse | Freitext im Profil, kein Jahr | Vergleich über das Körpergewicht an der Messung (`koerpergewichtKg`), nicht über den Namen der Klasse; eingebaut. Klassen verschiedener Jahre werden nie gleichgesetzt |

Neue Angaben sind Kennzahlen in `values` wie die bisherigen Varianten und brauchen voraussichtlich keine Migration. Zeigt sich beim Bau das
Gegenteil, ist Schemaversion 53 vorgesehen und wird vorher mit der Koordination abgestimmt.

**Eine Rückfrage statt falscher Zuordnung.** Fehlt genau ein Merkmal und würde es eine Gruppe öffnen, fragt das Ergebnis danach, einmal und mit
«Weiss ich nicht». Fehlen mehrere, fragt die App nach dem, das die meisten Gruppen entscheidet, und nicht nacheinander nach allen. Bleibt es
unbekannt, gibt es keinen Vergleich. Der Grund «Angabe fehlt» besteht schon (`…_unknown` in `exclusionOf`), es fehlt nur die Frage dazu.

## (c) Altersregel je Quelle

Die App rechnet heute überall mit dem Alter am Messtag. Schwimmen und Gewichtheben ordnen oft nach Jahrgang (Kalenderjahr minus Geburtsjahr). Beide
Regeln liegen bis zu einem Jahr auseinander und dürfen nicht vermischt werden. Geplant: ein Feld am Eintrag mit `messtag` oder `jahrgang`,
Vorgabe `messtag`. Nennt die Quelle keine Regel, wird die Gruppe nicht mit einer Stufe eingebaut.

## Vorschlag: «Knie zur Wand» als eigene Grösse

Nicht gebaut, Entscheidung der Koordination. Quelle: [10.3390/ijerph191811740](https://doi.org/10.3390/ijerph191811740), CC BY 4.0, Basketball-Nachwuchs. Angaben der
Datensitzung, von der Referenzsitzung noch nicht am Original gegengelesen.

- Eigene Messgrösse in cm, ohne Umrechnung in die vorhandene Gradmessung.
- Ablauf der Quelle: barfuss, Platte mit Metallstab, Ferse am Boden, 3 s halten, bester von drei Versuchen je Seite. Die Werte gelten für das dominante
  Bein. Ein Massband an der Wand wäre eine Übertragung durch die App und eine Abweichung vom Ablauf.
- Alter: Die Quelle nennt nur die Klassen U12, U14, U16 und U17 des Verbands, keine Jahresgrenzen. Ohne belegte Grenzen fragt die App nach der Klasse
  oder vergleicht nicht; sie leitet sie nicht aus dem Alter ab.
- Der P75-Wert der U12 männlich (10,04 cm) ist auffällig und bleibt gesperrt.

## Reihenfolge und Abnahme

1. Entstehung, Fundweise und Altersregel mit roten Prüffällen, noch ohne neue Werte.
2. Anlauf und Wettkampfversuch, dann die Rückfrage.
3. Werte je Zulieferung: zweite Lesung, Einbau, fachliche Freigabe durch eine andere Stelle.

Messlatte sind die Fälle K-001 bis K-033 der Zweitrecherche. Sie liegen ausserhalb dieses Repositorys und sind für diesen Entwurf **noch nicht gelesen**.
