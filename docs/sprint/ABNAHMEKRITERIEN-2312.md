# Abnahmekriterien zu den Betreiberentscheidungen vom 23.12.2026

Festgelegt am 23.12.2026 von der Sitzung «Unabhängige Abnahme», bevor einer der Zweige `cloud/b-bewertung`, `cloud/b-entwicklung`,
`cloud/b-profil`, `cloud/b-zahlung-konto`, `cloud/p0-kontobindung`, `cloud/b-ruhetag` oder `cloud/b-methoden-regeln` vorlag. Grundlage ist der
Wortlaut in [08-BETREIBERENTSCHEIDUNGEN-2312.md](../masterauftraege/08-BETREIBERENTSCHEIDUNGEN-2312.md), nicht eine Beschreibung der Erbauer.
Massstab und Kürzel (N, O1 bis O6) wie in [ABNAHME-PAKETE.md](ABNAHME-PAKETE.md) Abschnitt 1. Spätere Änderungen stehen hier mit Datum.

**Für jedes Paket gilt zusätzlich:** Ein Prüffall zählt erst, wenn er bei absichtlich eingebautem Fehler rot wird. Geprüft wird in 8 Sprachen,
bei 320 px, hell und dunkel, mit Tastatur und axe, ohne Netz sowie in Firefox und WebKit. Eigene Produktregeln sind als solche benannt und
nicht als Wissenschaft. Vorhandene Bestände überstehen jede Änderung unverändert.

## A18 Fünf getrennte Auswertungsarten (`cloud/b-bewertung`)

A Normvergleich, B Vergleich mit Datensätzen, C Orientierung an veröffentlichten Werten, D eigene Entwicklung, E eigenes Ziel.

| Nr. | Kriterium | Nachweis |
|---|---|---|
| B1 | Jeder Test des Katalogs (im Auftrag 161) hat für alle fünf Arten einen Eintrag: zulässig oder nicht, technisch möglich oder nicht, mit Grund. Kein Test und keine Art fehlt | Liste gegen den Katalog im Code zählen, nicht gegen die Liste des Erbauers |
| B2 | «Fachlich zulässig» und «technisch möglich» sind getrennte Angaben. Eine Art erscheint nur, wenn beide zutreffen | je ein Test mit genau einer erfüllten Angabe |
| B3 | Die Arten sind unabhängig: Fällt eine weg, bleiben die anderen unverändert | jede Art einzeln entziehen, die übrigen vergleichen |
| B4 | **Aus C entsteht nie eine Note**, Stufe, Punktzahl oder Ampelfarbe und keine Folge (Schwäche, Schwerpunkt, Empfehlung, gemischter Durchschnitt). Das gilt auch für Netzdiagramm, Bericht, Gruppe, Export, Kalender, Fragen an KYDON und Bildschirmleser. Der Platz in der benannten Gruppe ist erlaubt, höchstens so fein wie Entscheidung 06: unter 30 nichts, 30 bis 49 nur der Mittelpunkt, **50 bis 119 Abstand zum Median und weder Viertel noch Rang**, ab 120 Viertel, ab 200 dazu P10 und P90, ab 400 dazu P5 und P95. Immer mit Gruppe, Personenzahl und Quelle | ein Test nur mit C an jeder Grenze; jede Ausgabe durchsuchen |
| B5 | Aus D und E entsteht kein Fremdvergleich: «besser als», «durchschnittlich» und Ähnliches fehlen | Texte in 8 Sprachen |
| B6 | Jede Zahl nennt ihre Art und ihre Bezugsgrösse; A, B und C zusätzlich Quelle, Gruppe und Personenzahl | jede Art auf jeder Seite, die sie zeigt |
| B7 | A heisst nur, was eine Quelle als Norm für genau diese Gruppe und dieses Protokoll trägt. Ein Datensatz mit vielen Personen ist B, nicht A | Quelle mit 5000 Personen ohne Normanspruch |
| B8 | Werte verschiedener Gruppen, Protokolle, Sportarten, Geschlechter oder Altersbereiche werden nie gemittelt, addiert oder zu einer Gruppe vereinigt | zwei Gruppen, die sich in einem Merkmal unterscheiden |
| B9 | Die Mindestgrössen (30, 50, 120, 200, 400) gelten weiter; V1 bis V16 aus [A15](ABNAHMEKRITERIEN-NEU.md) bleiben grün | vorhandene Fälle |
| B10 | Die statistische Eignung der Grenzen ist geprüft: für jede Stufe steht da, wie ungenau die gezeigten Marken bei genau dieser Personenzahl sind | eigene Nachrechnung der Vertrauensbereiche |
| B11 | Kein erfundener Normwert: Jede Zahl aus A, B und C lässt sich zur Fundstelle verfolgen; Quellen ohne geklärte Rechte (Schwimmen, HYROX) sind nicht darunter | Stichprobe von 20 Werten, dazu alle neuen |
| B12 | Die vier Punktwerte ohne Quelle (Griff, Laufökonomie, Radschwelle, Schwimmtechnik) sind überall ausgeblendet, auch in Verlauf, Profil, Bericht, Export und alten Ergebnissen. Die gemessenen Werte dahinter bleiben sichtbar und gespeichert | alter Bestand mit allen vier Werten |
| B13 | Fehlt jeder Fremdvergleich, bleibt das Ergebnis verständlich und nützlich, ohne leere Karten und ohne Entschuldigung an jeder Stelle | Test ohne A, B, C bei erster, zweiter und fünfter Messung |
| B14 | Die sechs Zahlen für den Bericht (je Art und «ohne sinnvolle Auswertung») kommen aus dem Code und stimmen mit B1 überein. Tests mit mehreren Arten sind als solche kenntlich, die Summe wird nicht als 161 ausgegeben | eigene Zählung |

