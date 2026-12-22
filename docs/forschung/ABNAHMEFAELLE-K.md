# Abnahmefälle K-007 bis K-024: Stand aus Sicht der Referenzen

Stand 2026-12-22. Grundlage ist die Einordnung in `docs/sprint/ABNAHME-PAKETE.md` (Zweig der Abnahme). Der Wortlaut der Fälle liegt ausserhalb des Repositorys.
Hier steht nur, was gebaut ist und was fehlt. Abgenommen ist damit nichts.

| Fall | Stand | Was fehlt |
|---|---|---|
| K-007, K-008 | Bahnlänge (25 oder 50 m) und Wettkampf oder Training sind bei den Schwimmzeiten freiwillige Angaben. Andere Angabe heisst anderer Test: kein gemeinsamer Verlauf, kein gemeinsamer Bestwert | Die Zahl der Wenden steht nicht als eigene Angabe da, sie folgt aus Strecke und Bahnlänge. Vergleichstabellen bleiben gesperrt |
| K-015 Rest, K-016, K-019 | Eingabe aus zwei kumulierten Zeiten (20 und 40 m) mit Prüfung der Reihenfolge | Gegenprüfung vom 22.12. frei mit Auflagen, Auflagen umgesetzt. Bekannte Grenzen: ein Zeitenpaar je Ergebnis, nicht je Versuch; «Anderer Anlauf» ist eine Reihe, gleich welcher Länge; Import und Gruppentest nehmen nur die direkte Zeit |
| K-017 | keine Vergleichswerte für den Abschnitt 20–40 m | Rechte: siehe unten |
| K-020, K-021 | kein Vergleich, bewusst | Protokoll, Hebelarm und eine Regel für die schwächere Seite: siehe unten |
| K-024 | nicht einbauen, empfohlen zu streichen | siehe unten |

## K-017: Sprintabschnitt 20–40 m

Die einzige passende Ablage (norwegische Nationalmannschaften, [PROTOKOLLE.md](referenzdb/PROTOKOLLE.md)) steht unter CC0, die Datenerklärung der zugehörigen Arbeit untersagt aber die Weitergabe.
Solange das gegeneinander steht, wird nichts übernommen.

## K-020 und K-021: exzentrische Adduktion

| Quelle | Personen | Wert | Recht |
|---|---|---|---|
| Mosler u. a. 2017, [10.1016/j.jsams.2016.05.010](https://doi.org/10.1016/j.jsams.2016.05.010) | 394 Profifussballer, 18–40 Jahre | 3,0 ± 0,6 Nm/kg | Verlag, nicht frei |
| PROFE-Studie 2026, [10.1016/j.jsams.2026.03.005](https://doi.org/10.1016/j.jsams.2026.03.005) | 100 Profifussballerinnen, Niederlande | 3,0 ± 0,6 Nm/kg | CC BY 4.0 laut Crossref |

Beide Angaben stammen aus den Kurzfassungen (PubMed). Der Volltext der zweiten Arbeit war nicht abrufbar, die Seite lehnt automatischen Zugriff ab.

Warum heute kein Vergleich möglich ist:

1. Die App speichert Newton. Die Quellen nennen Drehmoment je Körpergewicht. Ohne Hebelarm lässt sich das nicht umrechnen.
2. Die App legt Lage, Gerät und Ansatzpunkt nicht fest. Die Quellen messen in Seitlage.
3. Die App wertet die schwächere Seite. Ein Mittel über Beine oder über das Standbein ist dafür der falsche Massstab: Die schwächere von zwei Seiten liegt im Schnitt immer darunter.
   Regel für einen späteren Einbau: jede Seite einzeln vergleichen und die Seiten nie zu einer Bewertung zusammenziehen.

Nächster Schritt: Volltext von Hand öffnen. Danach zwei freiwillige Angaben (Seitlage mit Bruchtest, Hebelarm in cm) und ein Orientierungswert nur für Fussballerinnen auf Profiniveau.

## K-024: 10 km Männer, Brasilien

Quelle: [10.3390/healthcare9070829](https://doi.org/10.3390/healthcare9070829), CC BY 4.0, Volltext gelesen (PubMed Central). Vier Gründe dagegen:

1. Es sind keine gemessenen Zeiten. Gefragt wurde online nach dem besten Tempo über die Lieblingsstrecke.
2. Die 10-km-Zeile fasst 216 Männer von 18 bis 72 Jahren zusammen. Nach Alter und Strecke zugleich gibt es keine Tabelle.
3. Die Alterstabelle ist unstimmig: 161 Männer sollen über 70 sein, bei einem mittleren Alter von 37,8 Jahren und einer Streuung von 9,9.
4. Wettkampfzeiten von Volksläufen sind nach dem bisherigen Entscheid keine Testwerte.
