# Zweitlesung Reliabilität und Messfehler

Stand 22.12.2026. **KI-Zweitlesung, keine menschliche Fachprüfung; freigegeben ist damit nichts.** Die Dossierwerte waren zum
Auffinden der Quellen vorher gesehen (nicht blind); jeder Wert wurde neu an der Quelle abgelesen. Einzelwerte mit Population,
Abstand, Definition und Fundstelle: [reliabilitaet.json](reliabilitaet.json). Zahlen nur aus CC-BY-Quellen oder, wo sie schon
in `src/` stehen, als Zitat der App-Angabe.

## Für die Veränderungsbewertung verwendbar

«Verwendbar» = als gekennzeichneter Literaturwert, nur bei gleichem Verfahren und genannter Gruppe; kein stiller Ersatz der eigenen
Streuung. Ohne Auflage ist **kein** Wert verwendbar.

| Test | Messfehler | Schwelle (2,77·TE) | Gruppe, Abstand | Auflage | Quelle |
|---|---|---|---|---|---|
| `burpee_test_3min` | TEM 2,80 Wdh. | rund 8 Wdh. (eigene Rechnung) | nationales Niveau, m/w, n = 20, 3–7 Tage | nach Eingewöhnung; TEM statt CV | Tai 2022, Tab. 3 |
| `ift_30_15` (V_IFT) | TE 0,35 km/h | 0,97 km/h, praktisch ab 1,0 (eigene Rechnung) | Fussballer m, 19,5 J., n = 20, 1 Woche | Pilotstudie; nur Männer; nicht für die geschätzte VO2max | Cheng 2025, Tab. 2 |
| `countermovement_jump`, nur Kraftmessplatte | SEM 1,01 cm | MDC95 2,79 cm (Quelle) | Profi-Volleyball m, rund 18 J., n = 11, 12 Tage | Studie Mittel, App Bestwert; Impulsverfahren | Wilczyński 2026, Tab. 2 |
| `swim_400m` (Kraul), **erst wenn die Bahnlänge erfasst wird** | TEM 3,30 s (1,25 %) | SDC 9,14 s (Quelle) | national, 17 J., n = 10, mind. 48 h | nur 25-m-Bahn; Startart nicht berichtet | Scott 2024, Tab. 2 |

## Nicht verwendbar (freie Quelle, aber unpassend)

| Test | Grund | Quelle |
|---|---|---|
| Sprint 10/20 m | Start über Bewegungsmelder am hinteren Bein; «MDC95» ohne √2 (gesperrt) | Holmberg 2025 |
| Sprint 10/20/30 m | per Video bestimmte Startverzögerung addiert, Lauf über Encoder gewählt | Grimbert Le Mer 2026 |
| `fv_profile_jump` | fünf Lasten statt zwei bis drei | Lindberg 2021 |
| `swim_css_test` | Strecken an getrennten Tagen, App in einer Einheit; D′ unbrauchbar | Scott 2024 |
| `drop_jump_rsi` | nur Kontaktzeit, andere Fallhöhen | Tenelsen 2019 |
| `standing_broad_jump` | ohne Armschwung | Thomas 2017 |
| CMJ Kontaktmatte | nur innerhalb einer Sitzung | Koivunen 2026 |
| CMJ App/Sensor | anderes Instrument bzw. nur ICC | Wilczyński 2026, Hildebrandt 2015 |
| CMJ Platte (Jugend) | nur als Stütze: SEM/SDD auf ganze cm gerundet | Thomas 2017 |
| 1RM | Median über gemischte Übungen und Gruppen: höchstens Hinweistext, keine Schwelle | Grgic 2020 |

## Abweichungen von der ersten Lesung (B06, C06)

