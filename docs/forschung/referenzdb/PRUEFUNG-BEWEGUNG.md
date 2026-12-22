# Prüfung des Teils Bewegung (`cloud/r-daten-bewegung`, 522ce495)

Stand 22.12.2026. KI-Prüfung, keine menschliche und keine fachliche Freigabe. Geprüft wurden nur die Teile, die dort nicht mehr fremdgelesen waren, dazu die aktuellen Dateien auf Rohdaten, Namen und Kennungen.

## Urteil

| Teil | Übernehmbar | Bedingung |
|---|---|---|
| Werte, Verzeichnis, Skripte, `wartend/`, `ohne-vergleich/` | **ja** | `SCHEMA.md` und `docs/offen.md` nicht blind überschreiben, siehe unten |
| `uebungen/vorschlaege.json` und `uebungen/README.md` | **nein, erst nach Änderung** | acht Einträge stützen die Ausführung nur auf maschinell erzeugte Anleitungen |
| Rohdaten, Namen, Kennungen in den aktuellen Dateien | **keine gefunden** | – |

## 1. Taekwondo, T-Test: bestätigt

Original geladen (Datei S3 zu 10.1371/journal.pone.0264910, CC BY 4.0), Prüfsumme gleich, mit eigenem Programm gerechnet.

- 50 Personen: 41 regional, 9 national. Von den 41 sind 8 erst 17 Jahre alt, es bleiben **33 von 18 bis 35 Jahren**.
- **Median 11,32 s, 95-%-Intervall 11,09 bis 11,64 s** (drei eigene Ziehungen zu je 20 000, jedes Mal gleich).
- Protokoll stimmt mit dem Artikel überein: 9,14 m und je 4,57 m, zuerst nach links, zwei Versuche mit 3 Minuten Pause, der schnellere zählt, Handstoppuhr, nur Männer, Rot- und Schwarzgurt.
- Als Orientierung mit Hinweis auf die kleine Stichprobe zulässig.

`laden.py` erzeugt diese Datei und die der Sportstudierenden auf dem Stand der Integration unverändert.

## 2. Übungen

| Nr. | Übung | Beschreibt die Quelle die Ausführung? |
|---|---|---|
| 35 | Unterarmdrehung mit Hebel | teilweise, richtig vermerkt: open-rehab-exercises beschreibt das Drehen bei 90 Grad ohne Last; Hantel und Ablage sind eigene Ergänzung. wger 2736 zeigt den Kabelzug |
| 40 | Schulterblatt-Liegestütz | ja (wger 2681); der Text ist jetzt eigenständig |
| 41 | Y-T-W in Bauchlage | **nur maschinell** (Open Exercise); wger 2454 nennt nur den Zweck |
| 47 | Kosaken-Kniebeuge | **nur maschinell** (Open Exercise); wger 1407 nennt nur Zweck und Muskeln |
| 48 | Adduktoren-Rückschieben | ja (wger 2614); der Text ist jetzt eigenständig |

Stichprobe: 10 der übrigen 38 Entwürfe, zufällig gezogen (Startwert 20261222).

| Nr. | Übung | Beschreibt die Quelle die Ausführung? |
|---|---|---|
| 6 | Hang an der Stange | **nur maschinell** (Open Exercise), sonst keine Quelle genannt |
| 10 | Brücke mit Drehung | teilweise, richtig vermerkt: Hüfthub und Drehung ja, Kopfhaltung nein |
| 18 | Doppelkinn-Übung | ja (wger 1006, open-rehab-exercises) |
| 27 | Seitliches Ausweichen | ja (Wikipedia). Drehung und Gewichtsverlagerung stehen in der Quelle; der Vermerk «eigene Ergänzung» ist falsch und stammt aus meiner früheren Prüfung (dort berichtigt) |
| 28 | Abtauchen und Rollen | ja (Wikipedia); die Leine als Hilfe ist eigene Ergänzung |
| 37 | Klappmesser | teilweise, richtig vermerkt: wger 2689 beugt die Knie |
| 51 | Nadel einfädeln | ja (wger 2776) |
| 52 | Lat- und Schulterdehnung | ja (10.3390/healthcare14132008); die dort verlangte Aussenrotation der Schulter fehlt im Text |
| 54 | Handgelenk-Mobilisation | teilweise, richtig vermerkt |
| 57 | Fussheben | teilweise, richtig vermerkt |

Von den zehn: 5 ja, 4 teilweise, 1 nur maschinell. Nur Nr. 52 stützt sich auf einen Fachartikel. wger, Wikipedia und open-rehab-exercises beschreiben eine Ausführung, sie belegen keine Wirkung.

**Vor der Übernahme zu ändern:**

