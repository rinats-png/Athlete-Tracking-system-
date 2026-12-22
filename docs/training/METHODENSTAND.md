# Stand je Trainingsmethode

Stand 22. Dezember 2026. Fachliche Einzelheiten je Methode: [ABGLEICH-METHODEN.md](ABGLEICH-METHODEN.md).

**In `cloud/integration` eingebaut (mit dem Stand dieses Zweigs): 42 von 84.** 30 davon kamen mit der Zusammenführung f10a3a7a dazu, Nr. 2, 29 und 37 mit `cloud/s-methoden-3`; diese 33 sind **fachlich ungeprüft**. 29 davon liegen hinter dem Vorschauschalter; Nr. 7, 11, 25 und 26 (Abwechseln, Supersatz, Minutentakt, Runden zählen) sind reine Bedienung oder Zeitgeber und in jedem Bau da. Nichts ist abgenommen.

| Stand | Anzahl |
|---|---|
| in der Integration bedienbar | 42 |
| in der Integration nur teilweise | 20 |
| nur Entwurf | 10 |
| fehlt, nicht hier geplant | 8 |
| nicht geplant | 4 |
| Summe | 84 |

- «In der Integration bedienbar» heisst: Ein Athlet kann die Methode durchführen und das Ergebnis steht danach im Training, im Plan oder im Tagebuch. Für jede der 42 geht ein Prüffall im Browser diesen Weg bis zum gespeicherten Eintrag. Die Uhr läuft dabei nicht in voller Länge; Runden und Wiederholungen trägt der Prüffall ein.
- Bei 58 bis 62 und 65 bis 70 heisst «bedienbar»: Runden, Seite und gezählte Aktionen. Ob die Aufgabe der Methode selbst ausgeführt wurde, sieht die App nicht. Die Paare 59/60, 61/62 und 65/66 teilen sich eine Uhr und einen Prüffall.
- 2 ist eine eigene Praxisregel: keine Quelle hat sie geprüft. Sie erhöht keine Last und nennt keinen Betrag.
- 14 bleibt teilweise: Unter 18 ersetzt «Technik vor Last» jeden Steigerungshinweis (ohne Geburtsdatum greift das nicht). Eine festgehaltene Technikstufe fehlt; sie braucht ein neues Datenfeld.
- 29 ist eine eigene Variante: Lauf und Station im Wechsel, je Abschnitt ein Tipp, Zeiten getrennt im Tagebuch. Keine Gewichte, keine Endzeit, kein Wettkampfvergleich; die Station selbst benennt nur die Notiz.
- 37 ist eine feste Folge aus vier bewegten Übungen vor dem freien Training. Auswahl und Wiederholungen sind unsere Vorgabe; belegt ist nur das kleine, kurze Leistungsplus durch bewegtes Dehnen.
- 46 zählt als teilweise: «Technik» ist nur der Name der Einheit, einen eigenen Schwerpunkt dafür gibt es im Plan nicht.
- «Nur teilweise» zählt nicht als eingebaut. `methodenTeilweise` belegt, dass die Übungen heute ausgeführt und festgehalten werden können, und nennt je Methode, was fehlt. Ein grüner Fall macht sie nicht vollständig.
- Ohne den Vorschauschalter (`VITE_TRAINING_PLAN`) bleiben die Rundenuhr mit vier neutralen Zeitgebern (Runden, Minutentakt, Runden zählen, Intervalle), das freie Training und schon gespeicherte Einheiten benutzbar. Benannte Uhrformate, Satzformen, Pläne und Lasthinweise erscheinen nur mit dem Schalter, Uhrformate und Satzformen dort mit Herkunft und Prüfstatus. Die Übungstexte sind in jedem Bau sichtbar und tragen, wo Ausführung oder Merksätze Zeiten, Strecken oder Wiederholungen nennen, den Hinweis «unsere Vorgabe, keine belegte Dosis».
- Unabhängige Prüfung der eingebauten Methoden: [PRUEFUNG-METHODEN-2.md](PRUEFUNG-METHODEN-2.md).

