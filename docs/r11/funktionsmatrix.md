# R11.0 – Funktionsmatrix

Stand `8e883e3` (Zweig `kydon-redesign`), erstellt am 20.12.2026. Maschinenlesbar: [`funktionsmatrix.json`](funktionsmatrix.json). Diese Datei fasst sie zusammen.

**Nachgeführt nach R11.0-Lücken:** 17 Einträge mit neuen Oberflächen-Prüffällen von 4 auf 5 gehoben (siehe «Mit R11.0-Lücken auf 5 gehoben»), Doku-Lücken M01 und C09 geschlossen, toter Code entfernt. Zählungen unten entsprechen diesem Stand.

## Methode

- Quelle: Routen (`src/App.tsx`), Navigation (`BottomNav.tsx`, `MoreScreen.tsx`), `src/features/*`, `src/domain`, `src/lib`, `src/data` (Preise, Kataloge), `supabase/functions`, `supabase/migrations`, Schema 48 (`src/lib/store/schema.ts`), Bau-Schalter (`.env.example`, `netlify.toml`), Doku (`prd.md`, `offen.md`, `preise.md`, Themenseiten), Landingpage (`landing/`).
- Prüffälle: 196 Dateien, 1824 `test(…)`-Aufrufe in `tests/`. Ein Eintrag bekommt **5** nur, wenn ein Prüffall den Ablauf über die Oberfläche durchläuft (Eingabe → Speichern → Wiederfinden o. ä.). Reine Fachlogik- oder Anzeigeprüfungen ergeben höchstens **4**. Läuft der Ablauf nur gegen einen **nachgebildeten Server** (Supabase-Antworten im Prüffall gestellt), bleibt es bei **4** – ein Durchlauf gegen das echte Projekt ist nirgends belegt.
- **6** wird nicht vergeben: In der Doku gibt es keinen Beleg einer Prüfung am echten Gerät oder unter Zielbedingungen (offen.md listet Bildschirmleser, Glas, Kamera, Sensoren ausdrücklich als offen).
- In R11.0 wurde die Suite **nicht** erneut ausgeführt. Grundlage ist der letzte Volllauf aus R10.5 (`docs/redesign.md`: 6260 grün, 0 rot, 40 übersprungen auf drei Geräten). Die Bestätigung kommt mit R11.13.
- Granularität: nutzerrelevante Funktion. 190 Einträge (etwas über dem Richtwert, weil Trainer-, Plan- und Gesundheitsfunktionen getrennt bewertet werden müssen).
- Plan-Spalte = Zuordnung laut `src/data/pricing.ts`. **Im Auslieferungsbau ist der Bezahlweg aus** (`VITE_BILLING` nicht gesetzt) – heute ist für alle Nutzer alles frei.

## Zählung je Zustand

| Zustand | Bedeutung | Anzahl |
|---|---|---|
| 0 | vorgesehen, nicht implementiert | 6 |
| 1 | Oberfläche/Platzhalter | 1 |
| 2 | teilweise | 3 |
| 3 | technisch implementiert | 2 |
| 4 | integriert, über die Oberfläche erreichbar | 62 |
| 5 | im Nutzerablauf geprüft (Playwright) | 116 |
| 6 | auf Echtgerät verifiziert | 0 |
| | **Summe** | **190** |

Nachvollziehbarer Fertigstellungsgrad (Kriterium «im Nutzerablauf geprüft», Zustand ≥ 5): **116 von 190**. Integriert und erreichbar (≥ 4): **178 von 190**. Echtgeräte-Abnahme: **0**.

## Zählung je Bereich

| Bereich | 0 | 1 | 2 | 3 | 4 | 5 | 6 | Summe |
|---|---|---|---|---|---|---|---|---|
| Konto und Zugang | 0 | 0 | 1 | 0 | 2 | 5 | 0 | 8 |
| Einstieg und Profil | 0 | 0 | 0 | 0 | 2 | 8 | 0 | 10 |
| Messen | 1 | 0 | 0 | 0 | 3 | 21 | 0 | 25 |
| Einordnen und Auswerten | 0 | 1 | 0 | 0 | 6 | 9 | 0 | 16 |
| Verlauf und Berichte | 0 | 0 | 0 | 0 | 5 | 8 | 0 | 13 |
| Heute und Begleitung | 0 | 0 | 0 | 0 | 1 | 7 | 0 | 8 |
| Training und Plan | 0 | 0 | 0 | 0 | 6 | 18 | 0 | 24 |
| Workout-Player und Zähler | 0 | 0 | 0 | 0 | 5 | 8 | 0 | 13 |
| Bewegungsanalyse | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 2 |
| Tagebuch, Trainingslog und Belastung | 0 | 0 | 0 | 0 | 2 | 8 | 0 | 10 |
| Ernährung und Fuel | 1 | 0 | 0 | 0 | 3 | 2 | 0 | 6 |
| Gesundheitsschicht (Art. 9) | 0 | 0 | 0 | 0 | 3 | 4 | 0 | 7 |
| Trainer und Team | 0 | 0 | 0 | 0 | 9 | 10 | 0 | 19 |
| Abgleich und Datenhaltung | 0 | 0 | 0 | 0 | 6 | 1 | 0 | 7 |
| Benachrichtigungen | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 2 |
| Stufen und Bezahlung | 2 | 0 | 1 | 2 | 1 | 1 | 0 | 7 |
| Recht und Datenschutz | 0 | 0 | 1 | 0 | 2 | 2 | 0 | 5 |
| Plattform und Qualität | 2 | 0 | 0 | 0 | 2 | 4 | 0 | 8 |

## Funktionen mit Zustand ≤ 3