**Die acht Fragen (B15 bis B22).** Zu jedem Test wird jede Frage beantwortet oder ausdrücklich verneint, mit dem Grund. Schweigen gilt als
Mangel, eine allgemeine Floskel auch. Geprüft wird jeder Test maschinell und 20 Tests von Hand (darunter je einer mit nur A, B, C, D sowie einer ohne Auswertung).

| Nr. | Frage | Erfüllt, wenn | Ehrlich verneint, wenn |
|---|---|---|---|
| B15 | Was wurde gemessen? | Grösse, Einheit, Protokoll und Verfahren (gemessen oder geschätzt) | entfällt nie |
| B16 | Was bedeutet mein Ergebnis? | Sinn der Grösse in einem Satz, ohne Diagnose | «Wir können den Wert nicht einordnen», mit Grund |
| B17 | Wie habe ich mich entwickelt? | Vergleich gegen den Messfehler nach harter Regel 7 | erste Messung oder nicht vergleichbares Verfahren |
| B18 | Mit wem kann ich mich seriös vergleichen? | Gruppe, Art, Personenzahl, Quelle | «mit niemandem ausser dir», mit Grund |
| B19 | Wie weit bin ich vom Ziel entfernt? | Abstand in der Einheit des Tests | kein Ziel gesetzt: Weg zum Setzen, kein Vorschlag eines fremden Werts |
| B20 | Was könnte ich als Nächstes trainieren? | nur belegte, geprüfte Aussagen oder ein Verweis auf Methoden zur eigenen Wahl; keine Dosis (R1 bis R8) | keine geprüfte Aussage vorhanden |
| B21 | Wann sollte ich erneut testen? | Abstand mit Quelle oder als eigene Regel benannt | kein belegter Abstand |
| B22 | Wie zuverlässig ist diese Aussage? | Messfehler mit Quelle, Zahl der Messungen, Einschränkungen | Messfehler nicht bekannt |

## A19 Entwicklung und Ziel (`cloud/b-entwicklung`)

