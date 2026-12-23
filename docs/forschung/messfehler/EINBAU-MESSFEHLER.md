# Einbau der veröffentlichten Messfehler

Stand 23.12.2026, Zweig `cloud/b-messfehler-verfahren`. Alle Werte sind nur maschinell gelesen und geprüft, **nicht menschlich fachgeprüft**, und nicht unabhängig abgenommen.
Lesungen und Endurteil: `welle3-bewegung.md` auf `cloud/b-messfehler`.

## Regel

Ein veröffentlichter Messfehler ergibt nur dann ein Urteil, wenn Messverfahren, Variante, Gerät und Gruppe der Messung bekannt sind und zur Quelle passen (`publishedErrorFor` in `src/domain/performanceAssessment.ts`). Unbekannt zählt wie abweichend.
Zum Verfahren gehört auch, wie viele gültige Versuche zählen und dass der beste genommen wurde. Eine vermerkte Abweichung oder ein Abbruch schliesst aus. Alles muss auch für jede frühere Messung gelten, mit der verglichen wird.
Das Gerät ist in der App freier Text. Verlangt wird deshalb bei geräteabhängigen Tests, dass es angegeben und überall dasselbe ist; ob es dem der Quelle gleicht, sagt nur das Messverfahren.
Fehlt nur eine Angabe, nennt `reliable.literatureMissing` sie. **Die Anzeige dazu fehlt noch**, weil der Auftrag auf die Fachlogik begrenzt war.
Sobald die eigene Schwankung bekannt ist (vier frühere Messungen), geht sie unverändert vor.

## Hinterlegte Werte

| Eintrag | Messfehler | Gruppe | Lizenz | Ergibt heute ein Urteil? |
|---|---|---|---|---|
| `reach_chiwaridzo_2021`, Vertikalsprung (Reichhöhe) | 0,97 cm, Grenze 2,7 cm | männlich, 16 bis 18 Jahre, Rugby, Schulliga U19, 41 Personen | CC BY 4.0 | ja: Verfahren Reichhöhe, Absprung aus dem Stand, Gerät angegeben und gleich, mindestens zwei gültige Versuche, ab der dritten Messung |
| `burpee_tai_2022`, Burpees 3 min | 2,8 Wdh. | 17 bis 30 Jahre, Elite, 20 Personen | CC BY 4.0 | **nein, seit der Regel.** Die App fragt das Verfahren nicht ab und hält nicht fest, ob ohne Liegestütz und Sprung gearbeitet wurde |
| `ift_cheng_2025`, 30-15 IFT | 0,35 km/h | männlich, 17 bis 22 Jahre, Fussball, 20 Personen | CC BY 4.0 | **nein, seit der Regel.** Die App fragt weder das Verfahren noch Untergrund und Abbruchregel ab |

Beim Reichhöhensprung steht das Niveau der Quelle nur im Text: Keine Stufe der App entspricht einer Schulliga.

## Vorher und nachher

Alle 161 Tests mit fünf Personen, jedem Messverfahren, mit und ohne volle Angaben, je eine bis acht Messungen (erfundene Reihen), durch die Fachlogik der Integration (`36a733f4`) und dieses Zweigs gerechnet:

- Ihr Urteil verlieren nur Burpees 3 min und 30-15 IFT, und nur bei der dritten und vierten Messung.
- Neu ein Urteil bekommt nur der Vertikalsprung (Reichhöhe) in der Gruppe der Quelle, ebenfalls bei der dritten und vierten Messung.
- Ab der fünften Messung ändert sich nichts, ebenso kein Urteil aus der eigenen Schwankung.

**Wie das Urteil zurückkommt:** mit der fünften Messung aus der eigenen Schwankung, oder früher, wenn die App bei Burpees Zählweise und Ausführung und beim 30-15 IFT Verfahren, Untergrund und Abbruchregel erfasst.