| Kennung | Funktion | Zustand | Plan | Konkrete Lücken | im Umfang behebbar |
|---|---|---|---|---|---|
| M25 | Sprunghöhe per Kamera (Analyse einer Zeitlupenaufnahme) | 0 | unbekannt | Beschlossen, nicht gebaut; erst nach Prüfung gegen Kraftplatte/Sprungmatte (docs/offen.md «Wartet auf mich») | nein |
| N06 | USDA-/BLS-Lebensmitteldaten | 0 | pro | Wartet auf Netzfreigabe fdc.nal.usda.gov und Lizenzfrage BLS (docs/offen.md «Nicht in meiner Hand») | nein |
| X06 | App-Store-Version (Capacitor) mit Brustgurt auf dem iPhone | 0 | unbekannt | Geplant (docs/native-app.md, docs/store-weg.md); Landingpage kündigt sie als «bald verfügbar» an | nein |
| X07 | Wearable- und Gesundheitsanbindungen (Tabelle health_connections) | 0 | unbekannt | Tabelle mit RLS vorbereitet, kein Client-Code | nein |
| Z05 | Termin-Pass: Zielwerte des konkreten Einstellungstests | 0 | termin | Merkmal wird verkauft (69 €, Landingpage «Zielwerte deines Einstellungstests»), ist aber nirgends gebaut; Widerspricht dem Beschluss «Keine Dienst- oder Behördenstandards (Polizei, Militär)» (docs/offen.md, 27.10.) | nein |
| Z07 | Konversionshinweis «Für diesen Test liegt eine belegte Referenz vor – Plus zeigt dir, wo du stehst» | 0 | frei | In docs/preise.md beschrieben, nicht gebaut; setzt durchgesetzte Perzentil-Schranke voraus | ja |
| E12 | Community-Kohortenvergleich | 1 | unbekannt | Nur Platzhalterseite; kein Server, keine Daten, keine Einwilligungslogik für einen Kohortenvergleich | nein |
| K03 | Passwort vergessen / neues Passwort setzen | 2 | frei | Nur die Rücksetz-Mail wird angefordert; es gibt keine Oberfläche zum Setzen eines neuen Passworts (kein auth.updateUser, keine Behandlung von PASSWORD_RECOVERY); Rücksprungadresse /profil liegt hinter dem Tor (hasStoredSession) – der Link aus der Mail führt ohne gespeicherte Sitzung wieder auf die Anmeldung; Kein Prüffall | ja |
| R02 | Impressum mit Betreiberangaben (§ 5 DDG) | 2 | frei | Alle Betreiberfelder leer (OPERATOR in src/data/operator.ts); Impressum meldet fehlende Pflichtangaben | nein |
| Z06 | Mehrere Athleten in einem Athletenkonto (Plus/Pro/Elite: 3) | 2 | plus | Athletenumschalter nur in der Trainerrolle; im Einzelmodus kein Weg zu weiteren Athleten; Grenze «athletes: 3» der Athletenstufen wird nirgends ausgewertet | ja |
| Z03 | Stripe-Kasse, Kundenportal, Stufenwechsel, Webhook | 3 | frei | Stripe nicht eingerichtet (Preise, Webhook-Ereignisse); nur mit VITE_BILLING=on erreichbar; Keine Echtzahlung geprüft | nein |
| Z04 | Gründerpreis −30 % für die ersten 100 Trainer | 3 | coach | Stripe-Gutschein fehlt; VITE_FOUNDER_OFFER nicht gesetzt | nein |

## Zustand 4 – erreichbar, aber nicht im Ablauf geprüft

Je Eintrag die erste Lücke; alle Lücken stehen in der JSON-Datei.