| Nr. | Kriterium | Nachweis |
|---|---|---|
| D1 | «Besser» oder «schlechter» nur jenseits des Messfehlers. Bekannter, eigener und fehlender Messfehler ergeben drei verschiedene Aussagen | genau auf, knapp unter, knapp über der Grenze |
| D2 | Tests, bei denen kleiner besser ist, und Tests ohne Richtung stimmen in Wort, Pfeil, Farbe und Balken | je drei Tests beider Arten, dazu Körpergewicht |
| D3 | Verglichen wird nur, was vergleichbar ist: gleiches Protokoll, Verfahren, Seite und Protokollfassung | Wechsel des Verfahrens zwischen zwei Messungen |
| D4 | Ausgangspunkt, bester und letzter Wert sind benannt. Nachgetragene, gelöschte und gleichzeitige Messungen ändern sie richtig | Nachtrag vor der ersten Messung, zwei Messungen am selben Tag |
| D5 | Ziel: Fortschritt vom Ausgangspunkt, Rückschritt nie als Fortschritt, nie über 100 %. Division durch null, Ziel gleich Start und Ziel hinter dem heutigen Stand sind abgefangen | je ein Fall, beide Richtungen |
| D6 | Ziel erreicht, aber innerhalb des Messfehlers: Der Text behauptet keine gesicherte Verbesserung | Wert knapp hinter dem Ziel |
| D7 | Kein Ziel wird vorgeschlagen, das aus einem Fremdvergleich stammt; bei Körpergewicht und Umsatz gelten die Schutzregeln für Minderjährige | 17 Jahre, unbekanntes Alter |
| D8 | Keine Vorhersage («in 6 Wochen erreichst du») ohne belegte Grundlage | alle neuen Texte |
| D9 | Zahl am Bildschirm, im Bericht und im Export sind gleich, auch gerundet; die Einheiten stimmen | drei Stellen je Fall |
| D10 | Ziele sind je Athlet getrennt, wandern im Abgleich mit und bleiben beim Löschen eines Tests oder Athleten nicht verwaist zurück | zwei Athleten, zwei Geräte |

## A20 Leistungsprofil und Netzdiagramm (`cloud/b-profil`)

| Nr. | Kriterium | Nachweis |
|---|---|---|
| P1 | Netzdiagramm, Leistungsprofil und Schwächenanalyse bestehen weiter und sind ohne Fremdvergleich nutzbar | Athlet nur mit Tests ohne Referenz |
| P2 | **Eine Darstellung trägt genau eine Bezugsgrösse.** Fremdvergleich, eigene Entwicklung und Zielerreichung liegen nie auf derselben Fläche. Eine Achse ohne Wert in dieser Bezugsgrösse bleibt leer und wird nicht aus einer anderen gefüllt | gemischter Bestand; jede Achse einzeln nachrechnen |
| P3 | Die Bezugsgrösse steht sichtbar am Diagramm, im Text für Bildschirmleser, im Bericht und in jeder geteilten Fassung | jede Ausgabe, auch Druck |
| P4 | Auch innerhalb des Fremdvergleichs sind A, B und C unterscheidbar; C erscheint nicht als Punkt auf einer Notenskala | Test nur mit C |
| P5 | Zwei überlagerte Flächen (früher und heute, zwei Athleten) nur mit gleicher Bezugsgrösse und gleichen Achsen | Überlagerung mit verschiedenen Bezugsgrössen versuchen |
| P6 | «Nicht gemessen» ist von «niedrig» zu unterscheiden, auch ohne Farbe | leere, eine und zwei gefüllte Achsen |
| P7 | Weniger als drei Achsen ergeben keine Fläche; die Anzeige bleibt verständlich | 0, 1, 2, 3 Achsen |
| P8 | «Schwäche» sagt, wogegen: Rückstand zum Ziel, zur eigenen Entwicklung oder zur Gruppe. Aus C und aus fehlenden Messungen entsteht keine Schwäche | je ein Fall |
| P9 | Kein Gesamtwert über verschiedene Bezugsgrössen, Kategorien ohne Quelle oder eine unbelegte Gewichtung | alle Seiten nach Sammelwerten durchsuchen |
| P10 | Trainer sehen bei fremden Athleten nur, was freigegeben ist, in derselben Bezugsgrösse wie der Athlet | Freigabe entziehen |

