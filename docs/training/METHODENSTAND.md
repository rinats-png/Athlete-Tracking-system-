# Stand je Trainingsmethode

Stand 22. Dezember 2026. Fachliche Einzelheiten je Methode: [ABGLEICH-METHODEN.md](ABGLEICH-METHODEN.md).

**In `cloud/integration` eingebaut (mit dem Stand dieses Zweigs): 46 von 84.** Nr. 13, 71, 82 und 83 kamen mit `cloud/s-methoden-4` und `-5` dazu (505-Test, Übungen; fachlich ungeprüft; Nr. 71, 82 und 83 mit Kennzeichnung in der App, Nr. 13 ohne). 30 davon kamen mit der Zusammenführung f10a3a7a dazu, Nr. 2, 29 und 37 mit `cloud/s-methoden-3`; diese 33 sind **fachlich ungeprüft**. **Nachtrag 23.12.2026:** Hinter dem Empfehlungsschalter `VITE_PLAN_ADVICE` (nicht `VITE_TRAINING_PLAN`) liegt davon nur noch Nr. 63; Nr. 17 und 20 sind auf diesem Stand in jedem Bau wählbar, mit Hinweis und Startsperre (Betreiberentscheidung 09, Nr. 13; fachlich ungeprüft, Freigabe steht aus). In der Auslieferung ist der Schalter aus, dort sind also 45 der 46 bedienbaren Methoden neu wählbar (`methodSelectable`, `src/domain/methodClass.ts:38`; angewendet in `src/features/workout/ClockFormats.tsx:13`, `:27` und `src/features/plan/SetFormatPicker.tsx:21`). Die übrigen 30 sind in jedem Bau wählbar, mit Klasse, Herkunft und Prüfstatus. Die frühere Angabe «29 davon hinter dem Schalter» stimmte nicht mehr für den Code. Nr. 7, 11, 25 und 26 (Abwechseln, Supersatz, Minutentakt, Runden zählen) sind reine Bedienung oder Zeitgeber und in jedem Bau da. Nichts ist abgenommen.

| Stand | Anzahl |
|---|---|
| in der Integration bedienbar (in der Auslieferung neu wählbar: 45, ohne 63; 17 und 20 vom Betreiber geöffnet, fachlich ungeprüft) | 46 |
| in der Integration nur teilweise | 16 |
| nur Entwurf | 10 |
| fehlt, nicht hier geplant | 8 |
| nicht geplant | 4 |
| Summe | 84 |