| Nr. | Methode | Stand | Bildschirm | Commit | Prüffall |
|---|---|---|---|---|---|
| 1 | German Volume Training · 10 × 10 | in der Integration bedienbar | Freies Training, Einheit im Plan | f10a3a7a | methodenDurchfuehrung, satzformen (K-037) |
| 2 | Doppelte Progression mit Reserve | in der Integration bedienbar | Einheit im Plan | cloud/s-methoden-3 | doppelteProgression |
| 3 | Cluster-Sätze | in der Integration bedienbar | Freies Training, Einheit im Plan | f10a3a7a | methodenDurchfuehrung, satzformen (Cluster) |
| 4 | Reduktionssätze | in der Integration bedienbar | Freies Training, Einheit im Plan | f10a3a7a | methodenDurchfuehrung, satzformen (Reduktion) |
| 5 | Rest-Pause | in der Integration bedienbar | Freies Training, Einheit im Plan | f10a3a7a | methodenDurchfuehrung, satzformen (Rest-Pause) |
| 6 | Pyramide und umgekehrte Pyramide | in der Integration bedienbar | Freies Training, Einheit im Plan | f10a3a7a | methodenDurchfuehrung, satzformen (Pyramide) |
| 7 | Supersatz und Wechselpaar | in der Integration bedienbar | Freies Training | f10a3a7a | methodenDurchfuehrung, satzformen (Kontrast) |
| 8 | Geschwindigkeitsgesteuerte Sätze | in der Integration nur teilweise | Kameramessung der Stange | Bestand | barPath (nur Rechnung) |
| 9 | Isometrisch halten oder gegen Widerstand drücken | in der Integration bedienbar | Freies Training | Bestand | methodenBestand |
| 10 | Schwungradtraining | nicht geplant | — | — | — |
| 11 | Komplex- und Kontrasttraining | in der Integration bedienbar | Freies Training | f10a3a7a | methodenDurchfuehrung, satzformen (Kontrast) |
| 12 | Schlittensprints | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | methodenTeilweise |
| 13 | Geplanter und reaktiver Richtungswechsel | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | methodenTeilweise |
| 14 | Nachwuchs · Technik vor Last | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | doppelteProgression, methodenTeilweise |
| 15 | Ältere Einsteiger · Alltagskraft | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | methodenTeilweise |
| 16 | Rollstuhlsport · Belastung der oberen Extremität | fehlt, nicht hier geplant | — | — | — |
| 17 | 10 × 60 s hart mit 60 s locker | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (K-034, K-036) |
| 18 | 10 × 1 min all-out, 1 min Pause | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (K-035) |
| 19 | Sprintintervalle am Ergometer | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (30/15 in Blöcken …) |
| 20 | Wiederholte Kurzsprints | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (30/15 in Blöcken …) |
| 21 | 4 × 4 Minuten | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (30/15 in Blöcken …) |
| 22 | Rad · 30/15 in Blöcken | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (30/15 in Blöcken …) |
| 23 | 20/10 und Tabata | in der Integration bedienbar | Rundenuhr | Bestand | methodenBestand |
| 24 | 30–15 IFT als Ausgangspunkt | fehlt, nicht hier geplant | — | — | — |
| 25 | EMOM · jede Minute starten | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (K-038) |
| 26 | AMRAP · Runden im Zeitfenster | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (K-039) |
| 27 | Auf Zeit · Runden oder Chipper | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Auf Zeit) |
| 28 | Leiter · 2/4/6/8 und zurück | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (K-040) |
| 29 | Hybrid · Lauf und Stationen | in der Integration bedienbar | Rundenuhr | cloud/s-methoden-3 | uhrFormate (eigene Variante) |
| 30 | Kleine Spielformen im Fussball | in der Integration nur teilweise | Rundenuhr | Bestand | methodenTeilweise |
| 31 | Laufen · Kraft als Ergänzung | in der Integration bedienbar | Wochenplan | Bestand | methodenBestand, calendarSetlog, trainingPlan |
| 32 | Rad · niedrige Trittfrequenz | nicht geplant | — | — | — |
| 33 | Schwimmen · Atemmuskeltraining | nicht geplant | — | — | — |
| 34 | Kraft und Ausdauer kombinieren | in der Integration bedienbar | Wochenplan | Bestand | methodenBestand, calendarSetlog, trainingPlan |
| 35 | Taper vor Wettkampf | in der Integration bedienbar | Planvorlagen | Bestand | methodenBestand, planTemplates |
| 36 | Belastung über Dauer und Empfinden | in der Integration bedienbar | Tagebuch | Bestand | methodenBestand, diary |
| 37 | Dynamisches Aufwärmen | in der Integration bedienbar | Freies Training | cloud/s-methoden-3 | aufwaermen |
| 38 | Kraft im nutzbaren Bewegungsumfang | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | methodenTeilweise |
| 39 | Knie zur Wand · belastete Dorsalflexion | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | methodenTeilweise |
| 40 | Foam Rolling als Option | fehlt, nicht hier geplant | — | — | — |
| 41 | Rumpf gegen Rotation | in der Integration bedienbar | Freies Training | Bestand | methodenBestand |
| 42 | Sprunggelenk · Gleichgewicht und Reaktion | fehlt, nicht hier geplant | — | — | — |
| 43 | Hintere Kette · Nordic als Präventionsbaustein | in der Integration bedienbar | Freies Training | Bestand | methodenBestand |
| 44 | Fussball · strukturiertes Aufwärmen | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | methodenTeilweise |
| 45 | Judo · IPPON als Aufwärmalternative | nicht geplant | — | — | — |
| 46 | Kraft, Technik und Kondition trennen | in der Integration nur teilweise | Eigener Plan | Bestand | methodenBestand, planOwn |
| 47 | Wiedereinstieg als Prozess | nur Entwurf | — | f10a3a7a (nur Logik) | wiedereinstieg |
| 48 | Aussenbandverletzung am Sprunggelenk · PAASS | nur Entwurf | — | f10a3a7a (nur Logik) | wiedereinstieg |
| 49 | Nach Rekonstruktion des vorderen Kreuzbands | nur Entwurf | — | f10a3a7a (nur Logik) | wiedereinstieg |
| 50 | Achillessehne · mittlerer Abschnitt | nur Entwurf | — | f10a3a7a (nur Logik) | wiedereinstieg |
| 51 | Akute Adduktorenverletzung | nur Entwurf | — | f10a3a7a (nur Logik) | wiedereinstieg |
| 52 | Hinterer Oberschenkel · Rückkehr zum Sprint | nur Entwurf | — | f10a3a7a (nur Logik) | wiedereinstieg |
| 53 | Schulter · Werfen, Schlagen und Schwimmen | nur Entwurf | — | f10a3a7a (nur Logik) | wiedereinstieg |
| 54 | Vorderer Knieschmerz | nur Entwurf | — | f10a3a7a (nur Logik) | wiedereinstieg |
| 55 | Rückenschmerzen · Aktivität wieder aufnehmen | nur Entwurf | — | f10a3a7a (nur Logik) | wiedereinstieg |
| 56 | Kampfsport · Verdacht auf Gehirnerschütterung | nur Entwurf | — | f10a3a7a (nur Logik) | wiedereinstieg |
| 57 | Boxen · Kurze Serien am Sandsack | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Kampfsport) |
| 58 | Boxen · Beinarbeit und Führhand | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Kampfsport) |
| 59 | Judo · Vom ersten Kontakt zum Griff | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Kampfsport) |
| 60 | Judo · Technikspezifische Wurfeingänge | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Kampfsport) |
| 61 | Ringen · Rumpfkontrolle in der Grundstellung | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Ringen) |
| 62 | Ringen · Stabilität beim Richtungswechsel | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Ringen) |
| 63 | Taekwondo · Wiederholte Bandal-Chagi | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Kampfsport) |
| 64 | Taekwondo · Aktive Hüftbeweglichkeit | in der Integration nur teilweise | Freies Training, Übungsdatenbank | f10a3a7a (Einteilung und Hinweis) | methodenTeilweise |
| 65 | BJJ · Guard halten oder passieren | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Kampfsport) |
| 66 | BJJ · Griffwechsel im Gi | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Kampfsport) |
| 67 | MMA · Zwischen Stand und Boden wechseln | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Kampfsport) |
| 68 | Muay Thai · Beobachten und entscheiden | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Kampfsport) |
| 69 | Kickboxen · Kurze Kombination mit Ausstieg | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Kampfsport) |
| 70 | Karate · Distanzwechsel im Kumite | in der Integration bedienbar | Rundenuhr | f10a3a7a | methodenDurchfuehrung, uhrFormate (Kampfsport) |
| 71 | Klettern · Schulterblattkontrolle im Stütz | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | methodenTeilweise |
| 72 | Golf · Rotation der vorderen Hüfte | in der Integration nur teilweise | Freies Training, Übungsdatenbank | f10a3a7a (Einteilung und Hinweis) | methodenTeilweise |
| 73 | Tennis · Innenrotation der Schlagarmschulter | fehlt, nicht hier geplant | — | — | — |
| 74 | Schwimmen · Schulterrotation mit Band oder Hantel | fehlt, nicht hier geplant | — | — | — |
| 75 | Gewichtheben · Sprunggelenk in der tiefen Hocke | in der Integration bedienbar | Freies Training | Bestand | methodenBestand |
| 76 | Handball · Schulter und Rumpf vor der Wurfserie | fehlt, nicht hier geplant | — | — | — |
| 77 | Basketball · Landen und Richtungswechsel | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | methodenTeilweise |
| 78 | Ski alpin · Beinachse und Rumpf unter einseitiger Last | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | methodenTeilweise |
| 79 | Gerätturnen · Bewegungsweite und Sprungleistung | in der Integration nur teilweise | Freies Training, Übungsdatenbank | f10a3a7a (Einteilung und Hinweis) | methodenTeilweise |
| 80 | Fussball · Adduktoren mit stufenweisem Hebel | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | methodenTeilweise |
| 81 | Laufen · Hüfte und Rumpf im Einstieg | in der Integration nur teilweise | Freies Training, Übungsdatenbank | Bestand | methodenTeilweise |
| 82 | Hürdensprint · Schwungbein und Nachziehbein | in der Integration nur teilweise | Freies Training, Übungsdatenbank | f10a3a7a (Einteilung und Hinweis) | methodenTeilweise |
| 83 | Tanz und Ballett · Aktive Arabesque | in der Integration nur teilweise | Freies Training, Übungsdatenbank | f10a3a7a (Einteilung und Hinweis) | methodenTeilweise |
| 84 | Volleyball · Sprunggelenk und Gleichgewicht | fehlt, nicht hier geplant | — | — | — |

## Bekannte Lücken

- Eine Übung hat höchstens 20 Sätze. Wer nach zwölf Sätzen noch 10 × 10 wählt, bekommt nur acht dazu.
- Eine Notiz aus der Uhr geht verloren, wenn die Plan-Einheit vor dem Speichern verlassen und neu geöffnet wird.
- Haltezeit statt Wiederholungen erscheint im freien Training erst, wenn die Dauer eingetragen ist, zum Beispiel «30 s».
