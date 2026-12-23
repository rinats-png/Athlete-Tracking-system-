# Unabhängige Prüfung der 40 eingebauten Trainingsmethoden

Stand 22. Dezember 2026, geprüft an `cloud/integration` d37ef1e4. Am Code wurde nichts geändert.
Das ist eine Prüfung gegen Quellen und Bildschirm durch eine KI, **keine fachliche Freigabe und keine Abnahme**.

## Ergebnis

| Urteil | Anzahl | Methoden |
|---|---|---|
| stimmt | 20 | 1, 3, 4, 5, 6, 7, 11, 18, 35, 36, 46, 59, 60, 61, 62, 65, 66, 68, 69, 70 |
| kennzeichnen | 15 | 9, 17, 20, 23, 25, 26, 27, 28, 31, 34, 41, 57, 58, 63, 67 |
| ändern | 5 | 19, 21, 22, 43, 75 |
| streichen | 0 | — |

«Stimmt» heisst: Die sichtbare Zahl steht in der Quelle, ist sichtbar als eigene Vorgabe gekennzeichnet, oder es gibt keine Zahl.

**Die drei wichtigsten Befunde**

1. **Uhr und freies Training liegen nicht hinter dem Vorschauschalter.** Mit `VITE_TRAINING_PLAN=off` sind alle 18 Uhrformate und die Satzformen weiter sichtbar. Dann fehlen Quelle und «fachlich ungeprüft». Die ausgelieferte Seite ist laut `netlify.toml` ein Vorschaubau, dort stehen beide Angaben bei Satzformen und Studienformaten.
2. **Die sieben alten Voreinstellungen der Uhr haben gar keine Kennzeichnung**, in keinem Bau: Boxen 12 × 3:00, MMA 3 × 5:00, Grappling 5 × 6:00, Tabata 8 × 20/10, EMOM 10 × 1:00, AMRAP 12:00, Intervalle 10 × 40/20.
3. **Zwei Übungstexte geben ihre eigene Quelle falsch wieder** (Nordic Curl, tiefe Hocke).

## Urteil je Methode

### Satzformen und freies Training

Unter jeder Satzform steht in jedem Bau: «Pausen und Aufteilung sind unser Startwert, alles ist änderbar.»

| Nr. | Sichtbare Zahl | In der Quelle | Urteil |
|---|---|---|---|
| 1 | 10 × 10 und 5 × 10, 90 s | Amirthalingam 2017: 10 oder 5 Sätze zu 10. Die Pause fehlt im Abstract. Hackett 2018 (Volltext) nennt 60–90 s | stimmt. Empfehlung: ergänzen, dass 10 Sätze nicht mehr brachten als 5 |
| 3 | 3 × (3 × 2), 20 s | Davies 2021: im Abstract kein festes Schema | stimmt, als Startwert gekennzeichnet |
| 4 | drei Stufen, Last 100/80/60 % ohne Pause; die Prozente stehen nicht als Zahl da | Sødal 2023: Last meist um 20–25 % gesenkt | stimmt, Last ist als Vorschlag gekennzeichnet |
| 5 | 20 s | Tsartsapakis 2026: im Volltext keine Pausendauer für Rest-Pause gefunden | stimmt, als Startwert gekennzeichnet |
| 6 | 12/10/8 und 8/10/12 | Cardozo 2023: Bereich 8–12, diese Folge nicht genannt | stimmt, als Startwert gekennzeichnet |
| 7, 11 | keine | — | stimmt. Reine Bedienfunktion «abwechseln», ohne Quelle und ohne Wirkaussage |

### Rundenuhr

