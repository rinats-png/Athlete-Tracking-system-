/**
 * Register aller berechneten Kennzahlen (§81).
 *
 * Zweck: jederzeit beantworten können, welche Zahl in dieser App auf einer
 * publizierten Formel beruht und welche auf einer Festlegung, die noch durch
 * eine belegte ersetzt werden muss.
 *
 * Ohne dieses Register verschwindet der Unterschied nach ein paar Monaten im
 * Code, und niemand weiss mehr, welche Werte man einem Kunden zeigen darf.
 * Es ist die Buchführung über die eigene Beleglage.
 */

import { isMetricShown } from '@/domain/retiredMetrics'

export type FormulaSource = 'published' | 'provisional'

export interface FormulaEntry {
  /** Metrikschlüssel, wie er in `result.metrics` steht. */
  metricKey: string
  source: FormulaSource
  /** Kurzbeschreibung der Rechnung. */
  formula: string
  /**
   * Bei `published`: Autor und Jahr der Arbeit, aus der die Formel stammt.
   * Bei `provisional`: leer.
   */
  reference: string | null
  /** Warum so gerechnet wird, und was eine belegte Fassung ersetzen müsste. */
  note: string
}

export const FORMULA_REGISTRY: FormulaEntry[] = [
  // --- Publiziert ---------------------------------------------------------
  {
    metricKey: 'one_rm_kg',
    source: 'published',
    formula: 'Last × (1 + Wiederholungen / 30); eine Wiederholung ist die Last selbst. Im Trainingslog zählen Wiederholungen plus RIR',
    reference: 'Epley (1985); Gültigkeitsgrenze: Reynolds, Gordon & Robergs (2006), J Strength Cond Res 20(3):584–592',
    note: 'Streuung wächst mit der Wiederholungszahl. Reynolds et al. (2006): für lineare Gleichungen höchstens zehn Wiederholungen. Die Testeingabe erlaubt höchstens zehn; im Trainingslog zählen Sätze über zehn Wiederholungen plus RIR nicht als Bestwert. Die Grenze von zehn ist nur an Brust- und Beinpresse gezeigt, die App wendet sie auch auf andere Übungen an.',
  },
  {
    metricKey: 'vo2max_ml_kg_min',
    source: 'published',
    formula: 'Cooper-Test: (Distanz in m − 504,9) / 44,73. 20-m-Shuttle-Run: 31,025 + 3,238·v − 3,248·A + 0,1536·v·A mit v = 8 + 0,5·Stufe (km/h) und A = Alter, ab 18 Jahren konstant 18',
    reference: 'Cooper (1968), JAMA 203(3):201–204; Léger, Mercier, Gadoury & Lambert (1988), J Sports Sci 6(2):93–101',
    note: 'Cooper gilt für den 12-Minuten-Lauf auf ebener, vermessener Strecke; Gelände und Wind verändern das Ergebnis erheblich, unter 505 m gibt es keinen Wert. Shuttle-Run: ohne Alter oder unter 8 Jahren kein Wert; r = 0,71 (Kinder) bzw. 0,90 (Erwachsene) gegen die gemessene VO2max. Die Cooper-Gleichung stammt aus Daten von 115 Männern der US Air Force, der Erwachsenenteil des Shuttle-Runs aus 18–50 Jahren.',
  },
  {
    metricKey: 'peak_power_w',
    source: 'published',
    formula: '60,7 × Sprunghöhe (cm) + 45,3 × Körpermasse (kg) − 2055',
    reference: 'Sayers et al. (1999)',
    note: 'An Squat-Jump-Daten aufgestellt (SEE 355 W); für die Sprunghöhe beschreibt die Quelle (Jump-and-Reach) keinen Anlauf, der Anlaufsprung bekommt deshalb keinen Wert; mit CMJ-Höhen im Mittel 2,7 % zu hoch. Ausserhalb von 15–90 cm wird kein Wert geliefert — diese Spanne ist eine Plausibilitätsgrenze dieser App, nicht aus der Quelle.',
  },
  {
    metricKey: 'sjft_index',
    source: 'published',
    formula: '(HF direkt nach Belastung + HF nach 1 min Pause) / Gesamtzahl der Würfe',
    reference: 'Sterkowicz (1995), nach Sterkowicz-Przybycień, Fukuda & Franchini (2019), Sports 7(8):194, doi:10.3390/sports7080194',
    note: 'Kleinerer Wert ist besser. Nur mit dem Standardprotokoll (15/30/30 s, zwei Partner) vergleichbar.',
  },
  {
    metricKey: 'swft_index',
    source: 'published',
    formula: '(HF direkt nach Belastung + HF nach 1 min Pause) / Gesamtzahl der Würfe (Ringen)',
    reference: 'Aufbau wie der SJFT; Protokoll: Marković et al. (2022), PMC9465761',
    note: 'Kleinerer Wert ist besser. Die Quelle (Marković et al. 2022) wirft eine Puppe (22, 27 oder 32 kg nach Körpergewicht), KYDON verlangt einen Partner; die Werte der Quelle sind deshalb nicht vergleichbar.',
  },
  {
    metricKey: 'ftp_watt',
    source: 'published',
    formula: '95 % der mittleren Leistung über 20 Minuten',
    reference: 'Allen & Coggan — Trainingsmethodik mit Leistungsmessung; Prüfung: Borszcz et al. (2018), Int J Sports Med 39(10):737–742',
    note: 'Gebräuchliche Schätzung der FTP, kein Laborwert. Borszcz et al. (2018): im Mittel kaum Abweichung zur individuellen anaeroben Schwelle, aber Übereinstimmungsgrenzen von etwa ±40 bis ±60 W — für den Einzelnen nicht austauschbar. Das beschreibt die Gültigkeit, nicht den Messfehler zwischen Testtagen. KYDONs Testvorschrift enthält den 5-Minuten-Maximalabschnitt des Aufwärmens nach Allen & Coggan nicht.',
  },

  // --- Vorläufig: von dieser App festgelegt, noch zu ersetzen -------------
  {
    metricKey: 'grip_score',
    source: 'provisional',
    formula: 'Mittel aus Griffkraft je Körpergewicht und Haltezeit, je auf 0–100 skaliert',
    reference: null,
    note: 'Ausgeblendet: Die Streckung auf 0–100 hat keine Quelle. Einen veröffentlichten Ersatz gibt es nicht; Griffkraft und Haltezeit stehen getrennt da (docs/forschung/punktwerte).',
  },
  {
    metricKey: 'fight_endurance_score',
    source: 'provisional',
    formula: 'Mittel aus zwei Teilwerten (0–100): kleinster Index des zuletzt gemessenen Tests (SJFT oder SWFT) und kleinster Abfall über wiederholte Aktionen',
    reference: null,
    note: 'Zu ersetzen durch eine validierte Kennzahl für kampfnahe Ermüdungsresistenz. Der SJFT-Index allein ist belegt, seine Verrechnung mit dem Wiederholungsabfall ist es nicht.',
  },
  {
    metricKey: 'run_economy_score',
    source: 'provisional',
    formula: 'Verhältnis der Wettkampfpace zur geschätzten Schwellenpace, auf 0–100 skaliert',
    reference: null,
    note: 'Echte Laufökonomie ist der Sauerstoffverbrauch bei submaximaler Geschwindigkeit und braucht eine Spiroergometrie. Ausgeblendet: Dieses Verhältnis misst sie nicht, und die Streckung auf 0–100 hat keine Quelle.',
  },
  {
    metricKey: 'bike_threshold_score',
    source: 'provisional',
    formula: 'FTP je Körpergewicht, auf 0–100 skaliert',
    reference: null,
    note: 'W/kg an der Schwelle ist etabliert; die Skalierung auf 0–100 ist eine Festlegung dieser App ohne Quelle. Ausgeblendet; Watt und Watt je Kilogramm bleiben sichtbar.',
  },
  {
    metricKey: 'swim_technique_score',
    source: 'provisional',
    formula: 'Zuglänge × Geschwindigkeit (Stroke Index), auf 0–100 skaliert',
    reference: null,
    note: 'Ausgeblendet: Die Skalierung hat keine Quelle, und das Produkt steigt schon mit dem Tempo. Kein Wirkungsgrad und kein Urteil über die Technik.',
  },
  {
    metricKey: 'fatigue_index_percent',
    source: 'provisional',
    formula: 'Zirkel 4 × 30 s: (erster − letzter Satz) / erster × 100. Sprint- und Leistungstests: (bester − schlechtester oder letzter Wert) / bester × 100. Schlag- und Wiederholungstests: erste 30 s gegen den Rest je 30 s. Bei Steigerung kein Wert',
    reference: null,
    note: 'Die Rechnung selbst ist in der Sprintliteratur üblich, erster gegen letzten Satz aber schlecht wiederholbar (Glaister et al. 2004, an Sprints); was als auffälliger Abfall gilt, ist hier gesetzt und braucht Referenzwerte je Sportart.',
  },
  {
    metricKey: 'load_spike',
    source: 'provisional',
    formula: 'Wochenlast (sRPE, 7 Tage) mehr als 30 % über der mittleren Wochenlast der Vorwochen (letzte vier, mindestens zwei davon). Verglichen werden nur Wochen, in denen alle sieben Tage bekannt sind (ein Ruhetag ist ein Eintrag ohne Einheit; kein Eintrag und Einheiten ohne RPE sind unbekannt). Ist der laufende Tag noch offen, endet die Woche gestern. Fehlen in der laufenden Woche Angaben, sind aber alle vier Vorwochen vollständig, wird nur gemeldet, wenn die eingetragenen Einheiten allein schon mehr als 30 % darüber liegen («mindestens»). Ohne Einheit zählt ein Eintrag erst ab der ersten Einheit als Ruhetag und nie an Tagen mit Training oder Aktivität',
    reference: null,
    note: 'Die Session-Last selbst ist publiziert (Foster 1998/2001). Die Schwelle von 30 % ist eine Festlegung dieser App für den Hinweis «Belastung ansehen», kein Grenzwert für Verletzungsrisiko — ein solcher ist nicht belegt.',
  },
  {
    metricKey: 'durability_retention_pct',
    source: 'provisional',
    formula: 'ermüdete / frische Leistung × 100 (Satz 4 / Satz 1, letzter / bester Sprint, Wurfrate C / A, frische 5-km-Pace / Brick-Pace, HYROX Läufe 1–2 / 7–8, Kampf letzte / erste Runde)',
    reference: null,
    note: 'Der Quotient ist üblich; welche Veränderung erkennbar ist, kommt aus der eigenen Streuung (dieselbe Schwelle wie beim typischen Messfehler), nie kleiner als ein Ableseschritt der beiden Messwerte. Ein publizierter Messfehler je Test fehlt.',
  },
  {
    metricKey: 'fuel_carbs_g_per_kg',
    source: 'published',
    formula: 'Kohlenhydrate je Tag nach Belastungsstufe: 3–5 / 5–7 / 6–10 / 8–12 g je kg; Protein 1,6–2,2 g je kg',
    reference: 'Thomas, Erdman & Burke (2016), ACSM/AND/DC Joint Position Statement; Burke et al. (2011); Morton et al. (2018) für Protein',
    note: 'Spannen, keine Ziele. Wie die Stufe aus den Trainingsminuten entsteht, ist unter fuel_load_level als vorläufig geführt. Protein: eigene Festlegung, auf alle Sportarten übertragen, unter 18 keine Zahl. Das Proteinband stammt aus Daten zum Krafttraining (Morton); 2,2 ist die Obergrenze des Vertrauensbereichs; Morton et al. nennen etwa 2,2 g je kg als vorsichtige Empfehlung für maximalen Zuwachs an fettfreier Masse durch Krafttraining. Thomas nennt 1,2–2,0 g je kg.',
  },
  {
    metricKey: 'fuel_sport_carbs_g_per_kg',
    source: 'provisional',
    formula: 'Kohlenhydrate je Tag nach Disziplin. Ausdauer: Lauf 5–10 km 5–8, Marathon/Ultra 6–10, Rad 5–12, Schwimmen 5–8, Triathlon kurz 5–10, lang 6–12, Rudern 5–8 g je kg. Für Kampfsport, Fechten und Mannschaftssport gelten eigene Spannen in den Regeln (KYDON-Regel, nicht wissenschaftlich geprüft)',
    reference: null,
    note: 'Arbeitsbereiche der Master-Spezifikation Fuel Management v2.0, aus den Konsensuspapieren auf die Disziplin übertragen, nicht am Primärtext geprüft. Jede Regel trägt ihr Evidenzobjekt; ohne Regel zeigt die App nichts.',
  },
  {
    metricKey: 'run_vdot',
    source: 'published',
    formula: 'VO2 = −4,60 + 0,182258·v + 0,000104·v² (v in m/min); Anteil = 0,8 + 0,1894393·e^(−0,012778·t) + 0,2989558·e^(−0,1932605·t); VDOT = VO2 / Anteil',
    reference: 'Daniels & Gilbert (1979), Oxygen Power; Daniels (2014), Daniels\' Running Formula; Wiedergabe der Gleichungen: Drake, Finke & Ferguson (2022), bioRxiv, doi:10.1101/2022.08.31.506028',
    note: 'Aktueller VDOT: bester Lauf ab 3 km in den letzten 150 Tagen, mit der Gesamtzeit; fehlt sie, mit der Bewegungszeit. Trail ist ausgeschlossen. Der Wert gilt für das Niveau des Beleglaufs. Festlegungen dieser App: ab 3 km, 150 Tage, auch Trainingsläufe. Ein Trainingslauf oder Pausen in der Gesamtzeit ergeben eher einen zu niedrigen Wert, die Bewegungszeit eher einen zu hohen. Werte über 90 gelten in KYDON als Messfehler und zählen nicht (eigene Grenze). Angezeigt wird der VDOT des jüngsten Rennens der letzten 150 Tage, ohne Rennen der des stärksten Laufs.',
  },
  {
    metricKey: 'run_race_riegel',
    source: 'published',
    formula: 't2 = t1 · (d2 / d1)^k; k: Männer 1,07732, Frauen 1,08283, Männer ab 40 1,05352, ohne Geschlechtsangabe 1,06',
    reference: 'Riegel (1981), Athletic Records and Human Endurance, American Scientist 69(3), Tabelle 1 (wiedergegeben bei Drake 2022, bioRxiv 10.1101/2022.08.31.506028)',
    note: 'Exponent je Gruppe aus Riegels Tabelle; Frauen ab 40 ohne eigene Gruppe (Wert der Frauen), ohne Geschlechtsangabe die gebräuchliche Näherung 1,06. Beide Enden kommen aus demselben Lauf: dem jüngsten Rennen der letzten 150 Tage, sonst dem stärksten Lauf. Die 150 Tage sind eine Festlegung dieser App. Zusammen mit der VDOT-Zeit ergibt sich eine Spanne; eine Chance in Prozent gibt es nicht. Beim Marathon bei Freizeitläufern oft mindestens 10 Minuten zu schnell (Vickers & Vertosick 2016). Gerechnet wird mit der Gesamtzeit des Laufs, fehlt sie, mit der Bewegungszeit.',
  },
  {
    metricKey: 'run_form_banister',
    source: 'published',
    formula: 'Fitness: exponentiell gewichtetes Mittel mit Faktor 1/42; Ermüdung: mit 1/7; Form = Fitness − Ermüdung (beide Gewichte 1); Start: Mittel der ersten 28 Tage',
    reference: 'Banister et al. (1975), A systems model of training for athletic performance; Grenzen: Hellard et al. (2006), J Sports Sci 24(5):509–520',
    note: 'Das Impuls-Antwort-Modell ist veröffentlicht. Diese Fassung setzt beide Gewichte auf 1 und die Zeitkonstanten auf die Praxiskonvention 42/7 Tage, statt sie je Athlet an Leistungen anzupassen — das ist die vereinfachte Form der Trainingspraxis, kein individuell bestimmtes Modell. Hellard et al. (2006) fanden selbst bei angepassten Modellen sehr weite Vertrauensbereiche der Parameter. Die Wortgrenzen der Form (−25, −10, +5, +15) sind eine Festlegung dieser App. Angezeigt erst ab 28 Tagen Verlauf (eigene Grenze). Ist einer der letzten 35 Tage ungeklärt, zeigt die App keine Form und keine Zunahme. Die 35 Tage sind eine eigene Festlegung: Bei 42 Tagen Zeitkonstante wirkt eine ältere Lücke noch zu rund 43 % nach. Gegenrechnung (Festlegung dieser App): Sind Tage ohne Angabe im Verlauf, wird zusätzlich mit dem Schnitt der bekannten Tage gerechnet; ergibt das eine andere Einordnung, werden keine Zahlen gezeigt. Der Startwert (Mittel der ersten 28 Tage) ist eine Festlegung dieser App, ohne Quelle. Bis Tag 84 ist die Form vorläufig; auch diese Grenze hat KYDON selbst gewählt.',
  },
  {
    metricKey: 'run_load',
    source: 'provisional',
    formula: 'Stunden · Pulsanteil² · 100 mit Pulsanteil = (Durchschnittspuls − Ruhepuls) / (Schwellenpuls − Ruhepuls); ohne Puls Stunden · Faktor² · 100 (Kraft 0,55, Rad 0,65, Wandern 0,6, Lauf 0,75, Trail 0,8, Übrige 0,6)',
    reference: null,
    note: 'Angelehnt an den TRIMP-Gedanken (Banister 1991); der quadrierte Pulsanteil und die Faktoren ohne Puls sind Festlegungen dieser App. Wie viele Einheiten so geschätzt wurden, steht dabei.',
  },
  {
    metricKey: 'run_threshold_hr',
    source: 'provisional',
    formula: 'Durchschnittspuls des stärksten Laufs (höchster VDOT) zwischen 9,5 und 21,5 km; unter 15 km mal 0,98; Zonen bei 85/90/95/100 % davon',
    reference: null,
    note: 'Ein Schätzwert aus einem Lauf, kein Laktatschwellentest. Zonen sind Anteile dieses Werts, keine individuelle Messung. Nur Läufe der letzten 365 Tage (eigene Grenze).',
  },
  {
    metricKey: 'run_pace_same_hr',
    source: 'provisional',
    formula: 'Median-Tempo je Monat der sauberen Läufe im 6-Schläge-Band mit den meisten Läufen; erstes gegen letztes Quartal der zwölf Monate',
    reference: null,
    note: 'Saubere Läufe: 6–25 km, höchstens 12 Höhenmeter je km, Tempo höchstens 25 % vom Median, kein Rennen, kein Qualitätsname. Die Grenzen sind Festlegungen dieser App; Wetter und Tagesform sind nicht herausgerechnet.',
  },
  {
    metricKey: 'run_intensity_rules',
    source: 'provisional',
    formula: 'Lockerer Lauf: Lauf 5–22 km, langsamer als das prognostizierte Marathontempo, Name ohne Qualitätswörter; harte Einheit: Name mit Intervall, Schwelle, Tempo oder ×; jede Einheit zählt komplett in der Zone ihres Durchschnittspulses',
    reference: null,
    note: 'Regeln dieser App auf Basis der Namen, keine Messung der Intensität innerhalb der Einheit. Intervalle mit Einlaufen und Pausen haben einen niedrigeren Durchschnittspuls als ihre schnellen Abschnitte. Ausgewertet werden die letzten 12 Wochen (eigene Grenze).',
  },
  {
    metricKey: 'fuel_load_level',
    source: 'provisional',
    formula: 'Mittlere Trainingsminuten je erfasstem Tag der letzten 7 Tage: unter 45 leicht, unter 90 moderat, unter 240 hoch, darüber sehr hoch',
    reference: null,
    note: 'Die Quelle beschreibt die Stufen über Dauer und Intensität (etwa 1 h/Tag moderat, 1–3 h/Tag moderat bis hoch, über 4–5 h/Tag). Die Minutengrenzen ohne Intensität sind eine Übersetzung dieser App; eine Fassung mit Session-RPE müsste sie ersetzen.',
  },
  {
    metricKey: 'intra_carbs_g_per_h',
    source: 'published',
    formula: 'Kohlenhydrate in der Einheit / Stunden; Spanne 30–60 g/h für 75–150 min, darüber bis etwa 90 g/h (die Untergrenze 30 über 150 min ist eine KYDON-Setzung, die Quelle nennt dort keine)',
    reference: 'Thomas et al. (2016); Jeukendrup (2014)',
    note: 'Unter 45 min ist keine Zufuhr nötig, 45–75 min kleine Mengen oder Mundspülung. 90 g/h setzen Glukose-Fruktose-Gemische und Gewöhnung voraus. Prüfstatus: KI-Lesung der Fassung der Dietitians of Canada von Thomas et al., keine Fachfreigabe.',
  },
  {
    metricKey: 'sweat_rate_l_per_h',
    source: 'published',
    formula: '(Körpermasse vorher − nachher + Trinkmenge) / Stunden',
    reference: 'Sawka et al. (2007), ACSM Position Stand: Exercise and Fluid Replacement',
    note: 'Urin und Atemwasser sind nicht abgezogen. Die Quelle rät, beim Sport nicht mehr als 2 % der Körpermasse an Wasser zu verlieren, damit die Leistung nicht leidet.',
  },
  {
    metricKey: 'hrv_rmssd_ms',
    source: 'published',
    formula: 'Wurzel aus dem Mittel der quadrierten Differenzen benachbarter RR-Intervalle, nach 30 s Einschwingen, mindestens 60 s ausgewertet',
    reference: 'Task Force of the ESC and NASPE (1996); Plews et al. (2013)',
    note: 'Nur gegen die eigene Bandbreite gelesen. Messzeitpunkt, Körperlage und Gerät verschieben den Wert stark — deshalb immer gleich messen.',
  },
  {
    metricKey: 'sinclair_points',
    source: 'published',
    formula: 'Geschätztes 1RM der Einzelübung × 10^(A · (log10(Körpermasse / b))²) unter b, sonst × 1; A und b 2021–2024, bei Frauen b = 153,655 aus 2017–2020 (Abweichung unter 0,1 %)',
    reference: 'Tabellen der Alberta Weightlifting Association und BC Weightlifting (Zweitquellen; IWF-Dokument nicht eingesehen)',
    note: 'Zurzeit abgeschaltet (retiredMetrics.ts). Die Formel ist für den Zweikampf gedacht. Hier steht eine geschätzte Einzelübung; nicht mit offiziellen Sinclair-Punkten vergleichen. Für 2025–2028 gibt es neue Tabellen, die App rechnet noch mit 2021–2024.',
  },
  {
    metricKey: 'avg_power_w',
    source: 'published',
    formula: 'Rudern: Watt = 2,80 / (Sekunden je Meter)³',
    reference: 'Concept2, Umrechnung Pace in Watt (Herstellerangabe)',
    note: 'Definition des Ergometerherstellers, gilt für Concept2-Ergometer. Andere Ergometer rechnen anders; Werte verschiedener Geräte sind nicht vergleichbar.',
  },
  {
    metricKey: 'typical_error_percent',
    source: 'published',
    formula: 's = √(Σ Differenz² / 2(n − 1)) aus aufeinanderfolgenden früheren Messungen, in Prozent des Mittels; mehr als Schwankung erst über t(0,975) · s · √(1 + 1/k) gegen das Mittel aus k früheren Messungen, mindestens ein Ableseschritt',
    reference: 'Hopkins (2000), Measures of reliability in sports medicine and science, Sports Med 30(1):1–15',
    note: 'Hopkins bestimmt den typischen Fehler aus Wiederholungsmessungen ohne Training dazwischen. Hier stammt er aus dem Verlauf: ein einzelner Sprung vergrössert ihn. Auch ein gleichmässiger Anstieg vergrössert ihn, umso mehr, je grösser die Schritte sind; das Urteil fällt dann vorsichtiger aus. Für so wenige Messungen einer Person ist kein Verfahren belegt. Die Schwelle ist eine Festlegung der App, nicht der Quelle; der t-Wert trägt der unsicheren Schätzung aus wenigen Messungen Rechnung. Ab vier früheren Messungen.',
  },
  {
    metricKey: 'load_monotony',
    source: 'published',
    formula: 'Session-Last = Dauer (min) × Session-RPE; Monotonie = Mittel der Tageslasten / Standardabweichung über 7 Tage (alle sieben Tage, sonst kein Wert); Strain = Wochenlast × Monotonie. Ohne Einheit zählt ein Eintrag erst ab der ersten Einheit als Ruhetag und nie an Tagen mit Training oder Aktivität',
    reference: 'Foster (1998), Med Sci Sports Exerc 30(7):1164–1168; Foster et al. (2001), J Strength Cond Res 15(1):109–115',
    note: 'Im Tagebuch braucht es alle sieben Tage mit Eintrag und vollständigem RPE: ein fehlender Tag ist kein Ruhetag, ein Ruhetag ist ein Eintrag ohne Einheit. Die Lauf-Auswertung nutzt die pulsbasierte Last; auch dort ist ein Tag ohne Aktivität nur dann ein Ruhetag, wenn er im Tagebuch als solcher steht. KYDON-Regel, nicht wissenschaftlich geprüft: streuen die Tage um weniger als 5 % des Mittels, gibt es keinen Wert. Standardabweichung durch n; die Quelle legt das nicht fest. Foster nennt keine allgemeinen Grenzwerte, nur individuell erkennbare.',
  },
  {
    metricKey: 'acute_chronic_ratio',
    source: 'published',
    formula: 'Tagebuch: Mittel der letzten 7 Tage / Mittel der letzten 28 Tage (gekoppelt), nur wenn alle 28 Tage bekannt sind (ein Ruhetag ist ein Eintrag ohne Einheit; kein Eintrag oder eine Einheit ohne RPE ist unbekannt); ist der laufende Tag noch offen, endet das Fenster gestern. Läufe: Last der letzten 7 Tage / Wochenschnitt der 28 Tage davor (entkoppelt), ab 35 Tagen einschliesslich der ersten Aktivität, und nur wenn alle 35 Tage bekannt sind (Aktivität oder im Tagebuch eingetragener Ruhetag; höchstens der heutige Tag ist offen). Ohne Einheit zählt ein Eintrag erst ab der ersten Einheit als Ruhetag und nie an Tagen mit Training oder Aktivität',
    reference: 'Kritik: Lolli et al. (2019), Br J Sports Med 53(15):921–922; Impellizzeri et al. (2020), Int J Sports Physiol Perform 15(6):907–913',
    note: 'Nur beschreibend, ohne Korridor und ohne Ampel. Impellizzeri et al. (2020): kein Beleg, dass das Steuern des Quotienten Verletzungen verhindert; die gekoppelte Form erzeugt Scheinkorrelationen (Lolli 2019). Die beiden Fassungen im Produkt sind nicht dieselbe Zahl.',
  },
  {
    metricKey: 'run_volume_jump',
    source: 'provisional',
    formula: 'Jüngste abgeschlossene Woche ab 30 km mehr als 30 % über dem Schnitt der gezählten unter den vier Wochen davor',
    reference: null,
    note: 'Nielsen et al. (2014), J Orthop Sports Phys Ther 44(10):739–747. Explorative Kohorte mit Laufanfängern: über 30 % Steigerung ging mit mehr umfangsbedingten Verletzungen einher (HR 1,59; 95-%-KI 0,96–2,66, nicht signifikant). Eine Vorwoche zählt mit mindestens einem eingetragenen Lauf oder mit sieben belegten Tagen, die erste Woche nur bei Beginn am Montag, und die Woche direkt davor muss zählen. Diese Vergleichsregeln und die 30-km-Untergrenze sind Festlegungen dieser App. Hinweis, kein Risikowert.',
  },
  {
    metricKey: 'run_taper_projection',
    source: 'published',
    formula: 'Ab 14 Tagen vor dem Rennen Last 55 % der mittleren Tageslast der letzten 28 Tage, Formmodell wie run_form_banister',
    reference: 'Bosquet et al. (2007), Effects of tapering on performance: a meta-analysis, Med Sci Sports Exerc 39(8):1358–1365',
    note: 'Bosquet: zwei Wochen, Umfang um 41–60 % gesenkt, Intensität gehalten. Die Absenkung in einem Schritt statt exponentiell ist eine Vereinfachung dieser App; die Zahl ist eine Modellprojektion, keine Vorgabe. Wird zurzeit auf keinem Bildschirm angezeigt. KYDON-Regel: Gerechnet wird bis zum Vortag; die Last am Renntag zählt nicht.',
  },
  {
    metricKey: 'lactate_threshold_4mmol',
    source: 'published',
    formula: 'Lineare Interpolation zwischen den Stufen, die 4 mmol/l einschliessen; gelesen in Stufenfolge (erster Anstieg über 4 mmol/l)',
    reference: 'Heck, Mader, Hess et al. (1985), Justification of the 4-mmol/l lactate threshold, Int J Sports Med 6(3):117–130',
    note: 'Feste Schwelle, keine individuelle. Das maximale Laktat-Gleichgewicht liegt je nach Person und Sportart unter oder über 4 mmol/l. Ein Verfahren mit individueller Schwelle braucht mehr Stufen und eine Kurvenanpassung. Wird zurzeit auf keinem Bildschirm angezeigt.',
  },
  {
    metricKey: 'readiness_band',
    source: 'provisional',
    formula: 'Jüngster Wert gegen Median und MAD × 1,4826 der letzten 28 Tage; ausserhalb ab |z| > 1; ab sieben Werten, der jüngste höchstens 2 Tage alt; die Streuung hat je Größe eine Untergrenze; Wochenlast gegen die gleitenden Wochensummen der Tage 7 bis 34 zurück. Ohne Einheit zählt ein Eintrag erst ab der ersten Einheit als Ruhetag und nie an Tagen mit Training oder Aktivität. Gezählt werden nur ganz bekannte Wochen; ein noch offener laufender Tag wird ausgelassen',
    reference: null,
    note: 'Der robuste Massstab ist Statistik-Standard, |z| > 1 und die Fensterlänge sind Festlegungen dieser App. Für die HRV empfiehlt die Literatur das logarithmierte RMSSD und ein gleitendes 7-Tage-Mittel statt des Einzelwerts (Plews et al. 2012, 2013); eine Fassung danach läge näher an der Literatur, auch sie wäre nicht validiert.',
  },
  {
    metricKey: 'e1rm_block_compare',
    source: 'provisional',
    formula: 'Mittel der besten e1RM je Trainingstag, 28 gegen 28 Tage davor; Unterschied erst über der eigenen Nachweisgrenze (grössere von zwei Streuungen, je Block höchstens vier Tage angerechnet), mindestens ein Dreissigstel des früheren Blockmittels, etwas mehr als eine Wiederholung',
    reference: null,
    note: 'KYDON-Regel, nicht wissenschaftlich geprüft. Fenster und Mindestzahl der Trainingstage (vier früher, zwei zuletzt) sind Festlegungen der App. Die Deckelung auf vier Tage berücksichtigt, dass benachbarte Tage zusammenhängen. Hängen benachbarte Tage stark zusammen, sind Fehlalarme trotzdem häufiger; die Deckelung mildert das nur.',
  },
  {
    metricKey: 'race_station_change',
    source: 'provisional',
    formula: 'Zeit einer Station gegen den eigenen Median der früheren Simulationen (ohne die beiden jüngsten); «langsamer»/«schneller» erst ab sechs vergleichbaren Simulationen an verschiedenen Tagen und nur, wenn die beiden jüngsten über der eigenen Streuung und über 3 % abweichen',
    reference: null,
    note: 'Die Untergrenze von 3 %, die Mindestzahl von sechs und die Bestätigung durch zwei Simulationen sind Festlegungen dieser App ohne Quelle. Die 3 % greifen nur, wenn die eigene Streuung kleiner ausfällt. Zu ersetzen durch einen veröffentlichten Messfehler je Station.',
  },
  {
    metricKey: 'hrv_artifact_rule',
    source: 'provisional',
    formula: 'RR ausserhalb 300–2000 ms oder mehr als 20 % Abweichung vom vorigen gültigen Intervall (zu Beginn: vom Median der ersten fünf Schläge) gilt als Artefakt; über 5 % Artefakte ist die Messung nicht auswertbar',
    reference: null,
    note: 'In der HRV-Praxis übliche Festlegungen, aber keine Norm. Zu ersetzen durch ein veröffentlichtes Korrekturverfahren (z. B. Lipponen & Tarvainen 2019), wenn die Messung über Kurzmessungen am Morgen hinausgeht. Die starre 20-%-Grenze verwirft bei starker Atemschwankung, vor allem bei Jüngeren und hoher HRV, auch saubere Messungen (Karlsson et al. 2012, doi 10.1186/1475-925X-11-2).',
  },
  // --- Feldphysiologie, Mastertabelle v2 (domain/fieldPhysiology.ts) --------
  {
    metricKey: 'critical_speed_m_s',
    source: 'published',
    formula: 'Steigung der Geraden Strecke = CS · Zeit + D′ über mindestens zwei maximale Läufe von je 2–15 min, je Strecke der jüngste, höchstens 90 Tage vor dem jüngsten Lauf; im 3-Minuten-Test: mittlere Geschwindigkeit der letzten 30 s',
    reference: 'Monod & Scherrer (1965); Galbraith et al. (2014); Pettitt, Jamnick & Clark (2012)',
    note: 'Gültigkeit: Schätzfehler gegen das Laufband 0,14 m/s (Galbraith 2014), kein Messfehler zwischen Testtagen. CS liegt im Mittel rund 8 % über dem MLSS (Nixon et al. 2021) und ist nicht dasselbe. Läufe unter 2 min oder über 15 min zählen nicht, ebenso als nicht maximal erkannte. Aus zwei Läufen ist es eine Näherung; der Schätzfehler ist nicht berechnet. Liegt das Ergebnis unter 70 % des Tempos im längsten Lauf, gibt es keinen Wert (Grenze von KYDON gesetzt, vorläufig). D′ ist der Achsenabschnitt derselben Geraden. Wiederholungsstreuung nach Galbraith: CV 0,4 % (10 Läufer). Im Sportmodul gibt es den Wert nur, wenn sich zwei Zeiten um mehr als 60 s unterscheiden (eigene Festlegung von KYDON).',
  },
  {
    metricKey: 'd_prime_m',
    source: 'published',
    formula: 'Achsenabschnitt der Geraden Strecke = CS · Zeit + D′; im 3-Minuten-Test: Strecke über CS',
    reference: 'Monod & Scherrer (1965); Pettitt, Jamnick & Clark (2012); Galbraith et al. (2014); Busso et al. (2024)',
    note: 'Schlecht reproduzierbar (CV 13 %, Galbraith 2014; SEM 27 % im 3-Minuten-Test, Busso 2024) und kein Mass der anaeroben Kapazität (Zagatto & Gobatto 2012). Nur als Rohwert gezeigt, ohne Einordnung. Auch die Gültigkeit ist schwach: Feld gegen Laufband 88 m Schätzfehler ohne signifikanten Zusammenhang (Galbraith 2014, 10 Läufer); der Befund zur anaeroben Kapazität stammt aus dem Tischtennis mit 9 Personen.',
  },
  {
    metricKey: 'cs_see_m',
    source: 'published',
    formula: 'Standardfehler der Schätzung der linearen Regression Strecke gegen Zeit, ab drei Läufen',
    reference: 'Galbraith et al. (2014)',
    note: 'Bei zwei Läufen gibt es keinen — die Gerade geht durch beide Punkte. Die genannte Arbeit belegt den Feldtest mit drei Läufen, nicht diese Kennzahl.',
  },
  {
    metricKey: 'css_pace_s_100m',
    source: 'published',
    formula: '(Zeit 400 m − Zeit 200 m) / 2, in Sekunden je 100 m',
    reference: 'Scott et al. (2024), J Hum Kinet, doi:10.5114/jhk/170882',
    note: 'Aus zwei Zeiten eine Näherung ohne Schätzfehler. Festlegung von KYDON ohne Quelle, vorläufig: Liegt das Ergebnis unter 70 % des Tempos über 400 m, gibt es keinen Wert, weil die 400 m dann vermutlich nicht maximal waren.',
  },
  {
    metricKey: 'mas_kmh',
    source: 'published',
    formula: 'Strecke in 5 min / 300 s · 3,6',
    reference: 'Dabonneville et al. (2003); Berthon et al. (1997a, 1997b)',
    note: 'Messfehler bei Wiederholung: SEM 0,15–0,34 km/h (Dabonneville 2003). Gültigkeit: r = 0,94 gegen die Laufband-MAS (Berthon 1997a). Eine VO2max wird daraus bewusst nicht geschätzt — Berthon und Kollegen (1997b) halten das nicht für ausreichend genau.',
  },
  {
    metricKey: 'vo2max_ift_ml_kg_min',
    source: 'published',
    formula: '28,3 − 2,15·G − 0,741·Alter − 0,0357·Masse + 0,0586·Alter·V_IFT + 1,03·V_IFT (G = 1 Männer, 2 Frauen)',
    reference: 'Buchheit (2008); Prüfung der Gültigkeit: Cheng et al. (2025)',
    note: 'Ein Schätzwert. Gültigkeit gegen Spiroergometrie bei Fussballern: Standardfehler 4,9 ml/kg/min, Bias +4,1 (Cheng 2025) — kein Messfehler zwischen Testtagen. Die Gleichung stammt von Spielern um 16 Jahre (Buchheit 2008); schon mit 19,5 Jahren lag sie im Mittel rund 4 ml/kg/min zu hoch, für andere Altersgruppen ist sie nicht geprüft. Braucht Alter, Geschlecht und Körpergewicht.',
  },
  {
    metricKey: 'ruffier_index',
    source: 'published',
    formula: '(Ruhepuls + Puls nach 30 Kniebeugen + Puls nach 1 min − 200) / 10',
    reference: 'Ruffier (1950)',
    note: 'Nur der Index. Klassengrenzen sind in der Primärliteratur nicht auffindbar.',
  },
  {
    metricKey: 'dickson_index',
    source: 'published',
    formula: '((Puls nach Belastung − 70) + 2 · (Puls nach 1 min − Ruhepuls)) / 10',
    reference: 'Dickson (1950); Sartor et al. (2016)',
    note: 'Nur der Index, keine Klassen (siehe Ruffier-Index). Der Zusammenhang mit der absoluten VO2max ist schwach (r = −0,40, Sartor et al. 2016, 81 Gesunde).',
  },
  {
    metricKey: 'stair_power_w',
    source: 'published',
    formula: 'Körpermasse · 9,81 · Höhe zwischen Stufe 3 und 9 / Zeit',
    reference: 'Margaria, Aghemo & Rovelli (1966); Kalamen (1968); Huskey et al. (1989)',
    note: 'Rampe und Treppe ergeben etwa 9 % verschiedene Werte (Huskey 1989) — ein Unterschied der Aufstiegsart, kein Messfehler. Deshalb geräteabhängig. Die Formel begünstigt schwere Athleten (Nedeljkovic 2007).',
  },
  {
    metricKey: 'rsi_m_s',
    source: 'published',
    formula: 'Sprunghöhe (m) / Bodenkontaktzeit (s); Höhe aus der Flugzeit h = g·t²/8, wenn das Messsystem sie liefert',
    reference: 'Young (1995); Bosco, Luhtanen & Komi (1983); Markwick et al. (2015)',
    note: 'CV 2–3 % bei 20–50 cm Fallhöhe, gemessen innerhalb eines Tages (Markwick 2015) — kein Messfehler zwischen Testtagen; für 30 cm ist kein Wert belegt. Werte verschiedener Fallhöhen sind nicht vergleichbar.',
  },
  {
    metricKey: 'bosco_power_w_per_kg',
    source: 'published',
    formula: 'g² · Summe Flugzeit · Testdauer / (4 · Sprünge · (Testdauer − Summe Flugzeit))',
    reference: 'Bosco, Luhtanen & Komi (1983)',
    note: 'Reproduzierbarkeit r = 0,95; Messfehler in W/kg nicht publiziert.',
  },
  {
    metricKey: 'pmax_w_per_kg_fv',
    source: 'published',
    formula: 'Je Last F = m·g·(h/hPO + 1), v = √(g·h/2); Gerade F(v) über alle Lasten; Pmax = F0 · v0 / 4',
    reference: 'Samozino et al. (2008, 2014)',
    note: 'Pmax streute bei Lindberg (2021) mit fünf Lasten bis 80 kg um 4,4–5,8 % (Flugzeitmethode); für zwei Lasten ist das nicht belegt. Gross ist der Fehler bei Steigung (CV 14–30 %) und v0. Liegen die Sprunghöhen nahe beieinander, wird Pmax stark überschätzt. Das optimale Profil und die FV-Imbalance fehlen bewusst, bis die Originalgleichung geprüft ist.',
  },
  {
    metricKey: 'speed_reserve_ratio',
    source: 'published',
    formula: 'ASR = MSS − MAS; SRR = MSS / MAS (als MSS dient die mittlere Geschwindigkeit des fliegenden 20-m-Sprints, MAS aus dem 5-Minuten-Lauf)',
    reference: 'Sandford et al. (2019, 2021)',
    note: 'Nur die Zahlen. Publizierte Profilgrenzen gelten nur für männliche Elite-Mittelstreckler; Fasertypen lassen sich daraus nicht ableiten.',
  },
  {
    metricKey: 'eccentric_utilization_ratio',
    source: 'published',
    formula: 'CMJ-Höhe / Squat-Jump-Höhe',
    reference: 'McGuigan et al. (2006)',
    note: 'Ein Verhältnis ohne Bewertung; die Reliabilität ist wenig untersucht (Newbould 2025, 17 Frauen: ICC 0,74, CV 4,4 %). Beide Sprünge sollten vom selben Tag und Messsystem stammen.',
  },
  {
    metricKey: 'cs_intensity_domains',
    source: 'published',
    formula: 'moderat bis 82,3 % CS, schwer bis CS, darüber sehr schwer',
    reference: 'Hunter et al. (2024); Poole et al. (2016)',
    note: 'Belegt sind nur diese zwei Grenzen. Die erste ist eine Schätzung aus Gruppenmitteln: Bei einzelnen Personen kann sie deutlich anders liegen; genauer ist ein Test. Für feinere feste Zonen in Prozent der CS hat KYDON keine Quelle gefunden.',
  },
]

export const FORMULA_BY_METRIC = new Map(FORMULA_REGISTRY.map((f) => [f.metricKey, f]))

/** Alle gezeigten Kennzahlen, deren Formel noch durch eine belegte zu ersetzen ist. */
export function provisionalFormulas(): FormulaEntry[] {
  return FORMULA_REGISTRY.filter((f) => f.source === 'provisional' && isMetricShown(f.metricKey))
}

export function formulaFor(metricKey: string): FormulaEntry | undefined {
  return FORMULA_BY_METRIC.get(metricKey)
}