- «In der Integration bedienbar» heisst: Ein Athlet kann die Methode durchführen und das Ergebnis steht danach im Training, im Plan oder im Tagebuch. Für jede der 46 geht ein Prüffall im Browser diesen Weg bis zum gespeicherten Eintrag. Die Uhr läuft dabei nicht in voller Länge; Runden und Wiederholungen trägt der Prüffall ein.
- Bei 58 bis 62 und 65 bis 70 heisst «bedienbar»: Runden, Seite und gezählte Aktionen. Ob die Aufgabe der Methode selbst ausgeführt wurde, sieht die App nicht. Die Paare 59/60, 61/62 und 65/66 teilen sich eine Uhr und einen Prüffall.
- 2 ist eine eigene Praxisregel: keine Quelle hat sie geprüft. Sie erhöht keine Last und nennt keinen Betrag.
- 14 bleibt teilweise: Unter 18 ersetzt «Technik vor Last» jeden Steigerungshinweis (ohne Geburtsdatum greift das nicht). Eine festgehaltene Technikstufe fehlt; sie braucht ein neues Datenfeld.
- 29 ist eine eigene Variante: Lauf und Station im Wechsel, je Abschnitt ein Tipp, Zeiten getrennt im Tagebuch. Keine Gewichte, keine Endzeit, kein Wettkampfvergleich; die Station selbst benennt nur die Notiz.
- 37 ist eine feste Folge aus vier bewegten Übungen vor dem freien Training. Auswahl und Wiederholungen sind unsere Vorgabe; belegt ist nur das kleine, kurze Leistungsplus durch bewegtes Dehnen.
- 46 zählt als teilweise: «Technik» ist nur der Name der Einheit, einen eigenen Schwerpunkt dafür gibt es im Plan nicht.
- «Nur teilweise» zählt nicht als eingebaut. `methodenTeilweise` belegt, dass die Übungen heute ausgeführt und festgehalten werden können, und nennt je Methode, was fehlt. Ein grüner Fall macht sie nicht vollständig.
- Ohne den Vorschauschalter (`VITE_TRAINING_PLAN`) bleiben die Rundenuhr mit vier neutralen Zeitgebern (Runden, Minutentakt, Runden zählen, Intervalle), das freie Training und schon gespeicherte Einheiten benutzbar. **Nachtrag 23.12.2026 (berichtigt):** Benannte Uhrformate und Satzformen sind in jedem Bau wählbar, jeweils mit Methodenklasse, Herkunft der Zahlen, Quellen und Prüfstatus (`ClockFormats.tsx:27`, `src/features/plan/SetFormatPicker.tsx:21`). Nur 63 ist ohne `VITE_PLAN_ADVICE` nicht wählbar; 17 und 20 sind es mit Hinweis und Startsperre; eine schon laufende Uhr läuft in jedem Bau weiter. Hinter dem Schalter bleiben die Pläne: Die Plan-Navigation fehlt ohne Schalter (`src/features/dashboard/BottomNav.tsx:106`), die Vorlagenseite zeigt «aus» (`src/features/plan/PlanTemplatesScreen.tsx:55`). Lasthinweise: Vorschläge aus Rückmeldungen, Steigerung wie Entlastung, nur in der Vorschau (`suggestsFromFeedback`, `src/domain/planMode.ts`; `shownReview` in `src/domain/adaptation.ts`); eigene Wünsche, übernommene Anpassungen und die Schmerzsperre bleiben in jedem Bau. Die Übungstexte sind in jedem Bau sichtbar und tragen, wo Ausführung oder Merksätze Zeiten, Strecken oder Wiederholungen nennen, den Hinweis «unsere Vorgabe, keine belegte Dosis».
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
| 13 | Geplanter und reaktiver Richtungswechsel | in der Integration bedienbar | Freies Training, Übungsdatenbank, Test 505 je Bein | cloud/s-methoden-4 | methodenTeilweise, seitenvergleich |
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
| 71 | Klettern · Schulterblattkontrolle im Stütz | in der Integration bedienbar | Freies Training, Übungsdatenbank | cloud/s-methoden-5 | methodenTeilweise |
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
| 82 | Hürdensprint · Schwungbein und Nachziehbein | in der Integration bedienbar | Freies Training, Übungsdatenbank | cloud/s-methoden-5 | methodenTeilweise |
| 83 | Tanz und Ballett · Aktive Arabesque | in der Integration bedienbar | Freies Training, Übungsdatenbank | cloud/s-methoden-5 | methodenTeilweise |
| 84 | Volleyball · Sprunggelenk und Gleichgewicht | fehlt, nicht hier geplant | — | — | — |

## Methodenklasse je Methode (Stand Code, 23.12.2026)

Quelle der Einordnung: Felder `klass`, `origin` und `status` im Code. Abweichungen zu [METHODENKLASSEN.md](METHODENKLASSEN.md) stehen unten. Im Code sind 50 Einträge mit Klasse (die 14 übrigen weiter unten, dazu Nr. 36 ohne Klasse); davon 36 mit Uhr-, Satz- oder Paarform: 19 Uhrformate, 4 Zeitgeber, 4 alte Voreinstellungen, 7 Satzformen, Supersatz und Kontrast. Verteilung: belegt 0, untersucht 13, Praxis 9, konfigurierbar 11, experimentell 3. Alle 36 tragen den Prüfstatus «ungeprüft» (`tests/regel11Schalter.spec.ts:28`).

