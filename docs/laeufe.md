# Läufe (Analyse → Reiter «Läufe»)

Auswertung von Läufen und Einheiten aus Strava, Garmin oder einer anderen Aktivitätenliste, im KYDON-Design.
Ausgangspunkt war ein Dashboard-Prompt (Strava-Export → Einzeldatei). Übernommen sind die Fachideen, nicht
Marke, Netzaufruf oder fremdes Design.

**Stand:** 2. Oktober 2026 · Stufen 1 bis 4 gebaut; Rennwetter bis zur Freigabe des Datenschutztextes verborgen.

## Entscheidungen

| Frage | Entscheidung |
|---|---|
| Wo | Reiter «Läufe» in der Analyse (`/analyse/laeufe`), Schranke `runAnalysis` (Pro) |
| Daten | Zunächst Datei-Import (CSV), später auch direkte Anbindung (dafür gibt es die neutrale Schicht «Aktivität») |
| Wetter für den Wettkampf | nur freiwillig mit Einwilligung (Stufe 4), nur Ort und Datum gehen raus |
| Design | KYDON-Design, nur Skyline und Ringe als Signatur |
| Chance auf die Zielzeit | als Spanne («ehrgeizig / realistisch / sicher»), keine Prozentzahl: die Streuungsbänder haben keine Quelle |
| Repair Guide | nicht als automatische Planänderung, höchstens ein Hinweis ohne Anweisung |

## Stufen

| Stufe | Inhalt | Stand |
|---|---|---|
| 1 | Import und Datenmodell | ✅ |
| 2 | Rechnung in `src/domain/runMetrics.ts`: Belastung, Fitness/Ermüdung/Form, Wochenumfang, Konstanz, VDOT und Prognosespannen, Tempo bei gleichem Puls. Jede Zahl mit Quelle oder «vorläufig» im Formelregister | ✅ |
| 3 | Anzeige: Form-Kurve, Wochenumfang, Ringe, Skyline, Rennprognose, ein Befund | ✅ |
| 4 | Freiwilliges Rennwetter mit Einwilligung, Datenschutz anpassen (Rechtstext nur nach Freigabe) | ✅ gebaut, verborgen bis zur Freigabe |

## Uhrdateien: FIT, GPX, TCX (27. Oktober 2026)

Neben dem CSV-Export liest der Import einzelne Dateien der Uhr, auch viele auf
einmal (`src/domain/activityFiles.ts`). Heraus kommt dieselbe Aktivität wie
beim CSV; doppelte Einheiten (dieselbe Datei zweimal) zählen einmal.

| Datei | Zeit | Strecke | Puls | Weiteres |
|---|---|---|---|---|
| FIT | Bewegungszeit (`total_timer_time`) und Gesamtzeit | vom Gerät | Mittel und Spitze vom Gerät | Anstieg, Kalorien, Kadenz vom Gerät; Trail über die Unter-Sportart |
| TCX | Bewegungszeit aus den Runden, Gesamtzeit aus erstem und letztem Trackpunkt | Summe der Runden | Mittel nach Rundendauer gewichtet, Spitze | Kalorien, Kadenz |
| GPX | nur Gesamtzeit (keine Bewegungszeit in GPX) | Grosskreis-Abstände der Punkte | aus der Garmin-Erweiterung | kein Anstieg: aus GPS-Höhen wäre er eine Schätzung |

Sicherheit: FIT mit Grenzprüfung jedes Versatzes und Prüfsumme; GPX und TCX
ohne XML-Parser, ohne Entitäten, DOCTYPE wird abgewiesen. Vorbild und
FIT-Testdateien: GymCoach (MIT), siehe `docs/fremdquellen.md`.

Damit ist die Entscheidung «kein FIT/GPX» aus `docs/gap-analysis.md` (§1, Nr. 2)
für den Dateiimport aufgehoben (Auftrag vom 27.10.2026). Anbindungen an
Garmin, Polar oder Strava über deren Schnittstellen bleiben weiter aussen vor.

## Stufe 1: was gebaut ist