Zu P2 bei Entwicklung und Ziel (Festlegung der Koordination, 23.12., 06:31 UTC): Mehrere Tests teilen ein Netz nur über das Urteil gegen den eigenen Ausgangswert oder den Anteil des eigenen Wegs zum Ziel. Rohwerte und Prozentänderungen verschiedener Tests stehen nie in einem Netz. «Urteil» und «Anteil» sind zwei verschiedene Bezugsgrössen und liegen ebenfalls nie zusammen.

## A21 Zahlung und Konto (`cloud/b-zahlung-konto`)

Geprüft wird am lokalen Stack und mit nachgestelltem Zahlungsdienst. Keine echte Zahlung, keine Löschung, kein Zugriff auf Produktion durch
diese Sitzung. **«Repariert» heisst erst dann «funktioniert», wenn der Betreiber die Funktionen eingespielt und einen Durchgang gesehen hat.**

| Nr. | Kriterium | Nachweis |
|---|---|---|
| Z1 | Die Vorabfrage des Browsers gelingt für alle vier Funktionen mit genau den Kopfzeilen, die die App wirklich sendet | Kopfzeilen aus dem Netzverkehr der App ablesen, nicht aus dem Code der Funktion |
| Z2 | Nur zugelassene Herkünfte; fremde, `null` und ähnlich klingende werden abgewiesen | je ein Aufruf |
| Z3 | Ohne Anmeldung, mit abgelaufenem und mit fremdem Zugang geschieht nichts | drei Aufrufe je Funktion |
| Z4 | Preis, Tarif und Konto bestimmt der Server; Angaben des Aufrufers dazu werden nicht übernommen | veränderter Aufruf |
| Z5 | Doppeltes Tippen, Wiederholung nach Abbruch und zwei Geräte ergeben einen Kauf | gleichzeitige Aufrufe |
| Z6 | Freischaltungen schreibt nur der Server nach geprüfter Meldung des Zahlungsdienstes; falsche Unterschrift, doppelte, verspätete und vertauschte Meldungen schaden nicht | je ein Fall |
| Z7 | Kontolöschung: ausdrückliche Bestätigung, nur das eigene Konto, laufendes Abo behandelt, alle Tabellen und Dateien des Kontos leer, Daten anderer unberührt | jede Tabelle vor und nach der Löschung zählen |
| Z8 | Bricht die Löschung in der Mitte ab, ist sie wiederholbar und meldet kein «erledigt» | Fehler an jeder Stufe |
| Z9 | Nach der Löschung bleibt auf dem Gerät nichts Lesbares; andere Geräte des Kontos verlieren den Zugang | zwei Geräte |
| Z10 | Jeder Fehler zeigt eine Meldung und einen Weg weiter; Geheimnisse und Antworten des Zahlungsdienstes erscheinen weder dort noch im Protokoll | Dienst nicht erreichbar, 4xx, 5xx, ohne Netz |
| Z11 | Alte App-Fassungen, die die Funktionen anders aufrufen, werden verständlich abgewiesen | Aufruf der Fassung auf `main` |

## A22 Kontogebundene Aufbewahrung (`cloud/p0-kontobindung`, K-043)

Schwerer Mangel K-043-1. Ein nachgebildeter Server genügt nicht für die Abnahme des Abgleichs. Die Trennung auf dem Gerät prüfe ich im Browser. Alle Kriterien ausser K4b gelten in beiden Lesarten.