| Nr. | Sichtbare Zahl | In der Quelle | Urteil |
|---|---|---|---|
| 17 | 10 × 60/60 s | Mao 2022: 10 × 60 s hart, 60 s locker, Rad, 12 Männer | **kennzeichnen:** Zahl stimmt; ohne Vorschau fehlen Quelle und Prüfstatus |
| 18 | 10 × 60/60 s | keine Quelle, Text sagt das | stimmt |
| 19 | 4 × 30 s, 4 min | Hazell 2010 nennt genau das (nur Verweis) | **ändern:** «nicht aus einer Studie» ist falsch |
| 20 | 6 Sprints, 20 s Pause, höchstens 30 s je Sprint | Thurlow 2023: 6 × 30 m mit 20 s, häufigste Form und Vergleichsprotokoll, keine Empfehlung | **kennzeichnen:** wie 17; die 30-s-Grenze ist eine eigene Vorgabe |
| 21 | 4 × 4 min, 3 min | Helgerud 2007 nennt genau das | **ändern:** wie 19. Widerspruch in der App: Die Planregel `vo2_4x4` nennt für dieselben Zahlen Helgerud als Quelle |
| 22 | 30/15 s, 10 Runden, 1 Block, 3 min | Rønnestad: 3 Blöcke zu 13 × 30/15, 3 min (nur Verweis) | **ändern:** 30/15 und 3 min stammen aus einer Studie, 10 Runden und 1 Block nicht |
| 23 | 8 × 20/10 s | Tabata 1997: 6–7 Runden, Rad, etwa 170 % der VO₂max | **kennzeichnen:** alte Voreinstellung; 8 Runden sind nicht die Studienform |
| 25 | 10 × 1 min | Smith 2025: andere Form, 5 Runden in 20 min | **kennzeichnen:** alte Voreinstellung |
| 26 | 12 min | im Abstract von Barba-Ruíz 2024 nicht genannt; 12 min nur aus der ersten Quellenprüfung | **kennzeichnen:** alte Voreinstellung |
| 27 | höchstens 20 min, 3 Runden | keine | **kennzeichnen:** «Übliches Praxisformat» ist für diese Zahlen nicht belegt |
| 28 | 2/4/6/8/6/4/2, höchstens 20 min | keine | **kennzeichnen:** wie 27 |

### Kampfsport

Bei «neutral» steht: «Neutral voreingestellt. Stell Runden, Kampfzeit und Pause nach deinem Regelwerk ein.»

| Nr. | Sichtbare Zahl | In der Quelle | Urteil |
|---|---|---|---|
| 57 | 10 × 5/15 s | Kamandulis 2018: 3 × 14 × 3/10 s, also andere Zahlen | **kennzeichnen:** eigene Vorgabe, kein belegtes «übliches Praxisformat» |
| 58 | 3 × 3 min, 1 min; daneben Boxen 12 × 3 min | World Boxing, Februar 2024, 1.1.5–1.1.7: bestätigt für Elite und U19; **U17 boxt 2 min** | **kennzeichnen:** Altersklasse nennen; 12 × 3 min hat keine Kennzeichnung |
| 59, 60 | 3 × 3 min, 1 min | neutral | stimmt |
| 61, 62 | 3 × 3 min, 1 min | neutral | stimmt |
| 63 | 3 × 10 × 6/10 s, 3 min | Ouergui 2020: erste Woche genau so, dann ein Satz mehr je Woche bis 6 | **kennzeichnen:** Zahl stimmt; ohne Vorschau fehlen Quelle und Prüfstatus |
| 65, 66 | 3 × 3 min, 1 min | neutral | stimmt; die alte Voreinstellung Grappling 5 × 6 min braucht eine Kennzeichnung |
| 67 | 3 × 5 min, 1 min | keine hinterlegt | **kennzeichnen:** nur alte Voreinstellung |
| 68, 70 | 3 × 3 min, 1 min | neutral | stimmt |
| 69 | 3 × 2 min, 1 min | WAKO 4. Mai 2022: bestätigt für alle Ringdisziplinen und für Junioren und Senioren auf der Matte | stimmt. Jüngere und Ältere kämpfen auf der Matte kürzer |

### Bestand

