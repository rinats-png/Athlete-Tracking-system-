# Prüfung der Übersetzungen (Ergebnis-Beschreibungen, Sicherheit und Einwilligung)

Stand 23.12.2026. Nur geprüft und vorgeschlagen; an Sprachdateien und Rechtstexten wurde nichts geändert.
Geprüft von einer KI, nicht von Muttersprachlern und nicht juristisch.

## Umfang

- Ergebnis-Beschreibungen: alle 123 Zeilen aus `docs/forschung/ergebnis-beschreibungen.md`
  (Stand `14fec752` von `cloud/b-entwicklung`), sieben Fassungen gegen Deutsch. Die 17, die Sitzung B
  gerade ändert, waren nicht gekennzeichnet; nach deren Änderung sind sie erneut anzusehen.
- Sicherheit und Einwilligung: 326 Oberflächenschlüssel in acht Sprachen, ausgewählt nach Stichwörtern
  und Namensräumen (Schmerz, Erholung, Widerruf, Freigabe, Einwilligung, Minderjährige, Notfall). Eine
  Auswahl nach Stichwörtern kann einzelne Texte verfehlen.
- Rechtstexte (`src/features/legal/texts.ts`, nur Deutsch und Englisch): nur die Abschnitte zu
  Einwilligung, Widerruf, Freigabe an Trainer, Minderjährigen und Gesundheitsdaten stichprobenweise.

Zahlen und Platzhalter wurden zusätzlich maschinell verglichen; keine inhaltliche Abweichung.
Fehlende Übersetzungen: keine.

## A. Ergebnis-Beschreibungen

In keiner Fassung eine stärkere Aussage, zusätzliche Ursache oder medizinische Deutung; kein deutscher Rest.

### Eindeutige Fehler (an Sitzung B)

| Nr. | Test | Sprache | Befund | Vorschlag |
|---|---|---|---|---|
| 4 | standing_broad_jump | fr | «atterrissement» ist ein geologischer Begriff | «atterrissage» |
| 16 | grace | es | «Treinta dos tiempos a tiempo» liest sich als «32-mal» | «30 repeticiones de dos tiempos (clean & jerk), contra reloj» |
| 73 | tethered_swim_30s | es | englischer Rest «con tethering» | «en natación atada» |

### Vorschläge

| Nr. | Sprache | Befund | Vorschlag |
|---|---|---|---|
| 1, 15, 17 | sv | «chins» für Klimmzüge; Chin-up ist ein eigener Test (Nr. 53) | «pullups» oder «räckhäv» |
| 6 | es | «testa» | «evalúa» |
| 13 | fr | «1,5 miles» | «1,5 mile» |
| 15, 17 | fr, es | «domaine de temps», «dominio de tiempo» (Lehnübersetzung von «Zeitfenster») | «durée», «duración» |
| 24 | da, nb, sv, nl | «Klatring / Klättring / Klimmen» klingt nach Klettern an der Wand | «Trappegang», «Trappgång», «Traplopen» |
| 41 | da, nb, nl | «flad/flat/vlak personlig rekord» | «Rekord auf flacher Strecke» sinngemäss |
| 55 | sv | «Isometrisk uthållighet i sidobålens styrka» ist verdreht | «Isometrisk lateral styrkeuthållighet i bålen» |
| 73 | da, nb, sv | «tøjring / tjoring / bindning» (Anbinden von Tieren) | «i bunden svømning», «i bundet svømming», «i bunden simning» |
| 95 | es | «el opener previsto» | «el primer intento previsto» |
| 119 | nl | «Een taak dicht bij de inzet» | «Een praktijkgerichte taak» |
| 122, 123 | es | «signo» | «señal» |

### Anmerkungen zum deutschen Ausgangstext (für Wissenschaft und Sitzung B)

- Nr. 35 verweist in einem Nutzertext auf «das Dokument».
- Nr. 88 «Maximale dreifache Hebeleistung» ist unklar (gemeint: Kreuzheben mit drei Wiederholungen nach AFT); Englisch ebenso.
- Nr. 50 «Kürzer als der 1,5-Meilen-Lauf ist sie nicht» ist holprig formuliert.

## B. Sicherheit und Einwilligung (Oberfläche)

### Eindeutige Fehler

| Schlüssel | Sprache | Befund | Vorschlag |
|---|---|---|---|
| `durability.method` | da, nb | «SJFT: kastrate …» liest sich als «kastrieren» | da «kastefrekvens», nb «kastefrekvens» |
| `flags.regressionNeutral` | en | «just as a improvement is» | «just as an improvement is» |
| `health.consent.local`, `health.share.locked`, `health.share.coachHasNoKey` | nl | «zin» (Satz, Lust) für die Passphrase; «met jouw zin» liest sich wie «mit deinem Willen». Auch weitere Schlüssel der Phrase nutzen «zin» | «wachtzin» |
| `health.age.tooYoung` | es | «A partir de los {{age}} la sección…» ohne «años» | «A partir de los {{age}} años» |
| `tpl.t.*_return.sum`, `tpl.t.*` (vor Wettkampf) | da | «kampsrunder» | «kamprunder» |
| `calib.optional` | fr | siezt («Vous pouvez»), die App duzt | «Tu peux le refaire ou le supprimer à tout moment.» |

### Prüfen (Sicherheit, Einwilligung)

| Schlüssel | Sprache | Befund | Vorschlag |
|---|---|---|---|
| `health.symptoms.safety` | da | nennt «112», das Deutsche nur «Notruf oder ärztliche Hilfe»; für Dänemark richtig | bewusst entscheiden; dieselbe Schreibweise wie `prep.*` und `fueling.sessions.gainWarning`, die auf Dänisch ebenfalls «112» nennen |
| `health.symptoms.safety` | nl, fr | Satzteil ohne Verb | «bel het alarmnummer of zoek medische hulp»; «appelle les secours ou demande une aide médicale» |
| `aiConsent.point.who` | nb | «standard personvernbestemmelser» heisst «Standard-Datenschutzbestimmungen», gemeint sind Standardvertragsklauseln | «EUs standard personvernklausuler (SCC)» |
| `health.consent.local` | da | «totalsikret krypteret» | «end-to-end-krypteret» |
| `health.scope` | nl | «bevoegd arts» ist enger als en/da/sv/fr («lizenzierte Fachperson») | einheitlich festlegen |
| `health.share.*` | nl | Trainer als «hij»; sv geschlechtsneutral | neutral formulieren («deze trainer») |

## C. Rechtstexte (nur gemeldet, nicht geändert)

1. **Pläne vom Trainer, Deutsch und Englisch:** «Du kannst **drei** Dinge getrennt freigeben» bzw. «You can release
   **three** things separately», danach folgen **vier** (Erledigt, Dauer und RPE, Puls, Verschiebungen und Sätze).
2. **Gleicher Abschnitt:** Die Rechtsgrundlage ist für (1), (2) und den Puls (3) genannt, für (4)
   «Verschiebungen und Sätze» nicht. Juristisch prüfen.

Die übrigen verglichenen Absätze (Nutzungsstatistik, Trainerpläne, AV-Vertrag zu Art. 9, Minderjährige,
Widerruf) sagen auf Deutsch und Englisch dasselbe.