| Kennung | Funktion | Hauptlücke | Freigabe |
|---|---|---|---|
| K01 | Registrierung mit E-Mail und Passwort, Rolle und Wunschstufe | Nur gegen nachgebildeten Auth-Dienst geprüft; Durchlauf gegen das echte Supabase-Projekt steht als Betriebsprüfung aus (docs/ausbau.md) | — |
| K05 | Konto endgültig löschen (Edge Function) | Kein Oberflächen-Prüffall für den Löschweg (Bestätigung, Rückmeldung, Abmeldung); nur statische Prüfung der Funktion (tests/security.spec.ts:283) | — |
| P06 | Körperzusammensetzung (Fettmasse, fettfreie Masse, BMI) ohne Schätzung | Körperfett seit R11.0 im Profil erfassbar; Prüffall für die Anzeige im Profil nach der Erfassung fehlt noch | — |
| P10 | Rollenwechsel Einzelmodus/Trainer im Profil | Kein Prüffall für den Wechsel selbst und dessen Folgen (Navigation, Datenbestand) | — |
| M18 | HRV- und Ruhepulsmessung mit Brustgurt (Web Bluetooth) | Nur mit nachgebildetem Gurt geprüft; echte Gurte (Polar, Garmin u. a.) nicht verifiziert | echtgeraet |
| M19 | Foto-Beleg zum Ergebnis | Kamera-Aufnahme nur mit Datei-Attrappe geprüft | echtgeraet |
| M24 | Ausrüstungsfilter im Katalog | Prüffälle prüfen Daten, keinen Filterablauf in der Oberfläche | — |
| E03 | Veränderung gegen den eigenen Messfehler (besser/schlechter/im Rauschen) | Regel 7 verletzt: Analyse-Markierungen «deutliche Verbesserung/Verschlechterung» und «grösste Verschlechterung» nutzen eine feste 5-%-Schwelle (src/domain/flags.ts:46 SIGNIFICANT_CHANGE_PERCENT, verwendet in src/features/analysis/AnalysisScreen.tsx:62 und :230) statt change.ts | — |
| E05 | Performance Score nur ab drei Achsen mit Referenz | Nur Anzeige geprüft, kein Ablauf | — |
| E11 | Datenlage und Abdeckung (Data Confidence, Kerntest-Abdeckung) | Nur Fachlogik und Anzeige geprüft | — |
| E13 | Ermüdungsresistenz aus Tests (frisch gegen ermüdet) | Kein Ablaufprüffall mit eigener Messreihe bis zur Anzeige | — |
| E14 | Sportmodul: Kennzahlen der eigenen Sportart, Feldphysiologie | Nur Anzeige geprüft | fachlich |
| E16 | Rang im Kader und Gruppenvergleich am Ergebnis (Trainer) | Nur Anzeige geprüft | — |
| V02 | Verlauf je Test mit Zeiträumen und Entwicklung | Nur Anzeige geprüft | — |
| V06 | Analyse: Stärken, Potenzial, Markierungen, Terminvergleich | Markierungen arbeiten mit fester 5-%-Schwelle statt Messfehler (siehe E03, src/domain/flags.ts) | — |
| V11 | Vollständiger Export (JSON) und Import des Bestands | Kein Oberflächen-Prüffall für Export-Download und Import über das Profil (nur Fachlogik) | — |
| V12 | Sicherungserinnerung | Kein Oberflächen-Prüffall für die Anzeige im Profil | — |
| V13 | Übergabedatei eines Athleten (ausgeben, aufnehmen) | Kein Ablauf Ausgeben → Aufnehmen auf zweitem Bestand in der Oberfläche | — |
| H06 | Sprachmodell-Umformulierung von Antworten mit KI-Einwilligung | Server-Funktion, Schlüssel und Region beim Inhaber; Durchlauf gegen den echten Dienst nicht belegt | rechtlich |
| T11 | Kalender-Abo (webcal) über Server | Nur gegen nachgebildeten Server geprüft; Abruf aus Apple/Google/Outlook steht aus | echtgeraet |
| T17 | Übungsdetail (Varianten, Ersatz im gleichen Bewegungsmuster, Belastungshinweise) | Kein Oberflächen-Prüffall für Detailseite und Ersatzwahl | — |
| T18 | Plan vom Trainer an Athleten mit Konto zuweisen, Angebot annehmen/ablehnen | Nur gegen nachgebildeten Server geprüft; kein Durchlauf zweier echter Konten | rechtlich |
| T19 | Fortschritt, Sätze und Verschiebungen an den Trainer melden (Freigaben) | Nur gegen nachgebildeten Server geprüft | — |
| T21 | Progressionshinweis im Satz-Logger (nur Vorschau) | Progressionsregel ungeprüft, daher nur im Vorschaubau | fachlich |
| T22 | Zielpace aus Testergebnis (Riegel, nur Vorschau) | Riegel-Volltext 1981 nicht gelesen; Trainingstempo-Regel (Schwelle, CS-Anteil) fehlt | fachlich |
| W07 | Workout-Zusammenfassung mit Vergleich zum letzten Mal | Vergleichslogik nur als Fachlogik geprüft | — |
| W10 | Live-Puls im Player (Bluetooth-Gurt, Zielbereich) | Nur mit nachgebildetem Gurt; echte Geräte und iPhone nicht verifiziert | echtgeraet |
| W11 | Sprachansagen mit eingebauter Frauen-/Männerstimme in 8 Sprachen | Nur Zuordnung geprüft; Wiedergabe, Lautstärke und Muttersprachler-Abnahme am Gerät offen | echtgeraet |
| W12 | Kamera-Wiederholungszähler (20 Übungsregeln, Kniebeugentiefe nur Vorschau) | Zählung nur an synthetischen Körperpunkten geprüft; echte Aufnahmen je Übung fehlen | echtgeraet |
| W13 | Schlagzähler über Bewegungssensor in der Rundenuhr (nur Vorschau) | Nur Fachlogik geprüft; Sensorwerte am echten Gerät nicht verifiziert | echtgeraet |
| A01 | Laufanalyse aus Video (Schrittfrequenz, Kontaktzeit ab 100 B/s, Fußaufsatz) | Nur künstlich geprüft; Abgleich an echtem Laufvideo fehlt (Video vom Auftraggeber ausstehend) | echtgeraet |
| A02 | Hantelweg aus Video (Bahn, Wiederholungen, relatives Tempo; m/s nur Vorschau) | m/s nicht gegen Linearwegaufnehmer geprüft; Detektor nur an gerenderten Scheiben | messgeraet |
| D06 | Belastung 7/28/90 Tage, zwölf Wochen, Monotonie | Nur Anzeige geprüft | — |
| D08 | Tageskontext gegen die eigene 28-Tage-Bandbreite | Nur Anzeige geprüft | — |
| N02 | Lebensmittelsuche über Open Food Facts (ODbL) | Nur gegen nachgebildete Antworten geprüft | — |
| N03 | Energiebedarf (Grundumsatz, PAL, beobachteter Umsatz) | Nur Fachlogik und Anzeige | — |
| N05 | Fuel-Kontext (Hitze, Kälte, Reise) und Kampfsport-Hinweise zur Gewichtsklasse | Regeln mit Evidenz «low/expert»; fachliche Prüfung offen | fachlich |
| G03 | Fortschrittsfotos mit eigener Einwilligung | Aufnahme am echten Gerät nicht geprüft | echtgeraet |
| G04 | Ende-zu-Ende-Verschlüsselung und Abgleich der Gesundheitsschicht (Phrase) | Abgleich nur gegen nachgebildeten Server; zweites Gerät mit Phrase nicht E2E durchlaufen | — |
| G05 | Freigabe einzelner Kategorien an den Trainer, Trainerseite «Freigaben» | Freigabe Athlet → Trainer nicht mit zwei Konten durchlaufen | — |
| C01 | Trainer-Heute: Teamstatus, Priorität, Copilot-Entwürfe | Nur Anzeige geprüft | — |
| C05 | Athletenvergleich | Nur Anzeige geprüft | — |
| C10 | Trainingsschwerpunkte je Athlet | Kein Ablaufprüffall Anlegen/Abschliessen eines Schwerpunkts | — |
| C11 | Teamsignale, Muster, Verfügbarkeit und Neuzugang | Nur Anzeige geprüft | — |
| C12 | Teams: Einladung per Link, Beitreten, Rollen, mehrere Trainer | Nur gegen nachgebildeten Server; Einladung → Beitritt mit zwei echten Konten nicht durchlaufen | — |
| C14 | Push-Nachricht des Trainers an verbundene Athleten | Zustellung am echten Gerät nicht belegt | echtgeraet |
| C16 | Check-ins der Athleten beim Trainer (Abweichung von der eigenen Baseline) | Nur gegen nachgebildeten Server | — |
| C17 | Athletengrenze je Trainerstufe mit 14-Tage-Frist, nie mitten am Testtag sperren | Wirkt nur mit VITE_BILLING=on; im Auslieferungsbau aus | — |
| C18 | Höchstalter je Test für die Coach-Empfehlung | Kein Oberflächen-Prüffall für das Einstellblatt | — |
| S01 | Automatischer Abgleich mit dem Konto, abschaltbar mit Folgen-Fenster | Nur gegen nachgebildeten Server; Durchlauf gegen Supabase steht als Betriebsprüfung aus (docs/ausbau.md) | — |
| S02 | Konfliktbehandlung und Löschungen über Geräte (Grabsteine, Zeitreihen getrennt) | Kein Zwei-Geräte-Durchlauf | — |
| S03 | Gesundheitsnahe Felder nur mit Einwilligung im Abgleich | Nur gegen nachgebildeten Server | rechtlich |
| S05 | Zweitschrift in IndexedDB, Wiederherstellung nach Speicherräumung | Verhalten bei echter Browser-Räumung (iOS ITP) nicht am Gerät geprüft | echtgeraet |
| S06 | Offline-Betrieb als PWA (Vorab-Cache, Übungsbilder CacheFirst) | Offline-Durchlauf nur als Mockup-Lauf (mockups/r10-offline.spec.ts), kein Prüffall in tests/ | echtgeraet |
| S07 | Hinweis auf neue App-Fassung (Service-Worker-Update) | Kein Prüffall | — |
| U01 | Web-Push: Fälligkeit, Testtermin, Wettkampf, Training, Montagsbrief (Themen wählbar) | Zustellung (VAPID, Cron) am echten Gerät nicht belegt; iOS nur als installierte Web-App | echtgeraet |
| U02 | Admin-Rundnachricht an alle Geräte | Admin-Oberfläche nur deutsch (bewusst intern; als Ausnahme von Regel 10 nicht dokumentiert) | — |
| Z02 | Bezahlschranke je Merkmal | Im Auslieferungsbau aus (VITE_BILLING nicht gesetzt) – heute ist alles frei | — |
| R04 | Analytics-Dashboard für den Betreiber | Daten nur gegen nachgebildeten Server | — |
| R05 | Fehlererfassung im Client | Kein Prüffall für die Erfassung selbst | — |
| X01 | Acht Sprachen (de, en, fr, es, nl, da, nb, sv) | Stufenpreise bei der Registrierung nur deutsch (src/features/auth/account.ts:58–79) | fachlich |
| X08 | Landingpage (8 Sprachen, eigener Bau) | Kein Prüffall in tests/ | — |