| Nr. | Kriterium | Nachweis |
|---|---|---|
| K1 | Nach dem Abmelden von A ist auf dem Gerät nichts von A zu sehen: abgemeldet, als B, in der Suche, im Bericht, im Export, in Fragen an KYDON, über gespeicherte Adressen und die Zurück-Taste | jede Seite nach eindeutigen Werten von A durchsuchen |
| K2 | Ungesendete Messungen von A bleiben erhalten und erscheinen nach erneuter Anmeldung von A vollständig, genau einmal, mit richtigem Athleten und Zeitpunkt | ohne Netz messen, abmelden, B, abmelden, A; Bestand Byte für Byte |
| K3 | B kann nichts davon übernehmen, ändern, löschen oder hochladen, auch nicht über Export, Einlesen, «Gerät leeren» oder Kontolöschung von B | gesamter Netzverkehr und Speicher während der Sitzung von B |
| K4 | **Lesart 1, Trennung durch die App:** Was von A bleibt, liegt getrennt unter der Kennung von A. Unter B liest, zeigt, ändert und sendet kein Weg der App etwas davon. Der Bericht nennt offen, dass der Inhalt im Browserspeicher lesbar ist | jeder Lesezugriff auf die Ablage im Code; Speicher und Netzverkehr während der Sitzung von B |
| K4b | **Lesart 2, Verschlüsselung (nur falls der Betreiber sie wählt):** Weder B noch jemand ohne Konto liest den Inhalt in den Entwicklerwerkzeugen. Der Schlüssel liegt nicht daneben. Geht er verloren (neues Passwort, Neuinstallation), steht vorher fest und da, was mit den Messungen geschieht | localStorage, IndexedDB, Cache und Zweitschrift durchsuchen; Passwort ändern, dann als A anmelden |
| K5 | Die Bindung hängt an der festen Kennung des Kontos, nicht an E-Mail-Adresse oder Name | geänderte Adresse, gleicher Name |
| K6 | Alle Ablagen sind erfasst: Bestand, Zweitschrift, Quarantäne, laufende Einheit, Tagebuch, Läufe, Gesundheit, Einstellungen des Trainers, Kalenderadresse, Erinnerungen, Push | Liste aller Schlüssel vor und nach dem Wechsel |
| K7 | Abmelden wegen abgelaufener Sitzung, in einem zweiten Fenster, während des Abgleichs, ohne Netz und bei Absturz mitten im Wegräumen verliert und vermischt nichts | je ein Fall, Abbruch an jeder Stufe |
| K8 | Voller Speicher: Kann nicht sicher aufbewahrt werden, erfährt die Person das **vor** dem Abmelden | Schreibfehler einspeisen |
| K9 | Bestand ohne Konto und Beispieldaten haben eine festgelegte Regel und landen nie still in einem Konto | Demo, dann anmelden |
| K10 | Die Dauer der Aufbewahrung (Vorschlag 90 Tage) ist getrennt begründet; vor Ablauf wird gewarnt, danach vollständig entfernt; verstellte Uhr löscht nichts vorzeitig | Tag 89, 90, 91; Uhr vor und zurück |
| K11 | «Dieses Gerät leeren» und Kontolöschung von A entfernen auch die Aufbewahrung | Speicher danach |
| K12 | Ein Trainer bekommt nach dem Wechsel keine Athleten des vorigen Trainers zu sehen; entzogene Freigaben leben nicht wieder auf | Widerruf während der Aufbewahrung |
| K13 | Umstieg von der ausgelieferten Fassung mit fremdem Bestand auf dem Gerät: kein Verlust, keine Zuordnung zum falschen Konto | Bestand der Fassung auf `main` |

## A23 Ruhetag (`cloud/b-ruhetag`)

