# Unabhängige Gegenprüfung der Methodenklassen

Stand 23. Dezember 2026. Fachteil A geprüft an 8e611887, Verhalten (Teil B) zuerst an 214cf952. Beides nachgeprüft an 024df0fc (`cloud/s-methoden-klassen`); die Urteile unten gelten für diesen Stand. Am Produktcode wurde nichts geändert.
Das ist eine Gegenprüfung durch eine KI. **Sie ist keine fachliche Freigabe: Die gibt nur ein Mensch.**

## Dritte Prüfung

Stand 23. Dezember 2026, geprüft an 15d838a9 (`cloud/b-methoden-regeln`; der Zweig steht inzwischen auf eda47cf6, der Unterschied ist nur Dokumentation) und am Nachtrag fc1f7cb1 (`cloud/s-beschwerden-loeschen`). Vier eigene Bauten, ein Arbeiter, Projekt `phone`. Am Produktcode wurde nichts geändert.
**Auch das ist keine fachliche Freigabe: Die gibt nur ein Mensch.** Der Abgleich wurde nur gegen einen nachgebauten Server geprüft. Das ist kein Abnahmenachweis für die Synchronisation.

### Urteil je Bau

| Bau (`VITE_TRAINING_PLAN` / `VITE_PLAN_ADVICE`) | Übernahme in die Integration | Vor einer Auslieferung offen |
|---|---|---|
| `off` / `off` | ja | P3, Verfall, N5 |
| `on` / `off` | ja | P3, Verfall, N5, dazu E1 (ungeprüfte Planvorlagen wählbar) und die Testlücke T1 |
| `preview` / `off` (**wie die Auslieferung**) | ja | P3, Verfall, N5, Entscheid zu 17, 20 und 63 |
| `preview` / `preview` (Prüfbau) | ja, nur intern | wird nicht ausgeliefert |

**Übernahme in die Integration: ja, zusammen mit fc1f7cb1.** Ohne diesen Nachtrag nein, weil P1 und P2 dann offen sind. Das Ja gilt nicht für eine Auslieferung.

### Neue Befunde

| Nr. | Schwere | Befund | Stand |
|---|---|---|---|
| P1 | mittel | Gibt der Abgleich einem Athleten eine neue Kennung (`separate` in `sync.ts`), blieb die gemerkte Meldung an der alten. Frage und Sperre verschwanden. | mit fc1f7cb1 behoben |
| P2 | mittel, Datenschutz | «Alle Daten löschen» und «Athlet löschen» liessen die Gesundheitsangabe in `kydon.workout.reports.v1` stehen. | mit fc1f7cb1 behoben |
| P3 | mittel, vor der Auslieferung beheben | Tritt jemand einem Team bei und lässt den eigenen Bestand im eigenen Konto, heissen der eigene Athlet und der erste des Teams beide `athlete-1`. Die gemerkte Meldung **sperrt dann den Plan der fremden Person**. Gespeichert wird dort nichts, und die Frage erscheint dort nicht. Bestand schon vor fc1f7cb1. | offen, `test.fail` in `abnahme-p1p2` |
| P4 | leicht | Ab der 21. Meldung eines Kontos fällt die älteste weg. Zeigt die Frage sie noch, tut ein Tipp auf die Anstrengung nichts, bis die App neu öffnet. Mit 25 künstlich angelegten Meldungen in 8 von 34 Läufen gesehen; verloren ging dabei nichts Weiteres. | offen |
| P5 | leicht, sehr selten | Zwei Athleten mit gleichem `createdAt`, beide im selben Abgleich umbenannt: Der Nachfolger ist nicht eindeutig, die Meldungen bleiben ohne Person liegen. | offen, `test.fail` in `abnahme-p1p2` |
| T1 | Testlücke | In `on` prüft kein Fall aus `langzeit-ui`, ob eine laufende Einheit beim richtigen Athleten bleibt. Mit einem selbst erstellten Plan wäre das auch dort möglich. | offen |

### Nachprüfung von fc1f7cb1

| Punkt | Ergebnis |
|---|---|
| Umbenennen wegen eines alten Grabsteins | bestanden, auch mit laufender Uhr und ruhender Planeinheit; Frage und Sperre bleiben |
| Umbenennen beim Teambeitritt mit mitgenommenem Bestand | bestanden für Meldung und laufende Einheit; dieser Weg hatte bisher keinen Fall |
| Zwei Athleten mit gleichem `createdAt` | einer umbenannt: bestanden; beide umbenannt: P5 |
| Alles löschen, Athlet löschen | bestanden: eigene Meldungen und laufende Einheit weg, Meldungen anderer Konten bleiben |
| Meldungen anderer Konten beim Umbenennen | Sie ziehen mit um. Das passt, solange beide Konten denselben Bestand am Gerät nutzen. |

**Was übrig bleibt, hindert die Übernahme nicht, aber die Auslieferung:**

- **Der Abgleich entfernt einen Athleten.** Seine Meldungen bleiben ohne Anzeige liegen. Sofort löschen wäre falsch: Verlässt jemand ein Team und kommt zurück, soll die Sperre wieder greifen.
- **Unbeantwortete Fragen verfallen nie.** Eine Gesundheitsangabe bleibt so unbegrenzt auf dem Gerät. Nach 14 Tagen sperrt sie nichts mehr. Ein Verfall nach diesem Fenster löst beide Punkte weitgehend; der Betreiber muss ihn entscheiden.

### 1. Frühere Mängel

| Nr. | Stand | Eigene Gegenprobe |
|---|---|---|
| N1 | behoben | Nach drei Stunden bleiben Frage und Sperre: nach «Später», Schliessen, Neuladen, ohne Netz und wenn eine Uhr über der Planeinheit lief. Auch wer den Plan direkt öffnet, während gesichert wird, ist gesperrt (20-mal in `on`, je 3-mal in den anderen Bauten). Die Antwort speichert genau einmal. |
| N2 | behoben | Einheit gelöscht oder Termin erledigt: Meldung bleibt und sperrt auch einen neuen Plan. |
| N3, N4 | behoben | Gruppe 17 in `off`. |
| E2 | behoben | «Schwerpunkt» erscheint ohne Empfehlungsschalter nicht. |
| L10 | behoben | KEINE-MEDIZIN.md sagt jetzt, dass die Spalte «neu» den Wortlaut beim Änderungsschritt zeigt. |
| N5 | unverändert offen | Haken in einer nur angesehenen Einheit: weder gespeichert noch gemerkt, von Hand und nach drei Stunden. Kein Hindernis. |
| E1 | unverändert offen | Betrifft nur `on`. |