## Beworben oder angeboten, aber nicht (vollständig) verfügbar

Abgeglichen: Landingpage (`landing/src/i18n/de.ts`, `landing/index.html`), Preis- und Stufentexte (`src/data/pricing.ts`, `pricing.feature.*` in `src/i18n/de.extra.json`, Registrierung), PRD-Statustabellen.

| # | Versprechen (Ort) | Tatsächlicher Stand | Kennung |
|---|---|---|---|
| 1 | «Zielwerte deines Einstellungstests» im Termin-Pass, 69 € (`pricing.ts` targetStandards, Landing `cost.term`, `pricing.feature.targetStandards`) | Nicht gebaut. Widerspricht zudem dem Beschluss «keine Dienst- oder Behördenstandards» (offen.md, 27.10.). Verkauf würde eine nicht vorhandene Leistung berechnen. | Z05 |
| 2 | Athletenstufen Plus/Pro/Elite/Termin «3 Athleten» bzw. Merkmal multiAthlete (`pricing.ts`, Preisseite) | Im Einzelmodus gibt es keinen Weg zu weiteren Athleten; nur über die Trainerrolle. Grenze wird nicht ausgewertet. | Z06 |
| 3 | «Eine Karte zum Teilen» (Landing `more.8.text`), Performance Card als eigene Plus-Funktion (PRD B-3) | Nur im Jahresrückblick (`/analyse/jahr`) erzeugbar. | V09 |
| 4 | «128 Übungen mit Bild» (Landing Kennzahl, `training.w2.title`) | 125 Freisteller, 3 Motive mit neutralem Ersatzbild (R11.1 arbeitet daran); fachliche Bildabnahme durch einen Trainer fehlt. | T16 |
| 5 | «Pläne aus belegten Regeln», «16 fertige Pläne» (Landing) | Regeln tragen Quellen, sind aber alle «ungeprüft»; Trainingsbereich läuft im Auslieferungsbau als Vorschau (`netlify.toml` VITE_TRAINING_PLAN=preview, Inhaberentscheid 05.10.). Zwei Pläne mit Entlastungswochen ausserhalb ihres Regelbandes. | T02, T03 |
| 6 | «Import aus Strava oder Garmin» / «Läufe aus Strava oder Garmin» (Landing `more.4.text`, `cost.pro`) | Nur Dateiexport (CSV/FIT) wird eingelesen; keine Konto-Anbindung (Entscheidung F4 offen). Formulierung trifft zu, wenn «Export» gemeint ist – Präzisierung empfohlen. | D09 |
| 7 | «Perzentil, wo eine Referenz vorliegt» als Plus-Merkmal (Landing `cost.plus`, Preisseite) | Perzentil wird an keiner Stelle gesperrt; mit eingeschaltetem Bezahlweg bekämen es auch freie Nutzer. Der in `docs/preise.md` beschriebene Konversionssatz fehlt. | E01, Z07 |
| 8 | Trainerkern «Gruppentest, CSV-Import, Wirksamkeitsnachweis, Reports» (Landing `cost.coach`) / bezahlte Trainerstufen «eigenes Logo, mehrere Trainer» | Vorhanden, aber nicht an Stufen gebunden (auch Athletenkonten haben sie; whiteLabel/multiCoach ohne Schranke). Nur relevant, sobald der Bezahlweg an ist. | Z02, C15, M21, P09 |
| 9 | Abonnements, Gründerpreis (Preisseite, PRD K-4/K-7) | Stripe nicht eingerichtet, Bezahlweg im Auslieferungsbau aus; Gründer-Gutschein fehlt. | Z03, Z04 |
| 10 | «Gesundheit & HRV … Brustgurt verbinden» (Landing `straps.*`) | Web Bluetooth nur Chrome/Edge (so auch benannt); nur mit nachgebildetem Gurt geprüft; Datenschutztext zur Brustgurt-Messung offen. | M18 |
| 11 | «KYDON als App für iPhone und Android» / «Merch» (Landing, als «bald verfügbar» gekennzeichnet) | Nicht vorhanden – ehrlich als «bald» benannt, aber ohne Termin. | X06 |
| 12 | Community-Vergleich (Menüpunkt unter Analyse) | Platzhalterseite, die das selbst sagt. | E12 |
| 13 | Passwort vergessen (Knopf auf der Anmeldeseite) | Mail wird angefordert, ein neues Passwort lässt sich nirgends setzen. | K03 |
| 14 | Impressum (rechtlich verpflichtend, verlinkt auf Landing und in der App) | Betreiberangaben leer; die Seite meldet fehlende Pflichtangaben. | R02 |