| Nr. | Kriterium | Nachweis |
|---|---|---|
| T1 | Ein Fingertipp genügt und lässt sich ebenso zurücknehmen; der Zustand ist ohne Farbe erkennbar | Zählen der Eingaben, Tastatur, Bildschirmleser |
| T2 | Drei Zustände bleiben überall verschieden: Ruhetag, nicht dokumentiert, Einheit mit Last null | je Zustand jede Seite, Bericht, Export und Trainersicht |
| T3 | Wochenlast, Verhältnis, Monotonie, Strain und Bereitschaft: Ruhetag zählt als bekannte Null, «nicht dokumentiert» sperrt den Wert, Einheit ohne RPE bleibt unbekannt | Woche von Hand nachrechnen, dann je einen Tag ändern |
| T4 | Ruhetag und Einheit am selben Tag widersprechen sich nicht still: Eine spätere Einheit, ein importierter Lauf oder eine fertige Planeinheit hebt ihn auf, erkennbar | vier Reihenfolgen |
| T5 | Kein Tag wird von selbst zum Ruhetag erklärt. Alte Einträge werden nicht umgedeutet und bekommen kein Kennzeichen; je nach Herkunft gelten sie als belegte Null oder als fehlende Angabe, mit Beleg am Code | je Herkunft ein alter Eintrag; Bestand und Lastwerte vor und nach der Umstellung vergleichen |
| T6 | Migration mit Version +1; alter Bestand unverändert; ältere App-Fassung zerstört das Feld nicht oder wird abgewiesen | vor und zurück, zwei Geräte mit verschiedener Fassung |
| T7 | Der Tag gilt in Ortszeit, auch um Mitternacht, bei Zeitumstellung und Reise | drei Zeitzonen, 23:59 und 00:01 |
| T8 | Ein Ruhetag ist keine versäumte Einheit und kein Lob; die Texte raten weder ab noch zu | 8 Sprachen |

## A24 Keine automatischen Empfehlungen aus den 37 Regeln (`cloud/b-methoden-regeln`)

| Nr. | Kriterium | Nachweis |
|---|---|---|
| R1 | Keine der 37 ungeprüften Regeln erzeugt einen auf die Person bezogenen Vorschlag, in **jedem** Bau und jeder Stellung des Schalters | Bau mit `off`, `preview` und `on`; je Regel ein Bestand, der sie auslöst |
| R2 | Das gilt für alle Wege: Plan, Heute, nächste Einheit, Steigerung, Alternativen, Trainerempfehlung, Fragen an KYDON, Bericht, Push, Kalender | alle Aufrufer der Regeln im Code aufzählen, jeden prüfen |
| R3 | Auch keine versteckte Fassung: vorausgefüllte Gewichte, Sätze, Dauer oder «empfohlen» in einer sonst freien Eingabe | Felder nach dem Öffnen auslesen |
| R4 | Geprüfte Methoden bleiben von Hand einstellbar, mit leeren oder neutralen Feldern und ohne Bezug auf die Messwerte der Person | alle Methoden im Bau durchgehen |
| R5 | Methoden 17, 20 und 63 haben je eine eigene, begründete Entscheidung mit Quelle; ohne sie sind sie nicht erreichbar, auch nicht über Adresse, Suche oder Plandatei | je drei Wege |
| R6 | Bereits gespeicherte Pläne und Einheiten bleiben lesbar und ausführbar; sie erhalten keine neuen Vorschläge | alter Bestand mit laufendem Block |
| R7 | Der Schutz sitzt in der Fachlogik, nicht nur im Bildschirm | reine Funktion direkt aufrufen |
| R8 | Eine Regel gilt erst als geprüft, wenn Quelle, Evidenz, Name der Rolle und Datum der Fachprüfung stehen. Eine KI-Prüfung genügt nicht | Register durchgehen |

## A25 Messfehler nur beim passenden Verfahren (`cloud/b-messfehler-verfahren`)

Festgelegt am 23.12., 06:48 UTC, bevor ein Stand vorlag. Ausgangslage in der Integration `d6e28212`: Nur zwei Tests tragen einen veröffentlichten Messfehler, `burpee_test_3min` (2,8 Wiederholungen) und `ift_30_15` (0,35 km/h). Geprüft werden Alter, Geschlecht, Niveau, Sportart und Zahl der früheren Messungen, aber weder Verfahren noch Variante, obwohl der Kommentar dort «nur beim selben Verfahren» verlangt.