| Nr. | Sichtbare Zahl | In der Quelle | Urteil |
|---|---|---|---|
| 9 | Haltezeit frei; Übungstext zum isometrischen Zug: 3–6 s, 3–5 Wiederholungen, 2–3 min Pause | im Text keine Quelle | **kennzeichnen** |
| 31, 34 | «Hohe Intensität: … von 3 Einheiten pro Woche» | keine; im Code als eigene Planungsregel geführt | **kennzeichnen:** Der Athlet sieht nicht, dass die 3 eine App-Vorgabe ist |
| 35 | zwei Wochen | Wang 2023: bis 21 Tage, Ausdauersport | stimmt: Text sagt «Nur Struktur, keine belegte Dosis». Die 55-%-Projektion (`taperProjection`) wird nirgends angezeigt |
| 36 | Dauer × Anstrengung | Foster | stimmt |
| 41 | 2–3 s, 3–4 s, 5–10 s, 20–40 m, 30–60 s | keine Quelle in den vier Übungstexten | **kennzeichnen.** «Sicherste» und «einzige Übung» streichen |
| 43 | «ca. 49–51 % Risikoreduktion» | van Dyk: Risikoverhältnis 0,49. Al Attar: 0,490, «bis zu 51 %» | **ändern:** 49 ist das verbleibende Risiko, nicht die Senkung. Richtig: rund 51 % (Al Attar: Fussball, Programme mit der Übung) |
| 46 | keine | — | stimmt, reine Einteilung |
| 75 | Hocke: «< 30 s bringen wenig», «2 × 60–90 s»; Knie zur Wand: «2–3 Wochen» | Konrad 2024, die genannte Quelle: Umfang, Intensität und Häufigkeit spielten **keine** bedeutsame Rolle | **ändern:** Aussage zu 30 s streichen, übrige Zahlen als eigene Vorgabe kennzeichnen. Zu «2–3 Wochen» steht keine Quelle |

Hinweise in `mobility.ts` (37, 64, 72, 79, 82, 83 und Sportarten): Aussagen stimmen mit den Abstracts überein, tragen Quelle und `unreviewed` und erscheinen nur in der Vorschau. Beim Handball fehlt der Link zur zweiten Studie (PubMed 35342642).

## Prüfstatus und Vorschauschalter

Im Browser nachgesehen, je ein Bau mit `off`, `on` und `preview`:

| Bereich | Prüfstatus im Code | Sichtbar bei `off` |
|---|---|---|
| 18 Uhrformate | alle `unreviewed` | ja, ohne Quelle und Status |
| 7 alte Voreinstellungen | keiner | ja |
| 7 Satzformen | alle `unreviewed` | ja, mit «unser Startwert», ohne Quelle und Status |
| Supersatz und Kontrast | keiner | ja |
| Übungstexte | «Entwurf» nur beim Sporttransfer, nicht bei der Ausführung | ja |
| Pläne, Vorlagen | vorhanden | nein (nur im Code gelesen) |
| Hinweise `mobility.ts` | alle `unreviewed` | nein (nur im Code gelesen) |

Bei `on` wurden nur Uhr und Baukasten geöffnet, nicht die Satzformen. Bei `off` und `preview` wurden fünf der sieben Satzformen angetippt. Formate nach Regelwerk und «Praxisformate» zeigen auch in der Vorschau kein «ungeprüft».

**Kleinste Lösung:** 17, 20 und 63 ausserhalb der Vorschau ausblenden. Uhr und Satzformen sonst offen lassen, weil sie als eigene, änderbare Vorgabe gekennzeichnet sind. Ob das Regel 11 genügt, entscheidet der Betreiber.

## Vorschläge für den Wortlaut

| Stelle | Neu |
|---|---|
| alte Voreinstellungen, 27, 28, 57 | «Unser Startwert, nicht aus einer Studie. Alles ist änderbar.» |
| 19, 21 | «Diese Zeiten kommen in Studien vor. Fachlich noch nicht freigegeben.» |
| 22 | «30/15 und drei Minuten Blockpause kommen in Studien vor. Runden und Blöcke sind unser Startwert.» |
| 58 | «Kampfzeit nach dem Regelwerk (World Boxing, 2024) für Elite und U19. U17 boxt 2 Minuten.» |
| 31, 34 | «Die Grenze von 3 ist eine Vorgabe der App.» |
| 43 | «Programme mit Nordic Curls senkten das Risiko in Metaanalysen um rund 51 %.» |

