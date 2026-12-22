# Stand je Trainingsmethode

Stand 22. Dezember 2026. Fachliche Einzelheiten je Methode: [ABGLEICH-METHODEN.md](ABGLEICH-METHODEN.md).

**In `cloud/integration` tatsächlich eingebaut: 10 von 84.** Weitere 30 sind auf `cloud/s-methoden` gebaut und gegengelesen, aber noch nicht übernommen.

| Stand | Anzahl |
|---|---|
| in der Integration bedienbar | 10 |
| gebaut, gegengelesen | 30 |
| in der Integration nur teilweise | 22 |
| nur Entwurf | 10 |
| fehlt, nicht hier geplant | 8 |
| nicht geplant | 4 |
| Summe | 84 |

- «In der Integration bedienbar» heisst: Ein Athlet kann die Methode durchführen und das Ergebnis steht danach im Training oder Tagebuch. Fünf davon spielt `methodenBestand` im Browser gegen einen Bau der Integration durch (9, 23, 41, 43, 75); bei Tabata startet er die Uhr und trägt die Runden von Hand ein. Die anderen fünf (31, 34, 35, 36, 46) sind Planung oder Auswertung. Genannt ist dort der vorhandene Prüffall zum Bereich, nicht einer zur Methode.
- «Gegengelesen» heisst: Ein unbeteiligter Prüfer hat Code und Texte gelesen. Es ist **keine Abnahme** und keine fachliche Prüfung.
- «Nur teilweise» zählt nicht als eingebaut. Bei 37, 64, 72, 79, 82 und 83 ist auf dem Zweig die Trennung in bewegt und gehalten dazugekommen, die Methode selbst ist damit nicht vollständig.
- Alle Trainingsbildschirme brauchen den Schalter `VITE_TRAINING_PLAN`. Die Uhrformate und Satzformen sind fachlich ungeprüft.