«Verwerfen und hier starten» löscht Beschwerden auf ausdrücklichen Wunsch. Der Hinweis darüber nennt sie, sobald sie angekreuzt sind.
Kontobindung: `beschwerdenKonto` besteht in allen Bauten. Eigenes Gegenbeispiel: Konto B legt 25 Meldungen an und beantwortet eine; die Meldung von Konto A bleibt unverändert und erscheint nach der Rückkehr wieder.

### 2. Automatische Empfehlungen

- 28 Adressen (nicht jede führt auf eine eigene Seite), je als Athlet und als Trainer, mit einem Plan voller schwerer Rückmeldungen nach Empfehlungswortlaut durchsucht: in `off`, `on` und `preview/off` **keine Treffer**. Die Suche findet nur Wortlaut, den sie kennt.
- Im Code fand ich keinen weiteren Weg, der ungeprüfte Regeln auf die Person rechnet.
- `netlify.toml` nennt `VITE_PLAN_ADVICE` nicht. Fehlt die Variable, ist es aus. `.env.example` und `scripts/pruefbau.sh` setzen sie auf `preview`: Eine Auslieferung aus einer kopierten `.env` hätte die Empfehlungen an.
- Der Auftrag «Bau wie die Auslieferung» im Security Gate ist noch nie gelaufen.
- Grenzfall für den Betreiber: Die Übungsdatenbank zeigt in der Auslieferung je Sportart Sätze zu Zusatzprogrammen (Handball, Ringen, Laufen). Sie geben Studien wieder und rechnen nichts auf die Person. In EMPFEHLUNGSWEGE.md fehlen sie.

### 3. Methoden 17, 20 und 63

In `off`, `on` und `preview/off` nicht neu wählbar: weder in der Uhr noch über Suche (elf Suchwörter), direkte Adresse (`?format=`, `?preset=`) oder Bibliothek. Laufende und gespeicherte Trainings gehen weiter, dieselben Zeiten lassen sich von Hand einstellen, Klasse und Quelle bleiben erreichbar.

**Einzelbewertung gegen die Quellen** (über PubMed gelesen: Mao und Ouergui im Volltext, beide Thurlow nur als Zusammenfassung). Alle nachgeprüften Zahlen stimmen, keine Aussage geht wesentlich über die Quelle hinaus. Zu ergänzen:

