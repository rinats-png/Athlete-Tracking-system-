# Designumsetzung Teil A: Athlet, Diagnostik, Ergebnisse, Profil

Zweig `cloud/design-a`, Ausgang `cloud/design-stand` (ef36417b). Nichts abgenommen, keine unabhängige Prüfung.
Nur Chromium, Demobestand. Referenzen liegen privat.

## Übernommen
- `design-behebung-7`: E1–E4; dazu aus `abnahme-design-7` N1 (doppelte Überschrift) und N2 (alte Rückschritte bei «Fragen» mit Stand) behoben. E5: Wissenschaftsauftrag.
- Prüfläufe: `abnahme-a11y` und `bedienung` 53/53 (Stand vor N1/N2); `abnahme-design-6`, `-7`, `schwerpunktEineQuelle`, `ask` 39/39.
- `b-bedienung`: Seitentitel, Fokus nach Seitenwechsel, Athletenwahl, Beleg- und Neuigkeitenfenster; CSV bei 320 px. Der Blatt-Fokus aus dem Designstand bleibt, keine zweite Fassung.
- `design-diagnostik-2`: Rohbau 003–006, 008–011.

## Stand je Ansicht (nach der Fremdprüfung, noch nicht erneut fremd geprüft)

«umgesetzt»: Aufbau folgt der Referenz (eigene Einschätzung, 390 px hell). «teilweise»: Abweichung benannt.

### umgesetzt (16)
002, 007, 016, 018, 021, 022, 054, 057, 068, 069, 075, 080, 082, 083, 086, 090.
069: die Schrittzeilen erscheinen nur, wenn der Browser keine Gurte verbinden kann.

### teilweise (23)
| Nr. | Abweichung |
|---|---|
| 003–006, 008, 011 | aus dem Designstand übernommen; Aufbau weicht teils ab, 008: klebende Karte verdeckt zunächst Testzeilen |
| 009, 010 | Ergebniszeilen ohne Vorschaubild; 010: Vorschlagsdatum in der Vergangenheit (Demo-Uhr) |
| 014, 015 | Messungsliste liegt tiefer |
| 017, 071 | Raster bzw. Liste unverändert, Kopf angepasst |
| 019 | Verlaufskarte ergänzt; Umschalter Ziele/Vergleich fehlt |
| 025 | Sprechblase und dunkle Antwortkarte fehlen |
| 026, 074 | Wertkarte; übrige Listen wie bisher |
| 058 | Suche und Symbole; Toneinstellung in alter Form |
| 070 | weitere Messgrößen als Zeilen; Formular wie bisher |
| 077 | Karte vor der Einwilligung; Bereiche nicht als Zeilen |
| 078 | Titelkarte; Monatskalender fehlt |
| 079 | Titelkarte und Fortschritt; Liste vorhanden/offen fehlt |
| 084 | Wahl HYROX/Kampfsport im leeren Zustand |
| 087 | Titelkarte und «Dein Konto»; Sportartzeilen fehlen (hätten Verweise verdoppelt) |

### offen (2)
012 (Angaben als Tabelle statt Zeilen, Titelkarte besteht), 055 (Demo zeigt das Blatt statt der Seite).

### unverändert
076, 085 (nahe an der Referenz); 089, 091–094 (Preise, Rechtstexte: nur nach Rückfrage). 020, 072, 073, 081, 088, 095, 097, 099–106: nicht gesichtet oder nicht Teil A.

## Fremdprüfung Befunde
Vier mittlere und vier kleinere behoben; die `test.fail`-Fälle laufen als Soll. In `raceSim.spec.ts` wählt der Fall jetzt zuerst HYROX bzw. Kampfsport.

## Prüfläufe (nur Chromium, Telefonprojekt)
- Betroffene Fälle (Bericht, Einseiter, Hinweise, HRV, Beobachtung, Ernährung, Gesundheit, Profil, Analyse, Navigation, Trainerfreigabe): keine roten; der Lauf brach an der Zeitgrenze ab, der Rest lief nach (35/35).
- `design-a.spec.ts` (neue Routen) und `abnahme-design-a.spec.ts` (Befunde): 17/17.
- `tsc -b`, `checkLocale` für 7 Sprachen: stimmig.
- Nicht gelaufen: Gesamtlauf, `abnahme-a11y` in dieser Runde, `npm run security` (keine Migration/Funktion).