| Nr. | Code-ID | Klasse | Herkunft | Fundstelle (`src/data/`) |
|---|---|---|---|---|
| 17 | `steady_60_60` | experimentell | Studie | `clockFormats.ts:46` |
| 18 | `max_60_60` | Praxis | Startwert | `clockFormats.ts:47` |
| 21 | `four_by_four` | untersucht | Studie | `clockFormats.ts:48` |
| 19 | `sit_30_240` | untersucht | Studie | `clockFormats.ts:50` |
| 22 | `blocks_30_15` | untersucht | teils | `clockFormats.ts:52` |
| 20 | `sprints_30m` | experimentell | teils | `clockFormats.ts:53` |
| 27 | `for_time` | konfigurierbar | Startwert | `clockFormats.ts:54` |
| 29 | `run_station` | Praxis | Startwert | `clockFormats.ts:56` |
| 28 | `ladder` | Praxis | Startwert | `clockFormats.ts:57` |
| 58 | `boxing_olympic` | Praxis | Regelwerk | `clockFormats.ts:59` |
| 61, 62 | `wrestling` | konfigurierbar | Startwert | `clockFormats.ts:60`, `:41` |
| 59, 60 | `judo` | konfigurierbar | Startwert | `clockFormats.ts:61` |
| 65, 66 | `bjj` | konfigurierbar | Startwert | `clockFormats.ts:62` |
| — | `taekwondo` | konfigurierbar | Startwert | `clockFormats.ts:63` |
| 70 | `karate` | konfigurierbar | Startwert | `clockFormats.ts:64` |
| 68 | `muay_thai` | konfigurierbar | Startwert | `clockFormats.ts:65` |
| 69 | `kickboxing` | Praxis | Regelwerk | `clockFormats.ts:66` |
| 57 | `box_bursts` | Praxis | Startwert | `clockFormats.ts:67` |
| 63 | `kick_bursts` | experimentell | Studie | `clockFormats.ts:68` |
| — | `rounds`, `intervals` | konfigurierbar | Startwert | `clockFormats.ts:72`, `:79`–`:84` |
| 25 | `emom` | konfigurierbar | Startwert | `clockFormats.ts:82` |
| 26 | `amrap` | konfigurierbar | Startwert | `clockFormats.ts:83` |
| 58 | `boxing` | Praxis | Startwert | `clockFormats.ts:89` |
| 67 | `mma` | Praxis | Startwert | `clockFormats.ts:90` |
| 65, 66 | `grappling` | Praxis | Startwert | `clockFormats.ts:91` |
| 23 | `tabata` | untersucht | Studie | `clockFormats.ts:93` |
| 1 | `gvt_10x10`, `volume_5x10` | untersucht | Studie | `setFormats.ts:27`, `:28` |
| 3 | `cluster` | untersucht | Startwert | `setFormats.ts:30` |
| 5 | `rest_pause` | untersucht | Startwert | `setFormats.ts:32` |
| 4 | `drop_sets` | untersucht | Startwert | `setFormats.ts:33` |
| 6 | `pyramid`, `reverse_pyramid` | untersucht | Startwert | `setFormats.ts:34`, `:35` |
| 7 | `superset` | untersucht | keine | `setFormats.ts:44` |
| 11 | `contrast` | untersucht | keine | `setFormats.ts:45` |

### Die übrigen eingebauten Methoden

Nachtrag 23.12.2026: Ihre Klasse, Herkunft und Quellen stehen in `src/data/builtInMethods.ts`, alle «ungeprüft». Anzeige über `MethodClassInfo`, in jedem Bau, in dem die Methode sichtbar ist.

| Nr. | Wo die Kennzeichnung steht | Sichtbar in |
|---|---|---|
| 2 | beim Hinweis zur Laststeigerung (`setlog-double-method`) | Vorschau (die Regel selbst) |
| 9, 41, 43, 75 | Übungsseite (`ex-method-…`) und Satz-Log (`setlog-method-<Teil>-…`) | aus, an, Vorschau |
| 31, 34 | Planvorlagen (`tpl-method-…`), Planentwurf `/plan/neu` (`plan-method-…`) | an, Vorschau |
| 31, 34 | eigener Plan (`own-method-…`), Kalender (`cal-method-…`) | aus, an, Vorschau |
| 35 | Planvorlagen mit Phase Taper | an, Vorschau |
| 36 (Messverfahren, ohne Klasse) | Tagebuch (`diary-method-…`), Belastung (`load-method-…`) | aus, an, Vorschau |
| 37 | Satz-Log mit Aufwärmteil; Hinweis in der Übungsdatenbank (`exdb-method-warmup`) | Satz-Log: aus, an, Vorschau; Datenbank: an, Vorschau |
| 37 | beim Knopf «Aufwärmen dazu» im freien Training (`free-method-warmup`) | Vorschau (die Folge selbst) |
| 46 | eigener Plan (`own-method-split_sessions`), Kalender (`cal-method-split_sessions`) | aus, an, Vorschau |
| 71, 80, 82, 83 | Übungsseite (`ex-method-…`) und Satz-Log (`setlog-method-<Teil>-…`) | aus, an, Vorschau |