**Rückzüge:** Die Quelle des 30-15 IFT (PMID 41178987) ist eine eigene Messreihe und nach OpenAlex und PubMed am 23.12.2026 nicht zurückgezogen. Sie ist keine der drei zurückgezogenen Studien (PMID 38045739, 33919800, 38556845), die in einer anderen Arbeit, einer Metaanalyse, stecken. Ihr Literaturverzeichnis wurde nicht darauf geprüft.

## Nicht übernommen, und was fehlt

Beobachtungswerte speichern nur Zahl, Datum, Gerät und Notiz. Ausserdem gibt es für sie noch gar kein Urteil über Veränderungen.

| Messgrösse | Messfehler | Quelle | Fehlendes Feld |
|---|---|---|---|
| `countermovement_jump`, Kraftmessplatte | 1,3 cm (abgeleitet) | 10.1016/j.jsams.2025.09.004, CC BY 4.0 | Rechenweg der Platte (Impulsverfahren); ausserdem fehlt die Sportart der Quelle (Australian Football). Griffe für niemanden |
| `sit_and_reach_cm`, Bestwert | 1,42 cm | 10.17159/2078-516x/2021/v33i1a12220, CC BY 4.0 | Nullpunkt des Kastens, Zahl der Versuche mit Auswertung (Bestwert), Prüfer |
| `sit_and_reach_cm`, Mittel aus drei | 2,27 cm (gerechnet) | 10.3389/fphys.2022.911240, CC BY ohne Angabe der Fassung | Nullpunkt, Auswertung (Mittel aus drei), Prüfer |
| `shoulder_rom_deg`, Innenrotation | 5,84° | 10.1186/s40945-020-00084-w, CC BY 4.0 | Richtung, Seite, aktiv oder passiv, Armposition (90° Abduktion), Prüfer |
| `ankle_dorsiflexion_deg`, Knie gebeugt | 1,89° | 10.7717/peerj.11977, CC BY 4.0 | Ausführung (Ausfallschritt), Kniestellung, Seite, Prüfer |
| `ankle_dorsiflexion_deg`, Knie gestreckt | 3,2° | 10.1186/s12891-018-2113-8, CC BY 4.0 | wie oben |

## Vorschlag: Angaben mit einem Tipp erfassen

Nur Vorschlag, nichts davon ist gebaut. Fachliche Einschätzung durch KI, nicht menschlich geprüft.

**Was ein Messfehler überhaupt bringt:** Er wirkt nur bei der dritten und vierten Messung und nur in der Gruppe der Quelle. Ab der fünften gilt die eigene Schwankung. Ein zusätzlicher Tipp für alle lohnt sich dafür allein selten.
Er lohnt sich, wo die Angabe ohnehin Messungen trennt, die nicht vergleichbar sind; das nützt jeder Person bei jeder Messung.

**Schema:** Varianten von Tests stehen als Zahl in `values` und brauchen keine neue Fassung (`src/data/testVariants.ts`). Beobachtungswerte brauchen neue Felder, also eine Migration nach Fassung 55.
Alle Auswahlfelder bleiben freiwillig und ohne Vorbelegung. Beschriftungen brauchen acht Sprachen.