1. B06 §5 «Sprunghöhe CMJ/SJ: TE 1,2 cm, CV 6,8 %» ist das Mittel über die Lasten 0–80 kg. Ohne Zusatzlast: TE 1,7 cm, CV 5,1 %.
2. B06 §5 nennt den Sprintwert R2 «näher am Feld»: nicht bestätigt (siehe oben; ICC über 10 m nur 0,39).
3. Burpee (R5): TEM 2,80 bei Mittel rund 84 ergibt etwa 3,3 %, gedruckt sind 2,6 %. Das Protokoll passt vollständig.
4. 30-15 (R6): der typische Fehler von V_IFT fehlt in B06 §5; er ist der brauchbarste Laufwert.
5. Sonst stimmen die abgelesenen Zahlen aus B06 §5 und C06 §5; die Kopierfehler bei Scott (Tab. 3) und das fehlende √2 bei Holmberg sind bestätigt.

## Messfehlerangaben im Code

| Stelle | Angabe | Befund | gelesen |
|---|---|---|---|
| formulaRegistry.ts (mas_kmh), testCatalogFieldV2.ts:36 | SEM 0,15–0,34 km/h, Berthon 1997 | falsche Quelle: die SEM-Angabe steht in Dabonneville 2003 (10.1007/s00421-002-0617-1, PMID 12527963; Test-Retest innerhalb von 3 Wochen, Läufer, Rugby, Mehrkampfsportler; ICC einfaktoriell); r = 0,94 gehört zu Berthon 1997 (10.1007/s004210050153, Gültigkeit gegen Laufband) | nur Abstract |
| formulaRegistry.ts (rsi_m_s), fieldPhysiology.ts:209 | CV 2–3 % bei 20–50 cm, Markwick 2015 | innerhalb eines Tages, 13 Basketballprofis, Sprungmatte (10.1123/ijspp.2014-0265). Für 30 cm, den App-Standard, nennt das Abstract keinen Wert; ein Wert liegt knapp über der App-Spanne. Nicht für Veränderung zwischen Testtagen | nur Abstract |
| formulaRegistry.ts (pmax_w_per_kg_fv) | Sfv CV 14–30 %, Lindberg 2021 | belegt über alle Verfahren und SJ+CMJ; für SJ/Flugzeit 13,9–18,5 %; Pmax (Hauptkennzahl) fehlt | Volltext |
| formulaRegistry.ts (critical_speed), fieldPhysiology.ts | Schätzfehler 0,14 m/s; D′ CV 13 % (Galbraith 2014) | belegt (10.1123/ijspp.2013-0507, 10 Läufer). 0,14 m/s ist Gültigkeit gegen Laufband, kein Messfehler zwischen Testtagen | nur Abstract |
| fieldPhysiology.ts (3-Minuten-Test) | CS SEM 1,3–2,2 %, D′ SEM 27 % (Busso 2024) | D′ belegt; die Spanne gilt laut Abstract für CS und zwei Vorhersagezeiten zusammen, nicht für CS allein (10.1123/ijspp.2023-0518, 12 Läufer) | nur Abstract |
| formulaRegistry.ts (vo2max_ift), fieldPhysiology.ts:169 | Standardfehler 4,9, Bias +4,1 (2025) | belegt (Cheng 2025: SEE 4,91; 54,05 gegen 49,97). Gültigkeit, kein Messfehler; Quelle im Register nicht genannt | Volltext |
| biomech/sources.ts:103, catalog.ts (knee_fppa) | Munro 2012: SEM 2,7–3,0°, MDC 7,5–8,9° | Zahlen stimmen (10.1123/jsr.21.1.7; 20 Freizeitsportler). Aufgaben: einbeinige Kniebeuge, Drop Jump und einbeinige Landung von 28 cm. Die App zeigt die Kennzahl auch bei beidbeinigen Kniebeugen und Ausfallschritten: dafür nicht übertragbar | nur Abstract |
| formulaRegistry.ts (stair_power) | etwa 9 % (Huskey 1989) | betrifft laut Abstract den Unterschied Rampe gegen Treppe (Aufstiegsart), nicht den Anlauf; kein Messfehler | nur Abstract |
| formulaRegistry.ts (bosco) | r = 0,95 (Bosco 1983) | belegt; Korrelation, keine Messfehlergrösse | nur Abstract |
| formulaRegistry.ts (ftp_watt) | Übereinstimmungsgrenzen ±40 bis ±60 W (Borszcz 2018) | im Abstract so enthalten (10.1055/s-0044-101546); Gültigkeit. Zu dem Artikel ist eine Korrektur erschienen (10.1055/a-0639-1221, Inhalt nicht gelesen): vor Weiterverwendung prüfen | nur Abstract |
| formulaRegistry.ts (typical_error_percent), change.ts | Hopkins 2000; Schwelle 1,96·√2·TE | typischer Fehler als Begriff belegt (10.2165/00007256-200030010-00001). Die Schwelle ist eine Festlegung der App; laut Abstract zieht die Arbeit den typischen Fehler den 95-%-Grenzen vor | nur Abstract |
| change.ts:13 (Kommentar) | Tagesschwankung 2 bis 8 % | ohne Quelle | Code |
| data/library/programIndex.json | Messfehlernotizen ~1–2 %, ~2,5 kg, ~2,5–5 kg, ~5 % | ohne Quelle, sichtbar (Regel 6); noch offen | Code |
| durability.ts:39; raceSim.ts:109; formulaRegistry.ts:282 | Untergrenzen 3 Prozentpunkte, 3 %, 1 % | ohne Quelle | Code |
| testCatalogFieldV2.ts (burpee) | B06: «CV unter 3 %» ohne Quelle | im heutigen Code nicht mehr gefunden | Code |
| cooper/shuttle (r), ruffier (r = −0,40), Sayers (SEE) | Gültigkeitsangaben | keine Messfehlerwerte; hier nicht geprüft | nicht gelesen |

