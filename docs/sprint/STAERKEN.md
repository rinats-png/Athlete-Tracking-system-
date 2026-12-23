# Stärken und Entwicklungsmöglichkeiten: Vorgabe (Entwurf, ungeprüft)

Zweig `cloud/b-staerken`. Ersetzt die Regel «10 Punkte vom Mittel der übrigen Achsen» (`insights.ts`): ohne Quelle,
nicht gegen den Messfehler geprüft, und heute nie sichtbar.

## Regel

Ein neues reines Modul liest je Test `evaluateResult` (neueste vergleichbare Messung) und rechnet nichts neu.
Vier Grundlagen, getrennt, ohne Punktwert, ohne Rangfolge quer darüber; jede Aussage nennt ihre Grundlage.

| Grundlage | Stärke | Entwicklungsmöglichkeit | sonst |
|---|---|---|---|
| 1 Entwicklung (`assessment.reliable`) | – | gesunken, über dem Messfehler | gestiegen: «Fortschritt» |
| 2 Ziel (`goal`) | erreicht | noch offen, mit Abstand in der Einheit | Variante unklar: nichts |
| 3 Vergleich, nur Art `norm` | oberes Viertel | unteres Viertel | andere Arten: Lage in Worten, ohne Etikett |
| 4 Anforderung der Disziplin (≥ 0,7, Festlegung von KYDON) | – | – | nicht oder zu alt gemessen: «noch nicht beurteilbar» mit Testvorschlag |

- «Zu alt» ist die Höchstdauer des Tests (`testMaxAge`). Zu alte Ergebnisse geben weder Stärke noch Möglichkeit.
- Ziel erreicht innerhalb der Messschwankung: zählt, mit dem Zusatz «knapp».
- Derselbe Test darf zweimal erscheinen (Ziel erreicht und gesunken). Nichts wird saldiert.
- Reihenfolge: nach Grundlage, darin neueste Messung zuerst.
- Leer: ein ehrlicher Satz und der nächste Schritt (messen, wiederholen oder Ziel setzen).
- «Primärer Limiter» in der Trainerliste entfällt: Spalte «Entwicklungsmöglichkeiten» mit den Testnamen je Grundlage.
  `address_limiter` stützt sich nur noch auf 1 und 2 und nennt keinen Punktabstand.

## Drei Beispielprofile (von Hand gesetzt, nicht gerechnet)

**A, Judo, Verlauf und Ziele.** Kniebeuge 120 kg, Ziel 120 kg; Cooper 2900 → 2650 m (über dem Messfehler);
Klimmzüge 14, Ziel 18; Sprint nie gemessen.
Stärken: «Kniebeuge: Ziel 120 kg erreicht (eigenes Ziel)».
Möglichkeiten: «Cooper: gesunken (gegen deine früheren Messungen)», «Klimmzüge: noch 4 bis zum Ziel (eigenes Ziel)».
Noch nicht beurteilbar: die von Judo hoch verlangte Fähigkeit ohne Messung, mit Testvorschlag.

**B, eine Messung je Test, kein Ziel, eine Studiengruppe (Güte B).**
Stärken und Möglichkeiten: keine. Lage: «In der Gruppe <Name> (n = …) über der Mitte.»
Nächster Schritt: «Wiederhole den Test oder setze ein Ziel.»

**C, neu, nichts gemessen, Disziplin gewählt.**
Nur «noch nicht beurteilbar» für die hoch verlangten Fähigkeiten und «Miss zuerst …».

## Offen für die Prüfung (Bewertung A)

1. **Konflikt:** Der Auftrag nennt «oberer/unterer Bereich» als Grund für ein Etikett. Regel 4 der Bewertungsarchitektur
   verbietet bei Güte B und C jede Folge aus dem Platz. Der Entwurf vergibt das Etikett deshalb nur bei `norm`.
   Von 162 Tests hat heute **keiner** einen Eintrag der Art `norm`: Grundlage 3 ergibt also noch nie ein Etikett.
2. Das Viertel als Grenze bei `norm` ist eine Festlegung ohne Quelle. Oder stattdessen die Stufen `level`?
3. Soll «gestiegen» als Stärke zählen? Der Auftrag verneint es; der Entwurf nennt es «Fortschritt».

## Nachtrag zur ersten Prüfung

- Trainerliste nennt je Test die Grundlage; Hinweise und Empfehlungen rechnen mit dem eingestellten Höchstalter.
- Neueste Messung abgebrochen, ohne Wert oder nicht vergleichbar: kein Befund, keine ältere rückt nach.
- «Gesunken» schlägt nur die Wiederholung vor. «Unverändert» und «noch nicht beurteilbar» stehen als eigene Sätze da.
- Beispiel A: zwei Cooper-Läufe (2900, 2650 m) sind für das Modul kein belegter Rückgang («noch nicht beurteilbar»).
- Die Viertelgrenze bei einer Norm ist eine Festlegung von KYDON ohne Studienquelle. Heute gibt es keine Norm, sie wirkt nirgends.
- Ein schon beim Ausgangswert erfülltes Ziel ist keine Stärke (wie in der Zielanzeige am Test).
- Richtung in Worten der Leistung («besser», «schlechter»), nicht des Zahlenwerts: bei Zeiten ist kleiner besser.
- «Veränderung hält an» (Befund 1) ist angeschlossen: Angabe im Verlauf, kein Urteil, weder Stärke noch Möglichkeit.
- Gewollt (Entscheid Koordination): kein Trainingsschwerpunkt aus Achsenabstand oder Gruppe. Netz, Profil und Schwächenanalyse bleiben.
- Einen Schwerpunkt gibt nur noch ein selbst gesetztes Ziel, auch eine Norm allein nicht.
- Die Hebel-Liste nennt je Zeile ihre Vergleichsgruppe.

- Startpaket: `gapKey` und `reclassification` liegen in eigenen Dateien, damit die Auswertung nicht die Testanleitungen hineinzieht (1640 → 1489 KB, Grenze 1500).
- Drei Prüffälle (`analyseWortlaut`, `streichungen-katalog-p10`, `horizontal-overflow`) zeigen auf die neuen Texte statt auf die gestrichenen.