## Externe Freigaben

### Fachlich (Sportwissenschaft, Trainer) (11)

- **E14** Sportmodul: Kennzahlen der eigenen Sportart, Feldphysiologie (Zustand 4)
- **T02** Planvorlagen mit Regelplätzen anpassen und übernehmen (Zustand 5)
- **T03** Programmbibliothek (16 Pläne) mit Passung zur Sportart (Zustand 5)
- **T04** Berechneter Plan hinter dem Prüftor (Pflichtbereiche, Zuverlässigkeit, KYDON-Coach) (Zustand 4)
- **T14** Anpassung eigener und berechneter Pläne aus Rückmeldung (Versionen, Grenzen) (Zustand 5)
- **T16** Übungsdatenbank (128 Übungen mit Bild, Filter, eigene Übung) (Zustand 5)
- **T21** Progressionshinweis im Satz-Logger (nur Vorschau) (Zustand 4)
- **T22** Zielpace aus Testergebnis (Riegel, nur Vorschau) (Zustand 4)
- **N05** Fuel-Kontext (Hitze, Kälte, Reise) und Kampfsport-Hinweise zur Gewichtsklasse (Zustand 4)
- **G07** Energieverfügbarkeit aus Gewicht, Aufnahme und Trainingsumsatz (Zustand 4)
- **X01** Acht Sprachen (de, en, fr, es, nl, da, nb, sv) (Zustand 4)

### Echtgerät (19)

- **M05** Stoppuhr/Countdown im Test, Bildschirm bleibt wach (Zustand 5)
- **M07** Reaktionszeittest am Bildschirm (Einfach-/Wahlreaktion, Geräteangabe) (Zustand 5)
- **M18** HRV- und Ruhepulsmessung mit Brustgurt (Web Bluetooth) (Zustand 4)
- **M19** Foto-Beleg zum Ergebnis (Zustand 4)
- **T11** Kalender-Abo (webcal) über Server (Zustand 4)
- **W05** Lauf mit GPS (Strecke, Intervalle, Ins Tagebuch) (Zustand 5)
- **W06** Vollbild, Querformat und Sperre (Zustand 5)
- **W10** Live-Puls im Player (Bluetooth-Gurt, Zielbereich) (Zustand 4)
- **W11** Sprachansagen mit eingebauter Frauen-/Männerstimme in 8 Sprachen (Zustand 4)
- **W12** Kamera-Wiederholungszähler (20 Übungsregeln, Kniebeugentiefe nur Vorschau) (Zustand 4)
- **W13** Schlagzähler über Bewegungssensor in der Rundenuhr (nur Vorschau) (Zustand 4)
- **A01** Laufanalyse aus Video (Schrittfrequenz, Kontaktzeit ab 100 B/s, Fußaufsatz) (Zustand 4)
- **G03** Fortschrittsfotos mit eigener Einwilligung (Zustand 4)
- **C14** Push-Nachricht des Trainers an verbundene Athleten (Zustand 4)
- **S05** Zweitschrift in IndexedDB, Wiederherstellung nach Speicherräumung (Zustand 4)
- **S06** Offline-Betrieb als PWA (Vorab-Cache, Übungsbilder CacheFirst) (Zustand 4)
- **U01** Web-Push: Fälligkeit, Testtermin, Wettkampf, Training, Montagsbrief (Themen wählbar) (Zustand 4)
- **X03** Barrierefreiheit (Tastatur, Namen, Kontrast, reduzierte Bewegung) (Zustand 5)
- **X04** Telefon, Tablet, Desktop ohne seitliches Überlaufen (Zustand 5)