Jeder neue Text braucht alle acht Sprachen.

## Übersetzungen (Stichprobe)

Uhr, Satzformen und Hinweise in allen acht Sprachen gelesen. In neun Übungstexten die Zahlen maschinell verglichen: 448 Textstellen, keine fehlt, keine Zahl weicht ab. Sinnverändernd:

| Sprache | Stelle | Problem | Vorschlag |
|---|---|---|---|
| da | Hinweise Ringen und Laufen | «kropstræning» heisst Körpertraining, nicht Rumpftraining | «træning af kropsstammen» |
| da, nb | Pallof Press | «Overkroppen» heisst Oberkörper, nicht Rumpf | «Kropsstammen», «Kjernen» |
| sv, nb | Pallof Press | «finter» heisst Täuschungen; gemeint sind Richtungswechsel | «riktningsförändringar», «retningsendringer» |
| fr | «Auf Zeit» | «Contre la montre» heisst Zeitfahren | «For time» |
| fr | 30/15 | «répétitions» statt Runden | «rounds» |
| alle | Hinweis Ringen | «Überkopfwurf»: gemessen wurde ein Medizinballwurf; beim Ringen liest man einen Gegnerwurf | «Medizinballwurf über Kopf» |

Die Fehlerfolgen aus Methode 43 und 75 stehen in allen acht Sprachen. Muttersprachlich geprüft ist nichts davon.

## Unterlagen, die nachzuführen sind

- `METHODENSTAND.md`: «Alle Trainingsbildschirme brauchen den Schalter» stimmt nicht; «10 von 84 eingebaut» ist überholt, es sind 40.
- `ABGLEICH-METHODEN.md`: nennt bei 57 noch 3 × 14 × 3/10 s und bei 68 und 70 eigene Kampfzeiten. Im Code stehen 10 × 5/15 s und die neutrale Vorgabe.
- `src/data/trainingRules.ts`, Regel `rst_30m`: Der Kommentar sagt, die Studienlage lege keine genauere Pause fest. Thurlow nennt 20 s als häufigste Form.

## Was gelesen wurde

- Volltext durchsucht: Mao, Ouergui, Sødal, Tsartsapakis, Hackett, Thurlow; dazu die Rundenregeln von World Boxing (Kopie eines Landesverbands) und WAKO.
- Nur Abstract: alle übrigen genannten Studien. Rozenek und Foster nicht neu gelesen; dafür gilt die erste Quellenprüfung.
- Nicht geprüft: ob die Regelwerke von 2022 und 2024 noch gelten, und die Regelwerke der neutral voreingestellten Sportarten.

## Nachtrag 23.12.2026

**Nr. 23 (Tabata), Angabe zur Studienform war ungenau.** Die Aussage «8 Runden sind nicht die Studienform» in der Tabelle oben gilt nur für die Messung von 1997 (6–7 Runden). In der Trainingsstudie von 1996 waren es laut Abstract sieben bis acht Sätze zu 20 Sekunden mit 10 Sekunden Pause ([doi:10.1097/00005768-199610000-00018](https://doi.org/10.1097/00005768-199610000-00018)). Acht Runden sind damit durch die Studie gedeckt. Die Kennzeichnung von Nr. 23 als alte Voreinstellung bleibt bestehen.

Hinweis zur Quelle: Den Abstract habe ich am 23.12.2026 nicht selbst gelesen. PubMed verlangte Cookies, die Verlagsseite lieferte HTTP 402, Europe PMC HTTP 503. Die Angabe stammt aus der Betreiberangabe zu diesem Nachtrag und ist noch nicht gegen den Abstract geprüft.

Die übrigen Befunde dieser Prüfung bleiben unverändert. Ihr Stand zur Sichtbarkeit und zur Satzgrenze ist in [METHODENSTAND.md](METHODENSTAND.md) nachgeführt.
