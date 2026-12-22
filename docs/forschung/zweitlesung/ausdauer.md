# Zweitlesung Ausdauer (Yo-Yo IR1, VO2max Laufband und Fahrrad)

Stand 22.12.2026. **KI-Zweitlesung; freigegeben ist damit nichts.** Werte mit Fundstelle: `ausdauer.json`.
Die Extraktion entstand ohne Kenntnis des Dossiers. Danach wurde `dossiers/C01-ausdauer.md` per Skript verglichen.

## Quellen, Lizenz, Status

| ID | Quelle | Lizenz | Korrektur / Rücknahme |
|---|---|---|---|
| schmitz2018 | Schmitz et al., Front Physiol, 10.3389/fphys.2018.00870 | CC BY 4.0 | keine gefunden; 205 von 263 Literaturangaben mit PMID geprüft, keine zurückgezogen (58 ohne PMID ungeprüft) |
| loe2013 | Loe et al., PLoS One, 10.1371/journal.pone.0064319 | CC BY 4.0 | **Korrektur 2013** (Tab. 2 nur in der PDF falsch beschriftet) |
| houtkamp2026 | Houtkamp et al., Eur J Appl Physiol, 10.1007/s00421-025-05978-w | CC BY 4.0 | keine gefunden |
| vandersteeg2021 | van der Steeg & Takken, Eur J Appl Physiol, 10.1007/s00421-021-04596-6 | CC BY 4.0 | keine gefunden |
| frauenfussball2025 | Sports Med, 10.1007/s40279-025-02251-0 | CC BY 4.0 | Korrektur 2026; **zitiert drei zurückgezogene Studien** |

## Ergebnis des Vergleichs

282 Einzelfelder (HUNT3 36, LowLands-Gleichungen 18, AMCOHF 72, Yo-Yo 156): **0 Abweichungen**.
Die Summen der Yo-Yo-Zeilen (n = 4726, 239 Studien/Teilgruppen) stimmen mit dem Text der Quelle überein.
Die Yo-Yo-Werte stammen in beiden Lesungen aus derselben Abbildung 2; Zusatztabellen wurden nicht gelesen.

## Abweichungen in Aussagen des Dossiers

1. **Bezeichnung «LowLands 55–75».** Die 55–75-Jährigen sind die AMCOHF-Kohorte aus Amersfoort, nicht die LowLands-Registry (6–65 Jahre). §2 und §4 trennen richtig; die Kurzfassung in §0 ist missverständlich. Die beiden Quellen nicht zu einer Norm verbinden.
2. **HUNT3-Korrektur fehlt im Dossier** (DOI 10.1371/annotation/e3115a8e-ca9d-4d33-87ef-f355f07db28e). Die übernommenen Werte sind nicht betroffen: In der XML-Fassung unterscheiden sich die Blöcke 20–29 und 50–59.
3. **Zurückgezogene Studien in F5** fehlen im Dossier: PMID 38045739, 33919800, 38556845. F5 nicht verwenden, bevor geklärt ist, ob sie im gepoolten Yo-Yo-Wert stecken.

## Innere Widersprüche der Quellen

Im Dossier schon genannt (bestätigt):
- Loe: Titel 3816, Text 1929 + 1881 = 3810, Tab. 1 «All» 3678, Tab. 2 Summe 1891 + 1788 = 3679.
- Houtkamp: Abstract 611, Ergebnisse 661 (632 mit VO2peak). Auffällig: w 60–64 P75 = 32,6; m 70–75 P97 = 38,8; in der Watt-Tabelle w 70–75 P97 = 3,93 und m 55–59 P25 = 3,99.

Zusätzlich:
- Loe: n je Altersgruppe weicht nach Geschlecht von Tab. 1 ab (m 1891 statt 1929, w 1788 statt 1881). SD Männer 30–39: 7,5 (Tab. 2) gegen 7,7 (Tab. 3). Geschlechtsunterschied 18,7 % (Ergebnisse) gegen 18,5 % (Diskussion).
- Houtkamp: Der Rückgang bei Männern (2,5 % bzw. 0,07 L/min je Jahr) passt nicht zu den Gruppenmitteln in Tab. 1 (3,14 → 2,38 L/min über rund 15 Jahre, etwa 0,05 L/min je Jahr).
- Houtkamp: «Frauen 1,6 ml/kg/min unter LowLands» ist nicht nachvollziehbar: LowLands-Median w 55 = 29,0, w 57 = 28,2; AMCOHF P50 w 55–59 = 29,3 (also darüber; Vergleich nur näherungsweise).
- Houtkamp Tab. 4 (Vorhersagegleichungen): Die Zelle WRpeak (W) enthält zwei verschiedene Gleichungen; bei VO2peak (ml/kg/min) fehlt eine Klammer. Vor Nutzung nicht übernehmen.
- van der Steeg: Kreuzvalidierung «3135» Personen, aber 3017 + 138 = 3155. Titel «6–65 Jahre», Tabellen beginnen bei 5–9. Tab. 4 gibt Werte für 70 Jahre außerhalb der Daten an.
- Schmitz (betrifft IR2, nicht IR1): Die Beispiele zur kleinsten Veränderung beim YYIR2 rechnen mit 1891 m, dem YYIR1-Mittel. Abb. 3 nennt für denselben Personenkreis 874 m; richtig wären rund 62 m (CV 7,1 %) und 87 m (9,9 %) statt 134 und 187 m.

## Grenzen für die Übernahme

- Yo-Yo: gepoolte Mittelwerte; Perzentile nur grafisch und aus Normalverteilung. Zeilen mit 1–2 Studien sind schwach.
- HUNT3: nur Mittelwert ± SD, nur Laufband. AMCOHF: VO2peak (nicht VO2max), modellierte Perzentile bei medianer Größe und Masse, nur Fahrrad.