### Messgerät (2)

- **M25** Sprunghöhe per Kamera (Analyse einer Zeitlupenaufnahme) (Zustand 0)
- **A02** Hantelweg aus Video (Bahn, Wiederholungen, relatives Tempo; m/s nur Vorschau) (Zustand 4)

### Rechtlich / Betreiber (13)

- **E01** Referenzwerte mit Quelle, Stichprobe und Qualitätsstufe; Perzentil (Zustand 5)
- **H06** Sprachmodell-Umformulierung von Antworten mit KI-Einwilligung (Zustand 4)
- **T18** Plan vom Trainer an Athleten mit Konto zuweisen, Angebot annehmen/ablehnen (Zustand 4)
- **N06** USDA-/BLS-Lebensmitteldaten (Zustand 0)
- **G01** Einwilligung je Kategorie, Altersgrenze 18, Widerruf löscht (Zustand 5)
- **G02** Laborwerte, Symptome, Zyklus, Medikation im Verlauf (Zustand 4)
- **C04** Einwilligung betreuter Athleten (Minderjährige, Widerruf, Volljährigkeit) (Zustand 5)
- **C19** Annahme des Auftragsverarbeitungsvertrags (AVV) durch Trainer (Zustand 5)
- **S03** Gesundheitsnahe Felder nur mit Einwilligung im Abgleich (Zustand 4)
- **Z03** Stripe-Kasse, Kundenportal, Stufenwechsel, Webhook (Zustand 3)
- **Z05** Termin-Pass: Zielwerte des konkreten Einstellungstests (Zustand 0)
- **R01** Rechtstexte vor dem Tor erreichbar (Impressum, Datenschutz, Nutzungsbedingungen, AVV) (Zustand 5)
- **R02** Impressum mit Betreiberangaben (§ 5 DDG) (Zustand 2)

## Mit R11.0-Lücken auf 5 gehoben

| Kennung | Neuer Prüffall | Verbleibende Lücke |
|---|---|---|
| E10 | `hinweiseAblauf.spec.ts` | — |
| H03, H04, V10 | `inhalteDemo.spec.ts` (Inhalte von Hand aus dem Demobestand nachgerechnet) | — |
| T04, T15 | `planTorAblauf.spec.ts` | T04: Regeln ungeprüft; im Kampfsport landen beide Maximalkraft-Einheiten auf aufeinanderfolgenden Tagen (Abstandsregel nur für hybrid, `src/domain/trainingPlan.ts`) – fachlich prüfen |
| C06, C07, C08, C13, C15 | `trainerGruppe.spec.ts` mit Kader aus `tests/trainerDemo.ts` | C08: Reaktionszeit nicht gerätegetrennt; C15: Merkmal whiteLabel nicht gesperrt |
| M04, M15, M16 | `messenAblauf.spec.ts` | M15: Tests ausserhalb der Protokoll-Dokumentation zeigen am Ergebnis «gemessen vor Einführung von Protokoll v1.0», auch bei heutiger Messung |
| G02, G06, G07 | `gesundheitAblauf.spec.ts` | — (externe Freigaben unverändert) |

Dabei behoben: Zahlenformat im Gruppenbericht (Median, Spanne) und im Methodensatz der Heatmap; ungültige Versuche gingen bei Tests ohne dokumentiertes Protokoll verloren; Messbedingungen erscheinen jetzt am Ergebnis; Körperfett ist im Profil erfassbar (vorher war die Energieverfügbarkeit unerreichbar).

## Toter oder unverbundener Code

| Fundstelle | Befund |
|---|---|
| `src/features/dashboard/DashboardScreen.tsx` (334 Zeilen) | **Entfernt (R11.0-Lücken).** War von keiner Route und keiner Datei importiert. |
| `src/features/dashboard/BodyHero.tsx`, `KeyMetrics.tsx`, `DimensionBreakdown.tsx`, `DecisionRow.tsx`, `src/components/body/BodyFigure.tsx` | **Entfernt (R11.0-Lücken).** Nur von `DashboardScreen.tsx` bzw. `BodyHero.tsx` verwendet. `src/domain/sportScores.ts` hat seither keinen Aufrufer in der Oberfläche mehr (nur `tests/sport-scores.spec.ts`). |
| `src/features/shared/useReveal.ts` | **Entfernt (R11.0-Lücken).** Kein Importeur. |
| `src/components/signature/HaloField.tsx`, `src/components/signature/SplitText.tsx` | **Entfernt (R11.0-Lücken).** Kein Importeur. |
| `VITE_DEMO_MODE` (`.env.example`, `src/vite-env.d.ts`) | **Entfernt (R11.0-Lücken).** Schalter war deklariert, wurde nirgends gelesen. |
| `PlanFeature`-Merkmale ohne Durchsetzung (`src/data/pricing.ts`) | seasonPlan, percentile, card, multiAthlete, cockpit, targetStandards, reportPdf, groupTest, csvImport, coachProof, unlimitedReports, whiteLabel, multiCoach: in Stufen gelistet, nirgends mit `can()`/`<Gate>` geprüft. |
| `supabase` Tabelle `health_connections` | Mit RLS angelegt, kein Client-Code (vorbereitet, PRD §14). |
| `src/data/foodsUsda.ts` | Erzeugte Datei mit leerer Liste `USDA_FOODS = []` – Weg vorbereitet, Daten fehlen wegen Netzfreigabe (N06). |

