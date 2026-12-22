# Zweitlesung Jugendreferenzen (zu C11)

Stand: 22.12.2026. **KI-Zweitlesung.** Freigegeben ist damit nichts. Werte: `jugend.json`.

Verfahren: per Skript aus den Originalen ausgelesen (nicht abgetippt), danach Wert für Wert mit den Tabellen in
`dossiers/C11-kinder-jugend.md` verglichen. Einschränkung: Der Anfang des Dossiers (samt MoMo-Tabelle) war vor dem
Auslesen schon geöffnet; die Werte stammen trotzdem nur aus dem Skript.

## Ergebnis

| Tabelle | Fundstelle | Lizenz (geprüft) | Zeilen / Werte | Abweichungen | Gegenprobe |
|---|---|---|---|---|---|
| Standweitsprung MoMo (cm, 4–17 J.) | Niessner 2020, 10.3389/fpubh.2020.00458, Supplement Tab. 5 | CC BY 4.0 (Europe PMC) | 54 / 486 | **0** | zwei PDF-Ausleser gleich |
| Standweitsprung DAFIS (cm, 6–18 J.) | Iglesias-Soler 2021, 10.3389/fpsyg.2021.627834, Tab. 3 | CC BY 4.0 (Crossref, PMC) | 26 / 286 | **0** | XML und PDF gleich |
| Beep-Test DAFIS (Stufen, 10–18 J.) | ebenda, Tab. 3 | CC BY 4.0 | 18 / 198 | **0** | XML und PDF gleich |
| Handkraft dominant (kg, 12–15 J.) | Lesinski 2020, 10.1371/journal.pone.0237423, Tab. 3 | CC BY 4.0 (Europe PMC) | 8 / 48 (inkl. n) | **0** | nur XML |
| Beep-Test FUPRECOL (Shuttles, 9–17 J.) | Ramírez-Vélez 2017, 10.1002/ajhb.22902, Tab. 3 | CC BY 4.0 (Crossref, PMC) | 18 Zeilen | keine Dossiertabelle | XML und PDF gleich; n-Summen 3211 / 4033 stimmen |

Die P50-Gegenüberstellung MoMo/DAFIS in Dossier §6 stimmt. Ein Rückzugsvermerk wurde für die Quellen nicht gefunden.

## Befunde zu Protokoll und Daten

- **MoMo-Sprung:** Der Artikel nennt beidbeinigen Sprung und 2 Versuche (bester), aber weder Armschwung **noch den
  Messpunkt** (hinterster Kontakt). «Passt weitgehend» ist damit für diese zwei Punkte nicht belegt; Testmanual nicht gelesen.
- **DAFIS-Sprung:** Armschwung erlaubt, nächster Bodenkontakt, 2 Versuche (App: 3).
- **DAFIS-Beep:** 8,5 km/h, +0,5 je Minute, Ende nach zweimaligem Verfehlen, letzte volle Stufe. Die Teilstufe (Shuttle)
  der App hat keine Entsprechung; Vergleich nur mit der vollen Stufe.
- **DAFIS mit dem Alter rückläufig** (so in der Quelle, kein Lesefehler): Sprung Mädchen 16→17 und 17→18 in allen
  Perzentilen; Beep in einzelnen Perzentilen, bei Mädchen 18 J. auch deutlich am unteren Ende (P5 1,35→1,07).
  MoMo-Sprung ist über Perzentile und Alter durchgehend monoton. n je Alter ist in Tab. 3 nicht angegeben.
- **FUPRECOL:** bleibt ausgeschlossen (Höhe, Shuttle-Summe).
- **Zagreb (10.1371/journal.pone.0284410):** Sperre bestätigt; Tab. 3 summiert auf 847 Jungen / 765 Mädchen, Tab. 1
  nennt 766 / 846.
- **Lesinski:** Athletengruppe, nur dominante Hand; die Bedingung im Dossier bleibt.

## Nicht geprüft

CMJ und T-Test (Werte stehen in C06), Reliabilitätstabellen in Dossier §5, Handkraft Chile (im Dossier ohne Werte),
Testmanuale, App-Protokoll im Code.