In der Übungsdatenbank steht nur der Aufwärm-Hinweis in jedem Bau: Er gibt wieder, was eine Studie fand. Die Hinweise zu Handball, Ringen und Laufen legen ein Zusatzprogramm nahe und bleiben in der Vorschau.

Offen: Die Zeile im Planentwurf `/plan/neu` ist nicht am Bildschirm geprüft. Aus dem Demobestand entsteht kein Entwurf mit Kraft und Ausdauer zugleich; geprüft ist nur die Zuordnung (`weekPlanMethods`, tests/methodenElf.spec.ts).

Keine Medizin: Die Kurztexte in der App nennen weder Verletzungszahlen noch Vorbeugung, auch nicht mit Studie. Nr. 43 sagt nur, dass Programme mit der Übung untersucht wurden; die Quellen stehen als Fundstelle da. Die Übungstexte selbst bereinigt die Integration (`docs/sprint/KEINE-MEDIZIN.md`).

**Abweichungen METHODENKLASSEN.md zum Code:** keine bei den 36 Einträgen (Klasse, Herkunft und Vorschau-Schalter stimmen) und den übrigen (tests/methodenElf.spec.ts). Zusammen 34 + 2 + 14 = 50 mit Klasse: belegt 0, untersucht 20, Praxis 15, konfigurierbar 12, experimentell 3. Nr. 13 und 36 sind Messverfahren ohne Klasse, Nr. 12 ist nicht gebaut.

## Bekannte Lücken

- **Satzgrenze (Nachtrag 23.12.2026, ersetzt die frühere Angabe zum Kürzen):** Eine Übung hat höchstens 20 Sätze, ein Training höchstens 160 (`src/domain/setLog.ts:40`–`41`). Die Satzformen kürzen nie still. Passt eine Satzform nicht ganz, wird sie nicht angewendet, und der Bildschirm nennt die nötigen und die freien Sätze (`src/domain/setFormats.ts:101`–`103`, Hinweis `setfmt-toolong` in `src/features/plan/SetLogger.tsx:874`, Text `setlog.format.tooLong` in `src/i18n/de.extra.json`). Wer nach zwölf Sätzen 10 × 10 wählt, bekommt also keine acht dazu, sondern den Hinweis. Die Grenze 160 meldet das Protokoll beim Abhaken und beim Hinzufügen; ist sie erreicht, ist «Hinzufügen» gesperrt (`src/features/plan/SetLogger.tsx:418`, `:563`–`564`); im freien Training erscheint die Grenze je Übung bei `free-sets-max` (`src/features/plan/FreeTraining.tsx:232`). Offen: Beim Tausch einer Übung kürzt `rowsAfterSwap` die Zeilen auf 20 (`src/domain/setLog.ts:245`), und beim Übernehmen ins Trainingslog kürzt die Funktion auf 160 (`src/lib/store/AppDataProvider.tsx:1126`, `:1158`); `setGroups` kürzt Übungen und Sätze auf 20 (`src/domain/setLog.ts:118`). Im Normalweg sind diese Grenzen nicht erreichbar, dort ist nichts als Hinweis gemeldet.
- **Reduktionssätze (Nachtrag 23.12.2026):** Ausserhalb der Vorschau schlägt keine Stufe eine leichtere Last vor. `src/features/plan/SetFormatPicker.tsx:23` setzt den Anteil dann auf 0, `src/domain/setFormats.ts:77` lässt die Last leer.
- Eine Notiz aus der Uhr geht verloren, wenn die Plan-Einheit vor dem Speichern verlassen und neu geöffnet wird.
- Haltezeit statt Wiederholungen erscheint im freien Training erst, wenn die Dauer eingetragen ist, zum Beispiel «30 s».