Alle 95 Routeneinträge in `src/App.tsx` (einschliesslich Weiterleitungen) haben mindestens einen Einstieg aus der Oberfläche (Leiste, «Mehr», Hub-Zeilen, Kopfzeile oder Folgeseite); keine Route ohne Einstieg gefunden. Alle Module in `src/domain` werden von der Oberfläche oder von anderer Fachlogik verwendet (Ausnahme seit dem Entfernen des alten Dashboards: `sportScores.ts`, siehe oben).

## TODO/FIXME und Platzhalter

- `TODO`, `FIXME`, `XXX`, `HACK`: **keine Fundstelle** in `src/`, `supabase/`, `scripts/`, `landing/src/`.
- Bewusste Platzhalter: `CommunityScreen.tsx` (sagt selbst, dass Daten fehlen), `src/data/operator.ts` (alle Betreiberfelder leer).
- Fest deutsche Oberflächentexte (Regel 10): `src/features/auth/account.ts:58–79` (Preiszeilen der Stufenwahl, in allen Sprachen sichtbar), `src/features/admin/*` (nur Betreiber).
- Regelverstoss Regel 7: `src/domain/flags.ts:43` `SIGNIFICANT_CHANGE_PERCENT = 5` – «deutliche Verbesserung/Verschlechterung» und «grösste Verschlechterung» in der Analyse ohne Messfehler.

## Priorisierte Liste: im bestehenden Umfang behebbare Lücken

Reihenfolge nach Wirkung auf Nutzer und Regeltreue. Keine Schemaänderung nötig, ausser wo vermerkt.

| # | Kennung | Priorität | Was | Dateien |
|---|---|---|---|---|
| 1 | E03, V06 | hoch | Analyse-Markierungen auf den Messfehler umstellen (Regel 7): `flagsFor`/`largestRegression` sollen das Urteil von `change.ts` nutzen statt 5 %; Texte «deutlich» anpassen; Regressionstest. | `src/domain/flags.ts`, `src/features/analysis/AnalysisScreen.tsx`, `src/features/analysis/FlagList.tsx`, `tests/flags-emphasis.spec.ts` |
| 2 | K03 | hoch | Passwort zurücksetzen vollständig machen: Rücksprung aus der Mail vor dem Tor erkennen (`type=recovery`), Formular «neues Passwort» mit `auth.updateUser`, Texte in 8 Sprachen, Prüffall mit nachgebildetem Dienst. | `src/lib/supabase/auth.ts`, `src/features/auth/AuthScreen.tsx`, `src/App.tsx`, `src/i18n/*.json`, `tests/auth.spec.ts` |
| 3 | K01, X01 | hoch | Preiszeilen der Stufenwahl übersetzen (Regel 10): `plansForRole` liefert Schlüssel/Zahlen statt deutscher Sätze; `name` über `pick()`. | `src/features/auth/account.ts`, `src/features/auth/AuthScreen.tsx`, `src/features/auth/AccountPanel.tsx`, `src/i18n/*.extra.json` |
| 4 | V11 | hoch | Prüffall für vollständigen Export (Download) und Import über das Profil inkl. Fehlerdatei. | `tests/persistence.spec.ts` oder neu `tests/exportImport.spec.ts`, `src/features/profile/ProfileScreen.tsx` |
| 5 | K05 | hoch | Prüffall für «Konto löschen» in der Oberfläche (Bestätigung, Aufruf der Funktion nachgebildet, Abmeldung, Bestand). | `tests/auth.spec.ts`, `src/features/auth/AccountPanel.tsx` |
| 6 | S06 | hoch | Offline-Prüffall nach `tests/` übernehmen (Service Worker, Neuladen ohne Netz, Test messen und speichern). | `mockups/r10-offline.spec.ts` → `tests/offline.spec.ts` |
| 7 | E10 | erledigt (R11.0-Lücken) | Oberflächen-Prüffall für `/hinweise` (Hinweis erscheint, «erledigt», «ausblenden», Sperrfrist). | `src/features/insights/InsightsScreen.tsx`, `tests/insights.spec.ts` |
| 8 | H03, H04, V10, T15 | erledigt (R11.0-Lücken) | Inhaltsprüffälle für Wochenrückblick, Montagsbrief, Performance, Entwicklung mit Demobestand (nicht nur Struktur). | `tests/checkin.spec.ts`, `tests/mondayBrief.spec.ts`, `tests/athleteToday.spec.ts`, `tests/development.spec.ts` |
| 9 | C07, C08, C06 | erledigt (R11.0-Lücken) | Heatmap, Wirksamkeitsnachweis und Gruppenbericht mit gefülltem Trainerbestand prüfen (nicht nur Leerzustand). | `tests/advantage.spec.ts`, `tests/compare.spec.ts`, `src/features/coach/*` |
| 10 | C13, C15 | erledigt (R11.0-Lücken) | Prüffälle für Athletennotizen und Branding (Logo hochladen → Bericht zeigt es). | `src/features/coach/AthleteNotes.tsx`, `src/features/profile/BrandingSettings.tsx`, neu `tests/branding.spec.ts` |
| 11 | M04, M15, M16 | erledigt (R11.0-Lücken) | Oberflächen-Prüffälle: mehrere Versuche mit Auswahlwechsel; Bedingungen im Einzeltest; blockierte unplausible Eingabe. | `tests/assessment-flow.spec.ts`, `tests/protocol-v1.spec.ts`, `tests/validation.spec.ts` |
| 12 | G02, G06, G07 | erledigt (R11.0-Lücken) | Gesundheitsschicht: je Kategorie Eintrag anlegen → Verlauf; Peak-Week-Tag erfassen. | `tests/health.spec.ts` |
| 13 | T04 | erledigt (R11.0-Lücken) | Prüffall: Prüftor mit ausreichender Datenlage öffnen, berechneten Plan erzeugen und als Block übernehmen. | `tests/planGate.spec.ts`, `tests/trainingPlan.spec.ts` |
| 14 | Z06 | mittel | Mehrere Athleten in Athletenstufen: Umschalter/Anlegen auch im Einzelmodus bis zur Stufengrenze – oder Stufentext anpassen (Betreiberentscheidung zur Variante). | `src/features/coach/AthleteSwitcher.tsx`, `src/features/billing/BillingProvider.tsx`, `src/data/pricing.ts` |
| 15 | Z02, Z07, E01 | mittel (nach Bestätigung) | Fehlende Schranken für percentile, card, reportPdf, whiteLabel u. a. ergänzen (wirken nur mit VITE_BILLING=on) und Konversionssatz aus `docs/preise.md` bauen. Preise selbst bleiben unverändert. | `src/features/billing/Gate.tsx`, `src/features/diagnostics/ResultScreen.tsx`, `src/features/shared/BenchmarkRow.tsx`, `src/features/profile/BrandingSettings.tsx`, `tests/billing.spec.ts` |
| 16 | — | erledigt (R11.0-Lücken) | Toten Schalter `VITE_DEMO_MODE` entfernen oder dokumentieren. | `.env.example`, `src/vite-env.d.ts` |
| 17 | — | erledigt (R11.0-Lücken) | Toten Code entfernen: `DashboardScreen.tsx` samt `BodyHero`, `KeyMetrics`, `DimensionBreakdown`, `DecisionRow`; `useReveal.ts`; `HaloField.tsx`, `SplitText.tsx` (vorher Startpaket messen). | `src/features/dashboard/*`, `src/features/shared/useReveal.ts`, `src/components/signature/*` |
| 18 | S07, R05, P10, T17, C18, P06, V12, V13, W07 | niedrig | Fehlende Prüffälle: PWA-Update-Hinweis, Fehlererfassung, Rollenwechsel, Übungsdetail/Ersatz, Höchstalter-Blatt, Körperzusammensetzung, Sicherungserinnerung, Übergabe, Zusammenfassung. | `tests/*` |
| 19 | M01, C09 | erledigt (R11.0-Lücken) | Doku nachführen: `docs/prd.md` (82 Tests/49 Disziplinen/Schema v26 → laut Code 160/53/48; die zuvor genannten 134/55 trafen nicht zu), `docs/ask-kydon.md` (Wochenbericht gebaut). | `docs/prd.md`, `docs/ask-kydon.md` |
| 20 | X08 | niedrig | Landingpage-Formulierungen an den Stand anpassen (Karte, Strava/Garmin «Export», 128 Bilder) – Texte, keine Preise. | `landing/src/i18n/*.ts` |