| Test (Messfehler) | Feld | Auswahlwerte | Tipps | Schema | Nutzen gegen Aufwand | Vorschlag |
|---|---|---|---|---|---|---|
| 30-15 IFT (0,35 km/h) | neue Variante `iftForm` | 1: Rasen, 40 m, Ende nach drei verfehlten Zonen in Folge oder Aufgabe · 2: Halle, sonst gleich · 3: anders | 1 | nein | Boden und Abbruchregel verschieben den Wert und trennen Verläufe für alle. Messfehler nur für Fussballer von 17 bis 22 Jahren; urteilen lässt sich erst ab einer Stufe mehr oder weniger als der nächsten, also ab 1,0 km/h | **ja, zuerst** |
| Burpees 3 min (2,8 Wdh.) | neue Variante `burpeeForm` | 1: wie Anleitung, ohne Liegestütz und ohne Sprung, nur vollständige gezählt · 2: mit Liegestütz oder Sprung | 1 | nein | Die Ausführung ändert die Zahl stark und trennt Verläufe für alle. Messfehler nur für Elite von 17 bis 30 Jahren, Grenze rund 8 Wiederholungen | **ja** |
| Vertikalsprung, Reichhöhe (0,97 cm) | Verfahren und Absprung gibt es schon. Neu: Knopf «Gleiches Gerät wie letztes Mal» neben dem Textfeld | Ja, oder Text eingeben | 1 statt Eintippen | nein | Das Gerät ist Pflicht für das Urteil und steckt heute in einem zugeklappten Textfeld. Der Knopf hilft bei allen geräteabhängigen Tests; er muss ausdrücklich getippt werden, nichts wird still übernommen | **ja** |
| Countermovement Jump, Kraftmessplatte (1,3 cm) | neue Variante «Rechenweg der Platte», nur bei Kraftmessplatte gefragt | 1: Impulsverfahren · 2: Flugzeit · 3: weiss nicht | 1 | nein | Impuls und Flugzeit ergeben verschiedene Höhen, das trennt Verläufe zu Recht. Viele kennen den Rechenweg ihrer Platte nicht. Der Messfehler griffe trotzdem für niemanden, weil Australian Football als Sportart fehlt | später, nicht wegen des Messfehlers |
| Sit-and-Reach, Bestwert (1,42 cm) und Mittel aus drei (2,27 cm) | Nullpunkt und Auswertung | Nullpunkt: an der Fusssohle · Kasten mit anderem Nullpunkt. Auswertung: Bestwert · Mittel aus drei. Dazu gleicher Prüfer: ja · nein | 3 | **ja** | Ohne Nullpunkt ist die Zahl auch im eigenen Verlauf mehrdeutig. Grenzen 3,9 und 6,3 cm. Für Beobachtungswerte müsste ausserdem erst ein Veränderungsurteil gebaut werden | Nullpunkt **ja** (1 Tipp), das Übrige nicht nur für den Messfehler |
| Sprunggelenk, Knie gebeugt (1,89°) und gestreckt (3,2°) | Ausführung und Seite | Ausfallschritt, Knie gebeugt · Ausfallschritt, Knie gestreckt · anders. Seite: links · rechts. Dazu gleicher Prüfer | 3 | **ja** | Seite und Kniestellung sind Voraussetzung für jeden sinnvollen Verlauf. Grenzen 5,2° und 8,9°, gestreckt also grob. Veränderungsurteil fehlt | Ausführung und Seite **ja** (2 Tipps), Messfehler zweitrangig |
| Schulter, Innenrotation (5,84°) | Bewegung, Seite, Prüfer | Innenrotation passiv bei 90° Abduktion · andere. Seite: links · rechts | 3 | **ja** | Grenze 16,2°: Eine so grosse Änderung ist selten, der Messfehler hilft kaum. Seite und Richtung braucht der Verlauf trotzdem | Messfehler **nein**; Felder nur für den Verlauf |

**Mit wirklich einem Tipp** sind also drei Tests zu gewinnen: 30-15 IFT, Burpees und Vertikalsprung. Alle drei kommen ohne neue Schemafassung aus.

**Folge für die Regel:** Beim 30-15 IFT und bei Burpees gibt es kein gesondertes Messverfahren zur Wahl. Damit ein Tipp genügt, müsste die Variante das Verfahren einschliessen und der Eintrag das ausdrücklich so führen (`method` leer, Verfahren in der Variante). Das wäre eine Änderung der eben gebauten Regel und gehört vorher in die Abnahme.

**Folge für den Bestand:** Ältere Messungen haben die Angabe nicht. Sie bilden dann eine eigene Reihe, bis jemand sie über «Wert korrigieren» ergänzt. Wer das nicht tut, beginnt den Verlauf bei diesen Tests neu.