- `src/domain/activityImport.ts` (rein): Spalten über Namen in Deutsch und Englisch erkannt; bei doppelten Namen
  (Strava: «Distance», «Elapsed Time», «Max Heart Rate») entscheidet die Grössenordnung (Meter statt Kilometer).
  Zahlen mit Dezimalkomma oder -punkt, Dauer als «00:48:12» oder Sekunden, Strava-Datum englisch in UTC, Garmin in
  Ortszeit, Umrechnung mit der Zeitzone des Geräts (Sommer-/Winterzeit, Tagesgrenze). Sportarten: Lauf (auch
  Laufband), Trail, Rad (auch Rolle), Kraft, Wandern, Schwimmen, Sonstiges. Kadenz von Läufen unter 120 wird
  verdoppelt. Pulswerte ausserhalb 30–230 (Maximalpuls 60–230) werden verworfen. **Fehlend heisst `null`**, nie 0;
  die Bewegungszeit wird nicht aus der Gesamtzeit erfunden.
- Schema 29: `activities` je Athlet (leer bei bestehenden Beständen). **Liegt nur auf dem Gerät**, geht nicht in
  den Abgleich (`stripSeries`), ist aber im Export. Puls und Strecken sind gesundheitsnah.
- Bildschirm: Datei wählen → Vorschau «Das habe ich erkannt» (Quelle, Zeitzone, Zeitraum, Einheiten je Sportart,
  welche Spalte wofür, Zahl ohne Puls, übersprungene Zeilen) → «Übernehmen». Doppelte werden erkannt (Kennung aus
  Zeitpunkt, Sportart, Strecke). «Importierte Einheiten löschen» mit Rückfrage.
- 8 Sprachen, Reiter «Profil / Läufe» in der Analyse, Pro-Schranke.

## Bekannte Grenzen

- Die Tabelle wird zeilenweise gelesen. Strava-Beschreibungen mit Zeilenumbruch im Feld können eine Zeile
  zerreissen; solche Zeilen werden als «ohne lesbares Datum» gezählt und übersprungen, nicht geraten.
- Die Zeitzone ist die des Geräts; eine Auswahl gibt es noch nicht.
- Schuhe, Kalorien und Höhenmeter werden gelesen und gespeichert, aber noch nicht angezeigt (Stufe 3).

## Stufe 2: was gebaut ist

`src/domain/runMetrics.ts` (rein, 23 Prüffälle mit handgerechneten Werten). Einstieg: `computeRunMetrics(aktivitäten, {restHr})`.

- **Heute** = Tag der letzten Einheit; zwölf Monate = 365 Tage; Wochen Montag bis Sonntag (52 abgeschlossene plus laufende).
- **Veröffentlicht:** VDOT (Daniels & Gilbert 1979; Daniels 2014), Riegel mit Exponent je Gruppe nach Riegels Tabelle (Männer 1,07732, Frauen 1,08283, Männer ab 40 1,05352; Frauen ab 40 ohne eigene Gruppe → Wert der Frauen; ohne Geschlechtsangabe 1,06), Entscheidung des Auftraggebers vom 28.10.2026, Fitness/Ermüdung/Form nach Banister et al. (1975).
- **Vorläufig (Formelregister):** Belastung aus quadriertem Pulsanteil und Faktoren ohne Puls (Schwimmen und Sonstiges 0,6 sind unsere Ergänzung, die Vorlage nannte sie nicht), Schwellenpuls und Zonen, Tempo bei gleichem Puls, die Namensregeln für lockere und harte Einheiten.
- **Kurzer Bestand:** Wochen vor der ersten Einheit (jede Sportart) sind unbekannt, nicht 0 km; Sprung, Wochenziel und «x von y Wochen» zählen erst ab da. Der Sprung wird ab zwei abgeschlossenen Wochen gegen den Schnitt der bekannten Vorwochen (höchstens vier) geprüft, das Wochenziel erst ab vier abgeleitet. Leere Wochen danach zählen als 0.
- **Parameter:** Maximalpuls (zweite Bestätigung innerhalb 3 Schläge, nie über 215), Schwellenpuls aus dem stärksten Lauf zwischen 9,5 und 21,5 km (unter 15 km mal 0,98), Zonen bei 85/90/95/100 %. Ruhepuls fehlt: 50, als «angenommen» gekennzeichnet.
- **Kennzahlen:** Form mit Wort (−25/−10/+5/+15), Rampe, akut zu chronisch (nur beschreibend), Monotonie, Sprung (jüngste Woche ab 30 km und über 30 %), abgeleitetes Wochenziel, Konstanz (Serien, Treffer der letzten sechs Wochen mit mindestens drei Läufen, aktive Tage), Rennen, Prognosespannen für 5 km, 10 km, Halbmarathon, Marathon, Lockerbereich (70 % und 62 % des VDOT; angezeigt wird nur 70 % als Obergrenze, KYDON-Regel, ungeprüft und darum nur in der Vorschau), Taper-Projektion, Intensitätsverteilung, lockere und harte Läufe der letzten zwölf Wochen, Gewohnheit, Bestzeiten und Rekorde, Summen, Schuhe der letzten 90 Tage.
- **Abweichung von der Vorlage:** keine «Chance in Prozent». Stattdessen `raceOutlook`: Zielzeit unter, in oder über der Spanne («ehrgeizig / realistisch / sicher»).
- **Noch nicht gebaut:** Wochenplan gegen Ist.

