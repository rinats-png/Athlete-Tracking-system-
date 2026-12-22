# Zweitlesung Fußball und Mannschaftssport (Dossier C13)

Stand 22.12.2026. **KI-Zweitlesung; freigegeben ist damit nichts.** Werte mit Fundstelle: `fussball.json`.
Die Werte wurden per Skript aus den Originalquellen (Europe-PMC-Volltext, Zusatzmaterial des Verlags) gelesen und
danach mit dem Dossier verglichen. **Nicht blind:** Das Dossier war vor der Extraktion gelesen worden; die
Zahlen selbst stammen aus den Quellen, die Auswahl der Tabellen folgt dem Dossier.

## Ergebnis

**100 verglichene Zahlenfelder (F7 Alter und Position, BK1 §4.3, H1 §4.4): 0 Abweichungen.**
Von Hand verglichen und gleich: F1 Gesamtwerte (§4.5, Tab. 3–9), R1 (§4.5), die drei Sperrbefunde in §4.6.
Nicht erneut gelesen: Yo-Yo IR1 (F8, Abb. 2); dafür siehe `ausdauer.json`.

## Befunde mit Handlungsbedarf

1. **F1: Stufenwerte sind verfügbar.** Das Dossier führt das Supplement als nicht gelesen. Zusatzmaterial 9,
   Tab. S7 (CC BY) enthält die Meta-Regression nach Stufe (YYIRL1, 30-15, 5–30 m, 505, CMJ, SJ, Weitsprung,
   VO2max, 1RM); Zeilen in `fussball.json`. Es sind Achsenabschnitt und Unterschied mit 90-%-KI, keine
   Stufenverteilungen (keine Stufen-SD, kein n je Stufe). Bsp. YYIRL1: Stufe 2 = 921 m, Stufe 3 +170, Stufe 4–5 +354.
   In Tab. S7 ist das KI der Vmax (0,8; –0,1 bis 0,7) in sich unstimmig; der Haupttext nennt –0,1 bis 1,7.
2. **F7, Altersgruppe «18–20»:** Die Methodik nennt Spieler von **16–38** Jahren, die Gruppen heißen
   18–20 / 21–25 / 26–30 / ≥31 (Abstract-Tabelle «≤ 20»). Ob 16- und 17-Jährige in der ersten Gruppe stecken,
   ist unklar. Die Gruppensumme ist 729, ausgewertet wurden 727 Tests. Positions-n fehlen.
3. **F1-Korrektur** (10.1007/s40279-025-02337-9) betrifft Graphical Abstract, Studienzahl in Abb. 1 und eine
   Einheit (cm → s), keine der hier geführten Werte. Laut `ausdauer.md` zitiert F1 zurückgezogene Studien;
   vor einer Übernahme dort nachlesen (hier nicht erneut geprüft).

## Kleinere Punkte

- F4: Text nennt 124 Spieler, Alters- und Positions-n ergeben je 123. Das Dossier übernimmt 124. Die
  Positionswerte (Tab. 4: IV, ZM, AV, AM, Sturm) stehen jetzt in der JSON.
- F5 Tab. 4: Werte sind Mittel mit **90-%-Vertrauensintervall**, keine SD. Die Arbeit nennt 190 Feldtest-Spieler,
  Tab. 4 summiert sich auf 192. Nicht als Norm verwenden (Zellen ab n = 1).
- BK1: beim CMJ YAPHV 2 Mittel 38,8 gegen P50 33,8 bestätigt; im Dossier richtig vermerkt. 2 Wertungsversuche
  nach 1 Übungsversuch.
- H1: Werte und 2 Griffkraftversuche bestätigt. Die n je Geschlecht × Alter stehen so im Text und passen zu den Randsummen
  (182/188; 130/158/82).
- Lizenzen: F1, F4, F5, F8, BK1, H1, R1 CC BY 4.0 laut PMC-Lizenzfeld; F7 «CC BY» ohne Versionsangabe.
  Korrekturen über Europe PMC: nur F1. Crossref antwortete nur für F1, BK1 und R1.

## Nicht geprüft

F3, F6, F9, V1–V3, H2/BK2/F2 über die Sperrbefunde hinaus, R2/R3, BK3-Einzelstudienwerte, §5 (Reliabilität),
die Protokollaussagen in §3 außer für F4, F5, F7, BK1, H1, R1.
