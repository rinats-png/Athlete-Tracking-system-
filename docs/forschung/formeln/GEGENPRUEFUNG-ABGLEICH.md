# Gegenprüfung Formelabgleich, neun Bereiche: `ef773cea`

Stand 23.12.2026. Geprüft von einer KI-Sitzung, keine fachliche Freigabe, keine Abnahme. **In Arbeit.**

## Stichprobe der Zuordnungsmatrix: Auswahl, festgelegt vor der Prüfung

Die Matrix kennt keine Spalte «Folge für die Anzeige». Als hoch gilt hier:

- jeder Rechenweg mit Registereintrag (die Zahl wird mit Formel angezeigt), und
- weitere, die ein Urteil oder einen der neun Bereiche tragen: A-06, A-07, A-18, A-40, B-23b, B-24a, B-25, B-43b, B-44a, B-44b, C-10, C-11.

Zusammen 85. Dazu 30 der übrigen 257, geordnet nach SHA-256 von «abgleich-2312:» und Nummer, die ersten 30: E-08, D-37, A-54, C-47, C-08, A-10, D-22, C-57, C-36, B-43c, A-56, A-30, B-02a, B-48a, A-32, A-23, D-28, A-48, D-43, A-61, A-69, A-80b, D-30, D-23, A-43, D-17, B-42, A-81, C-60, B-23a.

Zusammen 115 von 342. Geprüft wird je Weg: (a) Datei und Rechnung vorhanden, (b) Beschreibung trifft den Code, (c) Registereintrag richtig, auch das «–», (d) Stand der Mathematikprüfung noch gültig.

## Angehaltener Zwischenstand (kein Urteil)

Geprüft wurde `ef773cea`. Auf Weisung angehalten; Matrix-Stichprobe, die zwei Sollwerte in `mathematik-b` und das Urteil stehen aus.

### Eigene Rechnung gegen die Quelle

| Punkt | Ergebnis | Stand |
|---|---|---|
| Schwimmschwelle | 20 000 Zufallspaare gegen eine eigene Gerade durch zwei Punkte; zwei Abweichungen genau bei t400 = 2·t200, beide aus der Rundung meiner Rechnung | richtig |
| Sprungprofil | 20 000 Zufallsfälle gegen eigene Ausgleichsgerade: Formel und Reihenfolgesperre stimmen. Der Hinweis hängt aber an der Last statt am Höhenunterschied | teilweise |
| Koppeltest | 5 000 Zufallsfälle stimmen. Unmögliche Gesamtzeiten bleiben im Vergleich und werden Bestleistung | teilweise |
| 0/0 | kein Seitenunterschied bei den drei Tests, die 0 zulassen | richtig |
| HYROX | mit und ohne Roxzone getrennt. Der Grund nennt die Roxzone nicht, nur «anders gemessen (Methode, Ausführung, Protokoll oder Last)» | richtig, Text unklar |
| Grappling, 1RM-Hinweis, Pulswerte, Index | Randwerte wie beschrieben | richtig |

Sprungprofil, 80 kg, Weg 35 cm, 35 cm ohne Last: 40 kg/34 cm ergibt 226,8 W/kg, 20 kg/34,5 cm ergibt 229,2 W/kg, beide ohne Vorbehalt. Zum Vergleich 40 kg/22 cm: 25,7 W/kg.
Ein Messfehler von ±1 cm verschiebt 20 kg/33 cm von 61,2 auf 43,1 oder 116,9 W/kg.

Zu HYROX: Das Regelwerk wurde nicht abgerufen. Dass die Roxzone zur Gesamtzeit gehört, stützt sich auf eine Kurzfassung und auf Tabellenauszüge einer zweiten Arbeit (nach PubMed: [10.1123/ijspp.2026-0098](https://doi.org/10.1123/ijspp.2026-0098), [10.3389/fphys.2026.1847569](https://doi.org/10.3389/fphys.2026.1847569)).

### Alte Ergebnisse ohne Pflichtvorgabe

- Alle bleiben in «Meine Werte», Bericht und CSV. Der Grund steht am Ergebnis; Bericht und CSV nennen nur «unvollständig».
- Widerspruch am Ergebnis: «mit keinem anderen vergleichbar» und zugleich «Das ist dein Ausgangswert … Damit vergleichst du alles».
- Ist das jüngste Ergebnis ohne Last, zeigt die Kurve nur dieses; die vergleichbaren mit Last fallen heraus. Der Verlauf nennt die fehlende Vorgabe nicht.

### Registereintrag `css_pace_s_100m`

Formel und Quelle stimmen (Volltext, nach PubMed: [10.5114/jhk/170882](https://doi.org/10.5114/jhk/170882)). Die Notiz «ohne Schätzfehler» kann als «fehlerfrei» gelesen werden (ebenso fr, es, nl, sv, nb, da); gemeint ist: Der Fehler lässt sich aus zwei Zeiten nicht berechnen. Englisch ist richtig.

### Prüffälle

- Rot: `durability.spec.ts` (61, 136, 163) und `mathematik-c.spec.ts` (2421). `durability` ist auf `9c05b450` grün; `mathematik-c` wurde dort nicht gegengelaufen.
- Grün in getrennten Läufen: 334, 51 und 195 Fälle. Zwei dieser Läufe endeten am Zeitlimit; nicht alle betroffenen Dateien sind gelaufen.
- Typprüfung, `checkLocale` und `zuordnungsmatrix.mjs --pruefen` ohne Fehler.

## Zweite Zufallsstichprobe für `2a28eef3`: Auswahl, festgelegt vor der Prüfung

Aus den 227 Wegen, die nicht in der ersten Auswahl waren, geordnet nach SHA-256 von «abgleich-2a28eef3:» und Nummer, die ersten 40: C-22, A-53, B-34a, A-65, E-02, C-70, D-13, C-07, D-36, D-10, B-08b, C-62, D-47, B-21a, A-80, D-55, D-73, C-65, B-23f, E-24, A-57, C-56, D-32, A-12, B-17f, A-01, A-14, D-42, A-62, B-17d, B-23e, A-68, A-67, A-26, D-26, A-42, C-78, A-71, D-52, A-81b.