Die Veränderungsregel (`change.ts`) rechnet mit der eigenen Streuung; keiner der Literaturwerte steuert heute ein Urteil.

## Nur Fundstelle (keine Zahlen übernehmen)

| Test | DOI | Grund |
|---|---|---|
| run_5min_mas | 10.1007/s00421-002-0617-1 | Protokoll passt grundsätzlich; keine freie Lizenz gefunden. Zahl steht schon in der App, Nutzung als Schwelle ist zu entscheiden |
| knee_fppa (Bewegungsanalyse) | 10.1123/jsr.21.1.7 | nur einbeinig/Landung; keine freie Lizenz gefunden |
| FTP 20 min | 10.1055/a-1018-1965; 10.1123/ijspp.2018-0100 | Verlag; Aufwärmprotokoll nicht mit der App abgeglichen |
| Illinois | 10.1519/jsc.0b013e3182890ac3 | Verlag; Aufbau nicht geprüft |
| T-Test | 10.1519/jsc.0b013e3181d83335 | Verlag |
| 5-10-5 / 10 yd | 10.1519/jsc.0000000000001329 | Verlag; Handzeit |
| HF-Erholung | 10.1055/s-2007-965162; 10.1016/j.jsams.2011.02.012 | Verlag; anderes Protokoll möglich |
| 20-m-Shuttle | 10.1016/j.jsams.2023.03.005 | CC BY-NC-ND |
| standing_broad_jump | 10.1002/ejsc.12182 | CC BY-NC |
| Handball-Testbatterie (Kraft, Sprung, Sprint) | 10.1016/j.jsams.2024.11.008 | laut Crossref CC BY, hier nur Abstract ohne Zahlen: Volltext noch zu lesen (Kandidat) |

## Grenzen

- Lizenz und Korrekturvermerke der verwendeten CC-BY-Quellen: PMC-Volltext, Europe PMC und Crossref (Erratum nur bei Hildebrandt).
- Bei den Quellen ohne freie Lizenz wurde nur das Abstract gelesen; Crossref antwortete nicht für jede DOI.
- Die Suche nach weiteren Reliabilitätsquellen war nicht Teil dieser Lesung.