## Nicht im Umfang behebbar (Betreiber, Experten, Geräte)

- Impressum-Betreiberangaben, anwaltliche Prüfung der Rechtstexte, Art.-9/MDR-Entscheidung (R01, R02, G01).
- Termin-Pass «Zielwerte des Einstellungstests»: streichen oder neu definieren – widerspricht Beschluss vom 27.10. (Z05).
- Stripe einrichten, `VITE_BILLING`/`VITE_FOUNDER_OFFER` setzen (Z03, Z04, C17).
- Fuel als Hauptreiter, obwohl Pro-Merkmal: mit Bezahlweg sieht der freie Nutzer dort nur eine Schranke (N04).
- Fachliche Prüfung der 37 Methodenregeln, Progressions-/Pace-Regeln, Fuel-Regeln; Bildabnahme 125 Motive (T02–T03, T14, T16, T21, T22, N05).
- Echtgeräte: Kamera-Zähler, Lauf-/Hantelanalyse an echten Videos, Brustgurte, GPS, Push-Zustellung, Bildschirmleser, Glas auf schwachen Android-Geräten (W05, W10–W13, A01, A02, M18, U01, X03, X04).
- Messgerät: Hantel-m/s gegen Linearwegaufnehmer, Sprung gegen Kraftplatte (A02, M25).
- Live-Durchlauf gegen Supabase: Abgleich, Teams, Planzuweisung, Freigaben, Kalender-Abo, KI-Umformulierung (S01–S03, C12, T11, T18, T19, G04, G05, H06) – keine Server-Schreibzugriffe in R11.
- Planung ohne Code: native App, Wearables, Strava-Konto-Anbindung, USDA/BLS, Community (X06, X07, D09, N06, E12).

## Einschränkungen dieser Inventur

- Bewertet wurde aus Quelltext, Routen und Prüffallnamen; Prüffälle wurden nicht erneut ausgeführt (siehe Methode).
- Fachliche Richtigkeit der Inhalte (Referenzen, Regeln, Übungen) ist nicht Gegenstand von R11.0 – siehe R11.2/R11.4.
- Parallel arbeitende Pakete (R11.1 Bilder) verändern `src/data/exerciseImages.ts`; der Stand hier ist `8e883e3` ohne diese Änderungen.