| Nr. | Methode | Stand | Bildschirm | Commit | Prüffall |
|---|---|---|---|---|---|
| 1 | German Volume Training · 10 × 10 | gebaut, gegengelesen | Freies Training, Einheit im Plan | ae61e362, e6b24ccb | satzformen (K-037) |
| 2 | Doppelte Progression mit Reserve | in der Integration nur teilweise | — | — | — |
| 3 | Cluster-Sätze | gebaut, gegengelesen | Freies Training, Einheit im Plan | ae61e362, e6b24ccb | satzformen (Cluster) |
| 4 | Reduktionssätze | gebaut, gegengelesen | Freies Training, Einheit im Plan | ae61e362, e6b24ccb | satzformen (Reduktion) |
| 5 | Rest-Pause | gebaut, gegengelesen | Freies Training, Einheit im Plan | ae61e362, e6b24ccb | satzformen (Rest-Pause) |
| 6 | Pyramide und umgekehrte Pyramide | gebaut, gegengelesen | Freies Training, Einheit im Plan | ae61e362, e6b24ccb | satzformen (Pyramide) |
| 7 | Supersatz und Wechselpaar | gebaut, gegengelesen | Freies Training | ae61e362, e6b24ccb | satzformen (Kontrast) |
| 8 | Geschwindigkeitsgesteuerte Sätze | in der Integration nur teilweise | — | — | — |
| 9 | Isometrisch halten oder gegen Widerstand drücken | in der Integration bedienbar | Freies Training | Bestand | methodenBestand |
| 10 | Schwungradtraining | nicht geplant | — | — | — |
| 11 | Komplex- und Kontrasttraining | gebaut, gegengelesen | Freies Training | ae61e362, e6b24ccb | satzformen (Kontrast) |
| 12 | Schlittensprints | in der Integration nur teilweise | — | — | — |
| 13 | Geplanter und reaktiver Richtungswechsel | in der Integration nur teilweise | — | — | — |
| 14 | Nachwuchs · Technik vor Last | in der Integration nur teilweise | — | — | — |
| 15 | Ältere Einsteiger · Alltagskraft | in der Integration nur teilweise | — | — | — |
| 16 | Rollstuhlsport · Belastung der oberen Extremität | fehlt, nicht hier geplant | — | — | — |
| 17 | 10 × 60 s hart mit 60 s locker | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (K-034, K-036) |
| 18 | 10 × 1 min all-out, 1 min Pause | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (K-035) |
| 19 | Sprintintervalle am Ergometer | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (30/15 in Blöcken …) |
| 20 | Wiederholte Kurzsprints | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (30/15 in Blöcken …) |
| 21 | 4 × 4 Minuten | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (30/15 in Blöcken …) |
| 22 | Rad · 30/15 in Blöcken | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (30/15 in Blöcken …) |
| 23 | 20/10 und Tabata | in der Integration bedienbar | Rundenuhr | Bestand | methodenBestand |
| 24 | 30–15 IFT als Ausgangspunkt | fehlt, nicht hier geplant | — | — | — |
| 25 | EMOM · jede Minute starten | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (K-038) |
| 26 | AMRAP · Runden im Zeitfenster | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (K-039) |
| 27 | Auf Zeit · Runden oder Chipper | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Auf Zeit) |
| 28 | Leiter · 2/4/6/8 und zurück | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (K-040) |
| 29 | Hybrid · Lauf und Stationen | in der Integration nur teilweise | — | — | — |
| 30 | Kleine Spielformen im Fussball | in der Integration nur teilweise | — | — | — |
| 31 | Laufen · Kraft als Ergänzung | in der Integration bedienbar | Wochenplan | Bestand | calendarSetlog, trainingPlan |
| 32 | Rad · niedrige Trittfrequenz | nicht geplant | — | — | — |
| 33 | Schwimmen · Atemmuskeltraining | nicht geplant | — | — | — |
| 34 | Kraft und Ausdauer kombinieren | in der Integration bedienbar | Wochenplan | Bestand | calendarSetlog, trainingPlan |
| 35 | Taper vor Wettkampf | in der Integration bedienbar | Planvorlagen | Bestand | planTemplates |
| 36 | Belastung über Dauer und Empfinden | in der Integration bedienbar | Tagebuch | Bestand | diary |
| 37 | Dynamisches Aufwärmen | in der Integration nur teilweise | Übungsdatenbank, Freies Training | 3ae151cd (nur Einteilung und Hinweis) | beweglichkeit |
| 38 | Kraft im nutzbaren Bewegungsumfang | in der Integration nur teilweise | — | — | — |
| 39 | Knie zur Wand · belastete Dorsalflexion | in der Integration nur teilweise | — | — | — |
| 40 | Foam Rolling als Option | fehlt, nicht hier geplant | — | — | — |
| 41 | Rumpf gegen Rotation | in der Integration bedienbar | Freies Training | Bestand | methodenBestand |
| 42 | Sprunggelenk · Gleichgewicht und Reaktion | fehlt, nicht hier geplant | — | — | — |
| 43 | Hintere Kette · Nordic als Präventionsbaustein | in der Integration bedienbar | Freies Training | Bestand | methodenBestand |
| 44 | Fussball · strukturiertes Aufwärmen | in der Integration nur teilweise | — | — | — |
| 45 | Judo · IPPON als Aufwärmalternative | nicht geplant | — | — | — |
| 46 | Kraft, Technik und Kondition trennen | in der Integration bedienbar | Eigener Plan | Bestand | planOwn |
| 47 | Wiedereinstieg als Prozess | nur Entwurf | — | 133532b3 (nur Logik) | wiedereinstieg |
| 48 | Aussenbandverletzung am Sprunggelenk · PAASS | nur Entwurf | — | 133532b3 (nur Logik) | wiedereinstieg |
| 49 | Nach Rekonstruktion des vorderen Kreuzbands | nur Entwurf | — | 133532b3 (nur Logik) | wiedereinstieg |
| 50 | Achillessehne · mittlerer Abschnitt | nur Entwurf | — | 133532b3 (nur Logik) | wiedereinstieg |
| 51 | Akute Adduktorenverletzung | nur Entwurf | — | 133532b3 (nur Logik) | wiedereinstieg |
| 52 | Hinterer Oberschenkel · Rückkehr zum Sprint | nur Entwurf | — | 133532b3 (nur Logik) | wiedereinstieg |
| 53 | Schulter · Werfen, Schlagen und Schwimmen | nur Entwurf | — | 133532b3 (nur Logik) | wiedereinstieg |
| 54 | Vorderer Knieschmerz | nur Entwurf | — | 133532b3 (nur Logik) | wiedereinstieg |
| 55 | Rückenschmerzen · Aktivität wieder aufnehmen | nur Entwurf | — | 133532b3 (nur Logik) | wiedereinstieg |
| 56 | Kampfsport · Verdacht auf Gehirnerschütterung | nur Entwurf | — | 133532b3 (nur Logik) | wiedereinstieg |
| 57 | Boxen · Kurze Serien am Sandsack | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Kampfsport) |
| 58 | Boxen · Beinarbeit und Führhand | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Kampfsport) |
| 59 | Judo · Vom ersten Kontakt zum Griff | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Kampfsport) |
| 60 | Judo · Technikspezifische Wurfeingänge | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Kampfsport) |
| 61 | Ringen · Rumpfkontrolle in der Grundstellung | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Ringen) |
| 62 | Ringen · Stabilität beim Richtungswechsel | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Ringen) |
| 63 | Taekwondo · Wiederholte Bandal-Chagi | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Kampfsport) |
| 64 | Taekwondo · Aktive Hüftbeweglichkeit | in der Integration nur teilweise | Übungsdatenbank, Freies Training | 3ae151cd (nur Einteilung und Hinweis) | beweglichkeit |
| 65 | BJJ · Guard halten oder passieren | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Kampfsport) |
| 66 | BJJ · Griffwechsel im Gi | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Kampfsport) |
| 67 | MMA · Zwischen Stand und Boden wechseln | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Kampfsport) |
| 68 | Muay Thai · Beobachten und entscheiden | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Kampfsport) |
| 69 | Kickboxen · Kurze Kombination mit Ausstieg | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Kampfsport) |
| 70 | Karate · Distanzwechsel im Kumite | gebaut, gegengelesen | Rundenuhr | 0408ea5a, e6b24ccb | uhrFormate (Kampfsport) |
| 71 | Klettern · Schulterblattkontrolle im Stütz | in der Integration nur teilweise | — | — | — |
| 72 | Golf · Rotation der vorderen Hüfte | in der Integration nur teilweise | Übungsdatenbank, Freies Training | 3ae151cd (nur Einteilung und Hinweis) | beweglichkeit |
| 73 | Tennis · Innenrotation der Schlagarmschulter | fehlt, nicht hier geplant | — | — | — |
| 74 | Schwimmen · Schulterrotation mit Band oder Hantel | fehlt, nicht hier geplant | — | — | — |
| 75 | Gewichtheben · Sprunggelenk in der tiefen Hocke | in der Integration bedienbar | Freies Training | Bestand | methodenBestand |
| 76 | Handball · Schulter und Rumpf vor der Wurfserie | fehlt, nicht hier geplant | — | — | — |
| 77 | Basketball · Landen und Richtungswechsel | in der Integration nur teilweise | — | — | — |
| 78 | Ski alpin · Beinachse und Rumpf unter einseitiger Last | in der Integration nur teilweise | — | — | — |
| 79 | Gerätturnen · Bewegungsweite und Sprungleistung | in der Integration nur teilweise | Übungsdatenbank, Freies Training | 3ae151cd (nur Einteilung und Hinweis) | beweglichkeit |
| 80 | Fussball · Adduktoren mit stufenweisem Hebel | in der Integration nur teilweise | — | — | — |
| 81 | Laufen · Hüfte und Rumpf im Einstieg | in der Integration nur teilweise | — | — | — |
| 82 | Hürdensprint · Schwungbein und Nachziehbein | in der Integration nur teilweise | Übungsdatenbank, Freies Training | 3ae151cd (nur Einteilung und Hinweis) | beweglichkeit |
| 83 | Tanz und Ballett · Aktive Arabesque | in der Integration nur teilweise | Übungsdatenbank, Freies Training | 3ae151cd (nur Einteilung und Hinweis) | beweglichkeit |
| 84 | Volleyball · Sprunggelenk und Gleichgewicht | fehlt, nicht hier geplant | — | — | — |

## Bekannte Lücken

- Eine Übung hat höchstens 20 Sätze. Wer nach zwölf Sätzen noch 10 × 10 wählt, bekommt nur acht dazu.
- Eine Notiz aus der Uhr geht verloren, wenn die Plan-Einheit vor dem Speichern verlassen und neu geöffnet wird.
- Haltezeit statt Wiederholungen erscheint im freien Training erst, wenn die Dauer eingetragen ist, zum Beispiel «30 s».