1. Bei 6, 29, 41, 42 und 47 steht `belegt: "ja"`, bei 25, 36 und 55 `"teilweise"`, jeweils allein wegen Open Exercise. Die Quelle ist als maschinell erzeugt gekennzeichnet, zählt aber trotzdem als Beleg.
   Vorschlag: `belegt: "nein"` und ein eigenes Feld `beschreibung_maschinell` mit dem Verweis; `stand: "quelle_fehlt"`. Dann sind es 35 Entwürfe, 16 ohne Quelle, 6 erst nach Fachperson. README und `docs/offen.md` entsprechend.
   Bei 55 zuerst nachsehen, ob die ebenfalls genannte Übung aus free-exercise-db eine Richtung beschreibt.
2. README, Zeile `entwurf`: «in einer lesbaren Quelle beschrieben» um «kein wissenschaftlicher Beleg» ergänzen.
3. Kleiner: bei 2, 10, 27 und 28 steht noch «nur Suchtreffer», obwohl die Ausführung daraus belegt sein soll. «laut Prüfung in UEBUNGEN-PRUEFUNG.md» ist keine Quelle; besser die Quelle selbst nennen.
4. Kleiner: Das Verzeichnis sagt bei wger, Open Exercise, free-exercise-db und open-rehab-exercises «nur zum Namensabgleich benutzt». Sie dienen inzwischen auch als Beleg der Ausführung.

Nicht einsehbar für mich: Open Exercise und free-exercise-db (Zugriff gesperrt, nicht umgangen). Ob die Angaben daraus stimmen (auch 24, 50, 53), ist also ungeprüft.

## 3. `pruefe.py`

Der Lauf auf dem Zweig endet ohne Fehler: 127 Einträge, 68 Gruppen. Eine Liste der 20 Negativproben liegt nicht auf dem Zweig; ich habe deshalb eigene gerechnet, an Kopien. **55 eingebaute Fehler wurden erkannt.**

`zeigen_alter` wird wirklich geprüft: verdreht, ein Element, Text, Kommazahl, Wahrheitswert, leer, `[null, null]`, ausserhalb der Gruppe und bei empirischen Werten schlagen alle an. Durch gehen aber:

| Lücke | Folge |
|---|---|
| `zeigen_alter` fehlt bei einer Gruppe mit nur einer Altersgrenze (Tennis ab 15, oben offen) | die Werte Jugendlicher würden auch Erwachsenen gezeigt |
| negative oder unmögliche Alter (`[-5, 17]`, `[0, 150]`) | keine Meldung |
| gezeigte **empirische** Gruppe ohne jede Altersangabe | betrifft heute die drei Quartilgruppen der Sportstudierenden: ein 60-Jähriger bekäme den Vergleich |
| dieselbe Gruppe zweimal in einer Datei | keine Meldung |
| gezeigte Gruppe ohne Test (`test: null`) | keine Meldung |

Im heutigen Bestand ist nur die dritte Lücke belegt. Sie hindert die Übernahme der Dateien nicht, aber die Anzeige: Vorher festlegen, wem die Werte der Sportstudierenden gezeigt werden.
Ob ein Alter in `zeigen_alter` zur Quelle passt, kann das Skript grundsätzlich nicht erkennen.

## 4. Rohdaten, Namen, Kennungen

Alle 28 geänderten Dateien durchsucht: E-Mail-Adressen, Drive-Links, Pfade, Personenkennungen, Geburtsdaten, lange Zahlenreihen, Dateinamen des Forschungspakets, Modellnamen.

- **Nichts gefunden.** Die Wertedateien enthalten nur zusammengefasste Gruppen. Gruppen unter 30 Personen (kleinste: 20) stehen nur mit gedruckten Mittelwerten da und zeigen nichts; bei den 28 Sportstudentinnen steht gar kein Wert.
- Namen im Verzeichnis sind Autoren und Projekte. Wo Quelldateien Personennamen enthielten, steht nur der Hinweis darauf; ein Dateiname wurde deshalb ausgelassen.
- Pfade mit Benutzernamen kommen nur in `docs/offen.md` vor und stehen dort schon in der Integration.
- Die Historie des Zweigs ist nicht geprüft.

## 5. Übernahme ohne Historie

- 26 der 28 Dateien lassen sich unverändert auf die Integration (b8bf34d8) legen; `pruefe.py` läuft dort fehlerfrei.
- `SCHEMA.md`: Fassung des Zweigs nehmen. Sie enthält alles aus der Integration, dazu `zeigen_alter` und die neuen Schwellen (P10/P90 ab 200 statt 400).
- `docs/offen.md`: **nicht** ersetzen, die Integration ist neuer. Nur den Abschnitt «Referenzdatenbank, Teil Kampfsport, Bewegung, Reha und Projekte» einfügen.