| Nr. | Kriterium | Nachweis |
|---|---|---|
| M1 | Ein veröffentlichter Messfehler gilt nur, wenn Verfahren, Variante, Gerät und Gruppe zur Quelle passen. Weicht eine Angabe ab, gilt er nicht | je Merkmal genau eine Abweichung |
| M2 | Fehlt eine Angabe, gilt er nicht, und die App nennt die fehlende Angabe. Sie wird nie still angenommen, auch nicht aus einer früheren Messung oder der Vorgabe des Tests | jede Angabe einzeln leer |
| M3 | Beide Seiten des Vergleichs müssen passen: die beurteilte Messung **und** jede Messung, gegen die geurteilt wird | alte Messung mit anderem oder ohne Verfahren, neue mit passendem |
| M4 | Die eigene Schwankung geht ab der 5. Messung weiter vor; dieses Urteil ändert sich durch das Paket für keinen Test | alle 161 Tests, Zufallsreihen, Bestand vorher gegen nachher |
| M5 | **Liste der Tests, die ihr Urteil verlieren:** vollständig, selbst nachgerechnet, je Test mit Grund und dem Weg, wie das Urteil zurückkommt. Kein Test verliert es ohne Grund, keiner behält es zu Unrecht | gleicher Bestand durch die Fachlogik vorher und nachher, Unterschied je Test, Verfahren und Zahl der Messungen |
| M6 | Verliert ein Ergebnis sein Urteil, steht dort weder «gleich geblieben» noch «besser» oder «schlechter», sondern dass es sich noch nicht sicher sagen lässt, mit Grund | Ergebnis, Verlauf, Bericht, Analyse, Gruppe, Trainersicht, Fragen an KYDON |
| M7 | Gespeicherte Messungen bleiben unverändert; nichts wird nachträglich mit einem Verfahren versehen | Speicher vor und nach dem Öffnen |
| M8 | Jeder Eintrag nennt Quelle, Gruppe, Stichprobe, Abstand der Wiederholung und Prüfstatus; jeder Zahlenwert stimmt mit der Quelle überein. Einträge mit nur einer Lesung tragen kein Urteil | Quelle öffnen, Werte vergleichen |
| M9 | Neue Einträge nur mit freier Lizenz und eigener Freigabe; die 9 Kandidaten für 7 Tests aus `docs/forschung/messfehler/` sind nicht ohne Weiteres freigeschaltet | Register durchgehen |
| M10 | Standardfehler, kleinste nachweisbare Veränderung und Variationskoeffizient sind nicht verwechselt; Einheit und Bezug (eine Messung oder Unterschied zweier) stimmen | eigene Rechnung je Eintrag |
| M11 | Texte in 8 Sprachen, 320 px, hell und dunkel, ohne Netz; Bildschirmleser erfährt den Grund | eigene Fälle; Firefox und WebKit |

## Geklärt und offen

Nachtrag 23.12., 06:11 UTC, nach Rückmeldung der Koordination und vor jeder Prüfung:

1. K-043: Gebaut wird zuerst Lesart 1. A22 kann ohne K4b höchstens «abnahmefähig in Lesart 1» heissen. Über Lesart 2 entscheidet der Betreiber.
2. Ruhetag: T5 ist entsprechend angepasst.
3. B4, geändert am 23.12., 06:31 UTC, auf Hinweis der Koordination und **nachdem** der erste Stand von `cloud/b-bewertung` vorlag. Die frühere Fassung verbot jeden Rang aus C. Das war meine Auslegung und strenger als Entscheidung 06, die den Platz in der Gruppe nach Grösse freigibt. Note, Stufe, Farbe und Folgen bleiben verboten.
4. Offen für den Betreiber: Entscheidung 06 nennt ab 200 Personen Marken (P10, Viertel, P90), aber keinen genauen Rang dazwischen. Die App rechnet ihn heute («P62»). Erlaubt oder nur «zwischen P50 und P75»? Bis zur Antwort gilt die strenge Lesart: kein errechneter Zwischenrang.
5. Offen für den Betreiber: Entscheidung 06 erlaubt ab 120 Personen eine «grobe Leistungseinstufung», Entscheidung 08 verlangt «keine künstlichen Noten». Bis zur Antwort prüfe ich die strengere Lesart: keine Stufe ausser bei A.