| Nr. | Quelle | Was fehlt oder zu stark ist |
|---|---|---|
| 17 | [Mao 2022](https://doi.org/10.3389/fphys.2022.986920) | Zum Aufwärmen nennt die Studie einmal 5 und einmal rund 10 Minuten; die Bewertung nennt nur 10. Niemand hatte vorher Intervall- oder systematisches Krafttraining gemacht. |
| 20 | [Thurlow 2023](https://doi.org/10.1007/s40279-023-01853-w), [Thurlow 2024](https://doi.org/10.1007/s40279-023-01959-1) | Die Übersicht von 2023 empfiehlt höchstens 20 s Pause ausdrücklich, um die Belastung zu **erhöhen**. Unsere Vorlage liegt genau dort. Das gehört zum Risiko. |
| 63 | [Ouergui 2020](https://doi.org/10.3390/ijerph17124506) | Die Vergleichsgruppe hatte schon vor dem Training niedrigere VO₂max-Werte. Das schwächt den Vergleich und fehlt unter «Grenzen». «Für Erwachsene nicht untersucht» gilt für diese Studie, nicht allgemein. |

Die Empfehlungen (17 und 20 ja, 63 nein) bleiben vertretbar. Entscheiden muss der Betreiber.

### 4. Trainingsfreiheit

- German Volume Training, Cluster, Dropsets, Rest-Pause, EMOM, AMRAP, Kampfsporttimer, eigene Intervalle, eigene Pläne und eigene Gewichte sind in allen vier Bauten nutzbar.
- **Bibliothekspläne in `on`:** Die Sperre ist **nicht neu**; sie bestand schon bei der zweiten Prüfung und folgt der harten Regel 11. Auftrag 08 Nr. 10 verlangt sie nicht, denn ein fester, selbst gewählter Plan ist keine automatische Empfehlung. Für die Auslieferung ist sie ohne Wirkung: Dort stehen 28 Pläne in der Liste; den Knopf zum Übernehmen habe ich an einem geprüft.
- **Was der Nutzer in `on` sieht:** Unter «Fertige Pläne» stehen 12 Vorlagen statt 28 Einträge, ohne Hinweis auf die fehlenden. Die direkte Adresse sagt «Dieses Programm ist in dieser Fassung nicht eingeschaltet». Widersprüchlich ist, dass ungeprüfte Vorlagen dort wählbar bleiben (E1).
- **Schutz unter 18:** erhalten. In beiden `preview`-Bauten öffnet die Satzbühne nicht von selbst. In `off` und `on` öffnet sie; das war schon vorher so.

### 5. Geänderte Prüffälle

| Datei | Einordnung |
|---|---|
| `coachRecommend`, `r12-ablauf-rest`, `methodenDurchfuehrung`, `methodenKlassen`, `methodenElf`, `steigerungSchalter` | berechtigt: folgen dem neuen Schalter |
| `schutz-alter`, `schutz-warnung` | berechtigt: drei Fälle in `on` übersprungen, weil die Programmseite dort gesperrt ist; eine Gegenprobe für Erwachsene kam dazu |
| `schutz-lauf` | neu, ohne Sprung |
| `langzeit-ui` | Sprünge erklärbar, aber acht in `on` sind zu grob (T1) |
| `planTorAblauf` | berechtigt: Der Plan entsteht aus der Lücke «Maxkraft», die Erwartung in `on` nennt jetzt dieselbe |
| `abnahme-methodenklassen` (von mir, von der bauenden Sitzung geändert) | berechtigt: Fehlschläge zu Soll-Fällen, ein Vorschlag strenger geprüft |

### 6. Bestand, Navigation, Offline, Zahlen

Direkte Adressen, gespeicherte Trainings, Offlinebetrieb und Altbestände ab Schema 48 bestehen in allen Bauten.
Die Summen in METHODENSTAND (84), METHODENKLASSEN (50) und ABGLEICH (84) stimmen. **Zu berichtigen:** METHODENSTAND (Zeilen 5 und 24) und ABGLEICH (Nr. 17, 20, 63) sagen, die drei hingen am Vorschauschalter. Tatsächlich ist es `VITE_PLAN_ADVICE`. Damit sind in der Auslieferung 43 der 46 «bedienbaren» Methoden neu wählbar, nicht 46.

### 7. `leistungsbewertungAnsicht` («nl m4»)

Sechs von sechs Wiederholungen grün, bei hoher Last (48 bis 60 s je Lauf). Den roten Lauf konnte ich nicht nachstellen, seine Ursache ist **nicht nachgewiesen**. Kein Hinweis auf einen Fehler in der App. Möglich ist die Prüfung selbst: Sie misst Text und Breite sofort nach dem Klick, ohne zu warten.

### Läufe

| Bau | Themenlauf an 15d838a9 (23 Dateien) | Nachtrag an fc1f7cb1 |
|---|---|---|
| `preview` / `preview` | 339 bestanden, 62 übersprungen | 30 bestanden, 1 rot |
| `preview` / `off` | 332 bestanden, 69 übersprungen | 31 bestanden |
| `on` / `off` | 311 bestanden, 90 übersprungen | 30 bestanden, 1 rot |
| `off` / `off` | 344 bestanden, 57 übersprungen | 31 bestanden |

Beide roten Läufe sind derselbe eigene Fall mit 25 Meldungen und zeigen P4. Danach öffnet der Fall die App vor der Antwort neu und besteht (`on` 20-mal, sonst je 3-mal). «Bestanden» schliesst die mit `test.fail` markierten Fälle P3 und P5 ein.

### In der dritten Prüfung nicht geprüft

Echter Server und echte Konten, echtes iPhone, WebKit, Muttersprachler für die neuen Texte, der volle Themenlauf auf fc1f7cb1 (dort nur die Fälle zu Beschwerden und die eigenen).

### Nachtrag: Zusammenführung mit der Integration

Stand 23. Dezember 2026, geprüft an 379033f8 (b571cf0e plus Integration 20643c6a plus fünf Folgecommits). **Keine fachliche Freigabe.**

**Urteil: an 379033f8 noch nicht, nach Z1 und Z2 ja.** Beide sind Folgen der Zusammenführung, keine Fehler im Verhalten der App. Eine neue Prüfrunde braucht es dafür nicht, wenn die genannten Fälle danach grün sind. Das Ja gilt nicht für eine Auslieferung; P3, Verfall, N5 und die Entscheide bleiben offen.

| Nr. | Befund | Nötig |
|---|---|---|
| Z1 | Der Test `straight_punches_30s` kam von unserer Seite, die neuen Register von der Integration. In `auswertungsarten.json` fehlt sein Eintrag unter `orientierung_bedarf`; `AUSWERTUNGSARTEN.md` und `TESTSTATUS.md` zählen 161 statt 162 Tests. In `TESTSTATUS.md` ging die Zeile beim Auflösen des Konflikts verloren (20949300). Der Prüffall `bewertungsarten.spec.ts:345` ist deshalb in `preview`/`off` und `on` rot; er hängt nicht vom Bau ab. | Eintrag ergänzen, dann `npm run status:referenzen -- --stand` und `npm run status:auswertungen -- --stand` |
| Z2 | `zielausblick.spec.ts:105` ist im Bau `off` rot: Er erwartet den Abschnitt «Selbst trainieren», den die Karte dort absichtlich weglässt. Der Fall kommt so aus der Integration. | Erwartung an den Bau binden |
| Z3 | Der eigene Fall «Laufende Uhr mit jedem Format» war in `on` einmal rot: Nach «zurück» blieb der Hauptbereich 5 s leer. Danach viermal ganz grün, dazu 60 von 60 gezielten Wiederholungen grün (höchstens 0,8 s). **Ursache nicht nachgewiesen.** Die Uhr wurde in der Zusammenführung nicht geändert. | beobachten, falls er im Volllauf wiederkommt |

**Verluste beim Einmischen:** Der Merge 20949300 weicht nur in neun Dateien von der maschinellen Zusammenführung ab: `TESTSTATUS.md` (Z1) und acht Sprachdateien. Dort sind in allen acht Sprachen alle Schlüssel und Wortlaute beider Seiten da (Vergleich je Schlüssel gegen die gemeinsame Basis). `lever.unrated` kommt von der Integration, `lever.tooFew` behält unseren neutralen Wortlaut; das ist richtig, der andere sagte, «wo die Zeit hingehört». Bei den Merges innerhalb der Integration habe ich die Handauflösungen der letzten Stufen angesehen, im Code kein Verlust.

**`planEnabled`:** Unsere Seite hatte die Funktion als unbenutzt entfernt, die Integration brauchte sie neu; ein Konflikt entstand dabei nicht, nur ein Typfehler. Einziger Nutzer ist die Karte «Wie es weitergeht» (`OutlookPanel.tsx`). Sie liest den Plan-Schalter und nicht `adviceMode`. Das umgeht den Empfehlungsschalter nicht: Die Karte nennt nur, welche Fähigkeit der Test misst, mit Verweis auf die Suche. Gegenprobe Kniebeuge 40 kg und 200 kg: gleicher Text, gleiche Verweise, keine Dosis, dazu der Satz «Keine Trainingsempfehlung». Die Suche zeigt danach ungeprüfte Einheiten mit Hinweis. Eine selbst gestartete Einheit nennt die Vorgabe ihrer Vorlage (z. B. 75 % 1RM), aber keine daraus berechneten Kilogramm.

**Weitere neue Stellen der Integration:** Ziel, Entwicklung, Messfehler, «ohne Einstufung» und Fragen an KYDON geben Auskunft über Messungen, keine Belastung. Alle früheren Abfragen von `adviceMode` sind noch da. Der eigene Durchgang über alle Seiten nach Empfehlungswortlaut ist in `preview`/`off` grün.

**Folgecommits:**

- Hinweis auf fehlende Programme (26594c29): in `on` in acht Sprachen bei 320 px ohne Überlauf, in `preview`/`off` nicht da.
- `netlify.toml` und `.env.example` (379033f8): `VITE_PLAN_ADVICE` steht auf `off`, der Prüffall verlangt genau das. Eine Einstellung in der Oberfläche von Netlify sieht er nicht.
- `langzeit-ui` in `on` (5f9ca172): Die Fälle zur Athletenbindung laufen jetzt mit einem eigenen Plan und sind grün. **T1 ist erledigt.**
- `leistungsbewertungAnsicht`: Nach dem Klick wartet der Fall auf den gewählten Zustand, das ist kein Pflaster. Die Frist für die Überschrift stieg zusätzlich auf 15 s; das ist nur mehr Zeit. Die Ursache des früheren roten Laufs bleibt offen.
- METHODENSTAND, ABGLEICH und EINZELBEWERTUNG: Die verlangten Berichtigungen stehen drin. Die Werte zu Nr. 63 stimmen mit der Quelle überein (PubMed, [10.3390/ijerph17124506](https://doi.org/10.3390/ijerph17124506)).

**Läufe:** neun Dateien in `preview`/`off`: 161 bestanden, 34 übersprungen, 1 rot (Z1). In `on`: 151 bestanden, 43 übersprungen, 2 rot (Z1, Z3). Zwei Dateien in `off`: 19 bestanden, 11 übersprungen, 1 rot (Z2). Je zwei der bestandenen Fälle in den ersten beiden Läufen sind eigene Sonden und nicht im Repository. `preview`/`preview` und den Volllauf fährt die Sitzung selbst.

## Zweite Prüfung

Stand 23. Dezember 2026, geprüft an 9722019a (`cloud/s-methoden-klassen`), mit eigenen Bauten `off`, `on` und `preview`. Am Produktcode wurde nichts geändert. Die Abschnitte weiter unten beschreiben die erste Prüfung an 024df0fc.
**Auch das ist keine fachliche Freigabe: Die gibt nur ein Mensch.** Alle Einträge stehen weiter auf «ungeprüft».

### Urteil je Bau

| Bau | Urteil | Was fehlt |
|---|---|---|
| `off` | **nicht freigabereif** | N1 und N2: Gemeldete Beschwerden gehen verloren, danach ist eine Steigerung wieder erlaubt. |
| `on` | **nicht freigabereif** | N1 und N2. Dazu ein Entscheid des Betreibers zu den ungeprüften Planvorlagen (E1). |
| `preview` | **nicht freigabereif, als interne Vorschau brauchbar** | N1 wiegt hier am schwersten: Die App schlägt danach selbst «+10 %» vor. |

Sonst hat kein Lauf ein Hindernis gezeigt. Für jede Veröffentlichung fehlen zusätzlich die Punkte unter «Nicht geprüft».

### Neue Mängel

| Nr. | Schwere | Bau | Befund | Beleg |
|---|---|---|---|---|
| N1 | mittel, **Hindernis** | alle | Nach drei Stunden ohne Eingabe sichert die App die Einheit ohne angekreuzte Beschwerden, ohne Rückmeldung und ohne schon gewählte Anstrengung. Die Meldung sagt nichts davon. Danach nimmt der eigene Plan «+10 %» an, statt zu sperren. In der Vorschau schlägt die App die Steigerung selbst vor. Gegenprobe: Dieselbe Angabe als Erledigung gespeichert sperrt. | `src/features/workout/useForgottenWorkout.ts:26` (Aufruf ohne `book`); Gruppe 18 |
| N2 | mittel, **Hindernis** | alle, am Bildschirm in off geprüft | «Sätze sichern und beenden» verliert Beschwerden, wenn die Planeinheit gelöscht oder ihr Termin schon erledigt ist. Der Text daneben verspricht das Gegenteil («Damit sie nicht verloren gehen»). Die Sätze sind gesichert. | `src/features/workout/bookUnit.ts:25`, `:28`; Gruppe 17 |
| N3 | leicht | off | Bei Beschwerden stehen auf dem Hinweis zwei Sätze, die sich widersprechen: «bleibt im Plan offen» und «gilt im Plan als erledigt». | `SessionPlayerScreen.tsx:123`, `SaveUnitButton.tsx` |
| N4 | leicht | alle, in off geprüft | Eine Einheit mit Beschwerden, aber ohne abgehakten Satz hat im Konflikt nur «Weiter» und «Verwerfen». «Verwerfen» löscht auch die Beschwerden. | `WorkoutConflict.tsx:23` |
| N5 | leicht, kein Hindernis | alle, in off geprüft | Beschwerden einer anderen, zuvor angesehenen Einheit (`data.units`) werden nicht gespeichert. | Gruppe 17 |

**Einstufung der zwei bekannten Lücken**

- **Automatisches Sichern: ja, ein Hindernis.** Der Athlet hat Beschwerden angekreuzt, und die zugesagte Sperre greift trotzdem nicht. Die Lücke bestand schon in der ersten Prüfung (024df0fc) und wurde dort nicht gemeldet. Kleinste Lösung: Beschwerden und Rückmeldung auch hier mitnehmen; fehlt die Anstrengung, die Beschwerden trotzdem festhalten und in der Meldung nennen.
- **Andere Einheit (`data.units`): kein Hindernis.** Wechseln geht nur, solange kein Satz abgehakt ist. Verloren geht ein nie abgeschicktes Formular, auch beim normalen Abschluss. Eine Steigerung bleibt danach möglich, aber wie bei jedem nicht abgeschickten Formular. Ein Hinweis beim Wechsel genügt.

### 1. Frühere Mängel

| Nr. | Stand | Eigene Gegenprobe |
|---|---|---|
| M1 | behoben | Gruppe 12 und 17; Kette Vorschau → off → Vorschau ergibt genau einen Eintrag. Reste: N2 bis N4. |
| M2 | behoben | Neue Last im ersten Satz füllt in off und on nichts mehr nach, auch mit Bestand aus der Vorschau. |
| M3 | behoben | Fünfzehn Einträge sind gekennzeichnet, siehe Punkt 3. |
| M5 | behoben | Nach schweren Rückmeldungen schlägt nur noch die Vorschau etwas vor. |
| L1 | behoben | Der Text sagt jetzt, dass der Betreiber die Vorlagen zurückhält. |
| L2 | behoben | «Auf Zeit» ist konfigurierbar, wie EMOM und AMRAP. |
| L3 | behoben | Das Dokument sagt, dass «untersucht» die Form meint, nicht unsere Zahlen. |
| L4 | behoben | Das Kriterium nennt eigene Zusammenstellungen. |
| L5 | behoben | Alle acht genannten Stellen sind neutral. «Stärkt» steht noch in EX_STR_BAR_006 und EX_STR_BAR_010; das war nicht gemeldet. |
| L6 | behoben | Beide Adressen sagen «nicht eingeschaltet». |
| L7 | behoben | Der Knopf nennt Methode und Klasse. |
| L8 | behoben | Der Satz duzt. |
| L9 | behoben | Nr. 13 und Nr. 36 sind Messverfahren ohne Klasse. |
| L10 | **offen** | Die drei genannten Übungen weichen weiter ab. In einem Textvergleich steht bei 47 von 99 Zeilen der Anfang der Spalte «neu» nicht wörtlich im heutigen Text. Ein Teil davon sind nur gekürzte Zitate. Eine Zeile zum Stand der Spalte genügt. |

### 2. «Sätze sichern und beenden»

| Fall | Ergebnis |
|---|---|
| Acht Kombinationen aus Schmerz, Rückmeldung und Anstrengung, je doppelt getippt | bestanden: ein Eintrag, nichts erfunden |
| Neuladen mitten in der Frage nach der Anstrengung | bestanden |
| Offline, mit Beschwerden | bestanden |
| Trainer mit anderem gewählten Athleten | bestanden: alles landet bei der Person der Einheit |
| Planeinheit gelöscht, Termin schon erledigt | Sätze bestanden, Beschwerden verloren (N2) |
| Gewechselte Einheit im selben Zwischenstand | nur die laufende wird gesichert (N5) |
| Uhr aus der Einheit | bestanden: Das Sichern wird nicht angeboten, solange die Uhr läuft; danach sind Uhr, Sätze und Beschwerden gespeichert |
| Lauf aus der Einheit | nur im Code gelesen, derselbe Weg wie die Uhr |
| Regel 8 | nicht verletzt: Der Knopf fragt keine Berechtigung ab (im Code gelesen). Die Bauten laufen ohne Bezahlung, eine echte Abosperre war nicht prüfbar. |

### 3. Fünfzehn eingebaute Methoden

Urteil: **bestanden in allen drei Bauten**, soweit der Bau die Stelle zeigt. Klasse, Herkunft und Quellenlink stehen wie im Dokument.

- Nr. 2 und die Aufwärmfolge gibt es nur in der Vorschau, Planvorlagen nicht in off.
- Alle 15 DOI-Adressen leiten zum Verlag weiter, PubMed antwortet. Die Verlagsseiten selbst wurden nicht geöffnet.
- [Kozin 2021](https://pubmed.ncbi.nlm.nih.gov/34846050/) (Nr. 71), in PubMed als Abstract erneut gelesen: ein Mischprogramm bei 84 Kletternden. Die App nennt es richtig nur als Hintergrund. Einen DOI führt PubMed dazu nicht.
- [Harøy 2019](https://doi.org/10.1136/bjsports-2017-098937) und [Polglass 2019](https://doi.org/10.1136/bmjsem-2019-000570) (Nr. 80) stehen in PubMed; inhaltlich gelesen in der ersten Prüfung.
- Kein Kurztext nennt Verletzungen. Nr. 80 und Nr. 36 sind in allen acht Sprachen sinngleich, die übrigen in Stichproben.

### 4. `/plan/neu` mit Kraft und Ausdauer

- **Mit geänderten Vergleichswerten bestanden.** Nachgebaut: HYROX, 62 Jahre, je zwei schwache Messungen. In der Vorschau entstehen eine Einheit VO₂max und zwei Einheiten Maximalkraft, darunter die Hinweise zu Nr. 31 und Nr. 34 mit Klasse und Quelle. In on entsteht keine Einheit, in off ist der Bildschirm gesperrt.
- **Mit dem ausgelieferten Bestand ist der Hinweis nicht erreichbar.** Keine der 589 Referenzen ergibt eine Einordnung als Perzentil: 509 dienen nur der Orientierung, 80 sind Mittelwerte. Ohne Perzentil gibt es keine offene Lücke und keine Einheit, auch nicht in der Vorschau. Für den Fall mussten vier Stellen im geladenen Bau verändert werden.
- «Bedienbar» bleibt für Nr. 31 und 34 richtig: Eigener Plan, Kalender und Vorlagen zeigen den Hinweis.

### 5. Automatische Belastungsempfehlungen ausserhalb der Vorschau

Gesucht in Fachlogik, Bildschirmen und allen deutschen Texten. **Heute erscheint keine**, die auf ungeprüften Regeln beruht. Zwei Stellen braucht der Betreiber zu entscheiden:

- **E1, Planvorlagen in `on`:** Ungeprüfte Vorlagen sind wählbar. Sie geben Wochenstruktur und Tage vor, die Dosis bleibt offen. Der Kommentar im Code sagt, sie erschienen nur hinter dem Vorschauschalter (`PlanTemplatesScreen.tsx:30`); das stimmt nicht.
- **E2, «Schwerpunkt» in Analyse und Bericht:** Er nennt zur schwächsten Achse etwa «Schwere Grundübungen · Technik · Progressive Belastungssteigerung» und hängt an keinem Schalter (`src/domain/emphasis.ts`, `src/domain/insights.ts:285`). Heute erscheint er nicht, weil er drei Achsen mit Perzentil braucht. Mit der ersten Referenz, die eine Stufe tragen darf, kann er in jedem Bau auftauchen. Vorschlag: hinter den Vorschauschalter, oder «Progressive Belastungssteigerung» streichen.

| Stelle | Einordnung |
|---|---|
| Hinweis zur Laststeigerung, Vorschlag aus Rückmeldungen, berechneter Plan, Zielpace, Trainervorschlag, Aufwärmfolge, Last der Reduktionssätze, Bibliotheksprogramme | Auftrag 07, nur in der Vorschau |
| Planvorlagen, Schwerpunkt | Auftrag 07, Entscheid offen (E1, E2) |
| Eigener Wunsch ±10 bis ±30 % | vom Athleten ausgelöst. In on rechnet er bei Bibliotheksplänen mit Grenzen aus ungeprüften Regeln. |
| Bereitschaft, Belastungsverlauf, Hinweise auf Sprünge, Laufbefunde | Diagnostik: beschreibt, was war, als KYDON-Regel gekennzeichnet |
| Fuel | Verpflegung, keine Trainingslast |
| Kalender, Erinnerungen, Startkarte | nur Planinhalt und letzte Werte |

### 6. METHODENSTAND und Summen

- METHODENSTAND.md: 46 bedienbar, 16 teilweise, dazu 10, 8 und 4, zusammen 84. Stimmt.
- METHODENKLASSEN.md: 20 untersucht, 15 Praxis, 12 konfigurierbar, 3 experimentell, zusammen 50. Stimmt.
- ABGLEICH-METHODEN.md: 10 vorhanden, 44 teilweise, 30 fehlten. Stimmt.
- Nr. 13, 71, 82 und 83 sind in allen drei Bauten bis zum gespeicherten Eintrag bedient, bei 82 beide Beine. Nr. 71, 82 und 83 stehen auch nach dem Neuladen im Verlauf. Nr. 13 läuft über den Test 505 je Bein bis zum Seitenvergleich. «Bedienbar» stimmt.

### 7. Altbestände, Navigation, Offline

Bestanden in allen drei Bauten: Schemastand 48 bis 51, alte laufende Uhr, direkte Adressen, alle Uhrwahlen und Satzformen aus der Vorschau fortgesetzt, gespeicherte Pläne, Uhr und freies Training ohne Netz.

### Läufe

Dreizehn Prüfdateien, ein Arbeiter, Projekt `phone`:

| Bau | bestanden | übersprungen | unerwartet |
|---|---|---|---|
| preview | 177 | 52 | 0 |
| off | 212 | 17 | 0 |
| on | 172 | 57 | 0 |

«Bestanden» schliesst erwartete Fehlschläge ein, die N1 bis N4 belegen (`test.fail`): off sieben, on drei, preview vier. Sind die Mängel behoben, melden sich diese Fälle, und die Markierung muss weg. Übersprungen ist, was nur zu einem anderen Bau gehört.

### In der zweiten Prüfung nicht geprüft

- Echtes Konto, Abgleich mit dem Server, echte Geräte, iOS, echter Screenreader.
- Trainerzuweisung über den Server mit einer über den Knopf gesicherten Einheit.
- Weitere Übungstexte der Vereinigung und muttersprachliche Prüfung.
- Die übrigen Prüffälle des Projekts; es liefen nur die dreizehn Dateien zum Thema.

## Erste Prüfung: Gesamturteil je Bau

| Bau | Urteil | Grund |
|---|---|---|
| `off` | **Mangel mittel** (M1, M2) | Eigener Plan, Uhr, Satzformen und Offlinebetrieb laufen. Eine begonnene Einheit eines gesperrten Plans hat keinen Weg zum Sichern. |
| `on` | **Mangel mittel** (M2, M5) | Uhr und Satzformen laufen. Die App schlägt nach schweren Rückmeldungen von sich aus Entlastung vor. |
| `preview` | **Mangel leicht** | Alle Verhaltensfälle bestanden. Es bleiben leichte Text- und Kriterienmängel. |

Schwere Mängel: keine gefunden. M1 muss behoben sein, bevor eine ausgelieferte Seite von `preview` auf `off` wechselt.

## Mängel

| Nr. | Schwere | Bau | Befund | Beleg |
|---|---|---|---|---|
| M1 | mittel | off | Eine in on oder preview begonnene Einheit eines gesperrten Plans führt mit «Zurück» nur auf den Hinweis. Dort lässt sie sich weder fortsetzen noch sichern noch beenden. | `SessionPlayerScreen.tsx` (`lockedStored`), `PlanLockedNotice.tsx`; Fall «aus der begonnenen Einheit führt ein Weg zum Beenden» (erwarteter Fehlschlag) |
| M2 | mittel | off, on | Reduktionssätze, die in der Vorschau begonnen wurden, rechnen weiter: Neue Last 100 kg im ersten Satz setzt den zweiten auf 80 kg. | `src/domain/setFormats.ts:143`–`144` (gespeichertes `share`); Fall «Reduktionssätze aus der Vorschau» (erwarteter Fehlschlag) |
| M3 | bekannt, zählt nicht | alle | Kommt laut Koordination mit einem eigenen Zweig: Elf eingebaute Methoden haben in der App keine Klasse, kein Kriterium und keine Herkunft: Nr. 2, 9, 31, 34, 35, 36, 37, 41, 43, 46, 75. Verlangt ist die Kennzeichnung unabhängig vom Schalter. | `MethodClassInfo` steht nur in `ClockFormats.tsx:51`, `ClockScreen.tsx:380`, `SetFormatPicker.tsx:45`, `PairMethodNotes.tsx:14`; METHODENSTAND.md sagt es selbst |
| M4 | behoben mit 024df0fc | – | Die App nennt an der Übung keine Risikozahl mehr. Vorher stand dort «rund 51 %» ohne den Widerspruch: Impellizzeri 2021 nennt die Belege nicht schlüssig (Risikoverhältnis 0,59; 95-%-Bereich 0,27–1,29). METHODENKLASSEN.md führt ihn auf. | `src/data/library/exerciseTexts/BW.json`, `EX_BW_042` |
| M5 | mittel | on | Nach zwei schweren Rückmeldungen schlägt die App im eigenen Plan von sich aus Entlastung vor. Die Schwellen sind eine ungeprüfte eigene Regel. Der Code beruft sich auf Auftrag 07, Abschnitt 2; dort steht keine Ausnahme fürs Entlasten. **Der Betreiber muss entscheiden.** | `src/domain/planMode.ts:19`–`24`, `src/domain/adaptation.ts` (`reviewFeedback`); Fall «Rückmeldung zu schwer» |
| L1 | leicht | alle | «Experimentell» ist kein Sachkriterium, sondern die Betreiberliste 17, 20, 63. Der Text träfe auch auf alle «untersuchten» Einträge zu. | `method.criterion.experimental` |
| L2 | leicht | alle | EMOM und AMRAP sind «konfigurierbar», «Auf Zeit» ist «untersucht», trotz gleicher Quellen (Smith 2025, Barba-Ruíz 2024). | `src/data/clockFormats.ts:54`, `:82`, `:83` |
| L3 | leicht | Doku | Nr. 9, 31, 34, 37 gelten als «untersucht», obwohl laut Regel zählt, was die App anbietet, und das sind eigene Vorgaben. | `METHODENKLASSEN.md` |
| L4 | leicht | alle | «Praxis» sammelt auch eigene Zusammenstellungen ohne belegte Praxis (`max_60_60`, `run_station`, `ladder`, `box_bursts`, `grappling`). Der Name verspricht mehr. | `src/data/clockFormats.ts` |
| L5 | leicht | alle | Wirk- und Schutzaussagen ohne Quelle in Übungstexten, siehe unten. | `src/data/library/exerciseTexts/` |
| L6 | leicht | off | `/plan/zuweisen` zeigt nur «Trainingsplan (Vorschau) / Plan zuweisen», ohne zu sagen, dass es gesperrt ist. `/plan/programme/<id>` sagt «gibt es in der Bibliothek nicht». | `AssignScreen.tsx:78`, `ProgramDetailScreen.tsx:57` |
| L7 | leicht | alle | Der Knopf zur Klasse heisst nur wie die Klasse. Mit Screenreader fehlt der Bezug zur Methode. | `MethodClassInfo.tsx` |
| L9 | leicht | Doku | Nr. 13 trägt die Klasse «untersucht», ist aber ein Messverfahren und keine Trainingsform. Die fünf Klassen passen darauf nicht. | `METHODENKLASSEN-NACHTRAG.md` |
| L10 | leicht | Doku | Die Spalte «neu» in KEINE-MEDIZIN.md gibt nach der Vereinigung bei mehreren Übungen nicht mehr den heutigen Text wieder. | EX_COND_119, EX_COND_128, EX_CORE_111 |
| L8 | leicht | alle | Französisch: Der Hinweis zur Satzgrenze siezt, die App duzt sonst meist. | `src/i18n/fr.extra.json:4536` |

## Teil A: Fachliches

### 1. Kriterien und Blindeinordnung

Urteil: **Mangel leicht** (L1–L4). Die Kriterien sind lesbar und meist nachvollziehbar, aber nicht gleich streng. Das App-Kriterium für «belegt» lässt ausserdem den Vergleich mit einer Gruppe ohne die Methode und die Widerspruchsfreiheit weg. «Untersucht» neben «unser Startwert» («Auf Zeit») ist für Laien schwer zu deuten.

Einschränkung: Beim ersten Lesen waren die Zuordnungen von 17, 18, 19, 20, 21, 22, 27 und 29 schon sichtbar. Blind blieben die folgenden 16.

| Eintrag | Blind | Zuordnung |
|---|---|---|
| Boxen, MMA, Grappling | Praxis | Praxis |
| Tabata, German Volume Training, Cluster, Dropsets, Rest-Pause, Nr. 43 | untersucht | untersucht |
| Intervalle | konfigurierbar | konfigurierbar |
| **EMOM, AMRAP** | untersucht | **konfigurierbar** |
| **Nr. 9, 31, 34** | Praxis | **untersucht** |
| Nr. 75 | zwischen Praxis und untersucht | Praxis |

Fünf von 16 weichen ab.

### 2. Quellen

Urteil: **bestanden.** Die Tabelle gibt den Stand 8e611887 wieder; bei Nr. 43 und Copenhagen nennt die App seit 024df0fc keine Zahl mehr. Selbst gelesen über PubMed; Abstract, wo nicht «Volltext» steht. Zahlen, Gruppe und Aussage im App-Text stimmen, sofern nichts anderes steht.

| Eintrag | Quelle | Ergebnis |
|---|---|---|
| 17 | [Mao 2022](https://doi.org/10.3389/fphys.2022.986920) | stimmt |
| 19 | [Hazell 2010](https://doi.org/10.1007/s00421-010-1474-y) | stimmt |
| 20 | [Thurlow 2023](https://doi.org/10.1007/s40279-023-01853-w) | stimmt |
| 21 | [Helgerud 2007](https://doi.org/10.1249/mss.0b013e3180304570) | Zeiten stimmen; die Intensität der Studie nennt die App nicht |
| 22 | [Rønnestad 2020](https://doi.org/10.1111/sms.13627) | stimmt |
| 23 | [Tabata 1996](https://doi.org/10.1097/00005768-199610000-00018), [1997](https://doi.org/10.1097/00005768-199703000-00015) | stimmt |
| 63 | [Ouergui 2020](https://doi.org/10.3390/ijerph17124506), Volltext | stimmt; dass es Jugendliche waren, fehlt |
| 1 | [Amirthalingam 2017](https://doi.org/10.1519/JSC.0000000000001747), [Hackett 2018](https://doi.org/10.3390/sports6010007) (Volltext) | stimmt |
| 3 | [Davies 2021](https://doi.org/10.1007/s40279-020-01408-3) | stimmt |
| 4, 5, 6 | [Sødal 2023](https://doi.org/10.1186/s40798-023-00620-5), [Tsartsapakis 2026](https://doi.org/10.3390/jfmk11010080), [Cardozo 2023](https://doi.org/10.1016/j.jbmt.2023.04.070) | stimmt |
| 7, 11 | [Zhang 2025](https://doi.org/10.1007/s40279-025-02176-8), [Thapa 2024](https://doi.org/10.1186/s40798-024-00771-z) | stimmt |
| 25–27 | [Smith 2025](https://doi.org/10.3389/fphys.2024.1511961), [Barba-Ruíz 2024](https://doi.org/10.3389/fphys.2024.1358191) | nur akute Messungen, siehe L2 |
| 57 | [Kamandulis 2018](https://doi.org/10.1519/JSC.0000000000002056) | richtig nur als Hintergrund genannt |
| 43 | [van Dyk 2019](https://doi.org/10.1136/bjsports-2018-100045), [Al Attar 2017](https://doi.org/10.1007/s40279-016-0638-2), [Impellizzeri 2021](https://doi.org/10.1016/j.jclinepi.2021.09.007) | Zahl stimmte, der Widerspruch fehlte (M4, behoben) |
| 75 | [Konrad 2024](https://doi.org/10.1016/j.jshs.2023.06.002) | stimmt |
| Copenhagen | [Harøy 2019](https://doi.org/10.1136/bjsports-2017-098937) | stimmt |
| Liegestütz | [Kotarsky 2018](https://doi.org/10.1519/JSC.0000000000002345), [Calatayud 2015](https://doi.org/10.1519/JSC.0000000000000589) | stimmt |

### 3. Wirk-, Schutz- und Überlegenheitsaussagen

Urteil: **Mangel leicht** (L5). «Sicherste», «einzige Übung» und Ähnliches kommt nicht mehr vor. EX_BW_034 (Hauptaussage) und der Hinweis an EX_COND_128 sind in Ordnung. Ohne Quelle stehen noch:

- Schutz: EX_SPD_087 und EX_SPD_090 nennen in den Technikfehlern ein «Verletzungsrisiko». KEINE-MEDIZIN.md lässt Warnungen dort zu; eine Quelle fehlt.
- Wirkung: EX_BW_038 («stärkt … Gegenprogramm zur Sitz- und Druckdominanz»), EX_CORE_109 («trainiert … isoliert»), EX_COND_122 (Boxer und MMA), EX_KB_083, EX_CORE_114, EX_STR_ACC_033.

Mit dem neuen Stand entfallen: «Achillessehnen-Schonung» (EX_PLYO_052), «rückenschonender» (EX_MOB_103) und die Risikozahlen bei Nordic Curl und Copenhagen.

### 4. Befunde aus PRUEFUNG-METHODEN-2.md

| Befund | Stand | Beleg |
|---|---|---|
| Kennzeichnung 17, 20, 63 | erledigt | nur Vorschau, `clockFormats.ts:46`, `:53`, `:68` |
| Kennzeichnung 23, 25, 26, 27, 28, 57, 58, 67 | erledigt | Klasse und Herkunft in `clockFormats.ts`; 58 nennt U17 |
| Kennzeichnung 31, 34 | teilweise | «Vorgabe der App» steht da, die Klasse fehlt (M3) |
| Kennzeichnung 9, 41 | teilweise | nur Dosishinweis, keine Klasse (M3); «sicherste» und «einzige» gestrichen |
| Methoden 19, 21, 22 ändern | erledigt | `clockFormats.ts:48`–`52` |
| Methode 43 ändern | erledigt | Die App nennt keine Risikozahl mehr (`tests/regel11Schalter.spec.ts`) |
| Methode 75 ändern | erledigt | Aussage zu 30 s fehlt; «Knie zur Wand» nennt die Dauer jetzt «nicht belegt» |
| Sieben alte Voreinstellungen | erledigt | `clockFormats.ts:79`–`93` |
| Startwerte gegen Studienvorgaben | erledigt für Uhr und Satzformen | Feld `origin`, Zeile «Herkunft» |
| Stille Kürzung | erledigt | `setFormats.ts:101`–`103`; Fälle zur Satzgrenze |
| Handball-Link, Kommentar `rst_30m` | erledigt | `mobility.ts:38`, `trainingRules.ts:95` |
| Übersetzungen | erledigt | da, nb, sv (Pallof), fr («For time», «rounds»), Medizinballwurf |
| METHODENSTAND.md, ABGLEICH-METHODEN.md | erledigt | mit 214cf952 nachgeführt |

## Teil B: Verhalten in allen drei Bauten

Eigene Fälle: `tests/abnahme-methodenklassen.spec.ts`, ein Arbeiter, Projekt `phone`.

| Punkt | off | on | preview |
|---|---|---|---|
| 1 Wählbarkeit, 17, 20 und 63 von Hand | bestanden | bestanden | bestanden |
| 2 Klasse, Quelle, Tastatur, 320 px, hell und dunkel | bestanden für Uhr und Satzformen (M3 bekannt) | wie off | wie off |
| 3 Direkte Navigation | bestanden | bestanden | bestanden |
| 4 Gespeichertes, alle 27 Uhrwahlen und 7 Satzformen aus der Vorschau fortgesetzt | bestanden | bestanden | bestanden |
| 5 Offline mit Dienstarbeiter | bestanden | bestanden | bestanden |
| 6 Altbestände, Schemastand 48–51, alte laufende Uhr | bestanden | bestanden | bestanden |
| 7 Reduktionssätze | M2 | M2 | entfällt |
| 7 Rückmeldungen | bestanden | M5 | entfällt |
| 7 Progressionsregeln, berechneter Plan, Schlagzählung | bestanden | bestanden | entfällt |
| 8 Satzgrenze | bestanden | bestanden | bestanden |
| 9 Acht Sprachen | bestanden, L8 | bestanden, L8 | bestanden, L8 |
| 10 Eigener Plan, Kalender, Tagesansicht; Übriges gesperrt | bestanden, L6 | entfällt | entfällt |
| 11 Gespeicherte Pläne | bestanden | bestanden | bestanden |
| 12 Begonnene Einheit eines gesperrten Plans | M1 | entfällt | entfällt |
| 13 Suche, Heute, Erinnerung, Plandatei | bestanden | entfällt | entfällt |
| 16 Suche und `?format=` für alle Uhrformate | bestanden | bestanden | bestanden |

Ausserhalb der Vorschau fehlen die drei verborgenen Vorlagen in der Suche. Ihre Adresse öffnet den neutralen Zeitgeber «Runden», ohne Namen und Werte der Vorlage. Unsinnige Werte stören nichts, und eine laufende Uhr bleibt, was sie ist.
Dazu liefen die vorhandenen Prüffälle zu Klassen, Regel 11, eigenen Plänen, Suche, Übungstexten und Medizinaussagen: in allen drei Bauten ohne Fehler (off 84, on 70, preview 71 bestanden).
M1 und M2 stehen in der eigenen Prüfdatei als erwartete Fehlschläge (`test.fail`). Sind sie behoben, meldet der Lauf das, und die Markierung muss weg.

### Zu Punkt 14: neue Methoden

Urteil: **bestanden, L9.** Nicht blind: Beim Öffnen des Nachtrags war die Klassenspalte sofort zu sehen.

| Nr. | Nach den Kriterien | Zuordnung | Bemerkung |
|---|---|---|---|
| 13 | passt in keine Klasse | untersucht | Messverfahren (L9). [Bishop 2022](https://doi.org/10.1519/JSC.0000000000003567), Abstract: Welches Bein beim 505 schwächer ist, stimmte zwischen zwei Terminen kaum überein (Kappa 0,18). Der Vergleich nur gegen die eigene Schwankung ist darum richtig. |
| 71 | Praxis | Praxis | [Kozin 2021](https://pubmed.ncbi.nlm.nih.gov/34846050/), Abstract: Mischprogramm bei 84 Kletternden, kein Ringstütz. Die App behauptet nichts daraus. |
| 80 | untersucht | untersucht | [Polglass 2019](https://doi.org/10.1136/bmjsem-2019-000570), Abstract: 25 Fussballprofis, acht Wochen, ohne Vergleichsgruppe. Die Hebelstufen sind eigene, die Reihenfolge stimmt. |
| 82, 83 | Praxis | Praxis | ohne Quelle für die Praxis, siehe L4. Der Text sagt, dass eine Wirkung nicht belegt ist. |

### Zu Punkt 15: vereinte Übungstexte

Urteil: **bestanden, L5 und L10.** Die 64 Felder sind über beide Elternstände nachgezählt. Gelesen wurde jedes sechste, elf Felder: EX_BW_038, EX_COND_119, EX_COND_128, EX_CORE_111, EX_KB_085, EX_MOB_102, EX_OLY_077, EX_PLYO_058, EX_SPD_088, EX_STR_ACC_021, EX_STR_BAR_004. Englisch immer, zwei Felder in allen Sprachen, sonst eine weitere.

Keine medizinische Aussage, keine Abweichung im Sinn. Überall gilt die vorsichtigere Fassung, ausser bei EX_BW_038 («stärkt» statt «trainiert»).

### Zu Punkt 12

- **«Bereits gespeicherte Trainings bleiben vollständig erhalten»:** dem Wortlaut nach nicht verletzt. Plan und abgeschlossene Einheiten bleiben unverändert.
- **Regel 8 (nie mitten am Testtag sperren):** Sie steht bei den Grenzen des Abos und meint Messungen, ist also nicht direkt verletzt. Ihrem Sinn nach schon: Wer mitten im Training den neuen Bau bekommt, wird ausgesperrt.
- **Verlust von Sätzen:** Zurück, Neuladen und Warten verlieren nichts. Nach drei Stunden ohne Aktivität stehen die Sätze im Trainingslog, ohne Anstrengung, und die geplante Einheit bleibt offen. Wer vorher etwas anderes starten will, hat nur «Verwerfen und hier starten». Das löscht die Sätze endgültig. Der Knopf heisst so, bietet aber kein Sichern an.
- **Kleinste Lösung:** Auf dem Hinweis einen Knopf «Sätze sichern und beenden», der denselben Weg nutzt wie die vergessene Einheit (`saveForgotten.ts`).

## Nicht geprüft

- Echtes Konto, Abgleich mit dem Server, echte Geräte, iOS, Push über den Server.
- Trainerzuweisung über den Server. Ein zugewiesener Plan wurde nur als örtlicher Bestand geprüft.
- Der Weg preview → off → preview in einer Kette. Geprüft ist: In off und on bleibt der Bestand Feld für Feld gleich, und die Vorschau öffnet denselben Bestand.
- «Schlaggrenze»: Unter diesem Namen steht nichts im Code. Geprüft wurde die Schlagzählung über das Mikrofon.
- Vorlesen mit einem echten Screenreader; geprüft sind Namen, Zustände und axe.
- Muttersprachliche Prüfung. Englisch und Französisch wurden ganz gelesen, die übrigen in Stichproben.
- Die fünf neuen Methoden und die vereinten Texte nur als Stichprobe; 53 der 64 Felder wurden nicht gelesen.
- Volltexte ausser Ouergui und Hackett. Die Regelwerke der Kampfsportverbände wurden nicht neu abgerufen.