## Stufe 3: was gebaut ist

Reiter «Läufe» in der Analyse zeigt über dem Import (nur Pro, Funktion `runAnalysis`) die Auswertung. Alles rechnet lokal aus `computeRunMetrics`; die Bildschirme rechnen nichts selbst.

- **`src/domain/runFinding.ts`** (rein): `findFinding` wählt den einen Befund (in dieser Rangfolge: starke Belastung, Umfangssprung, lockere Läufe zu hart, harte Einheiten an der Schwelle, Tempo bei gleichem Puls bewegt, sonst «dran»; Schutzhinweise stehen zuerst, die Grenzen sind KYDON-Regeln), `findInsights` bis zu sechs Einblicke. Jeder trägt die Grundlage «belegt durch deine Daten» oder «Hinweis, keine Diagnose».
- **`src/features/runs/RunsDashboard.tsx`:** Befund, Formkurve (3/6/12 Monate), Skyline des Jahres, Wochenumfang mit Ringen und Balken (12/26/52 Wochen), Rennprognose mit Zielzeit als Spanne und Wort (kein Prozentwert), Tempo bei gleichem Puls, Einblicke, Intensität, Gewohnheit, Rekorde, Schuhe, «Daten und Annahmen».
- **Texte:** `runs.dash.*`, `runs.finding.*`, `runs.insight.*` in allen acht Sprachen; Beschreibung statt Urteil, keine Reparaturanleitung, keine Prognose-Chance in Prozent.
- **Prüfung:** `tests/runsDashboard.spec.ts` (Befund, Einblicke, Anzeige nach Import, hell und dunkel ohne Überlauf, Leeren).

## Stufe 4: was gebaut ist

Rennwetter in der Rennprognose, **nur wenn der Bau `VITE_RACE_WEATHER=on` trägt** (Prüfbau ja, Auslieferung nein, bis `docs/rennwetter-datenschutz.md` freigegeben ist).

- **Anbieter:** Open-Meteo (kein Schlüssel). `src/lib/openMeteo.ts` ruft nur auf Tipp auf; `src/domain/raceWeather.ts` (rein) liest die Antworten und prüft das Vorhersagefenster (heute bis 15 Tage voraus).
- **Einwilligung:** der Tipp auf «Wetter abrufen», nachdem darüber steht, was gesendet wird: Ortsname, dann Koordinaten und Renntag. Nichts wird gespeichert, kein Schema, keine Migration.
- **Keine Umrechnung:** gezeigt werden Temperatur, Wind, Regen. Die Prognose wird nicht angepasst, weil es dafür keine Quelle gibt, die wir einsetzen dürften (Regel 6).
- **Sicherheitsrichtlinie:** `connect-src` nennt zusätzlich `geocoding-api.open-meteo.com` und `api.open-meteo.com`.
- **Offen vor der Freigabe:** Tarif für kommerzielle Nutzung, Empfänger-Liste, Impressum, dann Schalter in der Auslieferung.
- **Prüfung:** `tests/raceWeather.spec.ts` (Fenster, Antworten lesen, nichts vor dem Tipp, nur Ort/Koordinaten/Tag gesendet, Fehlerfälle).
