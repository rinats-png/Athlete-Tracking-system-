# Offen

Die laufende Liste dessen, was noch zu tun ist oder auf eine Entscheidung wartet.
Wird am Ende jeder Antwort in einer Zeile pro Punkt wiederholt und hier
nachgeführt. Erledigtes wird gestrichen, Entscheidungen kommen nach
`docs/entscheidungen.md`.

Stand: 26. Dezember 2026

## Stand 26.12., abends — Design im gemeinsamen Zweig

Design 17B Gruppen 1–4 sind in `cloud/integration` (`3d8edc1bf`), 69 von 106 Ansichten umgesetzt, **keine abgenommen**.
Volle Handy-Testreihe auf dem ersten Zusammenführungsbau: 9400 bestanden, 37 rot (im Nachlauf alle grün), 124 ausgelassen;
auf dem Endbau nur ein Teil-Nachlauf (1412 bestanden, 1 Prüffall angepasst). Startpaket 1493 von 1500 KB.

- Offen: Gruppen 5, 7, 8 (37 Ansichten); unabhängige Sammelprüfung; Firefox, WebKit, echte Geräte.
- Betreiber: Grenze des Startpakets; Reitername «Eigene» in der Übungsbibliothek (enthält auch alte Katalogübungen); Designabnahme, Fotos.

## Stand 26.12. — Produktion

Berechtigungskorrektur und Sofortkorrektur sind eingespielt, App `e189058c8` ist live; unabhängig nachgeprüft, **nicht fachlich
abgenommen** (alles hinter der Anmeldung ungeprüft). Bericht: [sprint/berichte/2026-12-26_PRODUKTION.md](sprint/berichte/2026-12-26_PRODUKTION.md).
Die Zeilen zu «Einspielen» und «Freigabe der Sofortkorrektur» weiter unten sind damit erledigt.

- Betreiber: Prüfung mit zwei eigenen Testkonten (Schritte im Bericht); beide Rückbau-Dateien sicher aufbewahren.
- Mit Freigabe: Migrationsnummern abgleichen; Sicherungsschema nach der Abnahme entfernen; Korrekturdatei ins Repository.
- Technisch offen: 90-Tage-Aufräumen, `push` 401/503, `npm audit` (Prüfung `gate` rot).
- Wissenschaft 2.2, Etappe 1 erledigt (`cloud/wissen22`, `docs/forschung/INTEGRATION-22.md`): zwei Fehler behoben (Grund bei «Divers»; Startvorschlag ohne Alter). Offen beim Betreiber: Zeittakt der SWFT-Anleitung (Puppenstudie, App verlangt Partner), Cindy-Hauptwert ohne Teilrunde, Serverdefinition `lactate_ramp`.
- Wissenschaft 2.2, Etappe 2 umgesetzt (`cloud/wissen22`): Leistungsentwicklung im Verlauf mit Zeitraum, Tempo und nächster Messung. Befunde behoben und nachgeprüft (854c9649a). Nicht abgenommen; Durchsicht der Übersetzungen offen.
- Design 17B Gruppen 1–4 in `cloud/integration` eingeführt (`cloud/design-17b-gesamt`, 9c149d04b), Funktionen der Integration behalten. **Nicht abgenommen.** Die Vermerke «Stand 25.12. — Design 17B» unten gelten weiter (Fotos, Designabnahme, Zeitraumwahl). Stand je Ansicht: [design/ANSICHTEN-106.md](design/ANSICHTEN-106.md).
- Bei der Zusammenführung behobene Produktfehler: Bildtexte zeigten bis zum Nachladen der Sprachdatei den Schlüssel; Hinweis «frühere Anleitung» fehlte an Werten auf «Messen» und in den Bildkarten der Analyse; gewählte Stufe und gewählter Tag waren im dunklen Modus nicht zu erkennen (Farbe dort aus dem Akzent abgeleitet, der Entwurf zeigt nur hell); Monatstasten im leeren Plankalender hiessen «Weniger»/«Mehr»; Gesamtdauer stand auf der Testseite doppelt; Teamziel-Feld liess «2,5» still verschwinden.
- Startpaket: 1493 von 1500 KB. Check-in, Planhinweis und Listen kommen auf «Heute» nachgeladen; für weiteren Ausbau ist kaum Luft. Grenze anheben oder weiter auslagern: Betreiber.
- Übungsbibliothek: Der Reiter heisst nach Entwurf «Eigene», enthält aber auch die weiteren alten Katalogübungen (vorher «Weitere & eigene»). Benennung: Betreiber.


Bericht: [sprint/berichte/2026-12-25_1900.md](sprint/berichte/2026-12-25_1900.md).
- Berechtigungskorrektur einspielen (freigegeben; Bestätigung der Datenbankverbindung steht aus).
- Sofortkorrektur `bcfc40785`: elfte Fremdprüfung «auslieferbar ja, Migration zuerst»; wartet auf die Freigabe des
  Betreibers. Vorher Backup und Migrationsstand der Produktion prüfen.
- Nach der Sofortkorrektur: Ein Gerät erfährt nie, was ein anderes zwischen Holen und Laufende geändert hat (bestand
  schon vorher; am Laufende die jüngste geholte Serverzeit merken).
  Im gemeinsamen Kandidaten tritt das nicht auf (`tests/sync-im-lauf.spec.ts`, nachgestellter Server).
- Unabhängige Prüfung des gemeinsamen Kandidaten (20452b2c6) und Nachprüfungen der Behebung (4fbfe4f32, 4bba4c783): nicht bestanden. Auch deren Befunde sind behoben (nächster Abschnitt), erneute unabhängige Nachprüfung offen. Design-Gruppe 3 läuft.
- Ergänzungspaket Produktverbesserung (13 Pakete, 39 Abnahmefälle) angenommen: Bestandsabgleich und K02–K05 laufen, Stand in [PRODUKTPAKET.md](sprint/PRODUKTPAKET.md) (Zweig cloud/produktpaket).
- Hitzehinweis: nach Ort (Strecke, Wasser, Halle) in 8 Sprachen mit Quelle umgesetzt, ohne Gradzahl ([hitzehinweis.md](hitzehinweis.md)); unabhängige Prüfung und Durchsicht der Texte durch eine Fachperson offen. Der ausgelieferte Stand d951eec9 hat keinen allgemeinen Hinweis, er kommt mit der nächsten Auslieferung.
- Alte App-Fassungen abweisen: Grenze umgesetzt, mit der echten alten App am lokalen Stapel gemessen, nichts eingespielt. Reihenfolge und Rückfall: [EINSCHALTPLAN-ALTE-APPS.md](sprint/EINSCHALTPLAN-ALTE-APPS.md). Die Sofortkorrektur allein genügt nicht (kein Fassungskopf). Betreiber: Satz in der Datenschutzerklärung (`app_sessions`), Zeitpunkt, Nachricht an alle.
- Design-Gruppe 3 (Ergebnisse) umgesetzt (263cde8e1), Hitze-Etikett behoben (6695b9b2a); ungeprüft. Gruppe 4 startet erst nach der laufenden Behebung (Verbrauchsgrenze).
- Design Gruppe 2 (Diagnostik) umgesetzt und gepusht (e8669514d), von Dritten ungeprüft; Gruppe 3 (Ergebnisse) läuft, zuerst der rote Hitzehinweis-Prüffall beim Cooper-Test.
- P0: Datenschutzprüfung fertig, Textberichtigungen auf `cloud/datenschutz-pruefung` `19ac836e3` (ungeprüft, nicht
  gemergt). Offen: Angaben zum Verantwortlichen, Verträge und Regionen, Sicherungen, Mindestalter, Einwilligungstext
  und Auftragsverarbeitungsvertrag; Kontolöschung beendet in der ausgelieferten App kein Abo (im gemeinsamen Stand
  behoben); Gesundheitsangaben ausserhalb des Filters; Trainerhinweis voreingestellt an.
- Rechtekorrektur: Vorprüfungen und Sicherung bestätigt,
  Verträglichkeit mit der heutigen Migrationskette bestätigt: einspielbereit, wartet auf die Datenbank-Bestätigung.
- Wissenschaft: keine neue Recherche; neue Erkenntnisse kommen gesondert zur Prüfung.
- Design: 11 von 106 umgesetzt, Richtung freigegeben, keine Abnahme; 95 weitere nach den beiden Punkten davor.
- Betreiber: eigene Bilder (Bedarfsliste im Designzweig), rechtliches Lesen der Datenschutzerklärung.

## Stand 25.12. — Gemeinsamer Kandidat (`cloud/integration`)

Serverschutz (`161bc6a9`), Abgleich-Abschluss (`320347102`) und Sofortkorrektur (`ca0cc5796`, samt R5) sind zusammengeführt. **Nicht ausgeliefert,
nicht eingespielt, nicht abgenommen**; die unabhängige Prüfung des gemeinsamen Stands fehlt. Was woher kam: [SOFORTKORREKTUR](sprint/SOFORTKORREKTUR.md), Abschnitt 00.

**Nachweise** (Stand 25./26.12., vom Zusammenführenden selbst gefahren):

- Zufallsläufe des Abgleichs: 2.000 (4 Saaten zu 500), 0 Fehler. Typprüfung und Texte aller Sprachen ohne Fehler; `npm run security` endet mit 0 (4 mässige Hinweise zu Paketen).
- Echter lokaler Stapel ohne Netz nach aussen: alle fünf Skripte bestanden, die Sofortkorrektur gegen die ausgelieferte App `d951eec9`.
- Volle Telefonreihe in 6 Teilen: 9.108 bestanden, 124 ausgelassen, 70 rot. Jeder rote Fall ist einzeln geklärt und nachgefahren, die ganze Reihe danach nicht noch einmal. Im Nachlauf sind alle grün.
- Ein echter Fehler der App darunter, behoben: Lief ein Plan und stand heute keine Einheit an, fehlte unter «Training starten» der Weg zur eigenen Einheit.
- Angepasste Prüffälle, keiner abgeschwächt: Kontolöschung (der Serverschutz löscht die Daten vor dem Abo, verlangt wird die genaue Antwort);
  Entwürfe des Gruppentests (Schlüssel je Konto); Vermerk und Ablage der Zweitschrift (IndexedDB, je Fassung); ausgelagerte Sprachtexte;
  2-für-2-Hinweis (scheiterte nur freitags am eigenen Datum); Fokus nach dem Seitenwechsel (wartet auf die Seite); 32 Seitenaufrufe (mehr Zeit).

| Offen | Wer |
|---|---|
| Unabhängige Prüfung des gemeinsamen Kandidaten | Prüfung |
| Umgesetzt, unabhängige Prüfung offen: Nach «Alle Daten löschen» kommt und geht nichts von selbst (siehe unten) | Prüfung |
| Ausgelieferte Apps (Fassung 48) können ein geleertes Konto wieder füllen, bis die Grenze gehoben ist ([Einschaltplan](sprint/EINSCHALTPLAN-ALTE-APPS.md)) | Entschieden 26.12.: abweisen; Einschalten nach der Auslieferung, Betreiber |
| Einspielen: alle Migrationen vor der App. Geht `20261224130000` allein voraus, werden die kleineren Nummern danach nachgeholt (`--include-all`); das Ergebnis ist dasselbe | Betreiber |
| Gesundheitsangaben von Teamathleten in der verschlüsselten Zweitschrift des Trainers: nach dem Austritt behalten? | Betreiber |
| Datenschutzerklärung lesen: geteilte Check-ins, Löschvermerke 90 Tage samt Tag des Eintrags | Betreiber |
| Beim Neuladen unentschiedene Entwürfe laufender Tests, wenn die Person gerade wechselt | Entwicklung |

**Nach einer Löschung wird gefragt** (Betreiberentscheid 25.12.). Am Gerät, das löscht: leer weitermachen, auch im Konto löschen oder zurückholen;
ohne Antwort kommt nichts zurück. An jedem anderen Gerät, das noch Daten aus dem geleerten Konto trägt: wieder hochladen oder auch hier löschen; bis dahin
ruht der Abgleich, gemessen werden kann weiter. Was am löschenden Gerät noch nicht übertragen war (Löschungen, Widerrufe), geht erst nach «zurückholen» hinaus.
Die verschlüsselte Zweitschrift der Gesundheitsangaben wird wie bisher im Gesundheitsbereich gelöscht; der Text sagt es.

**Nach der unabhängigen Prüfung behoben** (26.12., Nachprüfung offen; `tests/sync-lange-weg.spec.ts`, zuerst rot):

- Lange weg (geprüft 0 bis 400 Tage), Konto geleert und neu begonnen: Lebt dort niemand Bekanntes mehr, wird je Person gefragt. Geht sonst eine Person oder
  ein Eintrag, dessen Löschvermerk schon geräumt ist, liegt vorher alles davon als Sicherung im Profil (Ausnahme: ein belegt gelöschter Tagebuchtag, siehe
  unten). Wer nach über 90 Tagen zurückkommt, sieht diese
  Sicherung auch bei gewöhnlichen alten Löschungen: Unterscheiden lässt sich das dort nicht mehr.
- Gerät mit der ausgelieferten App, das nur Einheiten geholt hatte: Nach dem Aktualisieren fragt es, ehe etwas ins geleerte Konto geht. Dazu muss es das
  Konto schon einmal abgeglichen haben und dort nachweislich etwas entfernt worden sein.
- Nachweise, selbst gefahren: 2.000 Zufallsläufe ohne Fehler, 1.251 Kernfälle und 596 Fälle am Prüfbau grün (nachgestellter Server); am echten lokalen
  Stapel alle fünf Skripte und die Durchgänge der Prüfung zu beiden Befunden, gegen `d951eec9`. Volle Telefonreihe nicht wiederholt.
- Angepasste Prüffälle: «Monate aus … endgültig entfernt» stellt das Gerät jetzt wirklich 91 Tage weg. `tests/real/abgleich-abschluss.mjs`, Fall «Zeilen
  gelöscht», verlangt jetzt die Frage und danach beide Personen getrennt; vorher ging die Person dort und nur ihr Ungesendetes wurde gesichert.
- Nicht berührt: Leert der Inhaber sein Konto, verschwindet der Teambestand wie bisher vom Gerät der Trainerin; Ungesendetes bleibt dort gesichert.

**Nachprüfung von 4bba4c783 nicht bestanden, drei Befunde behoben** (26.12., erneute Nachprüfung offen; Fälle in `tests/sync-geraeumt-einzeln.spec.ts`, zuerst rot):

- Abriss oder voller Speicher beim Fragen: Die Person hier galt danach als neu und ging ungefragt hinauf. Jetzt steht zuerst die Frage, zusammen mit
  der Vormerkung «nach dem Ja trennen» (`askFirst.ts`); vorher wird nichts geändert. Geprüft mit Abriss an 16 Schreibstellen und vollem Speicher.
- Am anderen Gerät umbenannt und ein Eintrag dort gelöscht: keine falsche Löschmeldung und keine doppelte Person mehr. Ein anderer Name allein macht
  keine andere Person. Kehrseite: Zwei Personen mit genau gleichem Anlagezeitpunkt und ohne eigene Kennung gelten als dieselbe. Der bisherige
  Prüffall dazu ist entfallen, er verlangte das Gegenteil.
- Meldet der Server das Leeren (`my_data_deleted_at`), wird jetzt gleich getrennt, auch ohne Namen und auch, wenn jemand erst nach der Frage beginnt.
- **Unabhängige Nachprüfung von `8848533ad` bestanden** (26.12., nachgestellter Server und Prüfbau; echter Stapel und volle Reihe dabei nicht gefahren).
  Auflage: `person_uid` vor der App einspielen. Ohne die Spalte geht nach 85 Tagen und mehr ein Körperwert ungefragt in die neue Person, und eine Notiz
  verschwindet ohne Sicherung (schon vorher so).
- Grenze, so gewollt: Ein dort gelöschter Tagebuchtag verschwindet auch hier, ohne Sicherung; die Löschung ist belegt. Hier Geändertes wird erfragt.
- Grenze ohne Prüffall: Gleicher Anlagezeitpunkt und hier keine Personenkennung gilt als dieselbe Person (praktisch nur bei derselben eingespielten,
  dann umbenannten Sicherung).
- `settled()` in `tests/syncServer.ts` war auf der noch leeren Seite sofort erfüllt und wartet nun auf sichtbaren Inhalt. Keine Zusicherung geändert.
- Nachweise, selbst gefahren: 2.000 Zufallsläufe ohne Fehler, 1.278 Kernfälle grün, am Prüfbau 265 Browserläufe grün (10 übersprungen: Fälle mit
  einer früheren Fassung, ohne deren Bau). Am echten lokalen Stapel alle fünf Skripte gegen `d951eec9` wie erwartet. Die volle Telefonreihe lief nicht.

**Nachprüfung von 4fbfe4f32 nicht bestanden, behoben** (26.12., erneute Nachprüfung offen; `tests/sync-geraeumt-einzeln.spec.ts`, zuerst rot):

- Aktualisiertes Gerät, Konto geleert, unter derselben Kennung steht jemand Neues: Gezählt werden jetzt alle Datenarten, auch Körperwerte und Ergebnisse. Es
  wird gefragt. Getrennt wird erst nach dem Ja, beim ersten Abgleich (siehe nächster Abschnitt); die frühere Aussage, die Person bekomme ihre eigene
  Kennung schon vor der Frage, galt nicht auf jedem Weg. Heissen beide gleich, werden sie nach dem Ja wie bisher zusammengeführt.
- «Deine Daten im Konto sind gelöscht» steht auf diesem Gerät nur noch, wenn eine Person fehlt, dort belegt jemand anderes steht oder das meiste Frühere
  fehlt. Fehlt Einzelnes (eingespielt oder dort gelöscht), wird je Eintrag gefragt; bis dahin bleibt er hier und geht nicht hinauf.
- «Auch hier löschen» und das Entfernen einer Person, die dort ohne Vermerk fehlt, legen zuerst eine Sicherung ins Profil; gelingt sie nicht, bleibt alles.
  Der Text der Frage und der Sicherung sagt das, in allen 8 Sprachen. «Alle Daten löschen» im Profil löscht unverändert ohne Sicherung.
- Grenze ohne Vermerk am Server: Hat jemand gewöhnlich das meiste gelöscht und ist das geräumt, fragt ein lange nicht benutztes altes Gerät nach dem
  ganzen Konto. Sicher unterscheiden liesse sich das nur mit einem Zeitpunkt des Leerens am Server (Migration, nicht gebaut).
- **Einspielreihenfolge:** Migration `person_uid` vor der App. Fehlt die Spalte, das Konto wurde geleert und die Kennung neu vergeben, können nach über
  80 Tagen Angaben zweier Personen zusammenfliessen. Nur festgehalten, nicht behoben.
- Angepasster Prüffall: «B2 mit einem Tagebucheintrag am Tag einer Einheit» erwartet die Frage nach diesem Tag statt nach dem ganzen Konto.
- Nachweise, selbst gefahren: 2.000 Zufallsläufe ohne Fehler, 1.269 Kernfälle grün, am Prüfbau 595 grün, einer rot (`kontobindung`, «geht der Wechsel nicht»: ein
  Bestand war noch nicht beiseitegelegt; danach 12 von 12 Wiederholungen grün; vermutlich ein Wettlauf im Prüffall, siehe oben). Am echten lokalen Stapel alle fünf Skripte gegen
  `d951eec9`, dort neu der Abschnitt G mit einem Gerät, das wirklich von der ausgelieferten App kommt. Volle Telefonreihe nicht wiederholt.

Nur gegen `main` statt gegen die ausgelieferte App (`d951eec9`, Schema 48) liefen: die Durchgänge mit echten Apps auf den drei Quellzweigen und die erste
Probe der Migrationsreihenfolge. Beides ist hier gegen `d951eec9` wiederholt.

## Stand 25.12., 13:00

Bericht: [sprint/berichte/2026-12-25_1300.md](sprint/berichte/2026-12-25_1300.md).
- Berechtigungskorrektur einspielen (freigegeben; Bestätigung der Datenbankverbindung steht aus).
- Sofortkorrektur auf dem ausgelieferten Stand: unabhängig prüfen, dann erneut zur Freigabe vorlegen.
- Zusammenführung, 2000 Läufe, Nachfrage auf dem zweiten Gerät.
- Design: Fotorechte; Umbrüche bei grosser Schrift (013, 056, 098, 104); eigener Prüffall für die Empfehlungsregel.

## Stand 25.12. — Design 17B, gemeinsame Bausteine (`cloud/design-17b-gesamt`, gebaut, nicht abgenommen)

- Nach der Betreiberbewertung geändert: 001, 007, 098, 102, 104, dazu Schrift der Knöpfe in rem und Tastaturfolge auf 002 bei niedrigem Schirm. Eine gemeinsame Empfehlungsregel für 001, 007, 056.
- Offen beim Betreiber: Designabnahme; eigener Bildbestand nach [BILDBEDARF-106](design/BILDBEDARF-106.md) (Platzhalter bleiben, nichts wird beschafft).
- Bildschirmtastatur nur in Emulation geprüft (390×420), nicht am Gerät.
- Gruppe 3 «Ergebnisse» (014–019, 021, 022, 025, 026, 054, 068, 082–084, 086) nach Entwurf gebaut, ungeprüft durch Dritte; a11y-axe nur für «athlet hell 390». Offen: Zeitraumwahl im Verlauf (fünf statt vier Stufen), Trainingseinheiten im Kalender und Zeitraumwahl im Bericht (neue Funktionen); `tests/checkin.spec.ts:105` scheitert zwischen 23 und 24 Uhr UTC (Prüffall rechnet den Tag in UTC).
- Hitzehinweis: auf dem ausgelieferten Stand fehlt der allgemeine Hinweis für hitzeempfindliche Tests ganz (Betreiber).
- Erste Funktionsgruppe «Testtermine» (004, 009, 010) nach Entwurf gebaut. a11y-axe lief dafür nicht (Laufzeit). Nächste: 003, 005, 006, 008, 011, 012, 079; der Rohbau `cloud/design-diagnostik-2` weicht vom Entwurf ab und ist nicht übernommen.
- 003: Der Entwurf zeigt schlanke Zeilen; bestehende Prüffälle verlangen Testkarten mit Status und Startknopf. Vor dem Umbau zu entscheiden.
- Die zwei am Designzweig gescheiterten Prüffälle sind geklärt: `playerTools` hing am Wochentag des Prüftags (Prüffall, in der Integration schon behoben), `leistungsbewertungAnsicht` suchte volle Daten statt Monat und Jahr (Entwurf 007).

## Stand 24.12., 19:00

Bericht: [sprint/berichte/2026-12-24_1900.md](sprint/berichte/2026-12-24_1900.md). Offen beim Betreiber: Planen aus
Gruppenvergleich; Einspielen der Rechtekorrektur nach Prüfung; Fristen für Vermerke; Zuordnungskorrektur ohne Zugang;
«Abgleich aus»; rechtliches Lesen der Datenschutzerklärung; Freigabe für `basis-14` in der alten Sitzung.

## Stand 24.12., 08:30 UTC — eine zentrale Sitzung

SRV, HOT, APP und INT sind im gemeinsamen Kandidaten aufgegangen (oben).

Alle früheren Sitzungen haben gesichert und die Arbeit eingestellt. Eine Ausnahme: ein Zusammenführungsstand zu
`basis-14` (4aa73f2f) liegt nur noch im Container der Sitzung «Trainingspläne 2». Nichts ist abgenommen oder ausgeliefert.

| ID | Ziel | Schreibbereich | Basis | Stand | Nachweis | Nächster Schritt |
|---|---|---|---|---|---|---|
| DSG | 106 Ansichten; Vergleiche 001–104 | `cloud/design-stand` ef36417b, `design-behebung-7` | — | pausiert | 2 Ansichten bestanden, 5 mit Mängeln, 1 nicht | behebung-7 prüfen; Entwurfsspalte |
| WIS | Diagnostik, Wissenschaft | — | — | nach P0 | — | Monatslauf |

**Wartet auf den Betreiber:** Monatslauf in diesen Chat legen? · Referenzarchive kurz per Link freigeben ·
Personen-Löschvermerke länger als 90 Tage? ·
Frist für unentschiedene Eingaben · Löschung bei abgewiesener alter App · Einträge der Trainerin nach Widerruf.

## Stand 24.12. — Serverschutz vor alten Apps (`cloud/serverschutz-alte-apps`)

Migrationsentwurf, nicht eingespielt, nicht abgenommen. Ausführlich in [sprint/SERVERSCHUTZ.md](sprint/SERVERSCHUTZ.md).

| Offen | Wer |
|---|---|
| Fremdprüfung sagte Nein; F2–F4 nachgebessert, erneute unabhängige Prüfung offen | Prüfung |
| F1: nach «Diesen Bestand hochladen» und Aktualisierung geht der neuere Wert ohne Frage verloren (Fehler der neuen App) | Entwicklung (P0-A5) |
| Löschmerker `20261223230000`: Kennungen über 90 Tage hinaus behalten, ja oder nein? Danach Rechtstexte prüfen | Betreiber |
| Offene Messungen: SRV-1 mit echten Apps, Gesundheitsschicht, Gleichzeitigkeit | Prüfung |
| Stufe B erst nach Auslieferung einer App mit Kopf `kydon-schema/<n>` einspielen | Betreiber, Entwicklung |

## Stand 24.12., 07:00

Letzter Bericht: [sprint/berichte/2026-12-24_1300.md](sprint/berichte/2026-12-24_1300.md).

| Offen | Wer |
|---|---|
| Abgleich: MT-1 (stiller Verlust ohne Einwilligung), MT-2/KE (Kennung verrät Eingaben), Startpaket über 1500 KB, echte Datenbank, 2000 Läufe auf dem Endstand | Entwicklung, Prüfung |
| Kontowechsel `ccabc333`: unabhängige Prüfung, Saat 23 | Prüfung |
| Voller Gerätespeicher: Einbau in den neuen Kern | Entwicklung |
| Design: drei schwere Fachmängel, Nachprüfung, Referenzbilder | Design, Betreiber |
| Ausgelieferte App: Einwilligung im Team wird überschrieben | Betreiber (Entscheidung), Entwicklung |
| Fragen I.1–I.5 aus dem Bericht | Betreiber |

## Stand 24.12. — Abgleich abgeschlossen (Zweig `cloud/abgleich-abschluss`)

Im Nachbau und am lokalen Stapel mit echter alter und neuer App geprüft: **keine Abnahme**, eine unabhängige Nachprüfung steht aus.

- Behoben (F1): Ein altes Gerät machte aus neueren 77 kg / 182 cm nach der Aktualisierung still 80 / 180. Jetzt wird gefragt. Mit echten Apps gemessen, mit und ohne «Diesen Bestand hochladen», Messung kommt an.
- Behoben (N2): Eine geräumte Person entsteht nach der Aktualisierung nicht mehr ohne Frage neu.
- Gebaut: Aufgehobene Eingaben alter Apps werden bei jedem Abgleich gefragt, auch solche ohne Zeile im Konto und ganze Tage (Serverstand `3653db6f`). `delete_person` mit `held` und `health`, 409 je Person.
- Gebaut (TW-i, TW-j): feste Personenkennung, Schema 58, Migration `20261223240000_person_uid.sql`. **Nicht eingespielt.** AZ5 unverändert grün.
- **Folge für den Betreiber:** Wer heute schon mit einem mitgenommenen Bestand im Team ist, wird einmal gefragt, welcher Eintrag er ist. Bis zur Antwort ruht sein Gesundheitsabgleich im Team, auch ein Widerruf wartet. Die Antwort gilt je Gerät und lässt sich berichtigen (Entscheidung 2 vom 24.12.); für alle Geräte und mit Protokoll erst, wenn der Server sie führt ([Vertrag](sprint/SERVERVERTRAG-ZUORDNUNG.md)).
- **Reihenfolge:** Serverschutz A und B, `person_uid`, dann die App, danach Stufe B und C. Ohne die Spalte gleicht die App ab, vergibt aber keine Kennungen.
- Behoben: Belegt eine ältere App einen Grabstein im eigenen Konto neu, legt ein Gerät, das die Löschung nicht mitbekam, die alte und die neue Person nicht mehr zusammen; Ungesendetes liegt als Sicherung im Profil. **Grenze:** Das gilt für Personen mit Personenkennung. Wer von früher keine trägt, ist dort weiterhin nicht zu unterscheiden (Zeitpunkte trennen auch zwei Geräte desselben Menschen).
- Behoben nach der Fremdprüfung (`f83eecbd`), eigene Prüfung, **keine Abnahme**: FA1 bis FA7. L3: Das noch unsichtbare Anmeldeformular nahm Eingaben an und verlor sie; jetzt ist es bis dahin auch für Hilfsmittel nicht da.
- Betreiberentscheidungen vom 24.12., App-Seite gebaut, **keine Abnahme**:
  - (1) Erstabgleich ohne Dateien: Neue Konten gleichen von selbst ab; ein Bestand ohne Besitzervermerk wird vor dem Öffnen gefragt («meins» / «nicht meins»), ohne Antwort geht nichts hinaus (`OwnerQuestion`, war schon da).
  - (2) «Das stimmt nicht» am Eintrag im Team hält den Gesundheitsabgleich an und fragt neu. Eine Antwort schreibt keine Kennung mehr. **Offen:** Server führt Zuordnung und Protokoll; bis dahin je Gerät. Antworten älterer Fassungen stehen als Kennung am Server und wirken auf anderen Geräten weiter, bis man sie dort bestreitet. Was unter falscher Zuordnung für jemand anderen eingetragen wurde, muss ein Mensch heraussuchen.
  - (3) Datenschutzerklärung unterscheidet Widerruf und Löschung (DE, EN; anwaltliche Prüfung steht aus). Widerruf der Zweitschrift und einer Kategorie mit Nachweis des Servers; «entfernt» steht nur da, wenn er nichts mehr zählt. Auch einzelne Löschungen hinterlassen einen Nachweis. **Offen, Server:** Die Löschfunktion vergleicht die Fassung nicht (schmales Zeitfenster, `SERVERVERTRAG-ZUORDNUNG.md`).
  - (5) Hinweis auf Unentschiedenes mit Prüfen und «Später entscheiden» (ein Tag), Aufgehobenes mit «Übernehmen» / «Verwerfen». Die App löscht nichts davon selbst.
  - (6) Personen löscht im Team nur der Inhaber in der Teamverwaltung; Mitglieder senden keine Löschung mehr. Der Server setzt es auch gegen ältere Apps durch (`owner_only`), sobald seine Migrationen eingespielt sind.
  - Falsche Personenzuordnung (19:00): In der App nur beantragen (Umzug zwischen Konten, mit Stand), melden und anhalten; der Betreiber entscheidet. **Offen:** wie er Identität und Berechtigung prüft, und wie eine Berichtigung von «wer bin ich im Team» auf das Gerät kommt; bis dahin bleibt ein bestrittener Eintrag angehalten. In `src/data/operator.ts` fehlt die Adresse des Betreibers, die Meldung verweist auf das Impressum.
  - Teamverwaltung: Was Trainer gelöscht haben, holt der Inhaber 90 Tage lang zurück oder löscht es endgültig. Freitext, Fotos und Gesundheitsangaben sind sofort weg. **Offen, rechtlich:** die 90 Tage gehören in die Datenschutzerklärung.
  - Ein Bestandswechsel, bei dem die App dazwischen geschlossen wurde, wird beim nächsten Start nachgeholt (`ResumeSync.tsx`); vorher blieb das Gerät in der Ersteinrichtung.
  - Angebunden an `cloud/serverschutz-alte-apps` (`e5a03944`), nur am lokalen Stapel gelaufen (`tests/real/schnittstellen.mjs`). Beide Zweige sind noch nicht zusammengeführt.
- `tests/autoSync.spec.ts` ist wieder grün. Der Fall zum fremden Bestand prüft jetzt beide Lagen seit K-043: beiseite gelegt, oder gemeldet, wenn das misslingt.
- Kontolöschung kann bei gleichzeitigem Schreiben an einer Verklemmung (`40P01`) scheitern: Die Datenbank nimmt den Schritt zurück, die App meldet «nicht gelöscht» und lässt es erneut versuchen (`tests/geraet-raeumen.spec.ts`). Ob das Konto nach `begin_account_deletion` (Entwurf) dabei gesperrt zurückbleibt, ist nicht geprüft; vor dem Einspielen klären (Serverseite).

## Stand 23.12., nachts — Tagesregel eingebaut (Zweig `cloud/p0-a2-einbau`)

Nur gegen den nachgestellten Server, ein lokales Postgres und den lokalen Stapel geprüft: **keine Abnahme**. Übergabe mit allen Zahlen: [sync/UEBERGABE-P0-A2.md](sync/UEBERGABE-P0-A2.md).

- **Wartet auf die Fremdprüfung:** die Tagesregel in der App (Schema 54). Die Migration `20261223100000_series_day_lists.sql` hat sie nachgeprüft, TR1 ist behoben. **Bis dahin nichts ausliefern und nichts einspielen.** Danach die Migration vor der App, nur nach Freigabe des Betreibers.
- Behoben: Ein Gerät setzte in 91 von 903 Abfolgen einen Tagebuchwert still zurück ([sync/RESTE-STUFE1.md](sync/RESTE-STUFE1.md)).
- Behoben, wartet auf die Fremdprüfung: S1a, H1, L1c, der Rückweg geräumter Angaben aus dem Team (TD, TE), der Platzbedarf der Tageslisten (TB-a) und gelöschte Personen bei abgewiesener App-Fassung (426). «Aus dem Team entfernt» (20b, 21) und L1c ohne Migration B auch am echten Stapel grün, das Übrige nur im Nachbau. Tabelle: [sync/UEBERGABE-P0-A2.md](sync/UEBERGABE-P0-A2.md).
- Behoben, nur im Nachbau: Nach etwa 80 Tagen Abwesenheit und einem halb gelöschten Konto leerte sich ein Gerät still (L1d). Es fragt jetzt je Person. Die Auslieferung hängt dafür nicht mehr an Migration B.
- **Zusammengeführt am 24.12. auf `cloud/p0-a2-integration-2`** (Kern, `cc842b33`, Kasse `97fee6d5`, KL-1 `4fb61e28`), nicht in `cloud/integration` übertragen. Wartet auf die Fremdprüfung: halb gelöschtes Konto auf den Nebenwegen und die angepassten Prüffälle. Zahlen in der Übergabe.
- Offen: `ce5b3a10` (Abosuche über die Konto-Kennung) nachprüfen, dann übernehmen.
- Offen: L1c mit Migration B am echten Stapel (Entwurf nicht eingespielt), KL-d, H3; danach Zusammenführen mit `cloud/b-kontosicht`.
- **Behoben, nur im Nachbau** (`cloud/p0-a5-koerperwerte`, Schema 55, keine Server-Migration): Wurde ein Körperwert oder eine Profilangabe geleert und gleich wieder eingetragen, überschrieb ein anderes Gerät ohne Netz das ohne Frage (970043). Athletenangaben und Trainingsblöcke hatten dieselbe Lücke. Jetzt wird gefragt. Offen: Nachprüfung durch eine andere Sitzung und der Lauf am echten lokalen Stapel. [sync/AUFTRAG-KOERPERWERTE.md](sync/AUFTRAG-KOERPERWERTE.md)
- **Behoben, nur im Nachbau (GZ-1, Gesundheitsangaben):** Ging beim Anlegen eine Uhr vor, trugen zwei Geräte bei der nächsten Änderung dieselbe Zeit, und eine Fassung ging still verloren. Der Folgestempel ist jetzt eindeutig (`later` in `healthConsent.ts`). Rest: Eine App ohne diese Änderung vergibt weiter «eine Millisekunde später»; ändern zwei solche Apps denselben Eintrag, bleibt die Lücke, bis eine aktualisiert ist. Nachprüfung durch eine andere Sitzung steht aus.
- **Behoben, nur im Nachbau** (Schema 56): Messergebnisse, Trainingseinheiten und alles Übrige, das als Ganzes verglichen wird, hatten dieselbe Lücke (`tests/reste-datensaetze.spec.ts`). Ohne Einwilligung verriet die Kennung zudem, dass etwas Gesundheitsnahes eingetragen wurde (Funde KE, MT-1, MT-2); jetzt bleibt dieser Teil auf dem Gerät. Nachprüfung steht aus.
- **Behoben, im Nachbau geprüft:** Stiller Verlust beim Aktualisieren eines alten Geräts. «Diesen Bestand hochladen» vermerkte in der ausgelieferten App den fremden Stand als gesehen, ohne ihn zu holen. Kam das Schreiben danach nicht an (Serverschutz Stufe A oder kein Netz), ersetzte nach der Aktualisierung das alte Gewicht 80 die neueren 77 ohne Frage. Der Vermerk gilt jetzt nur noch, wenn der Stand im Konto von diesem Gerät stammt; sonst wird gefragt (`tests/seitenlesen-ausgeliefert.spec.ts`). Messung mit echter App und echtem Stapel steht aus.
- **Gebaut, nur im Nachbau:** Eine Person löscht die App über `delete_person` (Migration B): Der Server prüft Dokument, Zeitreihen und Gesundheitszeilen in einem Zug. Trug bisher ein anderes Gerät im letzten Augenblick etwas ein, ging es im Konto mit; jetzt wird gefragt (`tests/person-loeschen-server.spec.ts`). Fehlt die Funktion am Server, löscht die App wie bisher. Offen: Die Migration ist ein Entwurf (`cloud/serverschutz-alte-apps`) und nicht eingespielt; App und SQL liefen noch nie zusammen am echten Stapel. Im Team sieht der Server die Gesundheitszeilen des Inhabers nicht, wenn ein Mitglied dessen Person löscht.
- **Zusammengeführt, nur im Nachbau geprüft (24.12.):** `cloud/p0-a5-koerperwerte` enthält den Kontowechsel (`ccabc333`, Schema 57). Kein unerwarteter roter Fall: Kern 2874 wie erwartet, 16 übersprungen; Zufall mit zweitem Startwert 51; Browser 1117, 7 übersprungen; `npm run security` ohne Fehler. Nicht am echten Supabase-Stapel gelaufen, keine Abnahme.
- **Offen, Serverseite:** `delete_person` übersieht im Team die Gesundheitszeilen des Inhabers.
- Behoben (Startwert 2100217): Löschte jemand einen Eintrag, während der Lauf nach ihm fragte, blieb eine Frage ohne Inhalt stehen.
- Startpaket unter der Grenze: 1475 statt 1523 KB (Grenze 1500). Nachgeladen wird die Übersicht nur, wenn es Ergebnisse gibt, aber noch kein bewertetes. Der Stand davor lud sie auch ohne jede Messung nach; dann wartete die erste Seite der App auf ein zweites Paket (`tests/startKette.spec.ts`).
- Prüffall `fremdpruefung-nachfolge` (NT) ist selten zufällig rot: Sein Muster «7.25» trifft auch Serverzeiten. Der Kern ist nicht betroffen.
- **Entscheidung des Betreibers:** Weist der Server eine alte App ab und hat inzwischen ein anderes Gerät etwas geschrieben, wartet die Löschung einer Person bis zum Aktualisieren, statt Ungesehenes mitzulöschen. Soll das so sein?
- **Entscheidung des Betreibers:** Trägt eine Trainerin nach einem Widerruf neu Schlaf oder Befinden ein, bleibt es im Konto. Soll das so sein?

## Stand 23.12., mittags — Widerruf und offene Rückfragen im Abgleich (Zweig `cloud/p0-nachtrag`)

Nur gegen den nachgestellten Server geprüft: **keine Abnahme**. Fälle: `tests/widerruf-festgehalten.spec.ts`, `tests/sync-fangnetz.spec.ts`, `tests/sync-zufall.spec.ts`; für die echte Datenbank geschrieben, noch nicht gelaufen: `tests/real/widerruf-rueckfrage.real.ts`.

- Behoben (Datenschutz, schwer; auch in allen Ständen davor): War auf Gerät B eine Rückfrage zu einem Tagebuchtag offen, der nur Schlaf und Befinden trägt, und wurde auf Gerät A die Einwilligung widerrufen, schrieb B die festgehaltene Fassung danach wieder ins geräumte Konto.
- Behoben: Bleibt nach dem Widerruf von einer Rückfrage nichts Sichtbares übrig, verschwindet sie. Hat jemand den Tag gelöscht und ist nur der Wortlaut der Einwilligung neu, ruht sie und steht nach dem Ja wieder da; vorher kam der gelöschte Tag still zurück.
- Behoben: Ein Tag oder Körperwert, der auf einem Gerät gelöscht und auf dem anderen geleert wurde, löst keine Rückfrage mehr aus.
- Behoben: War das Dokument eines Athleten im Konto unlesbar, übersprang das Gerät auch dessen Trainingszeilen, und sie fehlten dort für immer. Sie gleichen jetzt weiter ab.
- Behoben (Datenverlust, schwer; auch in allen Ständen davor): Stand derselbe Tagebuchtag unter zwei Kennungen mit verschiedenem Gewicht und brach das Schreiben nach dem Zusammenführen ab, löschte der nächste Lauf die Zeile des anderen Geräts, ohne dass es den Tag unter der bleibenden Kennung gab. Er fehlte danach im Konto und auf dem anderen Gerät.
- Behoben: Ein eben gesendeter und gleich wieder gelöschter Eintrag kam ohne Frage zurück, wenn die Antwort des Servers ausblieb. Jetzt bleibt er gelöscht; hat ihn inzwischen ein anderes Gerät geändert, wird gefragt.
- Die Zufallsprüfung bricht jetzt an jeder Anfrage, zwischen zwei Zeilen, nach jedem Speichern und bei vollem Speicher ab, lässt mitten im Lauf das andere Gerät abgleichen oder etwas eintragen, und prüft nach jeder Anfrage: Aus dem Konto verschwindet nur, was ein Mensch gelöscht hat; «abgeglichen» meldet nur, wer dem Konto entspricht.
- Behoben (Architekturprüfung, schwer): Las ein Gerät mehr als 500 Einträge in Seiten und änderte ein anderes dazwischen einen schon gelesenen, galt hier auf Dauer die alte Fassung, und die nächste Änderung überschrieb die neue ohne Frage. Dazu bei mehr als 500 Personen: Räumte der Dienst zwischen zwei Seiten einen alten Löschvermerk, verschwand eine Person für einen Lauf vom Gerät.
- Behoben (am echten Stapel gefunden, W5): Nach einem Widerruf lud ein zweites Gerät mit der **ausgelieferten App** Schlaf und Befinden wieder hoch, und sie blieben im Konto, auch nachdem es aktualisiert war. Jetzt räumt es beim ersten Abgleich nach, was von ihm stammt, auch wenn ein anderes Gerät die Zeile seither ergänzt hat. **Bleibt offen:** Solange dieses Gerät nicht aktualisiert ist, liegen die Angaben dort; das kann nur der Server verhindern (alte Fassungen abweisen). Wird die alte App gelöscht statt aktualisiert, findet kein Gerät mehr, was von ihr stammt.
- Behoben (Zufallsprüfung, schwer): Blieb die Antwort auf eine Änderung aus und nahm die Person sie danach hier zurück oder leerte sie, während ein anderes Gerät etwas Drittes eingetragen hatte, galt das Dritte ohne Frage. Bei einem Tag, dessen einzige Angabe hier geleert wurde, kam sogar der eigene alte Wert zurück. Jetzt gilt für alle Einträge: Steht dort nicht das Gesendete, wird gefragt, sobald das Eigene abweicht.
- Behoben (Architekturprüfung, schwer, betrifft jede Auslieferung): Beim **Aktualisieren der ausgelieferten App** überschrieb der erste Abgleich still, was ein anderes Gerät geändert und die alte App nie geholt hatte; hier offline Geleertes kam umgekehrt still zurück. Die alte App hat nicht festgehalten, was sie kannte. Belegt gilt jetzt nur, was dieses Gerät selbst zuletzt schrieb; bei allem anderen, das verschieden ist, wird gefragt. Gemessen am Nachbau: 200 Einträge auf einem Gerät, vier davon seither geändert, keine Frage; zwei Geräte, abgeglichen, keine Frage. **Zur Kenntnis:** Je Tag, den zuletzt ein anderes Gerät schrieb und der hier seit dem letzten Abgleich geändert wurde, kommt einmal eine Frage. In der alten App Gelöschtes ist nach dem Aktualisieren wieder da, denn sie hat das Löschen weder gesendet noch vermerkt.
- Behoben (Architekturprüfung): Schloss die Seite genau zwischen dem Speichern der Daten und dem des gemeinsamen Stands, galt eben Geholtes als hier eingetragen, und was ein anderes Gerät danach leerte, kam ohne Frage zurück. Der neue Stand ist jetzt vorher vorgemerkt und gilt nur, wenn genau dieser Bestand gespeichert ist. Fehlt der Platz dafür, entfällt der Vermerk, nicht der Abgleich.
- Behoben (Fremdprüfung U1): Gab der Abgleich einer Person eine **neue Kennung**, weil im Konto unter ihrer alten jemand Gelöschtes stand («athlete-1» heisst die erste Person jedes frischen Geräts), galt sie im offenen Fenster als «nicht mehr in deinem Bestand», und eine neue Messung wurde eine Sicherung statt eines Eintrags. Sie gilt jetzt als dieselbe Person, wenn Name und Zeitpunkt des Anlegens eindeutig übereinstimmen; angefangene Werte, Gruppentest, Kiosk, Testtage, ein zweites Fenster und die laufende Einheit ziehen mit, auch über ein Neuladen. Passt es nicht eindeutig, bleibt es beim Hinweis.
- **Offen, zum Teil mit stillem Verlust:** die bekannten Reste von Stufe 1, je mit Prüffall und einem Satz, was der Nutzer erlebt: [sync/RESTE-STUFE1.md](sync/RESTE-STUFE1.md). Behoben, Nachprüfung steht aus: Ein eingefrorenes zweites Fenster hielt den Abgleich ohne Hinweis an; jetzt sagt es die App nach zwei Minuten. Die weitere Arbeit (Gesundheitseinträge, Zufallsläufe): [sync/UEBERGABE-STUFE2.md](sync/UEBERGABE-STUFE2.md).
- Neu (Fangnetz nach AB-3): Ergibt das eigene Zusammenführen etwas Unlesbares, wird nur das betroffene Feld nicht übernommen und als Rückfrage gezeigt; geht auch das nicht, wird nichts gespeichert und nichts gesendet, und der Abgleich meldet einen Fehler.
- Zur Kenntnis: Übersteigt eine Liste erst durch das Zusammenführen die Obergrenze (etwa 150 eigene Übungen), steht der Abgleich dieses Athleten mit Fehlermeldung, bis jemand sie kürzt. Vorher ging der unlesbare Stand ins Konto.

## Stand 23.12., vormittags — Voller Gerätespeicher (Zweig `cloud/kandidat-abgleich`)

- Behoben (M5, M6 der Fremdprüfung), wartet auf deren Nachprüfung: Konnte eine neuere Fassung bei vollem Speicher nur noch in die Zweitschrift schreiben, überschreibt ein Fenster der alten Fassung sie nicht mehr. Es ist gesperrt und bittet um Neuladen. Muss in der ersten Auslieferung stecken: Den Schaden richtet immer die alte Fassung an.
- Behoben (M9): Bei ganz vollem Speicher hing die Anmeldung. Die App hält jetzt 12 000 Zeichen dafür frei (`kydon.reserve`); fehlen auch die, nennt sie den Grund.
- Behoben: Bei ganz vollem Speicher ging auch ein Widerruf der Einwilligung still verloren (die alte Zustimmung blieb stehen), ebenso «Abgleich aus», der Besitzer des Bestands und der Vermerk einer gelöschten Person. Diese Einträge nutzen jetzt denselben freigehaltenen Platz.
- Behoben (R1): Weist der Server eine zu alte Fassung auch beim Erneuern der Anmeldung ab, bleibt man angemeldet.
- Behoben (AB-1 und AB-3 der Abnahme, schwer): Wurde das letzte eigene Ziel, der letzte eigene Testabstand oder die letzte eigene Altersgrenze entfernt oder eine Auswahl im Profil geleert (Leistungsniveau, dominante Seite, Geburtsdatum, Geschlecht; AB-3), war der Athlet auf dem anderen Gerät unlesbar und der Abgleich stand dort dauerhaft.
- Behoben (AB-2): Ziele und Abstände für verschiedene Tests, auf zwei Geräten gesetzt, bleiben beide. Bei zwei Fassungen desselben Ziels nennt die Rückfrage das Ziel.
- Offen: Noch ohne den freigehaltenen Platz schreiben die laufende Einheit, die Merkstände der verschlüsselten Gesundheitsschicht und der Vermerk «Kopien noch zu räumen» (Bearbeiter des Abgleichs).

## Stand 23.12. — Wechsel der App-Fassung (Zweig `cloud/umbau-fassungswechsel`)

- Behoben, wartet auf die Fremdprüfung: Ein offenes Fenster der heute ausgelieferten App hätte die neue Fassung erst übernommen, wenn alle Fenster geschlossen sind. Jetzt löst die erste neue Fassung die alte sofort ab (`public/sw-uebernahme.js`); danach wartet jede weitere wieder auf den nächsten Bildschirmwechsel. Muss vor der ersten Auslieferung übernommen sein.
- Bei dieser einen Ablösung lädt das alte Fenster sofort neu, auch mitten in einer Eingabe, wie heute bei jeder Auslieferung. Das entscheidet die alte App; von der neuen aus lässt es sich nicht verhindern. Auslieferung deshalb in einer ruhigen Stunde.
- Behoben: Mit zwei offenen Fenstern lud die Übernahme in einem auch das andere neu. Und eine verspätete Übernahme lädt nicht mehr von selbst.
- Behoben nach der Fremdprüfung (L1, L2), wartet auf deren zweite Runde: Hebt ein anderes Fenster den Bestand mit einer neueren Fassung an, löst in diesem Fenster kein Knopf mehr etwas aus; die Eingabe bleibt stehen, ein Hinweis sagt, dass sie nicht gespeichert ist (`OutdatedWindow.tsx`). Kommt ein nachgeladener Teil nicht an (Timer, Kamera), bleibt der Bildschirm stehen (`LoadablePart.tsx`).
- Behoben nach der zweiten Runde (H2, H3), wartet auf deren Nachprüfung: Eine vergessene Einheit bleibt im überholten Fenster liegen; ein offenes Dialogfenster geht mit seinem Knopf zu und gibt «Neu laden» frei.
- Entschieden 23.12.: Der Server weist alte App-Fassungen nach der Auslieferung kontrolliert ab; Konzept bei der Sitzung Supabase.
- Zurückrollen auf die bisherige App geht nicht: Sie zeigt den Einstieg wie auf einem leeren Gerät. Fehler nach der Auslieferung deshalb nach vorn beheben.
- Prüffälle `tests/fassungswechsel.spec.ts`, `tests/ueberholtesFenster.spec.ts`; nicht geprüft: iPhone, installierte App, Firefox.
- Reihenfolge der Auslieferung: Migration 20261222130000 vor der App, 20261222150000 davor oder danach.

## Stand 22.12., abends — Mehrere Konten an einem Gerät (Zweig `cloud/p0-gesamt`)

Behoben nach der zweiten Gegenprüfung: Einwilligung und Widerruf gehören dem Konto, das sie gewählt hat; ein Widerruf gilt erst als geräumt, wenn der Vermerk ihn getroffen hat; ein unbekannter gemeinsamer Stand wird nicht mehr als halber gespeichert; Sicherungen verdrängen einander nicht; Beispieldaten ersetzen weder einen Bestand mit Zielen, Schwellen oder Höchstalter noch nach einer Räumung die Zweitschrift. In einen fremden Bestand schreibt niemand mehr (`docs/architecture.md` §5). Fälle: `tests/sync-einwilligung.spec.ts`, `tests/sync-bestand.spec.ts`, `tests/sync-abmelden.spec.ts`. Nur gegen den nachgestellten Server geprüft: **keine Abnahme**.

| Was | Wartet auf |
|---|---|
| Kontowechsel am selben Gerät, Einwilligung je Konto und Räumvermerk am echten Stack nachprüfen | Echtprüfung |
| «Abmelden und Gerät leeren» entfernt auch, was für andere Konten auf diesem Gerät wartet, und einen Widerruf, den der Server noch nicht hat. Vor dem ersten warnt die Rückfrage, vor dem zweiten nicht | Betreiber |
| Nach dem Leeren eines Geräts läuft der erste Abgleich erst nach dem Einstieg an. Ein Widerruf, dessen Räumen dabei abbrach, bleibt so lange im Konto offen | Entwicklung (nach der Echtprüfung) |

## Stand 22.12., nachts — Zwei Konten an einem Gerät, Nebenwege (Zweig `cloud/p0-gesamt`)

Behoben (FP1 bis FP4, FP11 der Fremdprüfung): Meldet sich ein zweites Konto an, geht aus dem Bestand des ersten nichts mehr unter dem Namen des zweiten hinaus, weder ins Kalender-Abo noch als Push-Termin, KI-Text, Planzusage oder Freigabe. Die KI-Einwilligung gilt je Konto, ein wartender Widerruf trifft nur das Konto, das ihn erteilt hat. Gesundheitsangaben des ersten Kontos sind nicht mehr zu sehen. Aufbau: `docs/architecture.md` §5. Gegen den nachgestellten Server geprüft: **keine Abnahme**.

| Was | Wartet auf |
|---|---|
| Push am geteilten Gerät: behoben (`docs/push.md`, «Geteiltes Gerät»). War Push schon vor dieser Fassung eingeschaltet und meldet sich das Konto ab, bevor die neue Fassung einmal mit Netz gelaufen ist, bleibt seine Adresse am Server stehen, bis der Push-Dienst sie als ungültig meldet. Auf dem Gerät kommt trotzdem nichts mehr an | zur Kenntnis |
| Push am echten Browser nachprüfen: abmelden, zweites Konto einschalten, zurück zum ersten. In den Prüffällen sind Browser und Server nachgebildet | Echtprüfung |
| «Konto löschen»: Scheitert der Dienst erst beim letzten Schritt (`auth_delete_failed`), sind die Daten schon weg, das Konto besteht aber noch. Die App sagt, dass der Ausgang unklar ist, und bietet den zweiten Versuch und das Räumen des Geräts an. Die Edge Function selbst ist im Teststack nie gelaufen | Echtprüfung |

## Stand 23.12. — Jedes Konto hat seinen Platz (Zweig `cloud/p0-kontobindung`)

Entscheid K-043: Meldet sich jemand ab, sagt die App, was noch nicht gesendet ist, und bewahrt es für genau dieses Konto auf. Meldet sich ein anderes an, kommt der ganze Bestand des ersten beiseite (`docs/architecture.md` §5): das zweite sieht, ändert und sendet nichts davon und beginnt mit seinem eigenen. Kommt das erste zurück, ist alles wieder da, auch die laufende Einheit, und das Ungesendete geht hinaus. Fälle: `tests/kontobindung.spec.ts`, `tests/sync-abmelden.spec.ts`. Gegen den nachgestellten Server geprüft: **keine Abnahme**.

| Was | Wartet auf |
|---|---|
| Kontowechsel am selben Gerät mit Ungesendetem am echten Stack nachprüfen (Szenarien 13, 21, 21b, 22) | Echtprüfung |
| «Geschützt» heisst heute: die App zeigt es keinem anderen Konto. Wer das Gerät selbst auslesen kann, findet es im Klartext, wie jeden Bestand dieser App. Zusätzlich verschlüsseln? | Betreiber |
| **Bestand ohne Konto: die App fragt jetzt** «Gehören diese Daten dir?», bevor sie ihn zeigt oder sendet (gebaut am 23.12. auf Anordnung der Koordination, `store/unowned.ts`, Fälle in `tests/besitzer-rueckfrage.spec.ts` und `tests/kontobindung.spec.ts`; nicht abgenommen). Gemeint ist, wer sich in der ausgelieferten Fassung abgemeldet hat, bevor die neue kommt. Offen: ob gefragt werden soll und der Wortlaut in 8 Sprachen. Grenzen: Wer angemeldet bleibt, wird nicht gefragt; hat sich dort schon in der alten Fassung jemand anderes angemeldet, ist das nicht zu erkennen. «Ja» sagen kann jeder, der sich hier anmeldet | Betreiber, **vor der ersten Auslieferung** |
| **Löschen neben einer älteren App-Fassung** (`store/foreignStore.ts`, `domain/gone.ts`): Eine gelöschte Einheit, ein Tag oder eine Mahlzeit kommt zurück, wenn die Uhr des löschenden Geräts vor dem Anlegen stand; bei Messungen und Personen nicht mehr. Was das ältere Fenster nach einer Löschung noch einträgt, auch Name, Notiz und Profil einer gelöschten Person, liegt gesammelt in einer Sicherung; die Person bleibt gelöscht. Name, Notiz und Profil tragen keine Zeit: Hat das Fenster die Person seit dem Öffnen nicht gesehen (nach der Löschung neu geladen), entsteht die Sicherung auch, wenn sich dort nichts geändert hat. Wurde sie hier vor ihrer Löschung noch bearbeitet und das ältere Fenster löscht sie, ebenso | Betreiber: Soll eine solche Sicherung für eine gelöschte Person bleiben, oder zählt die Löschung mehr? Nachprüfung durch die Fremdprüfung |
| **Erste Person im Team** (`supabase/healthRowId.ts`, 24.12., nicht abgenommen): Die erste Person heisst in jedem Bestand gleich. Gesundheitszeilen, Freigaben und das Gedächtnis über Einwilligungen hängen aber am Konto: Im Team bekam die dortige erste Person die eigenen Befunde, ein Widerruf für sie räumte die eigenen Angaben, und wurde sie gelöscht, gingen die eigenen Zeilen auf dem Server mit. Im Team trägt sie im Konto jetzt dessen Kennung dazu; ein vor dem Wechsel gelöschter, freigegebener Befund verschwindet damit auch während der Teamzeit beim Trainer. **Wer seinen Bestand mitnimmt, ist dort selbst dabei** (TW-c, `supabase/healthSelf.ts`): Widerruf, Löschung und Freigabe treffen seine eigenen Zeilen, auch wenn er im Team eine neue Kennung bekam. **Erkannt wird sie an ihren Anlagezeitpunkten** (TW-d bis TW-h; `domain/birth.ts`): Sie reisen mit der Person und bleiben, wenn jemand sie umbenennt. Führt das Konto zwei vor der Anmeldung benutzte Geräte zusammen, behält sie beide (`origins`, **Schema 57**, Schritt 56 → 57). Fälle: `tests/anlagezeiten.spec.ts`, `tests/fremdpruefung-anlagezeit.spec.ts`. **Überholt am 24.12.:** Erkannt wird sie nur noch an der festen Personenkennung (Schema 58, oben); TW-i und TW-j sind damit behoben. Grenze: Was eine ältere Fassung schon zusammengeführt hat, trägt den verlorenen Zeitpunkt nicht mehr. Vor jedem Lauf wird nachgesehen, ob unter ihrer Kennung noch sie steht. Hat jemand sie aus dem Team gelöscht und eine andere Person die Kennung belegt, ehe das Gerät davon erfuhr, sichert es Ungesendetes und nimmt die andere frisch auf, statt beide zusammenzuführen. Ist nicht sicher, wer sie im Team ist, ruht der Gesundheitsabgleich samt Widerrufen, und der Bereich «Schlüssel und Zweitschrift» sagt es (8 Sprachen). Löscht jemand die Person aus dem Team, bleiben ihre Zeilen, solange sie im eigenen Konto lebt. Fälle: `tests/health-team.spec.ts`, `tests/health-mitgenommen.spec.ts`, `tests/fremdpruefung-teambestand.spec.ts`, `tests/fremdpruefung-teamzufall.spec.ts`, `tests/gesundheitStufe.spec.ts` (Hinweis), TW6, `freigabe-eintrag.spec.ts:139`. Prüfhelfer `person()` in `tests/syncKern.ts` gibt dafür jeder erfundenen Person ihren eigenen Anlagezeitpunkt, wie die App; vorher hatten alle denselben. Grenzen: War der eigene Bestand vor dem Beitritt nie abgeglichen, ruht der Gesundheitsabgleich auf einem zweiten Gerät bis zur Rückkehr. Beim Inhaber des Teams kann ein Gerät, das die Löschung nicht mitbekam, die alte und die neue Person unter derselben Kennung weiterhin zusammenführen (im eigenen Bestand trennt der Abgleich nicht nach Anlagezeitpunkt). Was eine ältere Fassung im Team schon vermischt hat, lässt sich nicht mehr trennen, und ein Gerät mit älterer Fassung vermischt weiter. Warum die Freigabe endete, steht erst da, wenn der eigene Bestand wieder hier ist. Die ausgelieferte Fassung vermischt ebenso, löscht dabei aber keine eigenen Zeilen (nur am Code gelesen). Am echten Stack nicht geprüft | Fremdprüfung, Echtprüfung |
| **Startpaket nahe der Grenze** (Stand vor dem Zusammenführen mit dem Abgleichkern: 1493 von 1500 KB), seit die Seite «Diagnostik» nachgeladen wird (beim Aufruf; der Service Worker hält sie auch ohne Netz bereit). Zusammen mit `cloud/srv-1-app` (0b8a2421, rund 5 KB) ist es knapp; vor dem Zusammenführen mit `cloud/p0-gesundheit` neu messen | Koordination |
| Rückfallfassung (`cloud/b-rueckfall`), während ein Bestand beiseite liegt und das angemeldete Konto noch nichts hat: Sie zeigt ihren Einstieg statt «neuerer Datenbestand», weil sie nur nach einem Bestand sucht, nicht nach `kydon.parked.v1:…`. Verloren geht nichts, zurück in der neuen App ist alles da (gemessen) | Entwicklung B |
| Der Einstieg («Eigenen Bestand anlegen») hat keinen Knopf «Abmelden»: Wer sich im falschen Konto angemeldet hat, muss dort erst etwas beginnen | Koordination |
| Was für ein Konto wartet, das nie zurückkommt, bleibt auf dem Gerät, bis jemand es leert. Nach einer Frist entfernen? | Betreiber |
| Ohne Netz abgemeldet: Am Gerät ist die Anmeldung weg, am Server läuft die Sitzung weiter, bis sie abläuft | zur Kenntnis |

## Stand 23.12. — Eine Eingabe gehört ihrer Person (Zweig `cloud/p0-gesamt`)

Behoben (Z1, Z2, Z7, Z8, Z10, Z13 der Fremdprüfung und verwandte Wege): Was für jemanden begonnen wurde, wird für diese Person gespeichert oder als Sicherung mit ihrem Namen abgelegt, auch wenn es erst fertig wird, nachdem jemand anderes gewählt ist, auch nach einem Neuladen und auch wenn sie inzwischen gelöscht ist. Mit der Rolle «Beides» stellt ein zweites Fenster das erste nicht mehr um. Ein Fenster, das noch unter dem früheren Konto offen steht, ist verdeckt, sobald sich ein anderes Konto anmeldet; die Eingabe dahinter bleibt. Die Zyklusphase am Laborbefund fragt die App nur mit der Einwilligung für den Zyklus. Aufbau: `docs/architecture.md` §5. Fälle: `tests/sync-eingabe.spec.ts`, `tests/sync-zuordnung.spec.ts`, `tests/fremdpruefung-zuordnung.spec.ts`. Gegen den nachgestellten Server geprüft: **keine Abnahme**.

| Was | Wartet auf |
|---|---|
| Damit nach einem Neuladen noch dasteht, wer verschwunden ist, merkt sich das Gerät diese Person bis zu 48 Stunden: Name, Geschlecht, Geburtsdatum und Einwilligung, sonst nichts, je Konto. Kürzer? | Betreiber |
| Ohne die Stufe und unter 18 bleiben die eigenen Gesundheitsangaben und das Peak-Week-Protokoll erreichbar: ansehen, ausgeben, löschen, widerrufen, Freigabe zurückziehen, Zweitschrift nachführen oder löschen (`features/health/OwnHealth.tsx`, Fälle `tests/gesundheitStufe.spec.ts`). Erfassen und Auswerten, Preise und Freischaltung sind unverändert | zur Kenntnis |
| Einschränkungen und Puls von Einheiten gehen wie bisher ohne die Einwilligung für gesundheitsbezogene Daten in den Abgleich, weil `athleteWithoutSensitive` es nicht führt. Der Einwilligungstext nennt den Puls von Einheiten, die Einschränkungen nicht | Entscheid Betreiber: Texte und Umfang der Einwilligung |
| Was ein Konto ohne Netz gelöscht hat, weiss nur dieses Gerät. Meldet es sich hier wieder an, wird die Löschung nachgeholt; kommt es nur an einem anderen Gerät zurück, weiss dort niemand davon | zur Kenntnis |
| Schon gespeicherte Zyklusphasen bleiben am Befund, auch ohne Einwilligung für den Zyklus; an den Trainer gehen sie nicht. Löschen? | Betreiber |

## Stand 22.12., abends — Verschlüsselter Abgleich der Gesundheitsangaben (Zweig `cloud/p0-gesamt`)

Behoben: einzeln Gelöschtes und Widerrufenes ist auf dem Server ohne Inhalt und kommt von keinem Gerät zurück; geschrieben wird nur, was noch so dasteht wie gelesen; die Geräteuhr entscheidet nur noch, wenn zwei Geräte denselben Eintrag geändert haben. Ob eine Einwilligung gilt, entscheidet keine Uhr mehr: jede Zusage hat eine Kennung, ein Widerruf trifft die Zusagen, die das Gerät kannte (W1 bis W3, E1 bis E9, G1 bis G11, P2, P3, P10 der Fremdprüfung; lokaler Bestand Version 53). Aufbau: `docs/architecture.md` §5. Gegen den nachgestellten Server geprüft: **keine Abnahme**.

| Was | Wartet auf |
|---|---|
| Fälle G1–G8 am echten Stack nachprüfen (`tests/real/gesundheit.real.ts`) | Echtprüfung |
| Migration `20261222140000_health_entries_touch_insert.sql` einspielen? Beim Anlegen setzt dann der Server den Zeitpunkt. Die App setzt sie nicht voraus | Betreiber |
| Migration `20261222150000_health_person_tombstone.sql` einspielen? Mit dem Grabstein eines Athleten vermerkt der Server dann seine Gesundheitszeilen als gelöscht, und ihre Frist von 90 Tagen läuft. Entfernt wird dabei nichts: welche Zeile die Widerrufe trägt, kann der Server nicht wissen. Zweite Sicherung, die App setzt sie nicht voraus; darum steht sie nicht in der Sammeldatei. Reihenfolge: vor oder nach der App, beides geht; `20261222130000_consent_cleared.sql` dagegen gehört vor die App | Betreiber |
| Ist unklar, ob eine Einwilligung noch gilt (Widerruf und neue Zusage auf zwei Geräten ohne Wissen voneinander, jede neue Einwilligung in einer älteren App nach einem Widerruf auf einem neuen Gerät, neue Phrase, Stand aus einer Datei, Einträge ohne jede Einwilligungszeile), hält die App die Einträge zurück und fragt im Gesundheitsprofil. Vorsichtige Fassung; soll in einem dieser Fälle etwas ohne Rückfrage gelten? | Betreiber |
| Voll greift der Schutz erst, wenn alle Geräte eines Kontos die neue Fassung haben. Eine ältere App zeigt nach Widerruf und neuer Einwilligung «widerrufen»; widerruft sie und willigt vor dem nächsten Abgleich neu ein, erfahren die anderen Geräte von dem Widerruf nichts. Schreibt sie nach einem Widerruf an den Einwilligungen, gehen die laufenden Freigaben der Kategorie. Geht die Uhr der älteren App nach, sendet sie ihren eigenen Widerruf nie: sie hält den Serverstand für neuer und übernimmt ihn. Das lässt sich nur dort beheben, durch die neue Fassung | Auslieferung |
| Bestandsgeräte beim Aktualisieren: Was in der früheren Fassung gelöscht oder widerrufen wurde und den Server nie erreichte, kommt nicht mehr still zurück. Die App hält es beim ersten Gesundheitsabgleich zurück und fragt einmal: «Auf diesem Gerät fehlen n Einträge, die im Konto noch liegen.» (Wiederherstellen / Endgültig löschen). Jeder Eintrag steht mit Art und Tag da; «Inhalt zeigen» holt Name und Wert nur zum Anzeigen, auf dem Gerät bleiben sie nicht. Was seither ein anderes Gerät hochgeladen oder geändert hat, kann neu sein und ist nicht zum Löschen angekreuzt. Was gleich aussieht, ist nicht angekreuzt und nur zusammen wählbar, bis der Inhalt es unterscheidet. Fehlt eine Kategorie ganz, fragt sie zuerst, ob deren Einwilligung noch gilt. Das trifft auch, wer nur den letzten Eintrag einer Kategorie gelöscht hat. Wortlaut in Ordnung? | Betreiber; Fälle A1, A3 am echten Stack |
| Geräte, die länger als 90 Tage weg waren: Liegt dort ein Gesundheitseintrag, den ein anderes Gerät gelöscht hat, fragt die App jetzt, statt ihn wieder ins Konto zu legen: «n Einträge liegen auf diesem Gerät, im Konto aber nicht mehr.» (Behalten / Endgültig löschen, nichts angekreuzt). Wortlaut in Ordnung? | Betreiber; Fälle in `tests/geraeumteZeile.spec.ts` |
| Freigaben von vorher haben keinen Vermerk. Ohne Phrase auf dem Gerät lässt sich nicht nachsehen, ob es einen gibt; sie bleiben, solange dort kein Widerruf bekannt ist | Auslieferung |
| Gelöschte Personen: die App entfernt ihre Zeilen in `health_entries` jetzt selbst, auch nachträglich; ein Gerät ohne Phrase vermerkt sie nur als gelöscht, dann räumt das nächste mit Phrase oder die Frist von 90 Tagen. Offen bleibt, wer den Grabstein nicht mehr sieht (älter als 90 Tage und auf keinem Gerät vermerkt), wer den Abgleich ausgeschaltet hat und wer die App nicht mehr öffnet | Betreiber |
| Ein Gerät, das länger als 90 Tage ohne Netz war, bringt Gelöschtes zurück: so lange bleibt der Löschvermerk auf dem Server | Betreiber |
| Wird ein Eintrag gelöscht, verschwindet er auch aus der Abschrift beim Trainer. Hat der Mensch andere Einträge seit der Freigabe geändert, fehlen auch diese, bis er auffrischt (die alte Fassung hat die App nicht mehr); der Bildschirm sagt, dass sich etwas geändert hat. Freigaben von vorher lassen sich nicht kürzen, sie enden mit der ersten Löschung | zur Kenntnis |
| Die Zyklusphase am Laborbefund geht nicht mehr mit der Laborfreigabe mit. Freigaben von vorher enthalten sie, bis sie aufgefrischt oder entzogen werden. Gehört sie unter die Einwilligung «Laborwerte» oder «Zyklus»? | Betreiber |

## Stand 22.12. — Abgleich: Bestand und Widerruf (Zweig `cloud/p0-bestand`)

Behoben aus `docs/sprint/GEGENPRUEFUNG-ABGLEICH.md`: Nr. 3, 4, 7, 8, 9, 11 und die Adresslänge bei vielen Athleten (Echtprüfung 20c, 20d). Nur gegen den nachgestellten Server geprüft: **keine Abnahme**.

| Was | Wartet auf |
|---|---|
| 20c und 20d am echten Stack nachprüfen (250 Athleten; Widerruf bis nichts mehr im Konto steht) | Echtprüfung |
| Migration `20261222130000_consent_cleared.sql` einspielen, **bevor** die App ausgeliefert wird; ohne sie räumt jedes Gerät einmal wie bisher | Betreiber |
| Vor der Auslieferung fünf Edge Functions mit ausliefern: `delete-account`, `create-checkout`, `billing-portal`, `change-plan`, `phrase`. Bis jetzt erlaubten sie im Browser zwei Köpfe nicht, die die App immer mitschickt (`apikey`, `x-client-info`); danach müsste der Browser den Aufruf abbrechen. Ob «Konto löschen» und Bezahlen heute draussen scheitern, ist nicht gemessen; man sieht es an der Antwort auf die Voranfrage (OPTIONS) oder in der Browserkonsole | Betreiber |
| Alte Fassungen am Server abweisen? Jede Anfrage trägt ab jetzt die Schemanummer (`X-Client-Info`). Abgewiesen wird nichts; Vorschlag und Grenzen in `ABGLEICH-REGRESSION.md` auf `cloud/s-supabase` | Betreiber |
| Widerruf eines Trainers, der im Team arbeitet: sein eigenes Konto wird erst geräumt, wenn das Gerät wieder mit dem eigenen Bestand arbeitet. Reicht das (mit Hinweis im Profil), oder soll der Server sofort räumen? | Betreiber |
| Beispielathleten und quittierte Gesundheitshinweise, die früher schon ins Konto gelangt sind, werden nicht von selbst entfernt (Hinweise: nur durch Widerruf) | Betreiber |

## Stand 24.12. — Testvorbereitung 013 (`cloud/design-r-013`, gebaut, nicht abgenommen)

| Offen | Wer |
|---|---|
| Läuferfoto fehlt: Bildregister führt `bahnlauf` als offen, die Bildkarte zeigt die ruhige Fläche | Betreiber (Bildrechte) |
| Abweichungen vom Entwurf: alle Hinweise stehen offen unter «Sicherheit und Ablauf» auf derselben Seite (Entwurf zeigt nur den Kurzhinweis); die Taste liegt bei 390 × 844 unter dem ersten Bildschirm (Zeitangabe mit Herkunft); Kennung «Test 12 min» statt «12 Minuten»; kein Rücklink (Reiter «Messen» führt zum selben Ziel) | Abnahme |
| Unabhängige Prüfung; Firefox/WebKit und echte Geräte nicht geprüft | Abnahme |

## Nachladen auf `cloud/basis-17` (Teilübernahme aus `cloud/b-nachladen-v9`)

| Offen | Wer |
|---|---|
| Nicht übernommen: späterer neuer Versuch für Wörterbücher und übriges `nachladen()`, Ablösung alter Service Worker (`sw-uebernahme.js`), 404 statt Startseite unter `/assets/` (`_redirects`, `netlify.toml`) | bei der Zusammenführung mit `cloud/b-nachladen-v9` |
## Stand 23.12. — Ziel auf der Testseite (`cloud/b-ziel-testseite`)

Die Testseite zeigt neben der Entwicklung nun auch das eigene Ziel (wie am Ergebnis). Offen: unabhängige Prüfung; Sprungprofil bleibt ohne Ziel (Betreiberentscheidung 28).

## Stand 23.12. — Betreiberentscheidungen 20, 21, 23, 28, 29, 33 (`cloud/b-texte-pflicht`)

| Offen | Wer |
|---|---|
| Sprungprofil: «instabil» heisst jetzt höchstens 1 cm zwischen leichtestem und schwerstem Sprung (je ein Ableseschritt daneben, und die Gerade liegt flach). Das Kriterium folgt aus dem Ableseschritt, nicht aus einem veröffentlichten Messfehler; alte Werte werden beim Anzeigen nicht mehr gezeigt, gespeichert bleiben sie | Abnahme, Wissenschaft |
| Alte Ergebnisse der fünf Tests mit Last ohne Strecke zählen bis zum Nachtragen in keinem Vergleich mehr (vorher: untereinander) | zur Kenntnis |
| Gruppentest: die vorbelegte Strecke erscheint erst, wenn die Zeile begonnen ist | Abnahme |
| Neuer Haftungssatz und Preistext in den sieben Fremdsprachen ohne muttersprachliche Prüfung | später |


**Betreiberfragen vom 23.12.:** alle 33 entschieden, Stand je Frage in [sprint/BETREIBERFRAGEN-33.md](sprint/BETREIBERFRAGEN-33.md). Nicht erneut vorlegen.
## Stand 25.12. — `cloud/diagnostik` (bis `d40c45b89`) in der Integration

Die ganze Telefonreihe fand 15 rote Fälle, die schon auf dem Diagnostikzweig allein rot waren. Behoben im Code: Abbruch heisst nicht «erste Messung» (`performanceAssess.ts`), Kohortenbeitrag nennt ihn «Abweichung» statt «unbekannt», eine jüngere abgebrochene HYROX-Simulation bleibt sichtbar, Wortlaut der Offen-Regel (de). Prüffälle an neuen Stand angepasst: `score`, `sessionWhy`, `abnahme-methodenklassen` Nr. 19, `langzeit-ui` (Schwerpunkt und Häufigkeit wählt der Mensch).

| Offen | Wartet auf |
|---|---|
| Diese Korrekturen und angepassten Prüffälle | Nachprüfung durch Nichterbauer |

## Stand 24.12. mittags — Diagnostik (`cloud/diagnostik`)

«Offen zur Anforderung» nur bei geprüfter Norm im unteren Viertel. Da der Bestand keine Norm hat, laufen Lücke, Heatmap-Muster und Planeinheiten als «Orientierung aus Gruppenvergleich» (unter P50) weiter und heissen überall so. Eingestuft wird nur aus Messungen innerhalb ihres Höchstalters. Fremdprüfung (`cloud/abnahme-diagnostik`): B1–B4 und B6 (Wortlaut) behoben.

Planen aus Gruppenvergleich (Entscheidung 24.12., 19:00, Punkt 1) hinter `VITE_PLAN_ADVICE=preview`: Orientierung wird vom Menschen gewählt, ergibt Methode und Tage ohne Sätze, Last, Puls und damit ohne Steigerung; Grundlage und eigene Entwicklung getrennt genannt; nicht eingerechnete und fehlende Angaben werden aufgezählt. P1/P2 der Nachprüfung behoben: Planung aus Orientierung nur in der Vorschau, der Block nennt die Grundlage ohne Dosierungsbehauptung, die Wochenhäufigkeit setzt der Mensch (Regel schlägt vor), Bibliothekspläne sind als eigene Wahl gekennzeichnet.

| Offen | Wartet auf |
|---|---|
| Nachprüfung durch Nichterbauer | Prüfsitzung |
| Neue Wortlaute ohne Prüfung durch Muttersprachler; Wochenrückblick, Nachweis, Jahresrückblick und `largestRegression` wählen weiter nach Prozentwerten verschiedener Tests | Entscheidung |
| B5: Messfehler der Person geht in die Einstufung nicht ein | Entscheidung Bewertung |

## Stand 24.12., 05:00 UTC — Design nach Referenz (`cloud/design-stand`)

Acht vorrangige Ansichten und der Trainingsbereich gebaut, mit `cloud/diagnostik` in der Integration (24.12.), keine abgenommen. Je Ansicht: [Verzeichnis](design/ANSICHTEN-106.md).

| Offen | Wartet auf |
|---|---|
| Start, Leistungsprofil und Satzerfassung hatten die unabhängige Prüfung nicht bestanden; Behebungen sind im Designstand | Nachprüfung durch Nichterbauer (läuft) |
| Fachliche Gegenprüfung nicht bestanden: abgebrochene Messung als Ausgangswert, verschwundener Rückschritt, verdecktes Ziel (Bericht auf `cloud/s-design-fachpruefung`) | behoben im Designstand, Nachprüfung läuft |
| Stärken und Schwerpunkte kommen aus einer Quelle (`staerken.ts`, `cloud/design-behebung-6`); Doppelung auf Analyse und Übersicht entfernt, M5–M7 erledigt. E1–E4 der Nachprüfung 3 gebaut (`cloud/design-behebung-7`): Startziel, Ziele im Profil und die letzte Veränderung folgen `staerken.ts`; zu alte oder nicht eindeutig vergleichbare Ziele und Rückschritte stehen als Hinweis da; ein Abbruch löscht nichts. E5 gebaut (`cloud/diagnostik`, siehe oben). Offen: Trainer «Verlauf fällt» und die Hinweisregel zum Leistungsrückgang rechnen mit eigener Bezeichnung weiter. Ein bei zwei Messverfahren «erreichtes» Ziel nennt die Zielansicht weiter erreicht | Nachprüfung durch Nichterbauer |
| Testvorbereitung noch nicht unabhängig geprüft | Prüfsitzung (läuft) |
| Trainingsansichten gebaut, Prüfung wegen Kontingent zurückgestellt | Kontingent |
| Acht Diagnostik-Ansichten als Rohbau auf `cloud/design-diagnostik-2`, ungesehen und ungeprüft; bei «Tests auswählen» könnte die klebende Karte Eingaben verdecken | Kontingent |
| Nachprüfung 2: N1, N2, N3, V1, V2, Vorlagenmarke behoben (`cloud/design-behebung-4`); N4 und V3 offen | Nachprüfung durch Nichterbauer; Design |
| Vorschau, Block, Vorlagen und Programme zeigen Übungen teils noch mit Kennung statt Namen | Design |
| Firefox, WebKit, echte Geräte und Vorlesesoftware ungeprüft | Abnahme |
| Referenzbilder ausser den sechs gesehenen fehlen in der Cloud (Archiv zu gross für den Zugriff) | Betreiber |
| Herkunft der Sportmotive, Kennzeichnung erzeugter Bilder und Szenenfotos ([Bildliste](design/BILDPRODUKTION-13.md)) | Betreiber |
| `abnahme-ladezeit`: vier Fälle erwarten jetzt den französischen Gruss statt der alten Startüberschrift (Vorschlag aus `NACHPRUEFUNG-DESIGN-1.md`, bei der Integration übernommen) | Bestätigung durch Nachprüfung |
| Sechs bekannte Mängel der Barrierefreiheit bestehen im Designstand weiter (Seitentitel, Fokus nach Seitenwechsel, Athletenwahl, Beleg- und Neuigkeiten-Fenster; in `abnahme-a11y` als erwartet rot markiert). Behoben nur auf `cloud/b-bedienung` (`0e9c5ae2`) | Übernahme von `b-bedienung` (Koordination) |
| Gruppentest und Kiosk speichern mehrere Messungen eines Tages mit gleicher Uhrzeit; früher gespeicherte Messungen ebenso | Koordination (Trainerbereich) |
| Fachänderungen und mitgeführte Zweige im Designstand ([Liste](design/FACHAENDERUNGEN-DESIGNZWEIG.md)) | Fachliche Gegenprüfung |

## Stand 23.12. abends — Design gesamt (`cloud/s-design-basis12`)

| Offen | Wartet auf |
|---|---|
| 94 Ansichten gebaut, keine abgenommen | unabhängige Gesamtprüfung (Koordination) |
| `abnahme-trainer-formeln:63` rot: Strain 8.818 (aus ungerundeter Monotonie) statt 8.820 (Prüffall rechnet mit 2,45) | Entscheidung Bewertung/Formeln; Design hat die Rechnung nicht geändert |
| `abnahme-ladezeit:166` einmal auf CI rot (Englisch statt Französisch), lokal 15 von 15 grün | Beobachten |
| Voller Lauf im Profil desktop fehlt | Integrationsstand |

## Stand 23.12. — Leistungsprofil ohne Fremdvergleich (`cloud/b-profil`)

Netz für Entwicklung und eigene Ziele, drei getrennte Schwerpunktlisten, Gruppenansicht ([Bestand, Entwurf, acht Fragen](design/PROFIL-BEZUGSGROESSEN.md)). Auf den vorläufigen Designstand zusammengeführt (zuletzt `00c6e863`). Nicht abgenommen.

| Offen | Wartet auf |
|---|---|
| Zwei Prüffälle zum Literaturwert rot seit dem neuen Messfehler-Stand | Sitzung Entwicklung und Design |
| Betreibervorgabe 23.12. 13:00 (Profil nie leer ohne Norm) eingebaut (`fc2cf5a5`), Bilder in `docs/design/profil-bezug-bilder/`; Quartile ab 120 Personen noch nicht | Abnahme; Referenzen |
| Bei «erst eine Messung»: Ziel setzen und zweiten Termin planen (`8242d8e8`), im Designstand `6a978527` enthalten; Gestaltung von `src/features/profil` liegt jetzt bei Design | Abnahme; Design |
| Am Designstand `6a978527` rot: `design-befunde:92` (Stufenkarte fehlt ohne Vergleichsgruppe) und `design-nachpruefung:171` (Wiederholungskarte steht unter der Entwicklung). Ergebnisbildschirm, Anpassung bei Design | Design |
| Fachänderungen im Designzweig (P9, Profil ohne Fremdvergleich, Punktwert entfernt) brauchen vor der Übernahme eine eigene Gegenprüfung ([Liste](design/FACHAENDERUNGEN-DESIGNZWEIG.md)) | Fachliche Gegenprüfung |
| P9 umgesetzt: keine Rangziffer, keine «Hebel»-Zahl, feste Profilreihenfolge in Karte, Trainerübersicht, «Heute», Leistungsprofil, Planvorschlag und Empfehlung: Bestätigung | Abnahme |
| Preistext zur Anforderungslücke («am meisten bringt») verspricht eine Rangfolge, die es nicht mehr gibt | Betreiber |
| Schwerpunktwahl bei mehreren offenen Achsen (Planvorschlag, Empfehlung): am Bildschirm ungeprüft, weil zurzeit keine zwei Achsen eine Einstufung haben | Abnahme |
| `cloud/b-methoden-regeln` nicht eingemischt (22 Konflikte); beim Zusammenführen muss die Wahl hinter `adviceMode()` bleiben | Integration |
| 31 rote Prüffälle (Abnahme, Literaturwert, Speicher voll) waren schon vor P9 rot | Integration und Design |
| `design-system` «Demobestand: Netz oder Grund» zählt vor dem nachgeladenen Netz und ist gelegentlich rot | Sitzung Design |
| «Wieder zu testen» ohne eigenen Abstand: Profil nennt die KYDON-Vorgabe, Ergebnis keinen Termin | Koordination |
| Trainerliste, Export, Teilbild und Trainingsschwerpunkte zeigen ohne Einstufung weiter nichts | Koordination |
| Die neuen Texte sind nicht muttersprachlich geprüft | Prüfung |

## TRF-1 — Trainerfreigabe (`cloud/b-trainerfreigabe`, gebaut, nicht abgenommen)

| Offen | Wartet auf |
|---|---|
| Unabhängige Gegenprüfung nach der Behebung von TRF-a (nur der berührte Haken wird gesendet); Lauf gegen den echten lokalen Stack (bisher nur Postgres mit Gerüst) | Abnahme |
| Menschliche Rechtsprüfung des Texts zu den vier Freigaben (de, en; die Erklärung in der App in 8 Sprachen ist maschinell formuliert) | Betreiber |
| Wie lange der Nachweis (`plan_share_events`) aufbewahrt wird: heute so lange wie die Zuweisung (180 Tage / 30 Tage, Kontolöschung nimmt ihn mit) | Rechtsprüfung |
| Migration `20261223190000` nicht eingespielt; vor der App einspielen | Freigabe |
| Migration B (`a_refuse_deleted`) darf den Widerruf nicht blockieren | Sitzung Supabase / Architektur |

## Stand 23.12., 19:00 — was offen ist ([Bericht](sprint/berichte/2026-12-23_1900.md))

| Offen | Wartet auf |
|---|---|
| Stiller Verlust: zwei Geräte senden dasselbe Feld gleichzeitig, eine Antwort geht verloren | Sitzung Architektur (Entwurf), dann Fremdprüfung |
| Löschschutz (neue Fassung) leert in kurzem Zeitfenster ein Gerät ohne Hinweis | Sitzung Zahlung/Konto |
| Bestätigter Rückgang verschwindet: Zusatzhinweis einführen? | Betreiber (Nr. 5) |
| Server soll Gesundheitsangaben ohne Einwilligung abweisen? | Betreiber (Nr. 6) |
| Altersgrenze für alte Messungen im Gruppenrang? | Betreiber (Nr. 7) |
| Verbrauch: 15 % übrig oder verbraucht? | Betreiber |
| «Konto löschen», einfache Serverfunktion einspielen | Betreiber (Bericht, Abschnitt I, Nr. 1) |
| Methoden 17 und 20: genügt eine KI-Prüfung? | Betreiber (Nr. 2) |
| Rechtstext Trainerpläne, Freigabe (4) nicht vorauswählen | Betreiber (Nr. 3), danach Rechtsprüfung |
| Alte App-Fassungen vom Abgleich abweisen | Betreiber (Nr. 4) |
| Abgleich, Prüfcommit Stufe 1 und Stufe 2, dann 2000 Zufallsläufe und echte lokale Datenbank auf dem Endstand | Sitzung Abgleich, Fremdprüfung, Supabase |
| Tagesregel (gleichzeitige Änderungen am selben Tag): zurückgestellt, Vorschlag mit Serverteil | Architektur |
| Rückfallfassung lässt sich nicht sauber ausliefern; alte und neue App in zwei Reitern verlieren Ungesendetes | Entwicklung B; **vor der ersten Auslieferung** |
| Migration B und neue Fassung der Kontolöschung (Entwurf, nicht freigabereif) | Architektur, Zahlung/Konto |
| Wochenrückblick und Montagsbrief verneinen einen belegten Rückgang (auch ausgeliefert) | Bewertung A, `cloud/b-veraenderung-lagen` |
| Powerlifting Peaking und HYROX Performance: gebaut, siehe unten; acht weitere Pläne behaupten mehr, als sie einhalten | unabhängige Prüfung, danach Fachperson |
| Widerruf bei mehr als 1000 Freigaben wirkt nicht vollständig; Erinnerungen ab 500 vergangenen Terminen | Supabase, `cloud/b-freigaben-seiten`, `cloud/b-push-menge` |
| 144 von 162 Tests ohne Fremdvergleich, sie zeigen nur Entwicklung und Ziel | Quellenlage |
## Stand 23.12. — Zusammengefasste Zahlen entfernt (`cloud/b-kunstzahlen`)

Weg: «Belastbarkeit N / 100», Abdeckungsprozent, Prozent der Selbsteinschätzung, Median im Trainernachweis, «Kydon-Index». Datenlage als benannte Lücken je Test; Plantor entsprechend (KYDON-Regel). Nach der Prüfung von 118e364f nachgezogen: Abbrüche zählen nicht, Alter in Kalendertagen, die Zählung der Kerntests nennt ihr Fenster (18 Monate). Nicht abgenommen; K1–K4 sind nachgeprüft (Ja).

| Offen | Wartet auf |
|---|---|
| Punktwert («Gesamtleistung», «Ausgewogenheit») steht noch | Design-Sitzung |
| Prüffall `abnahme-trainer-formeln` (Belastung, Wert 8.820) ist schon auf `cloud/integration` (0567e080) rot | Koordination |
| Die KYDON-Grenzen (zwei Ortstage, 120 Tage, Hälfte der Bereiche, ein freier Kerntest für den Trainerhinweis) sind ohne Quelle | Wissenschaft |
| Tagebuch-Signal «Vollständigkeit N % der letzten 14 Tage» (Cockpit) nicht geändert | Entscheidung |
| Montagsbrief-Fakten: Annahme durch `sanitizeFacts` gegen den Code geprüft, nicht gegen den laufenden Dienst | später |

## Stand 23.12. — Zwei Pläne zurückgehalten (`cloud/b-plaene-zurueckhalten`)

Gebaut, nicht abgenommen. «Powerlifting Peaking» und «HYROX Performance» lassen sich in keinem Bau neu starten oder empfehlen (Bibliothek, Suche, freies Training, Coach, Datei, Vorlage, Zuweisung); die Bibliothek nennt den Grund. Begonnene Pläne laufen mit Hinweis weiter. Liste: `src/domain/withheldPlans.ts`.

| Offen | Wartet auf |
|---|---|
| Unabhängige Prüfung des Zurückhaltens | Koordination |
| Peaking: Ist die letzte schwere Einheit 14 Tage vor dem Wettkampf richtig? HYROX: Entlastung in Woche 4 und 8. Danach Eintrag streichen | Fachperson |
| Schon verschickte Zuweisungen dieser zwei Pläne lassen sich nicht mehr annehmen; die Trainerliste zeigt das nicht | Koordination (zur Kenntnis) |
| Für HYROX und Wettkampf in etwa 10 Wochen bleibt als Vorschlag nur der Grundlagenplan | Fachperson |

## Stand 23.12. — Stärken und Entwicklungsmöglichkeiten (`cloud/b-staerken`, [Vorgabe](sprint/STAERKEN.md))

- Gebaut und gezielt geprüft (nur Chromium); der volle Lauf dieses Zweigs steht aus. Nicht abgenommen.
- Keine geprüfte Norm im Bestand: aus Gruppen folgt noch nie ein Etikett, nur die Lage in Worten.
- Die Viertelgrenze bei Norm und die Anforderungsschwelle 0,7 sind Festlegungen ohne Quelle.
- Wartet auf: Bewertung A (Vorgabe und Bau). `abnahme-trainer-formeln.spec.ts:63` ist schon auf e79ff7ad rot.

Nachtrag (zweite Runde): Prüfbefunde 2–6 behoben; nicht abgenommen. Offen:
- Befund 1 angeschlossen: eine anhaltende Veränderung steht im Verlauf mit dem Satz aus `heldText` und zählt weder als Stärke noch als Möglichkeit.
- Gegenprüfung aa5fa86b: Ja. Nachprüfung 58a8b5df: Widerspruch zwischen Rückgangskarte und Zielschwerpunkt, behoben, erneute Prüfung offen. Integration (formkurve-Stand) erneut eingemischt; Neuzugänge nennen die Vergleichsgruppe, ein offenes Ziel bekommt neben dem Rückgang eine eigene Empfehlung; nur sie trägt den Schwerpunkt.
- Nachprüfung 6f193809a: Hinweise bei 10 000 Einheiten wieder unter der Grenze (Profil einmal je Lauf, `held` aus der Auswertung); Überschrift und nächster Schritt bei gehaltenem Verlauf geändert. Erneute Prüfung offen.
- Die Empfehlungsliste zeigt nur sechs (Bericht fünf) Einträge; bei vielen Datenlücken fällt eine Ziel-Empfehlung samt Schwerpunkt hinten heraus.
- `profile-context:252` war veraltet (Prozentanzeige seit 783229885 entfernt) und prüft jetzt die Anzahlen. Unter Last gelegentlich rot: `umbau-w3-nav:178`.
- Empfehlung der Prüfung, offen: Die Hebel-Liste nummeriert weiter über verschiedene Vergleichsgruppen.

## Stand 23.12. — Rechenwege S-4, S-5, S-8 und S-11 (`cloud/b-stichprobe`)

Umgesetzt und fachlich gegengeprüft ohne Auflage (Stand 62a28368; Barrierefreiheit dort nicht geprüft), nicht abgenommen: «% des besten Werts» nur mit echtem Nullpunkt und positiven Werten; der Termin der nächsten Messung zählt Kalendertage ab dem Ortstag, überall derselbe Tag. Der Server braucht dafür keine Zeitzone. Testkarte, Wiederholungsplaner, Testbatterie und Testvorschläge rechnen Alter und Fälligkeit mit denselben Funktionen (`daysSince`, `retestDue`); die Tage bis zum Retest kommen überall aus `daysToRetest`.

- [ ] Der Ortstag richtet sich nach der Zeitzone des Geräts beim Lesen. Wer nach der Messung weit reist, kann einen Tag Unterschied sehen; die Zone der Messung ist nicht gespeichert.
## Persönliche Entwicklung, unabhängige Prüfung (Zweig `cloud/s-quartile`, [Bericht](sprint/ENTWICKLUNG-PRUEFUNG.md))

Das einzelne Urteil hält höchstens 5 % Fehlalarm. Acht Mängel daneben sind mit Prüffällen belegt (`tests/entwicklung-pruefung.spec.ts`), nichts behoben.

| Offen | Wartet auf |
|---|---|
| E-1, E-2, E-3, E-5, E-7 (hoch): mehrere Messungen am Tag, Kamerasätze, Wirkung im Cockpit, Gesamtrichtung beim Trainer, Hinweis nach Gerätewechsel | Koordination, Zuweisung |
| E-4, E-6, E-8: angezeigte Schwankung, Zahl der Versuche, Abstand beim Literaturwert | Koordination, Zuweisung |
| «Grösste Verschlechterung», «belegt» über viele Tests, «bestätigt» nach zwei Messungen in Folge | Koordination |

## Viertel in Worten, unabhängige Prüfung (Zweig `cloud/s-quartile`, [Bericht](forschung/QUARTILPRUEFUNG.md))

Alle 426 Gruppen ab 120 Personen am Original geprüft, nicht abgenommen, kein Produktcode geändert: 364 zulässig, 4 nur Median, 28 modellierte Referenz, 30 nicht zulässig.

| Offen | Wartet auf |
|---|---|
| Abgleich mit der parallel gebauten Einordnung im Code | Koordination |
| An der Grenze zweier Viertel beide nennen; Bereiche je Gruppe liegen in `quartilpruefung.json` | Koordination, danach Referenzen und Texte in acht Sprachen |
| Klimmzüge Männer: gedruckte Quartile 3 und 10 (Aandstad, Tab. 1) fehlen im Bestand | Referenzen |
| Wingate: Startart steht im Hinweis am Vergleich, aber nicht in der Anleitung; Bremsart und Stufenablauf des Laktattests werden nicht abgefragt | Referenzen |


## Stand 23.12. — Entwicklung und Ziele (`cloud/b-entwicklung`)

Nach jedem Ergebnis: Ziel (Zeiten in Minuten und Sekunden, Stand in der Messvariante, getrennt davon die Aussage gegen die Schwankung), Wiederholungstermin, Verweise auf selbst einstellbares Training (keine Empfehlung) und worauf ein Urteil sich stützt. Nutzt `domain/evaluation.ts` aus `cloud/b-bewertung`. Nicht abgenommen.

| Offen | Wartet auf |
|---|---|
| Zielbereich: vorerst kein neues Schema (Koordination, 23.12.). Die Fachlogik kann ihn, die Oberfläche bietet ihn nicht an. Alle 161 Tests haben eine Richtung («mehr» oder «weniger ist besser»), keiner verlangt heute fachlich einen Bereich; Bedarf hätte erst ein Wert mit Zielkorridor (etwa ein Körpermass). Vorschlag dann: additives Feld `testGoalRanges {slug: {min, max}}` samt Migration | später, Betreiber |
| Wiederholungsabstand 42 Tage: keine übernehmbare Quelle, KYDON-Regel (Recherche 23.12.). Am Ergebnis nicht genannt; wo die Oberfläche ihn nutzt, heisst er «KYDON-Vorgabe». Offen: ob der Wert bleibt | Betreiber |
| Ein Ziel gilt je Test, nicht je Ausführung: liegen nachweislich andere Ausführungen vor, meldet KYDON kein «erreicht» und sagt das am Ziel. Spätere Fassung (Koordination, 23.12.: jetzt nicht bauen), Skizze: additives Feld `profile.testGoalBasis {slug: Messungs-Id}`, gesetzt beim Speichern des Ziels auf die angezeigte Messung; Migration füllt nichts (alte Ziele bleiben ohne Bezug und wie heute); `goalVariantUnclear` entfällt, sobald ein Bezug da ist. Beim Abgleich AB-2 (alle Ziele sind ein Feld) mitdenken | Koordination |
| Bei doppelter Schrift rollt die Ergebnisseite quer (Kopf- und Fussleiste, 320 px: 33 px) | Oberfläche/Marke |
| Das Änderungsurteil kommt jetzt überall aus `judgedChange`/`judgedBetween` (mit dem veröffentlichten Messfehler, wo er passt). Ausgenommen: Formprognose und Ausdauer-Stabilität, die nur mit eigener Streuung rechnen. Der Messfehler zur Reichhöhe ist nicht freigegeben und nicht im Bestand; die verbleibenden Einträge gelten derzeit nirgends, weil ihr Verfahren nicht vollständig erfasst wird | Messfehler-Sitzung |
| BW-9: Das Ergebnis nennt den Abstand der Erinnerung (eigener, sonst 42 Tage KYDON-Vorgabe, als nicht belegt benannt). Die 42 Tage selbst bleiben eine Festlegung ohne Quelle | Wissenschaft, später |
| BW-7: Deutungen in den Testbeschreibungen am Ergebnis gestrichen oder umformuliert, von Wissenschaft 1 bestätigt (Deutsch; Englisch und Französisch durchgesehen, übrige Sprachen nicht) | erledigt |
| Der 10-km-Satz «Nahe an der Schwelle über die volle Distanz» bleibt in der Sportart-Begründung (`src/data/sportRationale.ts`, frühere Entscheidung) | Fachperson |
| R3-1/R3-2: Testtagbericht, Gruppentest, Athletenvergleich und Einseiter nennen nicht eingeflossene Ergebnisse mit Grund. Wochenbericht, Wirksamkeitsnachweis und Heatmap nicht geprüft | Wissenschaft 1 |
| Die neuen Texte sind nicht muttersprachlich geprüft | Prüfung |

## Bewertungsarchitektur (Zweig `cloud/b-bewertung`, [Bericht](BEWERTUNGSARCHITEKTUR.md))

Schnittstelle der fünf Auswertungsarten, Übersicht je Test und Statistik der Gruppengrössen gebaut, nicht abgenommen, noch auf keinem Bildschirm.

| Offen | Wartet auf |
|---|---|
| 47 bedingte Orientierungen einzeln geprüft: 23 bleiben mit benanntem Bedarf, 24 gestrichen; bis auf `bosco_jump_60s` gegengelesen oder abgeglichen, alles KI-Lesung | Fachliche Prüfung |
| Neun Vergleiche mit offener Frage zum Ablauf. Bis zur Antwort gesperrt: `plank_hold`, `strength_10rm`, `multiple_jump_test` (Anleitung angleichen?), `farmers_carry`. Weiter gezeigt: `pull_up_max_reps`, `vertical_jump_reach`, `judogi_chin_up_reps`, `shuttle_5x5m`, `seated_med_ball_throw`, mit eigener Hinweiszeile (genügt sie?). Sechs gebündelte Fragen in `gegenpruefung.md` auf `cloud/b-recherche` | Betreiber |
| Griffkraft stehend (Pratt): Viertelworte sind nach der Gegenprüfung zurückgenommen, weil die Arbeit nicht sagt, wie ihre Tabelle entstand. Zurück kämen sie nur mit einem Beleg, etwa einer Auskunft der Autoren (Anfrage erst nach Freigabe) | Referenzen |
| FMS bei Frauen: ohne Vergleichswerte, bis eine Quelle ihre Altersspanne nennt | Referenzen |
| Griffkraft (Tomkinson) als erste Norm: simulierte Daten zulässig, zweite Hand und Gerät verlangen? | Betreiber, fachliche Prüfung |
| Rang zwischen den Marken («P62») oder nur der Bereich? `BenchmarkRow.tsx` zeigt heute den Rang. Beide Fassungen liegen bereit (`src/domain/rankDisplay.ts`) | Betreiber |
| Mängel BW-5 und BW-6 behoben (BW-1 bis BW-4 erledigt) | Nachprüfung Abnahme |
| Bereich zum Rang anzeigen ([Statistik](forschung/GRUPPENSTATISTIK.md)), Texte in acht Sprachen liegen bereit | Bereich C |

## Stand 23.12., 07:00 — Nachtlauf ([Bericht](sprint/berichte/2026-12-23_0700.md))

Übernommen nach Gegenlesen durch Unbeteiligte: Kaltstart ohne Warten auf das Zusatzwörterbuch, Übungstexte ohne medizinisch klingende Aussagen (Fundliste `docs/sprint/KEINE-MEDIZIN.md`), Kontrast im Einstieg, Sperre gegen den zweiten Tipp auf «Eintragen», zehn korrigierte Formeln (sechs unabhängige Prüfrunden, `docs/forschung/formeln/GEGENPRUEFUNG-1.md`). Dazu das Referenzpaket (e6b2735e): 26 statt 9 Tests mit Fremdvergleich (17 Median oder Mittelwert, 9 Orientierung), keiner mit Einstufung. Nichts davon ist abgenommen.

| Offen | Wartet auf |
|---|---|
| Lauf: dieselbe Einheit aus zwei Quellen (App und Uhr, zwei Portale) wird nicht erkannt und zählt doppelt (Registerprüfung K3) | Koordination |
| Wechsel der App-Fassung im offenen Fenster: behoben auf `cloud/umbau-fassungswechsel`, muss vor der ersten Auslieferung hinein | Fremdprüfung |
| Kaltstart: Athlet rund 3,0 s, Englisch 3,1 s, Trainer 4,1 s, Französisch 4,0 s (Ziel 3,2 s); nur rund 12 KiB Luft im Startpaket | Sitzung Training |
| Firefox und WebKit (GitHub, `cloud/browserlauf`): Die rund 90 roten Abgleichsfälle in WebKit lagen am Prüfwerkzeug: Anfragen einer Seite unter dem Service Worker gehen dort an der Nachbildung des Servers vorbei. Ohne ihn grün, bis auf bekannte Mängel. **Offen:** In 3 von 15 Versuchen richtet sich der Service Worker in WebKit (Linux) nicht zu Ende ein; die App läuft dann, aber nicht ohne Netz. Ob Safari das auch tut, zeigt nur ein echtes iPhone | Betreiber (Gerät), Koordination |
| **Voller Gerätespeicher:** Eingaben waren nach dem Neustart weg, auch schon in der ausgelieferten App (bis aufs letzte Zeichen voll, oder zwei offene Fenster). Behoben auf `cloud/umbau-speicherrand` | zweite Gegenprüfung (Sitzung Design) |
| **Videoauswertung (VA-1, VA-2, Vorschau):** hörte nach wenigen Bildern auf; bei Ausfall der Erkennung galt das Video als unlesbar. Behoben, in Chromium unabhängig bestätigt, in `cloud/kandidat-2312` | volle Suite auf dem Kandidaten |
| **C2, Abgleich:** Geht die Uhr eines Geräts nach, trifft «Endgültig löschen» auch neue Befunde. Vor der Auslieferung zu beheben, `cloud/p0-uhrzeit` | P0, in Arbeit |
| Startpaket: Abgleich und Integration zusammen 1556 KB, Grenze 1500 KB. Auslagern, Grenze bleibt | P0, in Arbeit |
| Ohne Einstufungen schlägt der berechnete Plan (`/plan/neu`, Vorschau) keine Einheit vor; der Grund steht da. Gehört zur Frage nach dem Netzdiagramm | Betreiber (Produkt) |
| M-C14, Laufprognose: Angezeigt wird der stärkste Lauf, eine Grenze der Spanne stammt aus dem längsten Rennen (bis 365 Tage alt). Welcher Lauf zählt? | Quelle und Empfehlung, Sitzung Wissenschaft 1 |
| 16 weitere Rechenabweichungen behoben auf `cloud/s-korrektur-mathe` | Gegenprüfung |
| Ein Gewicht oder Schlafwert, der auf einem neuen Gerät getippt wird, geht verloren, wenn im selben Augenblick der Bestand aus dem Konto eintrifft (B3) | P0, in Arbeit |
| Laufende Einheiten gelöschter Personen endeten zu früh oder ohne Hinweis (B1, B2, B12): behoben auf `cloud/p0-gesamt` | Fremdprüfung |
| **Bezahlen, Abo verwalten, Tarif wechseln, Konto löschen sind in der ausgelieferten App gestört.** Am 23.12. am gehosteten Dienst gemessen, nur lesend: `delete-account`, `create-checkout`, `billing-portal`, `change-plan` erlauben `apikey` und `x-client-info` nicht; der Browser blockiert die Anfrage. `push` ist in Ordnung, `phrase` ist nicht eingerichtet (404). Behebung: Kopfzeilen ergänzen und die vier Funktionen neu einspielen | **Betreiber: Freigabe zum Einspielen**, sobald die Behebung geprüft ist |
| Nachtrag dazu: Im ausgelieferten Bau ist das Bezahlen nicht eingeschaltet, für Nutzer gestört ist deshalb vor allem «Konto löschen». Behebung geprüft auf `cloud/b-funktionen-kopfzeilen` (zwei Zeilen); Gegenprüfung folgt. Die `delete-account`-Fassung von `main` kündigt keine Abos, die des Abgleichs schon: vor dem Einschalten des Bezahlens muss diese draussen sein | Gegenprüfung, dann Freigabe des Betreibers |
| Bezahlen erst einschalten, wenn die Funktionen des Abgleichs eingespielt sind. Mit den heutigen (`main`), lokal belegt: Kontolöschung beendet ein Abo nicht; ein verspätetes Ereignis setzt ein gekündigtes Abo wieder auf aktiv; Doppelabo möglich; bei Lastschrift aktiv vor der Zahlung, verzögert bezahlter Einmalkauf nie frei; Webhooks nach Kontolöschung antworten mit 500. Auf `cloud/p0-gesamt` laut Prüfung behoben | Gegenprüfung, dann Betreiber |
| `kydon.app` zeigt keine App (23.12., nur lesend gemessen): HTTPS bricht mit einem Fehler des Servers ab, HTTP liefert eine leere Standardseite des Domain-Anbieters. Erreichbar ist nur `baseline-diagnostics.netlify.app`. Betroffen, falls so eingestellt: Links in Anmelde- und Passwort-Mails (Supabase, Site URL), «Zur App», Impressum und Datenschutz auf der Landingpage (Vorgabe `VITE_APP_URL`). Einrichten nach `docs/auslieferung.md`, «Eigene Domain», oder die Site URL vorerst auf die Netlify-Adresse stellen | Betreiber |
| Fünf Push-Migrationen rufen fest die Produktionsadresse auf, auch von jedem Test- oder Zweitprojekt aus. Lokal abschalten: `select cron.unschedule(jobid) from cron.job where command like '%http_post%';`. Adresse später aus den Migrationen lösen | Sitzung Supabase |
| Externes Paket «Formelvergleich V2»: lag dem Auftrag vom 23.12. nicht lesbar bei | Betreiber |
| Freigabe an den Trainer bei unklarer Einwilligung: **entschieden 23.12.**, erneute ausdrückliche Zustimmung | mit dem Abgleich |
| Netzdiagramm, Leistungsprofil, Schwächenanalyse: **entschieden 23.12.**, bleiben und werden weiterentwickelt; fünf getrennte Auswertungsarten für 161 Tests | `cloud/b-bewertung`, `cloud/b-entwicklung`, `cloud/b-profil` |
| Athletenvergleich und Gruppenbericht schreiben «nicht gemessen», wenn nur die zweite Messung fehlt (`AthleteCompare.tsx`, `GroupReportScreen.tsx`). Bestand schon vor dem Referenzpaket; beide Dateien überarbeitet das Design | `cloud/b-profil` oder Referenzen |
| `plank_hold`, `strength_10rm`: Vergleich nur in den neuen Varianten mit dem Ablauf der Quelle; `farmers_carry` ohne Fremdvergleich. Fachliche Prüfung steht aus | Wissenschaft 1, Zahlen Referenzdatenbank 2 |
| `shuttle_5_10_5` (Variante mit Dreipunktstart, Volleyballerinnen) und `cooper_12min` (gezählte Anteile, Finnland 2011): eingebaut am 23.12., Zweitlesung am Original, aber nicht blind. Zahlen und fachliche Eignung sind noch unabhängig zu prüfen | Referenzdatenbank 2, Wissenschaft 1 |
| Später: Darstellung «Beobachtung aus der Studie, ohne Einordnung» für Gruppen, deren Altersgrenze die Quelle nicht nennt | Koordination |
| Zehn Vergleichsgruppen ruhen, solange keine Altersspanne belegt ist: neun ohne genannte Grenze, dazu Handball U11 bis U15 ohne Stichtag. Wissenschaft 1 hat geurteilt (`docs/forschung/EINBAU.md`, `docs/forschung/GESETZTE-BEDINGUNGEN.md`) | wieder nutzbar mit neuer Quelle |
| Kleine Befunde aus der Variantenprüfung, noch offen: Zwei Referenzstände desselben Tages sehen gleich aus (B5), der TAAA-Test zeigt unter 50 Personen keine Streuung (B6), der Cooper-Test fragt die Bahn nicht ab (B7), beim 2,4-km-Lauf nennt die Testbeschreibung nur 2414 m (B8) | Referenzen |
| N1 behoben: Bei Tests mit eigenem Ablauf je Variante steht offen vor der Kurzanleitung, dass die Variante vor dem Messen zu wählen ist. N2 und N3 der Gegenprüfung sind ebenfalls erledigt. RS-1 behoben: Jedes neue Ergebnis speichert Regel und Referenzstand des gezeigten Vergleichs, auch bei Orientierung und Gruppenmittel. Ein Hinweis kommt nur, wenn sich die eigene Regel geändert hat; fehlt der Nachweis, steht das am Ergebnis. Bericht, Einseiter, Analyse, Verlauf und Testdetails sagen es auch (RS-2, gemeinsamer Baustein `BenchmarkRow` mit Pflichtangabe); am Ergebnis steht immer, nach welchem Stand eingeordnet ist, auch nach einer Bearbeitung. Eine Bearbeitung ohne Änderung an einer Angabe, die in den Vergleich eingeht, behält den alten Nachweis; vor dem ersten geprüften Stand wird keine damalige Einordnung behauptet | Nachprüfung durch die Abnahme |
| A14-5: Ab dem zweiten Besuch beginnt eine Seite nicht oben, sondern an der alten Rollposition. Behoben auf `cloud/s-design-konto` | Übernahme des Designs |
| Drei Hinweise bei Beschwerden: Warnung behalten oder als Rat streichen? (`lib.caution.*` «bei Kniebeschwerden …», `lib.methodNote.running`, `runs.finding.volume_jump`) | Betreiber |
| Ruhetag mit einem Tipp: **entschieden 23.12.**, wird gebaut (Schema 55); Ruhetag, fehlender Tag und Belastung null getrennt | `cloud/b-ruhetag` |
| Ungesendetes beim Abmelden (K-043): **entschieden 23.12.**, geschützt und kontogebunden aufbewahren. Gebaut, siehe «Jedes Konto hat seinen Platz» | Fremdprüfung und Echtprüfung |
| Alte App-Fassungen nach der Auslieferung kontrolliert abweisen: **entschieden 23.12.**, Konzept in Arbeit | Sitzung Supabase |
| Drei Migrationen mit Rückweg, 90-Tage-Aufbewahrung getrennt bewerten: **entschieden 23.12.** | Sitzung Supabase |
| Vier Punktwerte ohne Quelle (Griff, Laufökonomie, Radschwelle, Schwimmtechnik): **entschieden 23.12.**, ausgeblendet; Rohwerte bleiben sichtbar, gespeicherte Zahlen im Bestand. Alternativen suchen | `cloud/b-recherche` |
| 37 ungeprüfte Trainingsregeln: **entschieden 23.12.**, keine automatische Empfehlung; Methoden bleiben von Hand einstellbar. Die Auslieferung setzt den Vorschauschalter, er allein hält sie nicht zurück | `cloud/b-methoden-regeln` |
| Echtes iPhone: App installieren, Flugmodus, neu öffnen | externer Prüffall, Betreiber |
| Hängt die kleine Startdatei `theme-init.js`, startet die App nicht. Abhilfe wäre, sie mit Prüfsumme in die Seite zu schreiben; das ändert die Sicherheitskopfzeile (`public/_headers`) | Betreiber |
| Zwei Punktwerte ohne Quelle (Griff, Laufökonomie; derzeit auf keinem Bildschirm) behalten oder streichen? Radschwelle und Schwimmtechnik sind ausgeblendet (Regel 6), gespeicherte Zahlen bleiben. | Betreiber |

| Alte App (fcb5f5c8): Dort gelöschte Befunde kehren nach dem Aktualisieren zurück (A1), ebenso nach einem Widerruf (A3) | P0, vor der Auslieferung |
## Zur Kenntnis des Betreibers: Lastvergleiche nur bei vollständigen Angaben

Verhaltensänderung: Lastsprung, Belastungsverhältnis, Monotonie, Strain und die
Wochenlast in der Bereitschaft erscheinen nur noch, wenn jeder Tag des
Zeitraums bekannt ist (ein Ruhetag ist ein Eintrag ohne Einheit). Wer nur
Trainingstage einträgt, sieht diese Werte nicht mehr; an ihrer Stelle steht,
was fehlt. Der Hinweis auf eine hohe Woche kommt bei Lücken in der laufenden
Woche nur, wenn er sicher ist («mindestens») und alle vier Vorwochen
vollständig sind. Eine eigene Ein-Tipp-Eingabe
«Ruhetag» gibt es im Tagebuch nicht (ein Check-in ohne Einheit nach der
ersten Einheit zählt als Ruhetag, ausser an Tagen mit Training oder Aktivität).
Offen: ob ein eigenes Feld gebaut wird (braucht eine Migration).

## Stand 22.12. — Formelbefunde (zehn Nummern)

- Nachweis je Nummer: [korrektur-zehn.md](forschung/formeln/korrektur-zehn.md). Unabhängig nachgeprüft und freigegeben (sechs Runden). Es fehlen die fachliche Freigabe durch einen Menschen und eine muttersprachliche Prüfung.
- Tagebuch: kein Eintrag gilt als unbekannt. Es fehlt eine ausdrückliche Angabe «Ruhetag» in der Oberfläche.
- Registertexte der zehn in 8 Sprachen; das übrige Register folgt (`cloud/s-korrektur-register`, in Gegenprüfung).
- Auf demselben Zweig: Wochenrückblick, Montagsbrief, Wochenbericht und «Ø 28 Tage»
  im Cockpit vergleichen nur noch bei vollständigen Angaben; Proteinspanne nicht unter 18.

## Stand 22.12. — Trainingslog «mehr als 5 in Reserve»

- Grenze: Eine ältere App-Fassung behält den Satz, schreibt das Feld `rirOver5` beim Speichern aber nicht zurück. Der Satz zählt dann wieder wie ohne Angabe.

## Stand 22.12., 18:00 — Zweitrecherche, Referenzdatenbank, weitere Funde

Auftrag: `docs/masterauftraege/05-ZWEITRECHERCHE-UND-REFERENZDATENBANK.md`.

| Was | Wartet auf |
|---|---|
| Abgleich mit der Zweitrecherche fertig: Gruppe A/C/D 35 Tests, Gruppe B 96 von 96 (`docs/forschung/welle2/abgleich-zweitrecherche-*.md`). Illinois und Ruffier-Dickson bleiben mit den neuen Quellen nur persönlich vergleichbar (unter 30 Personen je Gruppe, entschieden). Nichts davon eingebaut. Drei Protokollfehler bestätigt | Einbau: Sitzung Referenzen |
| Referenzdatenbank ([Übersicht](forschung/referenzdb/README.md)): 801 Kraftdreikampf-Gruppen (704 ab 120 Personen, 97 kleinere als Median oder Orientierungswert) doppelt gerechnet und unabhängig nachgerechnet (KI, keine Fachprüfung), auf dem Zweig `cloud/s-referenzen-kdk` in der App. Rohdaten nur in flüchtigen Cloud-Containern, per `scripts/referenzdb/laden.py` neu ladbar, läuft monatlich mit. Dauerhafter privater Ablageort? | Einbau: Sitzung Referenzen; Ablageort: Betreiber |
| Sprintdaten Olympiatoppen: Das Archiv nennt CC0, der Artikel sagt, die Daten gehörten dem Verband und seien nicht weiterzugeben. Werte zurückgehalten, im aktuellen Stand gelöscht. In der öffentlichen Historie eines Arbeitszweigs stehen noch zusammengefasste Sprintwerte und zwei Personenkennungen aus Forschungsdaten (ohne Namen). Entfernen ginge nur durch Umschreiben der Historie oder Löschen des Zweigs | Betreiber |
| Kraftdreikampf (OpenPowerlifting): Das Projekt gibt die Daten gemeinfrei, sammelt sie aber von Verbänden, deren Rechte nicht geprüft sind. Betrifft auch die schon eingebauten Werte aus van den Hoek 2024 | rechtliche Prüfung |
| Schwimmen und HYROX: **entschieden**, vorerst keine Nutzung der ungeklärten Tabellen. Offen: freie Alternativen suchen, Lizenzanfragen versandfertig vorbereiten (nicht versenden) | Sitzung Leistungsdaten |
| Mindestgrösse einer Vergleichsgruppe: **entschieden und gebaut** (Zweig `cloud/s-referenzen-kdk`), [Neubewertung je Test](forschung/GRUPPENGROESSEN.md). Tests mit Fremdvergleich 21 → 15, mit den Bewegungsdaten (Zweig `cloud/s-referenzen-bewegung`) 17, mit den festen Messvarianten (Zweig `cloud/s-referenzen-varianten-2`) 26, mit Note 4 → 0; grobe Einstufung nach Vierteln bei Kniebeuge, Bankdrücken und Kreuzheben. Lauf 1000 m gesperrt, weil die Zeiten der Quellen beschädigt sein können. Offen: Griffkraft mit 15 Jahren (geschätzter Wert, niemand gemessen); dürfen Tomkinson-Perzentile (Griffkraft, von der Quelle aus Mittel und Streuung simuliert) bleiben? Unsicherheit an den Grenzen der Viertel ab 120 Personen; Vergleich im eigenen Team | Einbau: Abnahme; Fragen: Fachperson, Betreiber |
| Gesundheitsangaben auf dem Server und mehrere Konten an einem Gerät: auf `cloud/p0-gesamt` behoben, siehe die ersten vier Abschnitte. **Keine Abnahme**, solange die Prüfung am echten Stack nicht steht | Echtprüfung |
| **Schutzregeln** ([vorschlaege.md](forschung/schwellen/vorschlaege.md) Abschnitt 5): L1–L13, L19 sowie Nr. 11 und 12 umgesetzt auf `cloud/s-schutz` (KI-Lesung, keine Fachfreigabe). Zur Entscheidung: ein gespeichertes Gewichtsband ist unter 18 weder sicht- noch löschbar; ein selbst eingetragener Ruheumsatz aus dem Labor hat keine Altersprüfung; die Sperren sitzen in den Bildschirmen, nicht beim Speichern. Abschnitt 1 (Trainingsdosis, Steigerung, Schmerz) umgesetzt auf `cloud/s-schutz-2`. Offen beim Betreiber, jeweils vorsichtigere Fassung gebaut: Nr. 3 (Verweis auf % 1RM aus nicht frei lizenzierter Quelle), Nr. 115 (Vorschlag «etwas schwerer» entfernt), Nr. 136 (Plan für Fortgeschrittene nie an erster Stelle). Abschnitt 2 (Belastung und Laufen: Nr. 13, 64, 113, 178, 187, 188, 223, 224, 242; 189 war erledigt) umgesetzt auf `cloud/s-schutz-2`. Offen beim Betreiber: Nr. 13 (später Kilometerziel zählen?), Nr. 223 («Frisch» umbenennen? bis dahin Satz darunter), Nr. 224 (lockeres Tempo wieder ausserhalb der Vorschau zeigen? bis dahin ungeprüft nur hinter dem Vorschauschalter, als Obergrenze). Abschnitt 3 (Essen, Trinken, Gewicht: Nr. 16, 160, 162, 164, 176; 56–58 erledigt, 139 bleibt aus) und Abschnitt 4 (Nr. 5, 20, 21, 45, 59, 107, 108, 138, 140, 141, 225) umgesetzt auf `cloud/s-schutz-2`. Offen beim Betreiber: Nr. 16 (eigene Spannen je Sportart behalten?), Nr. 57 (Wechsel der Grundumsatzformel prüfen?), Nr. 162 (1,6–2,2 oder 1,4–2,0 g/kg?). Nicht umgesetzt, weil Testanleitungen: Nr. 34 («gebräuchliche Schätzung»), 90 (Bergablauf), 102 (Opener höchstens 90 % und nie mehr als heute sicher) | Sitzung Schutzregeln |
| Schutzregeln, Reste aus der Gegenprüfung: `/plan/sprung` (Vorschau) und die Maximaltest-Einheit in `PLN_PL_PEAK_8W` ohne Sicherheitshinweis; «Koffein» bleibt als Messhinweis in zwei Kampfsportplänen und bei `hr_recovery_60s` stehen (keine Wirkungsaussage); Massezunahme warnt schon ab 0,1 kg; die 1-%-Warnung hängt nur am eingestellten Band; L19 greift nicht, wenn nur das meldende Gerät keine Einwilligung hat | Fachperson, Sitzung Schutzregeln |
| Schutzregeln, Reste zu L19/L13: «Rückgängig» hebt nach Schmerz eine übernommene Absenkung wieder auf; «Schmerz bekannt» hängt nur an der Einwilligung dieses Geräts, auch wenn der Abgleich aus ist oder noch nicht lief; ein Trainerplan mit `rst_30m` ist unter 14 oder über 35 nicht annehmbar, der Trainer erfährt den Grund nicht | Sitzung Schutzregeln, Fachperson |
| Schutzregeln, Reste zu Abschnitt 3 und 4: Kohlenhydrate im Rennen: Regelkarte und Plan nennen jetzt die Dauer (bis 90 g erst über 2,5 h); Quelle nur als KI-Lesung geprüft (Fassung Dietitians of Canada, Korrekturen von 2017 nicht gelesen), Fachfreigabe offen; die Bereitschaft in % rechnet auch für Kinder mit Ziel 8 h. Der Abnahmefall S14 (`abnahme-schutzregeln.spec.ts`) erwartet den mit Nr. 115 entfernten Vorschlag und bleibt rot; die Suche «Laufen» (`umbau-w3-nav.spec.ts`) war schon vor diesem Stand rot | Sitzung Schutzregeln, Abnahme |
| Schutzregeln, nach der Zusammenführung: das Formelregister führt «Protein 1,6–2,2 g je kg» (mit «unter 18 keine Zahl»); ein Anzeigeweg zu Minderjährigen wurde nicht gefunden (Profil zeigt nur vorläufige Formeln, Bericht und Ergebnis nur Kennzahlen aus Tests). Prüffälle rot: S14 (grün erst mit `cloud/s-abnahme` 63946f98); R12.19e und die Fehlererwartung A14-5 («Expected to fail, but passed») sind auch auf `cloud/integration` so | Koordination, Abnahme |
| Schutzregeln, Reste zu den Lauf-Befunden: Hinweis unter jedem Befund sagt «was am deutlichsten steht», es gilt aber eine feste Rangfolge; Form −25,3 erscheint als «−25 … unter −25»; bei Überlast entfällt der Satz zum Umfangssprung; Wochen vor der ersten Einheit zählen jetzt nicht mehr als 0 (vorher falscher Sprung schon ab 2 Wochen); Sprungwarnung und Wochenziel rechnen nur mit Vorwochen, die eingetragene Läufe oder sieben belegte Tage haben (Registerprüfung Teil M) – die Grenze fürs Wochenziel steht nirgends; fehlen in einer Woche einzelne Läufe, bleibt sie unbemerkt zu niedrig; wer nach einer nicht eingetragenen Pause gleich wieder voll läuft (40/40/40/leer/leer/40), bekommt keine Sprungwarnung; die Formkurve rechnet bei kurzem Bestand weiter ohne Vorgeschichte | Sitzung Schutzregeln, Fachperson |
| Schutzregeln, niedrige Befunde zu Abschnitt 1: bei Judo unter einem Jahr Trainingsalter fällt der Grappling-Plan aus der Liste, drei Einsteigerpläne verdrängen ihn (`coachRecommend.ts`); ohne Angabe zum Trainingsalter steht ein Plan «Fortgeschritten (≥ 1 Jahr)» weiter vorn, ohne Warnung; Nr. 78 weicht vom Vorschlag ab (die zwei Studien fehlen, weil ungeprüft, dafür «Wirkung ist hier nicht belegt»); Nr. 18 «Die Dosis legst du oder dein Trainer fest» ist bei Vorlagen mit Regel-Einheiten missverständlich | Sitzung Schutzregeln, Fachperson |
| Schutzregeln, Hitze: `wall_balls_75`, `fran`, `grace` und `burpee_test_3min` tragen den Hinweis jetzt auch; Liste und Texte bestätigen ([hitzehinweis.md](hitzehinweis.md)) | Fachperson |
| Schutzregeln, Warnhinweise an Übungen (Nacken, Partner, Sturz, Höhe, Schwangerschaft) umgesetzt, KI-Zuordnung in `src/domain/exerciseCaution.ts`, im Zweifel mit Hinweis, keine Fachfreigabe. Für die Fachperson unklar: Nacken nur beim Pike-/Handstand-Liegestütz (Shrugs, Crunches ohne); Medizinball-Brustwurf und reaktive Agilität als Partnerübung; Maximal- und Bergsprints, Sprintstart nur mit Schwangerschaftshinweis; Schwangerschaft bei Hyperextension, brustgestütztem Rudern, Pigeon Pose, Inverted Row, Beinpresse, Hackenschmidt, Russian Twist, Zercher; Sturz bei Laufband, Stepper, einbeinigem RDL, Bulgarian Split Squat, Overhead Squat, Reissen und Stossen. Ohne Hinweis: Kamera- und Sprungbildschirme, Trainingslog, Trainer-Zuweisung, Tests, frei benannte Übungen. Übersetzungen nicht muttersprachlich geprüft | Fachperson, Sitzung Schutzregeln |
| Schutzregeln, kleine Reste aus der letzten Nachprüfung: die Übungsdatenbank-Liste lässt den Schwangerschaftshinweis weg und hat keinen Sammelhinweis (das Detail nennt ihn); die Regelkarte sagt «1 bis 2,5 Stunden 30–60 g», Code und `docs/fuel.md` setzen ab 75 min ein | Sitzung Schutzregeln |
| Schutzregeln, Beschwerden (Nr. 31/32) auf `cloud/b-beschwerden`: «nicht gefragt» und «keine Beschwerden» sind in der Erledigung nicht unterscheidbar (`pain: false` als Vorgabe, braucht Schemaänderung); gemerkte Meldungen liegen nur auf dem Gerät; Meldungen ohne Nachfrage zeigen nach Ablauf der Sperre keinen Hinweis; verlassene Einheit nur mit Haken (ohne Dauer) bleibt ohne Einheit, weil je Einheit keine Zeit gemessen wird; zwei Tabs gleichzeitig können selten doppelt melden (B9, nur beim selben Stand unterdrückt); «Sperre ist abgelaufen» gilt nur für die eine Meldung; Nachprüfung steht aus | Sitzung Schutzregeln, Wissenschaft 1 |
| 19 Fragen zu Schwellen (Mindestalter, Protein-Spanne, Wort «Frisch», Schmerzsperre auf dem zweiten Gerät …), gesammelt am Anfang von [vorschlaege.md](forschung/schwellen/vorschlaege.md). Bis dahin gilt der vorsichtigere Vorschlag | Betreiber, Recht, Fachperson |
| Gruppentest (Trainingsnachbesserung, bereits integriert): falsches Messverfahren nach Datumswechsel, Eingabe «8-10» wird zu 100 | Sitzung Training, läuft |
| Wiedereinstieg nach Verletzung: 8 Wege nur teilweise belegt, Kreuzband-Karte falsch; nur Entwurf, keine Oberfläche. Speicherort, Einwilligung, Sichtbarkeit und rechtliche Einordnung offen | Betreiber, Fachperson |
| Kampfzeiten der Verbände: starten neutral mit 3×3:00, weil die Seiten das Auslesen untersagen oder ungeprüft sind. Von Hand nachtragen? | Betreiber |
| Neuer Trainingsplan: pausiert heute sofort den laufenden (auf dem Trainingszweig jetzt mit Hinweis). Oder erst ab dem Startdatum des neuen? | Betreiber |
| `cloud/r-daten-leistung`: Löschung genehmigt, Sicherung zweifach geprüft ([SICHERUNG.md](forschung/referenzdb/SICHERUNG.md)). Die Cloud-Umgebung darf Zweige nicht löschen (Zugriff verweigert), deshalb von Hand auf GitHub. Danach bleiben Inhalte über Prüfsummen und in älteren Ständen anderer Arbeitszweige erreichbar; Einzelheiten nur im Chat | **Betreiber, eine Minute** |
| Messfehler aller 160 Tests geprüft (`docs/forschung/messfehler/`): 9 Werte für 7 Tests könnten ein Urteil vor der 5. Messung tragen, nur mit Auflagen; für 77 Tests keine passende Quelle. Vorher muss die App das Messverfahren beim Messfehler prüfen | Sitzung Korrekturen, dann Einbau |
| Datensatz Dublin-Stufentests: Archiv nennt CC BY, die Beschreibung nur Forschung und Lehre. Ausgeschlossen; auch die neuere Fassung trägt denselben Widerspruch. Autoren anfragen? | Betreiber |
| Startpaket 1483 von 1500 KiB | Sitzung Training |
| Monatslauf beobachtet jetzt auch 211 Veröffentlichungen der Zweitrecherche, 12 Datensätze und neue offene Datensätze je Testbereich (60 Prüfungen ohne Netz grün, dazu eine Teilprobe mit Netz). Offen: der Befehl zum Neuladen der Referenzdatenbank in `wissenschaft/CLOUD-LAUF.md` §3b, sobald `scripts/referenzdb/` integriert ist | Koordination, erster fälliger Lauf 03.01.2027 |
| Rückzüge und Berichtigungen aller Quellen geprüft ([Liste](forschung/RUECKZUEGE.md)): kein Wert der App hängt an einer zurückgezogenen Arbeit. Offen: Berichtigungen lesen zur ACSM-Stellungnahme Ernährung 2016 (Bezahlschranke, Beleg für 16 Regeln) und zur IOC-Stellungnahme REDs 2023 (Seite sperrt den Abruf, als Quelle beim Hinweis für Gewichtsklassen gezeigt); 33 Quellen der App ohne Kennung zuordnen; `rueckzuege.py` steht in der Anleitung des Monatslaufs | Volltext: Betreiber; Rest: Koordination |
| Korrekturhinweise zu zwei Quellen der Gruppe B: `ramp_test_bike` (falscher Faktor in Gleichung 2, in der App nicht verwendet), `reaction_choice_tap` (Inhalt der Korrektur unbekannt, bis dahin keine Werte) | Sitzung Wissenschaft 2 |
| Keine Vergleichsgruppe im Bestand ergibt eine der fünf Stufen (bewusst, je Quelle in `referencesBase.ts` begründet). Deshalb bleiben Netzdiagramm, Stärken, grösste Lücke, Schwerpunkt und Planeinheiten leer; die App nennt dort jetzt den Grund. Darf die Vierteleinstufung im Wettkampffeld (Kraftdreikampf) künftig eine Lücke tragen? | Betreiber (Produkt) |
| Fremden Bestand nach einem Kontowechsel sperren oder sichtbar lassen? Geräte, die sich noch mit der alten Fassung abgemeldet haben: hinnehmen oder einmal nachfragen? Zweitschrift ohne bekannten Besitzer anzeigen? | Betreiber |
| Schwellen (245 Einträge, 15 dringlich), Formeln (51 von 51, 11 dringlich) und Testdauern (108 von 108) auf Quellen geprüft (`docs/forschung/schwellen`, `formeln`, `dauer`). Darunter: Belastungsverhältnis zeigt bei gleicher Last an Tag 14 den Wert 2,0; Schweissrate rechnet fehlende Trinkmenge als 0; 4 × 30 s; Kampfrunden 3 gegen 5; 1-%-Regel | Sitzung Korrekturen |
| Alle 200 Schwellen haben einen Vorschlag: 6 mit freier Quelle, 136 als gekennzeichnete Hausregel, 53 streichen, 5 schon erledigt. Umsetzung beginnt mit den Meldungen, die ohne echte Veränderung erscheinen (Blockvergleich, Plateau, HYROX-Station) | Cloud (`cloud/s-schwellen-bau`), Fachperson |
| Produktentscheide aus der Prüfung: Meldung «e1RM unverändert» (Plateau) abschalten? HYROX-Stationsurteil erst nach zwei Simulationen? VO2max aus dem 30-15-Test: Altersgrenze oder Hinweis (die Formel steigt mit dem Alter)? Sinclair 2025–2028 übernehmen (nur aus zweiter Hand belegt, ändert gespeicherte Werte)? Judogi-Hang und gehaltener Klimmzug zusammenlegen? Seitenvergleich per Kamera ohne Frontkalibrierung sperren? | Betreiber |
| HYROX: Die Nutzungsbedingungen des Veranstalters untersagen laut KI-Lesung die Nutzung in KI-Systemen. Das Regelwerk 26/27 war am 22.12. zuvor kurz geladen; Kopien sind gelöscht, im Repository steht nichts daraus, weitere Abrufe sind untersagt. Zu klären: Regelwerkbezüge in App und Dossiers behalten? Werte aus frei lizenzierten Artikeln nutzen, deren Daten aus den offiziellen Ranglisten stammen? Bis dahin kein Einbau | Betreiber, rechtliche Prüfung |
| Abnahmefälle K-007 bis K-024 ([Stand](forschung/ABNAHMEFAELLE-K.md)): K-017 wartet auf die Rechte am norwegischen Datensatz, K-020/021 auf den Volltext der PROFE-Studie (von Hand öffnen), K-024 empfohlen zu streichen | Betreiber |
| Messvarianten, von Hand am Original nachzusehen, weil die Seiten automatischen Abruf ablehnen: Bronco (Autorenmanuskript der Manchester Metropolitan University: Lizenz, Zahlen, Fussregel) und Klimmzug zum Band (NCHS Data Brief 139). Die Zahlen sind im Haus zweimal gelesen, die Gegenprüfung kam nicht an die Quelle | Betreiber |
| Gruppe B: `run_2_mile` (Armee 1988) ohne ausdrücklichen Lizenzhinweis; Marathon-Finisher bleibt ausgeschlossen; Rechte an Judogi-Tabellen | Betreiber |
| Weg, Athleten mit eigenem Konto einzuladen und zu verknüpfen, fehlt in der Oberfläche. Vorschlag: [VORSCHLAG-ATHLETENEINLADUNG.md](sprint/VORSCHLAG-ATHLETENEINLADUNG.md) | Betreiber (berührt Nutzerdaten und RLS) |
| Firefox und WebKit: laufen über GitHub (`.github/workflows/browser-abnahme.yml`, Zweig `cloud/browserlauf`), erstes Ergebnis steht aus. Echter Bildschirmleser und echtes Telefon fehlen weiter | Cloud, danach Betreiber (Gerät) |
| Security Gate auf GitHub neu aufgeteilt: schnelles Tor auf jedem Zweig, alle Browserfälle in 10 Teilen auf `main`, Pull Requests und den Integrationszweigen. Teilzweige unter `cloud/` ohne Browserfälle. Erster vollständiger Lauf steht aus; letzter ganz grüner Lauf davor am 07.12. | Cloud (Regression) |
| Beobachtungswerte (Y-Balance, Schulterbeweglichkeit, Knie zur Wand) werden laut `src/data/observations.ts` nie gegen eine Norm bewertet. Dürfen geprüfte Gruppenwerte dort als Orientierung ohne Note und Rang stehen? Bis zur Antwort nicht | Betreiber (Grundsatz) |
| Zwei Prüffälle unter hoher Last rot, allein grün: `langzeit-ui` (Seite nach 5 s noch leer) und Bedienzeiten bei 250 Personen (Testtagbericht über 10 s, gedrosselt). Ladezeit der nachgeladenen Teile messen | Cloud (Regression) |
| Gilt die Grenze von 30 Personen auch für die Rangliste innerhalb des eigenen Trainerteams? Bis zur Antwort bleibt sie, aber ohne wissenschaftlichen Anstrich | Betreiber (Grundsatz) |
| Rolle «Beides»: Trägt das eigene Profil einen Namen, erscheint es im Trainerbereich wie ein Athlet; ohne Namen fehlt es dort überall. Soll es auch mit Namen nie als Athlet zählen? Empfehlung: ja | Betreiber (Grundsatz) |
| Zur Kenntnis: Nach Auftrag 07 («alle anderen Werkzeuge bleiben zugänglich») werden in «off» Übungsliste, selbst erstellte Pläne samt Kalender und Tagesansicht geöffnet; Pläne aus KYDON-Regeln, Programme und Steigerungsvorschläge bleiben gesperrt. Im Bau bei der Sitzung Wissenschaft 1 | Entwicklung, Betreiber zur Kenntnis |
| Schlittenrechner (Methode Nr. 12): vergleicht beladene mit freien Sprintzeiten; die eigene Quellenprüfung untersagt genau das. Bis zu einer Entscheidung bleibt er draussen. Empfehlung: weglassen | Betreiber (Grundsatz) |
| Haftungstext (`disclaimer`, Auswertung und Bericht) endet mit «Die hinterlegten Referenzwerte sind vorläufige Platzhalter und noch nicht gegen eine publizierte Normstichprobe abgeglichen.» Das ist überholt: alle aktiven Einträge haben eine Studie. Vorschlag: «Referenzwerte sind eine Vergleichsgrundlage und kein physiologischer Grenzwert; wo keine publizierte Referenz vorliegt, steht das an der Zeile.» | Betreiber (Rechtstext) |
| Formelregister (rund 100 Texte in Profil, Bericht, Sportmodul) ist nur deutsch. Übersetzung in 7 Sprachen als eigenes Paket, sobald die Referenzen übernommen sind | Entwicklung |
| Website: Der Abschnitt Brustgurte nennt den Polar H10 noch «Empfohlen». Die App tut das nicht mehr, weil KYDON keinen Gurt geprüft hat. Fertiger Text in 8 Sprachen liegt auf `cloud/s-schwellen-bau-4` (Ordner `landing/`). Übernehmen? | Betreiber (Website) |
| Auslieferung mit `preview` oder `off` (`netlify.toml`)? Werkzeuge sind entschieden (22.12.): Uhr- und Satzformen in jedem Bau, nur 17, 20 und 63 hinter dem Schalter. Offen bleiben nur Pläne und Regeln, die selbst eine Belastung vorschlagen (37 Regeln, fachlich ungeprüft). Empfehlung: `off`, bis eine Fachperson geprüft hat | Betreiber |
| Einwilligung auf einem Gerät, Widerruf auf einem anderen ohne Netz, Reihenfolge nicht feststellbar: Gebaut wird die vorsichtige Fassung (nichts löschen, nichts senden, einmal nachfragen). Einverstanden? | Betreiber |
| Auslieferung (`netlify.toml`) bleibt `preview`: Nach Betreiberentscheidung 08 Nr. 10 sind automatische Empfehlungen aus ungeprüften Regeln dort durch einen eigenen Schalter aus ([Wege](training/EMPFEHLUNGSWEGE.md)). Offen: unbeteiligte Gegenprüfung | Entwicklung |
| Planvorlagen anpassen: Dosis und Auswahl nach Alter und Trainingsjahren sind in der Auslieferung aus; die Vorlage bleibt nutzbar und von Hand zu füllen ([Wege](training/EMPFEHLUNGSWEGE.md)) | Betreiber (zur Kenntnis) |
| Methoden 17 und 20: Studienprotokoll, **nur in der Vorschau wählbar** (strengere Stufe bis zur Betreiberentscheidung, ob die Öffnung aus 09 Nr. 13 weiter gilt). Hinweis und Startsperre gebaut; der Haken «Beschwerden» liegt sofort je Athlet im Gerät (MET-1, nur zusammen mit `cloud/b-beschwerden` ausliefern, dort Widerruf der Einwilligung mitprüfen). 63 bleibt bis zur Fachprüfung zurück | Betreiber |
| `max_60_60` (Nr. 18) hat dieselben Zeiten wie 17, verlangt aber «so viel wie möglich», ohne Quelle und ohne Startsperre. Auch absichern? | Wissenschaft 1 |
| Persönliche Trainingsaussagen ausserhalb der 37 Regeln ([Tabelle](training/EMPFEHLUNGSWEGE.md)): «Lockeres Tempo» in der Auslieferung aus, Wirkungsversprechen bei der «Anforderungslücke» gestrichen. das Wochenziel heisst «Schnitt der letzten vier Wochen». Offen: 70 % am Original bei Daniels prüfen, Rang und «Hebel»-Zahl entfernen (Sitzung Profil, in Arbeit) | Entwicklung |
| Preistext zur «Anforderungslücke»: «Welche Achse für deine Disziplin am meisten bringt» verspricht eine Wirkung. Vorschlag: «Anforderung deiner Disziplin gegen dein Profil». Ändern? | Betreiber (Preistext) |
| Technikstufe je Übung (Methode Nr. 14) braucht ein neues Datenfeld. Aufnehmen? | Betreiber |
| Ohne Geburtsdatum zeigt die App jetzt auch Erwachsenen weder Kalorienumsatz noch Gewichtsband, mit Verweis aufs Profil (Schutz unter 18) | Betreiber (zur Kenntnis) |
| Abmelden auf einem Gerät meldet das Konto auf allen Geräten ab. Gewollt? Daten gehen dabei nicht verloren; bis zur Antwort unverändert | Betreiber (Produkt) |
| Beobachtungswerte, genauer Umfang: Ein Ja brächte vier Messgrössen mit Vergleich (Y-Balance Beine und Arme, Schulterbeweglichkeit, FMS), Sit-and-Reach erst mit abgefragtem Nullpunkt | Betreiber (gehört zur Grundsatzfrage) |
| Zyklusphase am Laborbefund: Gehört sie zur Einwilligung «Zyklus»? Bis zur Antwort gilt die vorsichtige Fassung: ohne Zyklus-Einwilligung nicht abfragen und nicht mit der Laborfreigabe an den Trainer geben (in Arbeit, `cloud/p0-gesamt`) | Betreiber (Datenschutz) |
| «Nächstes Ziel» aus der Einstufung erscheint nach der Grössenregel bei keinem Test mehr. Karte entfernen oder bis zu passenden Referenzen stehen lassen? Bis zur Antwort bleibt der Code, sichtbar ist nichts | Betreiber (Produkt) |
| Plateau-Meldung entfernt, HYROX-Station erst nach zwei gleichgerichteten Abweichungen beurteilt: in der empfohlenen Fassung gebaut, Widerspruch möglich | Betreiber (zur Kenntnis) |
| Einladung: `athlete_invitations` verlangt eine E-Mail-Adresse und erlaubt Trainern direktes Schreiben; vor dem Bau über eine neue Migration lösen (Kriterien E1–E16 in `docs/sprint/ABNAHMEKRITERIEN-NEU.md`) | Cloud, nach Abnahme des Abgleichs |
| `max_60_60` (Nr. 18, 10 × 1 min so viel wie möglich): Warnhinweis vor dem Start in 8 Sprachen, **keine Sperre** (Auftrag 07, Abschnitt 1). Wortlaut fachlich und von Sprachkundigen ungeprüft. Offen: Sperre wie bei 17? Und derselbe Hinweis bei Tabata, 4 × 30 s und 4 × 4 min? | Betreiber (Sperre), Wissenschaft 1 (Hinweise) |
## Sitzung Methoden, Zweig `cloud/s-methoden-4` (22.12. abends)

| Was | Wartet auf |
|---|---|
| Nr. 13, neuer Test `agility_505` (505 je Bein): ohne Norm, Verlauf nur gegen eigene Messungen, Seitenunterschied nur gegen die eigene Schwankung. Eigene Festlegungen, nicht aus der Studie: die langsamere Seite zählt als Gesamtwert, Versuch ohne Berühren der Linie ist ungültig | Fachperson |
| 505 benutzt vorerst Motiv 41 mit; eigenes Bild ist in `docs/bildauftrag.md` vermerkt | Betreiber (Bild) |
| Zweig `cloud/s-methoden-5` (über `cloud/s-methoden-klassen`): Nr. 71, 82, 83 als vier Übungen, Nr. 80 Hebelstufen berichtigt. Klassen in [METHODENKLASSEN.md](training/METHODENKLASSEN.md). Die vier Übungen tragen Klasse, Herkunft und Quelle in der App | Fachperson (Texte) |
| Nr. 12: Schlittenrechner zurückgenommen, weil die Quellenprüfung den Vergleich beladener mit freien Zeiten untersagt ([METHODENKLASSEN.md](training/METHODENKLASSEN.md)). Wieder einbauen? | Betreiber, Fachperson |
| Nr. 80: Hinweis «Knie» bei der Copenhagen-Adduktion ergänzt; Stufe «Unterschenkel» ist nur biomechanisch abgeleitet | Fachperson |
| Vier Übungen ohne Bild, sie zeigen das neutrale Bild; Motive in [bildauftrag.md](bildauftrag.md) §8 beschrieben | Betreiber (Bild) |
| Nr. 39, Knie zur Wand: heute Winkel in Grad als Beobachtungswert. Vorschlag Abstand Zehe–Wand in Zentimetern je Seite; die beiden Werte lassen sich nicht umrechnen | Betreiber (Einheit) |

## Mängel aus der unabhängigen Abnahme (Zweig `agent/abnahme-behebung`)

M1, M2, M5, L1 bis L10, N1 bis N4 und E2 sind bearbeitet, nicht neu abgenommen. Offen:

| Was | Wartet auf |
|---|---|
| E1: In `on` sind ungeprüfte Planvorlagen wählbar (Wochenstruktur und Tage, Dosis offen), der Kommentar in `PlanTemplatesScreen.tsx` sagt «nur hinter dem Vorschauschalter». Durch Betreiberentscheidung 08 Nr. 10 berührt | Sitzung Trainingsmethoden |
| N5: Beschwerden einer anderen, zuvor angesehenen Einheit (`data.units`, ohne abgehakten Satz) werden beim Sichern nicht gespeichert; kleinste Lösung wäre ein Hinweis beim Wechsel | Betreiber |
| Gelöschte Planeinheit: Beschwerden und Rückmeldung bleiben nur auf dem Gerät (`kydon.workout.reports.v1`, an Konto und Athlet gebunden; kein Abgleich, kein Export, Sperre 14 Tage; «Gerät leeren» löscht sie, auch die anderer Konten; «Alle Daten löschen» und Athlet löschen nehmen die eigenen mit). Für Abgleich braucht es ein Feld: `pain` (optional) an der Tagebuch-Einheit, mit Schema-Version +1 | Betreiber |
| Eine **laufende** Einheit (`kydon.workout.active.v1`) samt angekreuzten Beschwerden sieht auch ein anderes Konto am selben Gerät und kann sie beenden oder verwerfen; gebunden ist erst die daraus entstandene Meldung | Betreiber |
| Eine gemerkte Frage ohne Antwort verfällt nie. Passend wäre das Fenster der Schmerzsperre (14 Tage): danach sperrt die Meldung nichts mehr | Betreiber |
| Entfernt der **Abgleich** einen Athleten (auf anderem Gerät gelöscht, Team verlassen), bleiben seine gemerkten Meldungen ohne Anzeige auf dem Gerät liegen | Betreiber |
| Meldung und laufende Einheit gelten nur für die Person (Kennung **und** `createdAt`). Liegt sie nicht vor (Team beigetreten, «bleibt bei mir»), bleibt die Einheit liegen; «Verwerfen» im Konflikthinweis löscht sie weiterhin, ohne die Person zu nennen. Eine zurückgespielte Sicherung derselben Person mit anderem `createdAt` wird von ihren Meldungen nicht gesperrt | Betreiber |
| «Verwerfen und hier starten» verwirft auch angekreuzte Beschwerden einer begonnenen Einheit | Betreiber |
| Hinweis zu Nr. 31 und 34 im Planentwurf `/plan/neu`: mit ausgeliefertem Bestand nicht erreichbar (keine Referenz trägt eine Stufe), geprüft nur mit nachgebauten Daten | Sitzung Methoden |
| Neue Texte und geänderte Übungstexte in sieben Sprachen ohne muttersprachliche Prüfung | Betreiber |

## Stand Sitzung Methoden (übernommen mit f10a3a7a, Fortsetzung auf `cloud/s-methoden-2`)

Uhr und Kampfsport, Satzformen, Beweglichkeit bewegt/gehalten sind umgesetzt, nicht abgenommen. Unterlagen in `docs/training/`. Stand je Methode (84): `docs/training/METHODENSTAND.md`.

Unabhängige Prüfung der 40 eingebauten Methoden ([Bericht](training/PRUEFUNG-METHODEN-2.md)): 20 stimmen, 15 kennzeichnen, 5 ändern, keine streichen. Offen daraus:

- Auf `cloud/s-methoden-3` umgesetzt, nicht abgenommen: Uhrformate und Satzformen nur noch mit Vorschauschalter, dort mit Herkunft und Prüfstatus; ohne Schalter vier neutrale Zeitgeber. Wortlaut, Übungstexte und Übersetzungsfehler berichtigt, Prüffall `regel11Schalter` in beiden Bauarten.
- Betreiber: `netlify.toml` baut mit `preview`. Solange das so ist, sieht auch die Auslieferung die ungeprüften Formate (Entscheidung `off` steht aus, siehe unten).
- Übersetzung da/nb: «Rumpf» heisst in vielen weiteren Übungstexten «overkroppen/overkropp» (Oberkörper); bei Pallof Press, Dead Bug, Bird Dog und Suitcase Carry berichtigt, der Rest braucht eine Durchsicht Satz für Satz.
- Fachperson oder Quellensuche: gleichartige Aussagen ohne Quelle in weiteren Übungstexten («sicherste Form» bei Landmine-Rotation, Katze-Kuh und Bergsprints, «einzige Übung» beim Beinstrecker, «direkteste» an zwei Stellen).

Unbeteiligte Gegenprüfung: Funde zu Satzformen, Uhr und Notizweg behoben; drei Funde im Gesundheitsabgleich an den Bearbeiter des Abgleichs weitergegeben. **K-046 (Widerruf) ist damit offen**.

| Was | Wartet auf |
|---|---|
| Wiedereinstieg nach Verletzung: nur Entwurf und reine Logik (`docs/training/ENTWURF-WIEDEREINSTIEG.md`). Speicherort, Einwilligung, Sichtbarkeit, Einordnung als Medizinprodukt offen | Betreiber, rechtliche Prüfung, Fachperson |
| Behoben auf `cloud/p0-gesamt`, nicht abgenommen: einzeln gelöschte Gesundheitseinträge und der Widerruf einer Kategorie räumen den Server | Prüfung am echten Stack |
| Kampfzeiten Judo, Ringen, BJJ, Taekwondo, Karate, Muay Thai: Verbandsseiten untersagen das Auslesen oder waren nicht prüfbar. Die Uhr startet neutral, die Zeit stellt der Nutzer ein. Zahlen von Hand nachtragen oder Verbände anfragen? | Betreiber |
| Alle Uhr- und Satzformate sind ungeprüft (nur Lesung durch Modelle) | Fachperson |
| Doppelte Progression («jeder Satz am oberen Ende, zwei in Reserve») und «Technik vor Last» unter 18: Bedingung und Wortlaut prüfen. Beide nur im Vorschaubau | Fachperson |
| Ältere Einsteiger (Nr. 15): eine eigene Einstiegseinheit wäre eine Dosierung; der gelesene Konsens (Izquierdo 2021) verlangt einzelne Anpassung und Aufsicht. Nicht gebaut; wer legt den Einstieg fachlich fest? | Betreiber, Fachprüfung |
| Gerade Schläge 30 s (K-029): Test ist gebaut, ohne Norm; Übersetzungen und Ablauf brauchen einen Blick aus dem Boxen | Fachprüfung |
| Nachwuchs: Technikstufe je Übung festhalten braucht ein neues Datenfeld (Bestandsfassung, Sichtbarkeit für Trainer) | Betreiber |
| `bear_complex`: Die Pause im Katalog der Datenbank (`rest_seconds: 120`) weicht vom Protokoll ab (3–5 Minuten). Ob der Wert irgendwo wirkt, ist nicht geprüft; Migration nicht nebenbei ändern | Cloud |

## Stand 22.12. — Referenzdatenbank, Teil Leistungsdaten (Zweig `cloud/r-daten-verzeichnis`)

Zehn weitere offene Datensätze (Ausdauer, Sprung, Sprint, Wurf, Unterarmstütz) sind doppelt gerechnet und durch KI unabhängig geprüft. Daraus wird **keine** Gruppe übergeben; Gründe in `docs/forschung/referenzdb/PRUEFUNG.md` §5 und §6.

| Offen | Wartet auf |
|---|---|
| Autoren anfragen? 1,5-Meilen-Lauf (USA): Strecke, Zeitmessung, Laufregel. 20-m-Shuttle-Run (Barcelona): Zählweise der Stufen. CMJ Schottland: Messverfahren der Saison 2005/06 | Entscheidung des Nutzers |
| Altersklassen U11 bis U17 kennt KYDON nicht; Vergleiche mit Vereinsdaten sind deshalb nicht zuzuordnen. Stichtagsregel ergänzen? | Entscheidung des Nutzers |
| Medizinballwurf im Sitzen: Nullpunkt der Messung festlegen. Modifizierter Liegestütz: Haltung, Tiefe und Takt festlegen. Vorher kein Fremdvergleich | Sitzung Referenzen |
| Rechte für Gewichtheben (OpenWeightlifting) und US-Marathons einholen? Ohne Erlaubnis bleiben beide ausgeschlossen | Entscheidung des Nutzers |
| OpenPowerlifting ist vom Projekt gemeinfrei gegeben, aber bei Verbänden gesammelt; deren Rechte sind nicht geprüft. Betrifft auch van den Hoek 2024 | Entscheidung des Nutzers |
| Gewichtheben nach Gillen 2024 und 2025 (Artikel CC BY, Lasten von der Ergebnisseite des Weltverbands): gleiche Rechtefrage wie beim Schwimmen, gleich entscheiden | Entscheidung des Nutzers |
| Dublin-Stufentests und Marathon 2000–2019: Rechte nur durch Rückfrage bei den Urhebern zu klären. Schweizer Läufe 1999–2019: Rechte der Zeitmessfirmen offen | Entscheidung des Nutzers |
| NHANES, NNYFS (Griffkraft, Unterarmstütz, geschätzte VO2max) und Canada Fitness Survey 1981: Nutzung bedeutet Zustimmung zu einer Nutzungsvereinbarung. Nichts gerechnet, geladene Dateien gelöscht | Entscheidung des Nutzers |
| KiGGS/DEGS Laktat Rad (OSF u8h9b): beste gefundene Quelle für Laktatschwellen, aber ohne Lizenz; bräuchte eine Anfrage | Entscheidung des Nutzers |
| Concept2, World Aquatics, World Athletics: gesperrt ohne schriftliche Zustimmung | Entscheidung des Nutzers |
| Zehn Lizenz- und Auskunftsanfragen (Schwimmen, HYROX, sechs Datensätze; neu Beep-Test, Standweitsprung und Sportstudierende Valencia) sind entworfen, nichts versendet: [anfragen-leistung.md](forschung/anfragen-leistung.md) | Freigabe des Nutzers |
| Von den 98 Tests ohne Quelle liess sich mit freien Rohdaten bisher keiner schliessen; 1000 m wegen Speicherfehlern verworfen: [VORSCHLAG-98.md](forschung/referenzdb/VORSCHLAG-98.md) | zur Kenntnis |
| 98 Tests ohne Quelle: Rangliste, was je Test gebraucht wird (13 nur Festlegung oder Prüfung, 19 Anfrage, 27 eigener Datensatz als Konzept, 39 nichts): [BEDARF-98.md](forschung/referenzdb/BEDARF-98.md). Von den 13 sind neun gebaut ([EINBAU.md](forschung/EINBAU.md)), Rudern hatte schon einen Vergleich; zurückgestellt sind `fv_profile_jump` (fünf Zusatzlasten nötig), `run_1000m` (gesperrt) und `taaa_test` (App zählt undefinierte «Punkte», Quelle zählt Tritte: Schemaänderung und fachliche Festlegung). Frage: Welche Anfragen freigeben? | Entscheidung des Nutzers |
| 1000 m: Zwei chinesische Hochschuldateien haben fehlerhafte Zeiten ([VORSCHLAG-98.md](forschung/referenzdb/VORSCHLAG-98.md)). Die 1000-m-Quellen aus Welle 2 sind deshalb in der App gesperrt; aufheben erst mit Rohzeiten | Anfrage, Freigabe des Nutzers |
| Mendeley- und Dryad-Datensätze, die sich nur im Browser laden lassen (Verzeichnis, «nicht erreichbar») | Mensch lädt von Hand |
| Eigene Varianten nötig: Shuttle-Run in FitnessGram-Fassung, Yo-Yo IR1 für Kinder über 16 m | Entscheidung des Nutzers |
| Pflichtfeld Bahnlänge bei `swim_50m`, `swim_100m`, `swim_400m`; Mittelwert aus drei Sprüngen beim CMJ; Eingabeschritt 0,5 beim Shuttle-Run | Sitzung Referenzen |

## Stand Sitzung Training — Abnahmemängel A10

A10-1 bis A10-8 behoben (`cloud/s-training-nachbesserung`, Prüffälle `tests/a10Maengel.spec.ts`). Die erwarteten Fehlschläge zu A10-1 bis A10-8 in `tests/abnahme-training.spec.ts` sind zu entfernen.

| Was | Wartet auf |
|---|---|
| A10-4: Ein Angebot mit Regeln, die für die Person nicht gelten, lässt sich jetzt nicht annehmen (mit Erklärung) statt leer anzukommen. Der Abnahmefall erwartet noch eine Annahme und ist anzupassen | Abnahme |

## Stand 22.12., 16:35 — Nachsteuerung und neue Fehler im Abgleich

Wortlaut: `docs/masterauftraege/04-NACHSTEUERUNG-1600.md`. Aufteilung: `docs/sprint/SITZUNGEN.md`.

| Was | Wartet auf |
|---|---|
| 15 neue Fehler im Abgleich (F1–F4 in der Browserprüfung, Nr. 1–11 in `docs/sprint/GEGENPRUEFUNG-ABGLEICH.md`), davon 1 kritisch: Löschen während eines laufenden Abgleichs; Szenario 21 (Kontowechsel) rot | Entwicklung (läuft), danach neue unabhängige Prüfung und voller Echtlauf |
| Rolle «Beides»: Trennung vom Teambestand und Pro-Funktionen im Trainertarif entschieden, noch nicht gebaut; rechtliche Prüfung bleibt nötig | Sitzung Supabase |
| Einbau der Messvarianten (Zweig `cloud/s-referenzen-abnahme`): neue unabhängige Abnahme | Sitzung Abnahme |
| Designumsetzung nach Marke 17B und den sechs Produktvorschauen (in der Cloud lesbar) | Sitzung Design |

## Stand 22.12. — Prüfung des Teils Bewegung (Zweig `cloud/s-wissenschaft-ad`)

[Bericht](forschung/referenzdb/PRUEFUNG-BEWEGUNG.md): Werte, Verzeichnis und Skripte von `cloud/r-daten-bewegung` (522ce495) übernehmbar, Übungsvorschläge erst nach Änderung. Keine Rohdaten oder Namen gefunden.

| Offen | Wartet auf |
|---|---|
| Nachtrag auf `cloud/r-daten-bewegung-2` (Übungsquellen, Altersstufe der Sportstudierenden, `pruefe.py` mit 54 Negativproben; unabhängig geprüft, Befunde behoben) gegenlesen | Sitzung Wissenschaft |

## Stand 22.12. — Gegenprüfung der Referenzdatenbank (Zweig `cloud/s-wissenschaft-ad`)

Ergebnis in `docs/forschung/referenzdb/GEGENPRUEFUNG.md` (KI-Prüfung, keine Freigabe). Schwimmen, Sprunghöhe, Kraftdreikampf und Sportstudierende stimmen in der Nachrechnung.

| Offen | Wartet auf |
|---|---|
| BJJ (44) darf als Orientierungswert mit Kennzeichnung erscheinen. Ringen (49) nicht zusammenlegen: Medaille und keine Medaille sind verschiedene Niveaus | Datensitzung Bewegung, Sitzung Referenzen |
| Boxen Mexiko (183): Alter ergänzen (Median 15 Jahre) und Auswahlsatz berichtigen, vor einer Anzeige; kleine Angaben bei Fechten und Karate | Datensitzung Bewegung |
| Griffkraft Taiwan ab 55 Jahren: Kilogramm ist nicht belegbar. Autorenanfrage erlauben? | Entscheidung des Nutzers |
| Softwarelizenz und Datenlizenz in beiden Verzeichnissen trennen (Vorschlag in `GEGENPRUEFUNG.md`); die sechs Copyleft-Einträge der Leistung stehen inzwischen auf «ausgeschlossen» | Koordination, dann beide Datensitzungen |

## Stand 22.12. — Prüfung der 57 Übungsvorschläge (Zweig `cloud/s-wissenschaft-ad`)

Ergebnis in `docs/forschung/referenzdb/UEBUNGEN-PRUEFUNG.md` (KI-Prüfung, keine Freigabe): 15 als Entwurf, 36 nach Änderung, 6 nicht übernehmen.

| Offen | Wartet auf |
|---|---|
| Quellen ersetzen oder nachtragen, zwei Texte neu schreiben (Uchi-komi mit Band, Hüft-Flugzeug), vier umformulieren | Datensitzung Bewegung |
| Warnhinweise für Nacken, Partnerkontakt, Sturz und Höhe fehlen in der App; Aufsicht und Alter haben kein Feld; Hinweis Schwangerschaft | Sitzung mit App-Code, danach Übersetzung |
| Würfe, Fallschule, Granby-Rolle, Kopfgeschirr: erst nach Prüfung durch eine Fachperson | Entscheidung des Nutzers, Fachperson |

## Stand 22.12. — Referenzdatenbank, Teil Kampfsport, Bewegung, Reha und Projekte (Zweig `cloud/r-daten-bewegung`)

Alle 55 Listeneinträge dieses Teils sind untersucht, dazu 114 eigene Funde ([Verzeichnis](forschung/referenzdb/verzeichnis-bewegung.json)). Verwendete Werte sind mindestens doppelt durch KI geprüft, viele Ablehnungen nur einfach, nichts menschlich. In der App ist
nichts eingebaut. Nach den Mindestgrössen des Betreibers zeigbar ([Tabelle](forschung/referenzdb/NEUBEWERTUNG-BEWEGUNG.md)): 5 Gruppen mit Quartilen, 1 mit Median (Volleyball Juniorinnen),
55 nur als Orientierung ohne Rang. Judo, Fechten, Karate und Ringen fallen als Vergleich weg.

| Offen | Wartet auf |
|---|---|
| Griffkraft ab 55 Jahren (Taiwan, 3332 Personen): Die Quelle druckt weder Einheit noch Gerät. Klären könnten das nur die Autoren | Betreiber (Kontaktaufnahme) |
| CMJ von 183 boxenden Jugendlichen: Orientierung nur für 15- und 16-Jährige, weil die Quelle keine Altersgrenzen druckt | Einbau, Sitzung Referenzen |
| «Knie zur Wand» in cm als neue Messgrösse? Geprüfte Werte von 693 Basketball-Jugendlichen liegen bereit | Koordination, danach Betreiber |
| 56 Übungsvorschläge ([Übersicht](forschung/referenzdb/uebungen/README.md)): 50 Entwürfe mit Quelle für die Ausführung (17 davon nur teilweise), 6 erst nach Prüfung durch einen Judo- oder Ringertrainer | Fachprüfung |
| Vor dem Einbau dieser Übungen: Warntexte in 8 Sprachen, Namen der neuen Geräte, Platz für Hinweise (auch Schwangerschaft), Aufsicht und Alter | Sitzung App |
| Von Hand abrufen: 10.1016/j.msksp.2026.103525 (Knie zur Wand, 899 Erwachsene) | Betreiber |
| Sit-and-Reach: Die App fragt nicht, welche Zahl an der Fusssohle steht; ohne das kein Vergleich. Variante beschrieben in [VARIANTE-SIT-AND-REACH.md](forschung/referenzdb/VARIANTE-SIT-AND-REACH.md), braucht eine Migration. Geprüfte Werte von Erwachsenen (Norwegen) und Basketballspielern (13 bis 15 Jahre) warten darauf | spätere Migration (Messvarianten) |
| Geprüfte Gruppen einbauen; das Feld `publiziert_zeigen` ist mit dem Einbauplan abgestimmt. Y-Balance-Kader: Die Quelle nennt keine Altersgrenzen, nach dem Einbauplan also Quartile ohne Stufe | Sitzung Referenzen, nach Gegenprüfung |
| Handkraft der Achtjährigen (10.3390/jfmk10010076) wirkt auffällig hoch; bis zur Klärung nicht verwenden | fachliche Prüfung |

Regelverstösse beim Beschaffen, abgestellt: Rohdaten mit einzelnen Personennamen lagen rund 40 Minuten im Container (gelöscht, nie eingecheckt); einige Dateien wurden geladen, bevor der Artikel auf
engere Rechte gelesen war; mehrere Verlagsseiten wurden abgerufen, ohne ihre Bedingungen für automatischen Zugriff zu prüfen.

Übernommen ohne die Historie des Zweigs. Unabhängige Prüfung: [PRUEFUNG-BEWEGUNG.md](forschung/referenzdb/PRUEFUNG-BEWEGUNG.md). Die drei Quartilgruppen der Sportstudierenden
(Valencia) sind in der App gesperrt: An der Datei bestehen begründete Zweifel, siehe [EINBAU.md](forschung/EINBAU.md).

## Stand 22.12. — Kraftdreikampf, kleine Gruppen gegengeprüft (Zweig `cloud/s-wissenschaft-ad`)

[Bericht](forschung/referenzdb/PRUEFUNG-KDK-KLEIN.md) (KI, eigene Rechnung): Personenzahlen und Werte der 97 zeigbaren kleinen Gruppen und der 110 mit P10/P90 stimmen alle.

| Offen | Wartet auf |
|---|---|
| Männer 70–79 bis 59 kg: wohl 48 statt 50 Personen (vertauschte Namen), also Orientierungswert statt Median | Datensitzung |
| Vier Hinweise berichtigen: Anteil USA (9 Einträge), Japan und Indien (18), fehlende Herkunft (30), Richtung bei fehlendem Alter (10) | Datensitzung |
| Übernahmeskript auf die neuen Stufen umgestellt, Unsicherheitsbereich und Hinweise eingebaut; Anzeige prüfen | Sitzung Abnahme |

## Stand 22.12. — Fehlerliste zum Forschungspaket (Zweig `cloud/s-wissenschaft-ad`)

Ergebnis in `docs/forschung/welle2/PAKETFEHLER.md` (KI-Prüfung am Original): 56 Beanstandungen, davon 53 verschiedene. 6 falsche Angaben,
39 Auslassungen, 2 tote Adressen, 6 eigene Beanstandungen zurückgenommen. 4 sind schwer und doppelt bestätigt.

| Offen | Wartet auf |
|---|---|
| Dateinamen des Pakets standen in den Abgleichen A und B. Im aktuellen Stand entfernt, in der öffentlichen Historie bleiben sie | Betreiber: hinnehmen (keine Historie umschreiben) |

## Stand 22.12. — Abgleich der Zweitrecherche, Arbeitspaket A (Zweig `cloud/s-wissenschaft-ad`)

Ergebnis in `docs/forschung/welle2/abgleich-zweitrecherche-a.md` (35 Tests, KI-Lesung, kein Einbau). Kein Test wird sicher
zusätzlich auswertbar: Illinois (Nachwuchsfussball) und Ruffier-Dickson (sitzend) bleiben nur persönlich vergleichbar, weil alle Gruppen unter 30 Personen haben (entschieden).

| Offen | Wartet auf |
|---|---|
| Drei Protokollfehler auf `cloud/s-referenzen-abnahme` behoben; der Vorschlag `docs/forschung/welle2/protokollfehler-vorschlag.json` ist überholt. Übersetzungen muttersprachlich gegenlesen | Gegenlesung durch einen Menschen |
| HYROX: Regelwerk gesperrt (Nutzungsbedingungen untersagen KI-Nutzung), Ranglistenwerte vorerst nicht nutzen (entschieden) | Lizenzanfrage vorbereiten |
| Judogi-Hang: Testbild und `docs/bildauftrag.md` zeigen gestreckte statt gebeugte Arme | Bildsitzung |
| Ringertest: Einträge führen die Gruppe als Männer, die Quelle nennt kein Geschlecht (`entries.generated.ts`, `EINBAULISTE.md`) | Sitzung Referenzen |
| `TESTSTATUS.md` bei `casualty_drag_20m`, `eccentric_adductor_strength`, `copenhagen_adductor_hold` veraltet | Koordination |
| Neue Varianten in `varianten.json` ergänzen; Sprintzeiten aus Andrašić 2021 (5, 10, 20 m) prüfen | Forschung, nach Freigabe der Reihenfolge |

## Stand 22.12. — Messfehler aller 160 Tests (Zweig `cloud/s-wissenschaft-ad`)

Ergebnis in `docs/forschung/messfehler/` (KI-Lesung, keine Fachprüfung, kein Einbau): 9 Einträge für 7 Tests können ein Urteil vor der
fünften Messung tragen, jeweils nur mit Auflagen. Für 77 Tests fand sich keine passende Quelle.

| Offen | Wartet auf |
|---|---|
| Bestand berichtigen: Burpee 3 min `ageMin` 15 → 17; 30-15 IFT Männer `minEarlier` 1 → 2 (`src/data/measurementError.ts`) | Sitzung Referenzen |
| `publishedErrorFor` prüft Messverfahren und Rechenweg nicht; ohne das griffe ein Sprungwert der Kraftplatte auch bei Matte und Reichhöhe | Sitzung Referenzen, vor jedem neuen Sprungwert |
| App speichert nicht: Griffart beim Klimmzug, Rechenweg der Kraftplatte, Video-App mit Bildrate; Schwelle in Prozent fehlt (Rumpfstreckung) | Sitzung Referenzen |
| Dossier `C01-ausdauer.md`, Zeile 184: «TE 0,24» beim 30-15 IFT ist standardisiert, nicht km/h | Koordination |
| Kniebeuge 1RM: fest 10 kg oder das Grössere aus 10 kg und 9,7 %? Varianten «Bankdrücken ohne Pause» und «Kniebeuge parallel»? Eishockeywert beim Sprung auf andere Elitesportler übertragen? | Entscheidung des Nutzers bzw. Fachprüfung |
| Autoren oder Verlage anfragen (u. a. Atkins 2024, Raya 2013, Darrall-Jones 2016, Jenner 2025, Jimenez-Iglesias 2024) | Freigabe des Nutzers |

## Stand 22.12. — Forschung Welle 2: Messvarianten (Zweig `cloud/s-wissenschaft-ad`)

Alle 50 Tests der Gruppen A, D und Ziffer 2 sind entschieden, dazu 3 Schwimmtests als Zusatz. Ergebnis: `docs/forschung/welle2/varianten.md` und `varianten.json`, Tabellen in `werte/`. Je Quelle zwei getrennte Lesungen und ein Endurteil, durch KI-Agenten, nicht durch Menschen. In der App ist noch nichts eingebaut.

| Was | Wartet auf |
|---|---|
| Messvarianten: 18 Tests auf `cloud/s-referenzen-abnahme`, neun weitere auf `cloud/s-referenzen-varianten-2`; zurückgestellt sind 1000 m, Kraft-Leistungs-Profil im Sprung und der Taekwondo-Test | Sitzung Referenzen |
| Festlegungen der App ohne Quelle (SJFT ab 18 Jahren und Index ab 6,9; 3 Prozentpunkte, 3 % und 1 % als kleinste Veränderung): beibehalten oder streichen? Die 1 % beim e1RM liegen unter dem veröffentlichten Messfehler (Median 4,2 %). Liste in `docs/forschung/EINBAU.md` | Entscheidung des Nutzers |
| Offene Leistungslücke im berechneten Plan (Vorschau): Seit die Griffkraft nur noch orientiert, trägt für Kampfsport und Hybrid keine Referenz mehr ein Perzentil mit Stufe. Der Plan findet deshalb keine belegte Lücke und schlägt keinen Block vor. Quelle suchen oder Regel für Lücken ändern? | Entscheidung des Nutzers |
| Vor einem Vergleich beim 3RM-Kreuzheben die Versuchszahl prüfen (Quelle: höchstens zwei). Der Beep-Test nimmt noch halbe Stufen an, obwohl nur ganze zählen | Referenzsitzung |
| Zurzeit trägt keine Referenz eine Stufe (0 mit Stufe, 9 nur Orientierung, 17 nur Mittel). Folge: Das Netzdiagramm im Profil und die Rangfolge der Anforderungslücken bleiben bei allen leer, auch im Kraftdreikampf; die Bildschirme nennen den Grund. Die Prüffälle dazu laufen mit einer nur im Test gesetzten Stufe | Entscheidung des Nutzers, ob das so bleibt |
| Der Satz «Abstand kleiner als die angezeigte Genauigkeit» (`targetLineClose`) ist ohne Referenz mit Stufe am Bildschirm nicht erreichbar und dort ungeprüft; der Rechenkern ist geprüft | mit der Entscheidung über die Karte «Nächstes Ziel» |
| Bänder einer Quelle ergeben keine App-Stufe mehr (Schwellenvorschlag 10, SJFT). Zurzeit führt kein aktiver Vergleich Bänder, der SJFT vergleicht mangels Personenzahl nicht. Ergebnisseite und Benchmark zeigen den Bandnamen; Bericht, Einseiter, Terminübersicht, Testkarte, Sportansicht und Testdetail zeigen dann nur «—» (das Testdetail nennt dazu den Grund und zeigt eine leere Stufenleiter). Kommt wieder eine Bandquelle dazu, schlägt `mathematik-a.spec.ts` (A-63/64) an: dann dort den Bandnamen ergänzen, die Leiter weglassen und am Bildschirm prüfen | wer die Quelle einbaut |
| CSV-Import: berechnete Kennzahlen (39 Tests) gelten in der Spanne, die das Formular ergeben kann (`src/domain/derivedLimits.ts`). Beim Sprung-Kraftprofil ist sie sehr weit und nur dort enger als das Formular (fast gleiche Sprünge ergeben Rechenunsinn). Die Vorschau nennt abgelehnte Werte (die ersten acht einzeln), aber nicht je Zeile den Grund oder die Grenze | Design-Sitzung, falls gewünscht |
| Zeitzonen ab UTC+12/+13 (Neuseeland): 12 Uhr Ortszeit wird als Vortag in UTC gespeichert; Export und Korrekturfeld zeigen dann einen Tag früher. Schon vorher so, betrifft alle Erfassungswege | eigener Auftrag |
| Früher berichtigte Ergebnisse können noch «bester Versuch» heissen, obwohl der Wert nicht zu den Versuchen passt; neu berichtigte nicht mehr (`attemptsAfterEdit`). Kein rückwirkender Eingriff in Nutzerdaten | bewusst so, Hinweis |
| Startpaket: Prüfangaben der Referenzbasis bleiben beim Bau draussen (`scripts/referenzpaket.ts`), Daten als Listen (`paket.ts`), zusammen rund 1483 KB bei einer Grenze von 1500; die Ladezeit-Arbeit hat Heute-Ansicht und Diagnostik ins Startpaket zurückgeholt (gut 100 KB). Der nächste grössere Datenzuwachs braucht das Nachladen der Referenzbasis oder eine höhere Grenze | Entwicklung, Grenze mit dem Betreiber |
| Ringertest: Das Geschlecht der Gruppe ist unbekannt, nicht «für beide belegt». Vor einem Entsperren neu entscheiden | Referenzsitzung |
| Reaktive Agilität: Die Anleitung nennt Median und Bestwert, gespeichert wird eine Auswahl, vorbelegt mit dem Bestwert. Der Ablauf ist ein App-Standard ohne Quelle. Vorschlag: nur bei diesem Test den Median vorbelegen, ältere Ergebnisse unverändert lassen und als eigene Reihe führen. Das ändert künftige Werte und ist deshalb nicht gebaut | Koordination |
| Sprint-Drag-Carry, Wenden, fliegende 20 m: berichtigt auf `cloud/s-referenzen-abnahme`, dazu Bauchlage beim Start, Umkehr mit Fuss und Hand sowie höchstens zwei Wertungsversuche beim 3RM-Kreuzheben. Frühere deutsche Zeiten im Sprint-Drag-Carry können mit Überkreuzen gelaufen sein; Übersetzungen nicht muttersprachlich gegengelesen. Der Anlauf beim fliegenden Sprint ist jetzt eine eigene Angabe | Sitzung Referenzen |
| Eigene Referenzdatenbank: ob überhaupt, Mindestzahlen, erster Test, Prüfperson und Budget (`docs/forschung/EIGENE-REFERENZDATENBANK.md` §14) | Entscheidung des Nutzers |
| `taaa_test`: umgestellt auf Tritte je Intervall, ohne Migration. Ein früher gesetztes Ziel in Punkten bleibt gespeichert, passt aber nicht mehr zur neuen Einheit | nach der Prüfung: Hinweis am Ziel oder Ziel neu setzen lassen |
| NBA-Combine-Sprungwerte: Artikel CC BY, Nutzungsbedingungen der Datenquelle enger. Werte gesperrt | Entscheidung des Nutzers |
| T-Test: Pauole 2000 und Negra 2017 sind nicht frei lesbar. Lesinski liegt bis dahin in `zurueckgestellt/` | Entscheidung des Nutzers über die Beschaffung |
| CMJ mit Armschwung (Spanien): Artikel noch «in Press», vor der Freigabe mit der Endfassung abgleichen | Sitzung Referenzen |
| Dossier C06, T-Test Jungen 13 J.: P20 ist in der Quelle falsch gedruckt (11,96 statt 11,69 s); Dossier und Zweitlesung nachtragen | Sitzung Wissenschaft |
| Dossier C19: Reliabilität des Mid-Thigh Pull stammt aus dem Abstract, Table 2 ist ungünstiger | Sitzung Wissenschaft |

## Stand 22.12. — Audit Training (Zweige `cloud/p1-training`, `cloud/p1-plandatei`)

T1–T13 aus `docs/sprint/AUDIT-TRAINING.md` behoben, Regressionsfälle in `tests/trainingAudit.spec.ts`. Die Plandatei hat eine zweite Fassung (`docs/training-engine.md`, «Plan als Datei»): Bibliothekspläne gehen wieder ohne Verlust in Datei, Vorlage und Zuweisung (`tests/planFileV2.spec.ts`), ohne Datenbankmigration.

| Was | Wartet auf |
|---|---|
| Bibliothekspläne lassen sich nicht exportieren, als Vorlage speichern oder zuweisen (abgelehnt mit Begründung): die Plandatei kennt weder Konditionsteile noch Zeit/Strecke, Pause und RPE. Dateiformat erweitern? | Entwicklung (läuft) |
| Früher aus Bibliotheksplänen gespeicherte Vorlagen und offene Zuweisungen bleiben verfälscht (neu anlegen bzw. zurückziehen) | Entwurf (Sitzung Training, läuft) |
| Ausgelieferte ältere Apps lehnen Dateien der Fassung 2 erkennbar ab: Trainer und Athlet brauchen für Bibliothekspläne die neue Fassung | Auslieferung |
| Weicht der Bibliotheksstand ab oder ist er nicht nachprüfbar, gilt ein Bibliotheksplan als «ungeprüft» (scharfe Fassung: abgelehnt) | Betreiber (zur Kenntnis) |
| Vor der Sperre aus Bibliotheksplänen gespeicherte Vorlagen und offene Zuweisungen bleiben verfälscht (neu anlegen bzw. zurückziehen) | Betreiber |
| Früher verfälschte Vorlagen werden jetzt erkannt und angezeigt (Vorlagenliste, vor dem Zuweisen, im Angebot beim Athleten; `docs/sprint/ERKENNUNG-VERFAELSCHT.md`). Offene Zuweisungen in der Trainerliste: dafür muss `fetchCoachAssignments` die Nutzlast mitlesen (`src/lib/supabase`) | Sitzung Abgleich, danach Entwicklung |
| Import: eine für den Empfänger nicht zulässige Regel wird weiterhin eine eigene Einheit ohne Übungen (im Bericht gezählt) | Produktentscheidung |
| Aus dem Audit offen: F2 (Vorgabe in Zeit oder Strecke im eigenen Plan; braucht Schemaänderung), F4 (Übung für Kraftteile der Ableitung wählen), F5 (Uhr für Sprintwiederholungen und Sprünge). Pause je Übung im eigenen Plan ebenfalls nur mit Schemaänderung (heute Geräte-Vorgabe im Profil) | Entwicklung |

## Stand 22.12. — Browserprüfung des Abgleichs (`docs/sprint/ABNAHME-ABGLEICH-BROWSER.md`)

Geprüft an `c53d72e` mit nachgestelltem Server. F1 bis F4 sowie Nr. 1, 2, 5, 6 und 10 der Gegenprüfung (`docs/sprint/GEGENPRUEFUNG-ABGLEICH.md`) sind auf `cloud/p0-abmelden` behoben: Abmelden behält Herkunft, gemeinsamen Stand und Vormerkungen; ein Lauf gilt nur für das Konto, den Bestand und den Räumungsstand, mit denen er begann (`docs/architecture.md` §5). Fälle: `tests/abnahme-abgleich.spec.ts`, `tests/sync-abmelden.spec.ts`. Nicht abgenommen: alle Fälle laufen gegen den nachgestellten Server. Offen:

| Was | Wartet auf |
|---|---|
| Szenarien 21, 21b und 22 gegen echtes Supabase wiederholen | Prüfung |
| Restfall von F1: Wer sich noch mit einer älteren Fassung abgemeldet hat und seither aus dem Team entfernt wurde, bekommt den Teambestand beim nächsten Abgleich weiterhin ins eigene Konto. Das Gerät weiss es nicht mehr, und der Fall sieht aus wie ein gewöhnliches Einzelkonto. Ist das Mitglied noch im Team, bleibt alles als Sicherung und geht nirgendwohin | Betreiber: hinnehmen, oder nach dem Update einmal nachfragen? |
| Zweitschrift ohne bekannten Besitzer: sie liegt nach einer Räumung als Sicherung bereit («nicht bekannt, zu welchem Konto») und ist dort für das angemeldete Konto sichtbar, auch wenn sie von jemand anderem stammt. So lassen? | Betreiber |
| Über 5000 noch nicht übertragene Löschungen je Athlet fallen die ältesten heraus (Grenze des Schemas) | nichts |

## Stand 22.12. 13:35 — Cloud-Sprint (Bericht: `docs/sprint/berichte/2026-12-22_1300.md`)

| Was | Wartet auf |
|---|---|
| Datenverlust aus der Gegenprüfung des Abgleichs: Gesundheitsangaben werden durch Trainer ohne Einwilligung bzw. nach fehlgeschlagener Einwilligungsabfrage gelöscht; Testtage und Löschungen gehen beim Teambeitritt verloren (9 Befunde). Vor jeder Auslieferung beheben | Entwicklung (läuft) |
| Abgleich gegen echtes Supabase (lokaler Stack) | Entwicklung (läuft) |
| `npm audit`: 4 mittlere Befunde (Stand 22.12.). Drei nur in Bauwerkzeugen (`glob`, `minimatch`, `workbox-build`). In der App `i18next` 24: Fehler beim Zusammenführen fremder Übersetzungsdaten; die App lädt nur eigene. Behebung ist ein grosser Versionssprung, als eigener geprüfter Schritt nach dem Abgleich | Entwicklung |
| 12 Entscheidungen in `docs/sprint/ENTSCHEIDUNGEN-OFFEN.md` | Betreiber |
| Zeitpläne: Bericht 16:00 ausgelöst; täglicher Plan und Monatslauf (erstmals 03.01.) noch nicht | erster Lauf |
## Stand 22.12. — Gruppen und grosse Teams (AP-12, AP-18)

Gebaut, nicht unabhängig abgenommen: Suche und Sportartfilter in den Trainerlisten, Blättern, Gruppenbericht je Sportart, richtiger Testtag bei zwei Terminen am selben Datum. Prüffälle `tests/gruppen-ui.spec.ts`. Offen:

| Was | Wartet auf |
|---|---|
| Benannte Gruppen und Vereinsverwaltung: nur Entwurf (`docs/sprint/OFFEN-VEREINE.md`) | Betreiber |
| 250 Athleten auf gedrosseltem Gerät: Tippen im Testtag und Gruppentest noch rund 0,2 s je Zeichen (Speichern des ganzen Bestands, Seitenaufbau) | eigener Auftrag |
| Zwölf Wochen Nutzung, Offline-Kaltstart und Wiederanmeldung über die Oberfläche (Rest von AP-18) | eigener Auftrag |
| Athleten mit eigenem Konto einladen: Vorschlag **genehmigt** ([VORSCHLAG-ATHLETENEINLADUNG.md](sprint/VORSCHLAG-ATHLETENEINLADUNG.md)); gebaut wird erst nach Abnahme von Abgleich und Kontotrennung | nach P0 |
| «Plan zuweisen» liest höchstens 50 Zuweisungen (`fetchCoachAssignments`); bei grossen Teams fehlen ältere samt Rückmeldung | eigener Auftrag (`src/lib/supabase`) |
| Liste «fallende Bereitschaft» im Trainerbereich ist unbegrenzt (nicht mit 250 geprüft) | eigener Auftrag |
## Stand 22.12. — Quellentexte bereinigt

Unbelegte Zahlenanker und überholte Aussagen entfernt. Was eine Entscheidung braucht: [sprint/OFFEN-PROTOKOLLE.md](sprint/OFFEN-PROTOKOLLE.md).
## Stand 22.12. — Gestufte Leistungsbewertung und Regel «besser/schlechter»

Umgesetzt nach [entscheidungen/LEISTUNGSBEWERTUNG.md](entscheidungen/LEISTUNGSBEWERTUNG.md); Regel und Zahlen in [sprint/OFFEN-AENDERUNGSREGEL.md](sprint/OFFEN-AENDERUNGSREGEL.md). Nicht unabhängig abgenommen. Offen:

| Was | Wartet auf |
|---|---|
| Neue Regel im Prüfbogen U1 freigeben | fachliche Abnahme |
| Die zwei Literaturwerte für den Messfehler (Burpees 3 min, 30-15 IFT) ergeben seit 23.12. kein Urteil mehr: Ein veröffentlichter Messfehler gilt nur bei bekanntem und passendem Messverfahren, bekannter Variante und Gruppe, und die App erfasst bei beiden Tests weder Verfahren noch Ausführung (Zweig `cloud/b-messfehler-verfahren`). Beide bleiben wirkungslos im Bestand (Koordination, 23.12.). Vorschlag, welche Angaben ein Tipp erfassen könnte: [EINBAU-MESSFEHLER.md](forschung/messfehler/EINBAU-MESSFEHLER.md) | Entscheid zum Vorschlag; Regel: Abnahme A25 |
| Fehlt für ein Urteil mit Literaturwert nur eine Angabe, kennt die Fachlogik sie (`reliable.literatureMissing`); angezeigt wird sie noch nicht (Abnahme A25, M2 und M11) | Koordination: wer baut die Anzeige |
| Neuer Literaturwert Vertikalsprung (Reichhöhe), männlich, 16 bis 18 Jahre, Rugby: nur maschinell geprüft, nicht menschlich fachgeprüft | Gegenprüfung, dann fachliche Abnahme |

| Die zwei Literaturwerte für den Messfehler (Burpees 3 min, 30-15 IFT) ergeben seit 23.12. kein Urteil mehr: Ein veröffentlichter Messfehler gilt nur bei bekanntem und passendem Messverfahren, bekannter Variante und Gruppe, und die App erfasst bei beiden Tests weder Verfahren noch Ausführung (Zweig `cloud/b-messfehler-regel`). Beide bleiben wirkungslos im Bestand (Koordination, 23.12.). Vorschlag, welche Angaben ein Tipp erfassen könnte: [EINBAU-MESSFEHLER.md](forschung/messfehler/EINBAU-MESSFEHLER.md) | Entscheid zum Vorschlag; Regel: Abnahme A25 |
| Fehlt für ein Urteil mit Literaturwert nur eine Angabe, kennt die Fachlogik sie (`reliable.literatureMissing`); angezeigt wird sie noch nicht (Abnahme A25, M2 und M11) | Sitzung Entwicklung |
| Literaturwert Vertikalsprung (Reichhöhe), 0,97 cm, männlich, 16 bis 18 Jahre, Rugby: vorbereitet auf `cloud/b-messfehler-wert`, nicht menschlich fachgeprüft, nicht eingebaut | Freigabe des Betreibers (Frage am 23.12., 13 Uhr) |
| Messfehler für Sit-and-Reach, Schulter, Sprunggelenk und Countermovement Jump: nicht übernommen, Felder fehlen ([Liste](forschung/messfehler/EINBAU-MESSFEHLER.md)) | Schemaänderung nach Fassung 55 |
| Vergleich mit Anforderungen einer Organisation: Der Schalter erscheint erst, wenn welche hinterlegt sind; heute gibt es keine | Betreiber (Festlegung «keine Dienststandards») |
| Countermovement Jump: Literaturwert gilt für das Mittel der Versuche, die App nimmt den besten. 400 m Schwimmen: Bahnlänge wird nicht erfasst. Beide ohne Literaturgrenze | Entscheid zur Erfassung |
| Ableseschritt je Test ist der Eingabeschritt, keine geprüfte Ablesegenauigkeit | Nachlesen an der Quelle |
| Fachliche Freigabe des neuen Bandes der Formvorhersage (Prüfbogen U2); es ist bei wenigen Messungen deutlich breiter. Seit den Mängeln A09-1 bis A09-4 auch: Vorhersage erst ab vier Messungen, Reststreuung mindestens Schritt/√12, gezeigte Tests nach Zahl und Alter der Messungen statt nach Passung; Nachprüfung durch die Abnahme offen | fachliche Abnahme |
## Stand 22.12. — Referenzmodell: Pflichtfelder, Auswahl nach Merkmalen, Nachrechnen (AP-06, AP-08, AP-09)

Gebaut, nicht unabhängig abgenommen: fehlende Felder des Referenzschemas samt Bauprüfung (`src/data/referenceBase/`), Auswahl nur bei bekannten und passenden Merkmalen (`requires`, `src/domain/referenceSelection.ts`), Archiv früherer Fassungen und Prüfung je Referenzstand (`src/data/referencesArchive.ts`). Keine neuen Zahlenwerte; Prüffälle `tests/referenzmodell.spec.ts`. Offen:

| Was | Wartet auf |
|---|---|
| Bestand: Zeile, Spalte, Leser (KI oder Mensch), Protokollversion, Messunsicherheit und Reliabilität stehen auf `null` | Nachlesen an der Quelle |
| Die 31 zurückgezogenen Altvergleiche sind nicht nachrechenbar, ihre Werte stehen bewusst nicht im Bestand. Neue Einordnungen liessen sich zusätzlich am Ergebnis festhalten (Stufe, Perzentil, Gruppe im Feld `reference`) | Erhöhung des Gerätebestands |
| Leistungsniveau, Position und Gewichtsklasse gelten nach dem heutigen Profil, nicht nach dem Stand am Messtag | Erhöhung des Gerätebestands |
| Position und Disziplin teilen sich ein Freitextfeld; verglichen wird nur bei gleichem Wortlaut | Auswahlliste, sobald eine Norm sie verlangt |
| Zeilen nur mit Mittelwert und Streuung bleiben ohne Vergleich (sonst gerechnetes Perzentil) | Fachentscheidung |
## Stand 22.12. — Rolle «Beides» (AP-11)

Gebaut, mit nachgestelltem Server geprüft, nicht abgenommen; Migration `20261222120000_account_both.sql` nicht eingespielt und nur statisch geprüft. Offene Entscheidungen (Teambestand, Einwilligung, Datenschutzerklärung, Stufen): [sprint/OFFEN-ROLLE.md](sprint/OFFEN-ROLLE.md).
## Stand 22.12. — Messverfahren je Ergebnis (Umbau, P1)

Gebaut: Sprung, Sprint/Agilität und gemessene VO₂max fragen nach dem Messverfahren (`METHOD_CHOICES` in `src/data/protocolV1.ts`), ohne Vorgabe; Bestwert, Veränderung, Verlauf, Gruppenmedian und Vergleich trennen danach. Ohne Angabe = unbekannt, nachtragbar unter «Wert korrigieren». Kein Schemawechsel: das Feld `protocol.method` gab es schon. Offen:

| Was | Wartet auf |
|---|---|
| Illinois mit Protokoll v1.0 und «Lichtschranke»: Vorgabe oder Wahl ist nicht unterscheidbar, gilt als unbekannt, bis jemand es bestätigt | Nutzer |
| CSV-Import kennt keine Spalte für das Messverfahren, importierte Werte sind «ohne Angabe» | eigener Auftrag |
## Stand 22.12. — Widersprüche der Anleitungen

Die eindeutigen Fälle sind berichtigt, die übrigen gelistet in [sprint/PROTOKOLL-WIDERSPRUECHE.md](sprint/PROTOKOLL-WIDERSPRUECHE.md). Offen:

| Was | Wartet auf |
|---|---|
| Versuchstabelle behoben; früher mit Tabelle gespeicherte Ergebnisse der 14 Tests können ein falsches Feld tragen. Hinweis am Ergebnis in der App? | Nutzer |

## Stand 22.12. — Speicher der Videoanalyse

Behoben: die WebGL-Nummern der Erkennung werden wiederverwendet (`docs/r12/performance.md` §13). Offen:

| Was | Wartet auf |
|---|---|
| Schon geladene Geräte behalten das alte Ladeskript im Zwischenspeicher «pose» (B2) | Entscheidung Koordinator |

## Stand 22.12. — Mängel der unabhängigen Abnahme

Behoben mit Regressionsfällen in `tests/umbau-maengel.spec.ts`: M2–M12 und N2, dazu aus der Abnahme P0: Uhr mit Pausen (SWFT, SJFT), Partnerzahl SWFT, Bild Anzuggriff, Datenqualität mit nachgetragenem Alter, Kennzeichnung alter Protokollwerte (M1 und M13 liegen bei der Vergleichsgruppen-Auswahl und dem Gruppenrang).

| Was | Wartet auf |
|---|---|
| Gruppentest: 38 von 160 Tests haben als Leistungswert eine abgeleitete Kennzahl ohne eigenes Feld (z. B. `one_rm_kg`). Der Katalog nennt dafür keine Spanne, ein Tippfehler wird dort nicht erkannt | Fachentscheidung über Spannen |
| Quellenstufen stehen weiter als Text in der Durchführung von SJFT, SWFT und Judogi-Halten (`testProcedureLibrary.ts`) | Entscheidung, ob die Referenzsperre auch für diesen Text gilt |
| `planFit`: Taekwondo, Karate, Ju-Jutsu, Pencak Silat und Fechten sind keinem Planziel zugeordnet, Kampfsportvorlagen gelten dort als «Anderer Schwerpunkt» | Fachentscheidung |

## Stand 22.12. — Altvergleiche zurückgezogen (Umbau, Sprint sperren)

31 Vergleichswerte sind nach der Quellenprüfung deaktiviert (`src/data/referencesWithdrawn.ts`, Tabelle in `docs/referenzlizenzen.md`); es gibt derzeit keinen Fremdvergleich für Cooper, Klimmzug, Squat Jump, Sprint 10 m, CSS, MAP, Griffausdauer und AFT (gemessene VO2max, Counter Movement Jump und Standweitsprung haben neue Quellen, siehe unten). Der Vergleich mit sich selbst läuft weiter. Offen:

- Folge für Erwachsene: ohne geprüfte Referenz bleiben Profilachsen «ohne Referenz», die Gruppen-Heatmap zeigt dort kein Muster und der berechnete Plan findet dort keine offene Lücke (bei Erwachsenen im BJJ entsteht so kein Block). Fachliche Entscheidung, ob der Plan dann auf Eigenwerte ausweichen soll.
- Korrigierbare Werte zweitlesen und nach Alter, Geschlecht und Gruppe über die Referenzbasis anbinden (AFT-Tabelle des Heeres, Gough 2025, Cooper).
- Fechten-Griffkraft («Fitness Assessment of Fencers»): Primärquelle nicht gefunden, am 22.12.2026 zurückgezogen. Rückkehr nur mit gelesener Quelle.
- Übrige Quellenzahlen in den Bewertungstexten der Testbibliothek (z. B. Shuttle, HYROX, Schlagkraft) sind nicht zweitgelesen.
## Stand 22.12. — Abgleich mit Revisionen (Umbau, P0)

Gebaut: serverseitige Revisionen, Zusammenführen je Datensatz, Gegenüberstellung mit drei Optionen, Pläne pausieren statt abschliessen, Wiederherstellen mit Vorschau und rückgängig, Löschmarken (Bestand 51). Aufbau: `docs/architecture.md` §5. Offen:

| Was | Wartet auf |
|---|---|
| Migration `20261222100000_sync_revisions.sql` VOR der App einspielen; ohne sie gleicht die neue App nicht ab (sie schreibt dann nichts) | Betreiber |
| Prüfung gegen eine echte Datenbank mit mehreren Geräten; die Prüffälle im Repo laufen gegen einen nachgebildeten Server | Prüfung |
| Geräte mit einer älteren App rühren ein Dokument ab Bestand 51 nicht mehr an, bis sie aktualisiert sind | Auslieferung |

Nachgebessert nach der unabhängigen Gegenprüfung (Einwilligung im Team, Wechsel des Bestands, Zurückspielen, Obergrenzen, derselbe Tagebuchtag unter zwei Kennungen; Fälle in `tests/sync-besitz.spec.ts`, `tests/sync-merge.spec.ts` und `tests/sync-konflikte.spec.ts`). Nicht abgenommen — auch diese Fälle laufen gegen den nachgebildeten Server. Offen:

| Was | Wartet auf |
|---|---|
| Zweitschriften aus der Zeit vor dieser Fassung kennen ihren Besitzer nicht: nach einer Räumung werden sie nicht übernommen, sondern als Sicherung beiseitegelegt. Der Besitzer wird beim nächsten Start nachgetragen, auch wenn sich am Bestand nichts ändert | nichts; läuft aus |
| Fehlt der gemeinsame Stand beim Verlassen eines Teams, zählt als ungesendet nur, was nach dem letzten Abgleich entstand; Einträge ohne Zeitstempel und ältere, nie übertragene Änderungen gelten dann als Teambestand und bleiben nicht zurück | Betreiber, falls anders gewünscht |
| Widerruft ein Trainer im Team, behält sein Gerät die bis dahin erhaltenen gesundheitsnahen Angaben (`docs/datenschutz-art9-abgleich.md`, Grenzen) | Betreiber (rechtliche Bewertung) |

## Stand 22.12. — Neue Vergleiche aus Forschungsdossiers (Zweig `cloud/p1-referenzeinbau`)

Fremdvergleich jetzt bei **9 von 160 Tests** (vorher 2): neu Kniebeuge, Bankdrücken, Kreuzheben, gemessene VO2max, Yo-Yo IR1, Counter Movement Jump, Standweitsprung. Protokollabgleich, Auslassungen und Gründe: `docs/forschung/EINBAU.md`. Alle Werte: zwei oder drei KI-Lesungen, **keine menschliche Fachprüfung**. Offen:

| Was | Wartet auf |
|---|---|
| Beep-Test, Fran, Grace, SJFT, Yo-Yo IR1 und Standweitsprung (MoMo) vergleichen nicht mehr, weil die Quellen keine Personen je Gruppe nennen. Neue Quelle suchen oder bei den Autoren anfragen | Sitzung Wissenschaft; Anfragen nur mit Freigabe des Betreibers |
| Prüffälle mit Seitenaufruf gegen einen neuen Prüfbau (`referenzeinbau`, `referenzmodell`, `umbau-sperren`, `referenceGaps`): seit der Zusammenführung vor der VO2max nicht gelaufen. Fachlogik, Bewertungsengine, Typen und Sprachen sind geprüft | freie Maschine |
| Menschliche Fachprüfung der übernommenen Werte | Fachperson |
| SJFT: untere Altersgrenze 18 der Junioren ist eine Annahme der App | Entscheidung, falls Jüngere verglichen werden sollen |
| SJFT: unrealistisch kleine Indizes innerhalb der Feldgrenzen bekommen eine Stufe | belegte Untergrenze |

## Stand 22.12. — Referenzbasis angebunden (Umbau, Sprint refint)

Angebunden über `src/data/referencesBase.ts`: Dodds (Griffkraft: nur Orientierung, genau 5, 10 und 15 Jahre, sitzend), Tomkinson (ab 20 nur Orientierung mit Protokollhinweis), SJFT-Metaanalyse (Männer 18–21 und ab 22, Index auf 0,01 gerundet), SWFT gesperrt (Puppe statt Partner). Entfernt: FRIEND-I, «ACSM/Cooper» (FRIEND 2015), Dodds-Gipfel, NIH-Anker, SJFT 11,73/14,84, Agostinho (CC BY-NC, nur gesperrte Norm), SWFT-Würfe/Handbuch-Index, 30-m-Sprint, FTP-Kategorien (`docs/referenzlizenzen.md`). Offen:

| Was | Wartet auf |
|---|---|
| Kiosk und Gruppenaufnahme speichern keine Protokollversion: ihre Messungen gelten als «Protokoll unbekannt» und werden nicht mit Einzelmessungen verglichen (`src/domain/protocolMatch.ts`) | Protokollangabe dort miterfassen |
| Ungeprüfte Einträge (`unclear`, `published_table`, Cooper 1968 u. a.) stehen unverändert — sie waren nicht Teil der Zweitlesung | Zweitlesung |
| Dodds 25–90 Jahre (Erwachsene) nicht angebunden, weil ab 20 Tomkinson gilt | Fachentscheidung, falls Dodds für Erwachsene gewünscht |

## Stand 21.12. — Bezahlweg-Prüfung D05

Beleg: `docs/billing-audit.md`, `docs/billing-audit.json`. Korrigiert: Termin bleibt neben Pro/Elite nutzbar (F01), Trainer-Zuschuss bleibt bei Abruf-Fehler (F10). Vorgeschlagen, nicht umgesetzt (Edge Functions): Doppelkauf ohne Freischaltung und ohne Beendigung (F02, zuerst), Vormerkung bei Fehlschlag der Hochstufung (F03), Idempotenz (F05), Erstattungen (F06). Betreiber: B1–B11 im Bericht; Karenz bei Zahlungsverzug, Probezeit, Wortlaut der Auto-Hochstufung und RLS `test_definitions_insert_own` (nur nach Rückfrage).

## Stand 21.12. — Auftrag R13 (Entscheidungen des Betreibers) und Marktanalyse M1

Belege: `docs/r13/entscheidungen-2026-12-21.md`, Marktanalyse auf Zweig `research/kydon-marktanalyse-m1` (`docs/marktanalyse/m1/`).

- Testsperre: Zuordnungsdatei läuft über das Gate (`lib/zuordnung-gate.mjs`), Gate-Tests 34/34 grün. Offen: Dokumente mit M-, F-, N-, P-Kennungen, Inventare und Manifeste noch nicht umgestellt (Betreiber).
- Testgruppe A ist «vorzeitig ausgewertet – keine unabhängige Endbewertung»; Protokollverletzung dokumentiert (`docs/r13/vorfall-testgruppe-a.md`). Eine neue unabhängige Testgruppe wartet auf Betreiber-Freigabe der Personenlisten.
- Duplikatprüfung gegen Testdaten: Verfahren und Werkzeuge stehen (`docs/r13/duplikatpruefung.md`, 19 Prüffälle grün). Offen: unabhängige Instanz mit Sperrliste (Betreiber, Auftrag `docs/r13/vorbereitung-unabhaengige-instanz.md`). Ohne sie gilt der Abgleich der Testgruppen als nicht ausgeführt.
- Zugriffsstatus MediaPipe heavy und full (je 30 Videos, 20.12.): Entwicklungsvideos laut Manifest, aber «Zugriffsstatus nicht vollständig nachweisbar» (Protokoll beginnt 18:39, Freigaben erst ab 18:44). Die Läufe vom 21.12. sind belegt (`docs/r13/zugriffsstatus-h-laeufe.md` §5).
- Gate-Befund: `sucheDateien` sperrt bei Kennungsalias alle Dateien (zu streng, kein Datenleck). Nicht geändert, Befund in `docs/r13/duplikatpruefung.md` §6.
- Teilwiederholung: 1.3.0 bleibt Basis; die hybriden Varianten A–E qualifizieren sich in den synthetischen Fällen nicht (`docs/r13/teilwiederholung-hybrid.md`). Entwicklungsdaten dafür noch nicht ausgewertet.
- Modelle: ViTPose+ ausgeschlossen; Setup-Skripte laden nichts mehr ohne `--laden`. Offen: Lizenz LiteHRNet (Katalog «Apache», R13.21-R «unklar»), Prüfsummen VLM 4B/8B/Gemma 4 fehlen.
- Zählabweichungen (MoveNet 21/22, 20/21, Verlust bei `ec553c872134`): offen, Agent läuft.
- H-Vollauf (131 Entwicklungsvideos, fünf Modelle): offen, Agent läuft.
- Pixel 10 Pro XL / ThinkPad P15 unter WSL2 (Startskript): offen, Agent läuft; ohne Gerät nicht gemessen.
- Marktanalyse M1: Pakete A, B, C, D1, D2, E, F, G, H liegen auf dem Research-Zweig. Fehlt: Pakete I–Q, Auswertung 01–22, PDF/HTML/ZIP, Empfehlung. Lücken: keine Zahlungsbereitschaft gemessen, D1 nur 76 statt 100 Anbieter, F nicht repräsentativ (90 Beiträge), Reddit und Google Play nicht erreichbar.
- Ungeklärt in H: Stripe-Gebühr-Schwelle, Google-Play-Abosatz über 1 Mio. USD, EU-Schwelle 10.000 € nur über Ausschnitt geprüft.
- Trainingsplan in der Auslieferung: `netlify.toml` setzt weiter `preview`. Der Vorschlag, auf `off` zu stellen (Zuweisung ebenfalls aus), wartet auf Entscheidung des Inhabers. Die 37 Methodenregeln sind geprüft auf Quelle, nicht fachlich freigegeben: 4 mit Quelle bestätigt, 30 offen, 3 zurückgestellt (`docs/training-engine-pruefung.md`). Offen: Fachperson benennen; Betreiber entscheidet über die zurückgestellten Regeln H3, TS5, TS25 und die Wiedereinschaltung.
- Historie nicht umgeschrieben: frühere Commits enthalten Pseudonym-Schlüssel, eine Admin-Adresse und Pfade `/home/user/`.

## Beschlossen (eine Zeile: was und warum)

- Ansagen mit fest eingebauter Frauen- und Männerstimme in 8 Sprachen (Auftraggeber, 28.10.; gebaut, `docs/stimmen.md`).
- Bewegungsanalyse: Weg E1–E3 freigegeben (Auftraggeber, 28.10.); in Arbeit.

- Farben: Dunkel = A «Lichtschein», Hell = D «hell, Sport dunkel» (Auftraggeber, 27.10.; umgesetzt).
- Vollbild-Workout: Ansatz A + C mit Querformat und Sperre; Migration 46 für das Ergebnis; Sportfoto, wo eine Übung kein Foto hat (Auftraggeber, 27.10.).
- Keine Dienst- oder Behördenstandards (Polizei, Militär): nicht wissenschaftlich hergeleitet (Auftraggeber, 27.10.).
- Startpaket-Grenze 1500 KB: Puffer für den Ausbau (Auftraggeber, 27.10.).
- Reaktionszeit nicht im Check-in: Millisekundenwerte hängen am Gerät, Check-in bleibt Selbsteinschätzung (Doktrin §4/§82).
- Reaktionszeit als eigener Test (Einfach- und Wahlreaktion am Bildschirm), mit Geräteangabe, ohne Normen, Vergleich nur am selben Gerät (Auftraggeber, 27.10.; gebaut, `docs/reaktionszeit.md`).
- Bereiche 9 (Anpassung eigener/berechneter Pläne) und 10 (KYDON-Coach) freigegeben und gebaut ohne Schemaänderung (Auftraggeber, 27.10.; `docs/trainingsbibliothek.md`).
- Sprung per Kamera nur als Analyse einer Zeitlupenaufnahme: Live-Kamera mit 30 Bildern ist unbelegt, Flugzeit aus Zeitlupe ist gegen Kraftplatten geprüft.
- Analysewerkzeug `bewegungsanalyse/` (vorher `laufanalyse/`) lebt außerhalb der App (Python, lokal): Modell- und Datenlizenzen sind für Produkt unklar.
- Fußaufsatzwinkel: Rang «gemessen (markerlos, Fehler ±x°)», x aus der künstlichen Prüfung bei Bildrate und Rauschen des Videos, Klasse nur mit Unsicherheitsband (Auftraggeber, 27.10.; gebaut).
- Ruhiges Design umgesetzt: Navigation vom alten Design, Titelfotos klein in der Zeile, Vollbild auch für Intervallblöcke; «Training starten» bei Lauf-/Intervalleinheiten öffnet direkt die Uhr (Auftraggeber, 27.10.).
- Gesamtprüflauf 27.10.: 1906 grün; danach Palettenprüfung auf A/D umgestellt, Ausrüstungskennungen von 11 älteren Tests an ihren Text angeglichen (neue Kennung «Barren oder Dip-Station»), push.spec unter Last wackelig, einzeln 3× grün.
- Pflichttests (Auftraggeber, 28.10.; erledigt): Profile unter 6 Kerntests mit den «Kern»-Nennungen der Mastertabelle v2 ergänzt (17 Profile, nur Feldtests, höchstens bis 6) — nichts erfunden; 32 Profile bleiben belegt unter 6, Liste in `docs/trainingsbibliothek.md` («KYDON-Coach»).
- Höchstalter je Test (Auftraggeber, 28.10.; erledigt): unter der Coach-Empfehlung einstellbar (Standard und je Test, zurücksetzbar, 14–730 Tage), auf dem Gerät (`kydon.coachMaxAge.v1`), ohne Schemaänderung.
- Kalenderdatei: TZID statt UTC (Auftraggeber, 28.10.; erledigt): Termine mit Uhrzeit als Wanduhrzeit mit `TZID` der Gerätezeitzone und `VTIMEZONE` (RFC 5545), ganztägig bleibt `DATE`.
- Hantelweg über Detektor statt Marker; ohne frei lizenziertes Modell klassisch (Kreis/Ellipse + Kalman) plus Rezept zum Feinjustieren (Auftraggeber, 27.10.; gebaut, `bewegungsanalyse/README.md`).
- Kamera E1 «Übungsregeln als Daten» (Auftraggeber, 28.10.; gebaut ohne Schemaänderung, `docs/kamera-zaehler.md`): 20 Regeln im Katalog, Merkmale je Wiederholung als Messwert, einziges Urteil Kniebeugentiefe, ohne Wettkampf-Etikett (IPF-Regel, ungeprüft → nur Vorschau), Aufstellhilfe (Körper im Bild, Ansicht), Ansage der Wiederholungszahl.
- Laufanalyse in der App (E2, Auftraggeber 28.10.; gebaut, `docs/laufanalyse-app.md`): Messkette Lauf auf MediaPipe «full», nur auf dem Gerät, nichts gespeichert (Schema bleibt 47); Kontaktzeit und Fußaufsatz erst ab 100 Bildern/s, Schrittlänge nur mit Geschwindigkeit; `bewegungsanalyse/` ist Prüfstand.
- «Training starten» F1–F7 (Auftraggeber, 28.10.; gebaut ohne Schemaänderung, `docs/training-starten.md` → «Umsetzung»): ein Hauptknopf, Blatt je Art, Vollbild für alle Arten, Gesamtzeit oben mittig, Fehler Thruster-Bild/0 kg behoben, vergessene Sitzung nach 3 h ins Trainingslog gesichert (ohne RPE), «mit Karte starten» unter Profil → Training; Zielpace aus Test nur nach Riegel und nur in der Vorschau.
- Hantelweg in der App (E3, Auftraggeber 28.10.; gebaut, `docs/hantelweg-app.md`): Kreis-Hough + Ellipse + Kalman/RTS in TypeScript auf dem Gerät; Bahn, Wiederholungen, relatives Tempo immer, m/s nur Vorschau und «ungeprüft»; nichts gespeichert, keine Schemaänderung.

## Redesign (Zweig `kydon-redesign`, nur Sicherung — kein Merge, kein Deployment)

Stand und Belege: `docs/redesign.md` (Aufgaben R0–R10, Abschnitte «Abnahme», «R7» bis «R10»); R11: `docs/r11/status.md`.

| Wartet auf dich | Warum |
|---|---|
| Fachliche Abnahme aller 128 Freisteller durch einen Trainer: Abnahmeseite `design/redesign/r11/abnahme/index.html` (Urteil je Motiv, JSON-Export), Befunde `docs/r11/bildabnahme.md` | bisher nur KI-Sichtprüfung (A 92 · B 36), keine Expertenfreigabe |
| Übungskatalog (R11.2): Goblet-Squat-Dublette `EX_STR_ACC_021` / `EX_KB_082` zusammenführen (Alias) oder eine ausblenden? Fachliche Abnahme der offenen Punkte in `docs/r11/uebungskatalog-pruefung.md` §6 | `EX_STR_ACC_033` ist entschieden (Inhalt = Beinbeuger stehend am Kabel, Kennung bleibt); 54 Korrekturen sind Entwurf ohne Trainerfreigabe |
| Merge in den Hauptzweig und Deployment | nur mit gesonderter Freigabe |
| R11-Betreiberentscheidungen A1–A18 (Impressum, Stripe, bezahlte Merkmale ohne Schranke, IndexedDB als Hauptspeicher, Speicher-Vorwarnung, Satz-Fokus beim Start, Ausrollen der Server-Patches, Querformat im Training) | für R12 zurückgestellt; Liste mit Folgen: `docs/r11/offene-entscheidungen.md` |

| Wartet auf mich | Stand |
|---|---|
| Bildschirmleser-Durchgang (TalkBack/VoiceOver) und Systemschriftgröße am Telefon | braucht ein echtes Gerät; strukturell geprüft (`docs/redesign.md`, R7) |
| Glas auf schwächeren Android-Geräten messen | braucht ein echtes Gerät; Simulation (CPU × 4) ohne Befund |
| Kamera und Sensoren visuell | blockiert ohne echtes Gerät; funktional über `cameraCounter` geprüft |
| R12: technische Fertigstellung, Bewegungsanalyse, Leistungsdiagnostik (Stand je Paket: `docs/r12/status.md`) | in Arbeit: Welle 1–3 zusammengeführt; R12.16 Teil 2 und technische Reste laufen; R12.19 (`docs/r12/auftrag-r12-19.md`): a–f, h, i erledigt, g (Volllauf) folgt |
| R12.19b: Bestandsprüffälle Latzug (Klimmzugfigur) und Ausfallschritt (deckungsgleiche Beine) durch sitzende bzw. Schrittstellungsfigur ersetzen? | sonst bleiben «Sitzposition», «Hüfte ruhig» und «Füße hintereinander» nur Hinweis; Schulterdrücken/Klimmzug/Thruster unter Latzug und Strecksprung unter Ausfallschritt zählen weiter (`docs/r12/bewegungsmodelle.md` §6.2) |
| R12.16 T2-4: fällt die GPU erst während des Zählens aus, bleibt die kaputte Erkennung (~120 MB) bis zum Neuladen | erledigt in R12.19e (`docs/r12/performance.md` §12.1); Telefonprobe offen |
| Akku- und Wärmemessung auf dem Pixel 10 Pro XL (Ablauf `docs/r12/echtgeraete-pruefmodus.md` §5c) | Betreiber am Gerät |
| Inhaltsrichtlinie `media-src 'self' blob:` (R12.16 T2-3) ist im Repo nachgezogen; wirksam erst mit der nächsten Auslieferung | Auslieferung zurückgestellt |
| R12.19h Auslieferungsprüfung (`docs/r12/auslieferungspruefung.md`, Start `scripts/auslieferungspruefung.sh`): Erkennungslaufzeit und Modelle liegen ohne Fassung ein Jahr im Zwischenspeicher (B2) — vor dem nächsten Modell- oder Bibliothekswechsel lösen; fehlendes Teilpaket kommt als HTML mit `immutable` (B3, Vorschlag `_redirects`) | Entscheidung Koordinator |
| R12.19f Integrationsprüfung (`docs/r12/integration.md`): MyDeadlift neu erkennen und auswerten (`motion:extract`, dann `motion:benchmark`) — Punkte seit R12.19e veraltet, Auswertung geht seit R12.19f den App-Weg; bis dahin ist `gleichheit.spec.ts` «Reale Ergebnisse» mit lokalem Datenbereich rot. Offen mit Grund: Videoanalysen ohne Skelettmodul, Frontzählung nicht verdrahtet, Tracker-Ereignisse ohne Wirkung, `compareAtLoad`/`comparePhases` ohne Oberfläche (§5) | R13/Koordinator; Frontzählung und Personenwechsel Betreiber |
| R13: reale Datensätze, automatisierte Validierung, hybride Erkennung (`docs/r13/status.md`, Auftrag `docs/r13/auftrag.md`, Werkzeug-Nachtrag `docs/r13/nachtrag-werkzeuge.md`) | in Arbeit: Beschaffung, Pipeline, Recherche, Werkzeuge laufen parallel zu R12.19 |
| R13 KI-Bildprüfung MyDeadlift `ungeklaert`: CC BY 4.0, aber keine ausdrückliche Einwilligung in Veröffentlichung/Weitergabe an KI-Dienste, kein Ethikvotum genannt, Ganzkörpervideos nicht anonymisiert, Mendeley-Nutzungsbedingungen maschinell nicht lesbar → keine blinden Bildpakete, nur lokale algorithmische Auswertung | Betreiber: bleibt gesperrt, keine Kontaktaufnahme (20.12.); Auswertung lokal auf dem Lenovo mit lokalem Modell wird vorbereitet (R13-L) |
| R13 Quellen mit Freigabebedarf: NC-lizenziert (REHAB24-6, REHAB26-ViewAngles, SUMediPose, ScienceDB 37242 Landmine/GymAware, Fit3D-Ableitung); ohne/widersprüchliche Lizenz (MM-Fit-Wiederholungsmarken, CFRep, Figshare 22615546); IEEE DataPort kostenpflichtig | Betreiber; keine Autorenanfragen ohne Auftrag |
| R13 Suchwerkzeug: API-Abrufe bei Zenodo/OSF unter Bedingungen freigegeben ([entscheidungen-api-recherche.md](r13/entscheidungen-api-recherche.md)); NCBI bleibt aus, bis eine Kontaktadresse vorliegt | Kontaktadresse für NCBI nur auf Wunsch des Betreibers |
| R13-B Vorschläge Fachlogik (nicht umgesetzt): `KNEE_AND_HIP` 0,8 verwirft aufrechte Goblet-Kniebeugen (Referenz Zenodo 23979972, `docs/r13/ermuedung-kniebeuge.md` §3); `realFps < JUMP_MIN_FPS` ohne Toleranz lehnt genau 100 Bilder/s je nach Rundung ab (`docs/r13/referenzqualitaet.md` §4.4) | Entscheidung Fachlogik; eigene Prüfung gegen Verwechslungen nötig |
| R13.20-K Vorschläge Fachlogik (nicht umgesetzt, [r13-20-erkennung.md](r13/r13-20-erkennung.md) §7): (1) Teilwiederholungsschutz «Umfang ≥ 0,5 × Median der bisher gezählten» — **umgesetzt in R13.22-T** ([r13-22-teilwiederholung.md](r13/r13-22-teilwiederholung.md)); belegt ohne Verlust richtiger Wiederholungen (synthetisch, eigene Fälle, Mehrfach-Prüfsatz: Teilwdh. 10 → 3); (2) Kreuzheben `hipDominant` als «2 aus 3» (Verhältnis, Hüfte über Knie, Rumpf) — LOSO RT 125/131 statt 120, MP 107 statt 103, nicht signifikant (5 Personen); nicht übernehmen: pauschale Lockerungen 0,95/0,7, feste Mindestdauer, zeitliche Scharfschaltung, Seitenvarianten | Entscheidung Fachlogik; (2) erst nach R13-Q |
| R13.20-K offen: ~~App zählt Scheinwiederholungen, wenn die gebundene Seite falsch geschätzte Punkte über Sichtbarkeit 0,5 liefert (`todo`)~~ — **R13.22-S** (Zyklus-Ruhe, `cycleStability.ts`, Prüffall echt; synthetisch 122–133 → 33–34 Scheinzählungen in 42 Fällen, Rest und echte Beugungen offen, an echten Posenmodell-Videos und Smartphones nicht belegt: [r13-22-scheinwiederholungen.md](r13/r13-22-scheinwiederholungen.md)); `kneeAndHip` braucht ein zweites Merkmal statt Lockerung; Negativrate real 33/311 von keiner Variante gesenkt; Endprüfung Ermüdung (S01/S06/S08) mit festgelegten Verfahren `tools/motion-validation/varianten/verfahren-k.json` (Hash-Sperre) gehört R13-Q | R13-Q / Fachlogik |
| R13.22-T offen: Teilwiederholungen ab 50 % Weg und am Satzanfang zählen weiter; `ausfallschritt` kurz0.7 verliert 1 Wiederholung; individuell kalibrierte Bewegungsumfänge nur als Konzept (Betreiberentscheidung nötig); kein Test auf echten Smartphones | Betreiber/Fachlogik |
| R13.22-N Vorschlag Fachlogik (nicht umgesetzt, `src` unverändert, [r13-22-fehlzaehlungen.md](r13/r13-22-fehlzaehlungen.md) §8): Stufe 1 «Ein Fuß bleibt am Boden» (`fuss2`: Abheben > 0,5 Rumpflängen und Wechsel der Fußhöhen-Differenz > 0,6) senkt die reale Negativ-Fehlzählrate 33/311 → 12/311 (10,6 % → 3,9 %) ohne Verlust richtiger Zählungen in M/F/S/MyDeadlift; Grenzen nach Sichtung der Entwicklungsdaten gewählt (kein unabhängiger Schätzer). Offen: Seitausfallschritt (12 Fälle) und Störungen nicht trennbar; Ziel 1 % nicht nachweisbar (≥ 381 Negativfälle je Herkunft); echte Negativvideos mit Posenmodell fehlen (R13-M, Multi-View A) | Entscheidung Fachlogik, erst nach R13-Q; Datensuche |
| R13-B2 Vorschläge Fachlogik (nicht umgesetzt, `src` unverändert): Ansichtsschwelle `estimateView` bei schmalen Schulterpunkten (ARKit fast immer «unklar», `docs/r13/arkit-vicon.md` §10); `armsStraight` verwirft beim Hampelmann mit Markerpunkten 54 % der Wiederholungen; Kadenzband `cadence95` deckt die reale Abweichung nur zu 68–86 % statt 95 %; `back_squat`/`lunge` zählen Laufen bei 2,0 teils als Wiederholung (`docs/r13/freemocap-qualisys.md` §9) | Entscheidung Fachlogik; eigene Prüfung gegen Verwechslungen nötig |
| R13-B2 Befund: reale Handy-Erkennung (ARKit) weicht 8- bis 10-fach stärker ab als die Rauschannahme aus R13-B (σ = 0,4 % Bildhöhe); Einzelhandy-Video MediaPipe gegen Marker fehlt weiter (kein offener Datensatz) | Datensatzsuche; ggf. eigene Aufnahme mit Markersystem |
| R13-M Vorschläge Fachlogik aus der realen Matrix (nicht umgesetzt, `docs/r13/verwechslungsmatrix-real.md` §8): `lat_pulldown` zählt Schulterdrücken/Trizepsstrecken (Startstellung als Bedingung); Hüftregeln `deadlift`/`hip_hinge`/`kettlebell_swing` zählen Rudern, Kniebeuge, Seitbeuge; `bent_over_row` ↔ `push_up`; `biceps_curl` lehnt wechselseitigen Curl ab; `estimateView` erkennt diagonal oft als frontal; vorgelagerte Prüfung «Bewegung passt zur Übung» (R13.7) | Entscheidung Fachlogik; Festlegung nur an Entwicklungsdaten, dann neuer Test (Testpersonen A sind verbraucht) |
| R13-M offen: Wiederholungsmarken für A (menschlich, R13-A), KYDON-unabhängige Fluss-Hilfszählung für A, hybride Erkennung (R13.7) | R13-A / R13-M |
| R13-M Übersicht je Übung (`docs/r13/verwechslungsmatrix-real.md` §10, `verwechslungsmatrix-real-uebungen.json`): alle sieben Übungen Reifegrad **D** (nur manuell) nach festgelegten Kriterien; Präzision/Recall/Satztrefferquote ohne Wiederholungsmarken nicht bestimmbar. Offen: Entscheidung, ob die Kriterien auf die unterstützte Ansicht umgestellt werden (Untergrenze shoulder/squat knapp über 0,5 bei 7 von 8 Videos, nicht belastbar); Trizepsstrecken-Fehlzählungen (17 von 22 Videos) nicht am Bild geprüft | Fachlogik / Betreiber |
| R13-M Testgruppe A ist «vorzeitig ausgewertet – keine unabhängige Endbewertung». Keine neue unabhängige Testgruppe in diesem Paket; unabhängige Nachweise brauchen neue Personen; die Testgruppe A kann dafür nicht mehr verwendet werden | R13-Q / Datensuche |
| R13 Hantelgeschwindigkeit mit Video und Linearwegaufnehmer, Klimmzug, Kettlebell: keine offene Quelle gefunden | eigene Aufnahmen mit Wegaufnehmer (Betreiber) |
| Querformat-Telefon: Abläufe prüfen dort den Blickmodus und bedienen hochkant (R12.0); fehlende Bedienmöglichkeiten quer | Entscheidung A18 (zurückgestellt) |
| R12.13 Freigaben neuer Pakete/Modelle (F1 tasks-vision 1.5.0, F2 `heavy` nur Dateianalyse, F3 mp4box + WebCodecs, F4 onnxruntime-web + RTMPose) | Rückfrage beim Betreiber (keine neuen Bibliotheken ohne Rückfrage); Begründung und Messplan `docs/r12/technologievergleich.md` §9–§10 |
| Modellrechte R13.21: K2 um MPII («Commercial use is not allowed») und COCO-WholeBody erweitern; Produktfreigabe MoveNet bzw. LiteHRNet-COCO (nur Qualcomm-ONNX)? ViTPose+ nicht kommerziell; SDKs: nur KinesteX/PoseTracker webfähig, beide brauchen Netz (`docs/r13/r13-21-modellrechte.md`, `r13-21-sdks.md`) | Betreiber |
| Modellrechte 21.12. (Auftrag R13.21-Modellrechte): Inventar und Nachladesperre umgesetzt, Test `tests/modellrechte.spec.ts`; keine Gewichte gelöscht (keine gleichen Gewichtskopien). Offen: VLM-Prüfsummen für 4B/8B/Gemma vor dem Lenovo-Lauf eintragen (nur Metadaten), Katalogwortlaut LiteHRNet korrigieren; Befund ViTPose+ und Alternativen in `docs/r13/modellinventar.md` | Betreiber (K2-Entscheidung); H für die Prüfsummen |
| R13.20-V Befunde für die Fachlogik: `kneeAndHip` lehnt aufrechte Kniebeugen ab; Teilwiederholungen > 35° zählen; Beinheben/Seitausfallschritt zählen unter Hinge/Kniebeuge; Ansicht vorn nicht immer mit Grund abgelehnt (`docs/r13/r13-20-mehrfach.md`) | an R13.20-K; Grenzwertänderung nur mit Beleg |
| R13.20-D Dashboard-Vergleich ([r13-20-dashboard.md](r13/r13-20-dashboard.md), `npm run motion:dashboard`): `pakete.H.stand` ist «fertig» (H geliefert); Ziele ≥ 20 Bilder/s und Speicher «nicht gemessen» bis zur Messung auf dem Pixel 10 Pro XL; kein Ziel «erreicht», solange keine unabhängige Prüfung (R13-Q) vorliegt; Datensatz der H-Teilmenge (30 Videos, 30 B/s) im H-Bericht angeben | H / Betreiber am Gerät / R13-Q |
| R13.20-H offen ([r13-20-modelle.md](r13/r13-20-modelle.md) §9/§10, `npm run motion:modelle`): Messung am Pixel über Weg A (`npm run motion:modelle:geraet`); MoveNet/RTMPose am Gerät erst nach Freigabe von TF.js bzw. ORT Web; MediaPipe heavy und Vollauf 131 Videos auf dem Lenovo (`scripts/r13/modelle-lauf.sh`, rtmpose-s dort); Video-Satz mit Mehrfach- und Negativbeispielen für Fluss-Hybride; Datenschutzbewertung Bildpuffer (Architektur F); RTMPose/LiteHRNet nur intern (K2); Produktadapter `src/lib/poseAdapter.ts` vorbereitet, nicht verdrahtet; Zählung auf Stand ae669ea, vor R13.22-S/T | Betreiber am Gerät / Lenovo / Betreiber (K2, Datenschutz, Bibliotheken) |
| R13.21-C Vorschlag: bei Übernahme eines zweiten Modells die Umrechnung Konfidenz → Sichtbarkeit im Modelladapter (`src/lib/pose.ts`), reihenfolgeerhaltend mit Grenze ≈ 0,3; vorher an weiteren Personen prüfen (Verbesserung bisher nur eine Person) | Betreiber (Modellübernahme), technisch danach |
| R13-X2 Grenzwertvorschläge (nicht umgesetzt, Messung an R12.19b/R13.20-K): `hipDominant` 0,85 → 0,95 (+13 reale Kreuzheben, +1 Fehlzählung Kniebeuge); `kneeAndHip` 0,8 → 0,7 (nur mit Markern gemessen); Mindestweite relativ zur ersten Wiederholung gegen Teilwiederholungen; DTW gegen eigene Referenzen nur als Bestätigung | Betreiber/Fachprüfung; nur mit Kamerabeleg und ohne Optimierung auf Testpersonen |
| R13/R12.19f: gespeicherte MyDeadlift-Punkte (`_ergebnisse/mydeadlift`) gehören zum Erkennungsstand vor R12.19e (Erkennungsschlüssel); `motion:benchmark` meldet «keine Punkte», und der Prüffall `gleichheit.spec.ts` «Reale Ergebnisse» ist mit lokalem Datenbereich rot (117 ≠ 123: Zählweg seit R12.19a geändert). Neu erkennen mit `flock /home/user/kydon-daten/_rechenlauf.lock npm run motion:extract`, dann `motion:benchmark`; Rechensperre derzeit durch R13-M belegt. Frühere R13-Zählquoten beschreiben den alten Adapter | Koordinator, nach R13-M und vor R13-Q |
| R12.13 K2: Nutzungsrechte RTMPose-/YOLOX-Gewichte, betrifft auch den Python-Prüfstand aus R11 | Betreiber, ggf. Rechtsberatung |
| R12.15 Abnahmemappe: 139 Prüfbögen, zuerst die 31 P1 (u. a. MR_TS25 widerspricht Harrison 2019; Messfehler der Seed-Tests M1, derzeit ausgeblendet; zwei A:C-Definitionen im Tagebuch und bei Läufen) | fachliche Abnahme durch einen Menschen; `docs/r12/abnahmemappe/README.md` |
| R12.15 Volltextprüfung: 23 Regelquellen mit Markierung «Volltext geprüft» und 68 Referenzwerte (R11 V9) | Volltextzugang nötig |
| R12.14 Datensätze D1–D5 (Übernahme UI-PRMD/AddBiomechanics/Fukuchi bestätigen, Lizenz- und Zugangsfragen an Autoren, OpenCap/BioCV) | Betreiber; Liste `docs/r12/referenzdatensaetze.md` |
| R12.2b Verhaltensänderung in der App: Der Bereich zwischen seitlich und von vorn (Schulterbreite/Rumpf 0,3–0,5, etwa 25–35° neben seitlich) hieß «unklar» und zählte; seit R12.2b heißt er «schräg» und die 15 Regeln ohne Schrägfreigabe (u. a. Kniebeuge) zählen dort nicht («Kamera steht schräg»). Begründung: R12.2 ist nur ±15° um die verlangte Ansicht geprüft. Alternative: Zwischenbereich wieder zulassen, bis reale Aufnahmen vorliegen | Produktentscheidung; Messung am Telefon (R12.17); Prüffall `biomech.spec.ts` «Zähler (R12.2b)» |
| R12.2 Bewegungsmodelle: Pflichtmerkmale Hampelmann-Beine, Flugphase beim Strecksprung, Abfangen nach Flug bei der Kniebeuge nicht zählen; eingeschränkte Regeln im Kamerastart kennzeichnen. Aus R12.2b: Frontregeln auch seitlich zulassen (Umsetzen und Stoßen seitlich jetzt 0/8), Dips «Schultern sinken» und Latzug «Sitz» als Pflicht (ändern R11-Bestandsfälle), Hinweis «Arbeitshand nicht erkannt» bei KB Clean & Press, Grund «Kamera steht schräg» in der Kameraoberfläche, Tiefe `z` live an den Zähler (erst nach Rauschmessung am Telefon); nicht trennbar ohne neues Merkmal: Schulterdrücken unter Latzug 58 %, Hüftbeugen unter KB Clean & Press 65 % | Produktentscheidung; ändert Bestandsprüffälle (`docs/r12/bewegungsmodelle.md` §9) |
| R12.2/R12.12 echte Aufnahmen: alle Kamera- und Sprungmodelle nur synthetisch geprüft (Stufe 3) | Aufnahmen auf dem Pixel 10 Pro XL über den Prüfmodus (R12.17); für Sprünge zusätzlich Kraftplatte oder Sprungmatte |
| R12.12 Sprung: Flugzeit bei Rauschen | behoben in R12.R (Auswertung 0.2.0); Rest −0,6 Bildintervalle beim Standweitsprung bei 5 px, innerhalb des Bandes |
| R12.10 Lauf: echte Videos (Stufe 4), Referenzdaten BioCV/Fukuchi (Stufe 5), Mindestzahl Doppelschritte für Winkel (3 statt der empfohlenen 7, Dingenen 2018), Rechenzeit des Bandes auf dem Telefon | Aufnahmen über den Prüfmodus; Datensätze nach D1–D5; fachliche Entscheidung |
| R12.11 Hantel: echte Aufnahmen (Stufe 4), Vergleich mit Linearwegaufnehmer (Stufe 5), danach fachliche Prüfung mit Name und Datum; IWF-Scheibendurchmesser nur aus Auszug belegt | Gerät, Personen, fachliche Prüfung |
| R12.8 Feedback: Belastungsklassen (schwer/normal je Übungsart) und Gestaltungsparameter (Bestätigung 2, Abstand 8 s, höchstens 2 Hinweise im Satz, Ruhezeit 20 s) erproben; `ipf_squat_depth` fachlich prüfen; Satzzusammenfassung in die Pause verlegen (Pausenuhr ab Satzende) | Trainingsfachperson, Erprobung mit Athleten; Produktentscheidung zur Pause |
| R12.6/R12.7 Biomechanik und Kalibrierung: 36 Merkmale und Kalibrierung nur synthetisch geprüft (Stufe 3); Stufe 4+ braucht reale Aufnahmen mit Einwilligung und eine unabhängige Referenz (markerbasiert oder Goniometer); R12.19i (synthetisch): Handabstand (Kreuzheben, Hüftscharnier, KB-Schwung) nur im Prüfmodus, Hantelweg «eingeschränkt» (Bezugsebene der kameranahen Seite, in u bei Kamera auf Hüfthöhe); Ursachen zerlegt (`docs/r12/biomechanik.md` § 8); Nachmessung mit der Skelettintegration R12.19a offen; flache Extreme: 3 von 5 Winkeln behoben, Rudern bleibt als Rand des 95-%-Bandes in einer Aufnahme | Aufnahmen über den Prüfmodus; Referenzmessung; technisch in R12 weiter |
| R12.9 Bewegungsdaten: Budget je Training (100 000 Zeichen; darüber fallen erst Zeilen, dann ganze Satzzusammenfassungen) bestätigen oder durch «Abgleich dieser Zeile auslassen» ersetzen; Servergröße auf einer Testdatenbank messen; Zusammenfassungen gehen mit dem abschaltbaren Kontoabgleich an den eigenen Server (A13 Datenschutztext) | Betreiberentscheidung; `docs/r12/bewegungsdaten.md` §Vorschläge |
| R12.12b Sprung speichern: gebaut (Art `jump`, Speichern auf Tipp, zurückgehaltene Werte `null` mit Grund, Liste mit Löschen; `docs/r12/sprungdiagnostik.md` §8). Offen: Katalogtests erst ab Stufe 5 mit Messmethode vorbelegen; gespeicherte Sprünge gehen mit dem Kontoabgleich (A13) | Stufe 5 (Kraftplatte/Sprungmatte) bzw. Betreiberentscheidung A13 |
| R12.18 Abschlussprüfung, Vorschläge: Tiefe an den Live-Zähler erst nach Messung am Telefon (die Zahlen «mit Tiefe» sind nur eine obere Schranke); «Tempoverlust» der Kamera umbenennen oder auf die Dauer der Konzentrik beziehen (aus Winkelgeschwindigkeit vermengt er Umfang und Tempo); Referenzwiederholungen in der Kalibrierungsoberfläche anbieten (Domäne kann es, Oberfläche ruft ohne auf); Skelettmodul R12.4 einbinden (ändert die Zählung, neue Matrix) oder als «vorbereitet» führen; Wortlaut «Tempo im Satz bisher +… % – kein Tempoverlust erkennbar» bestätigen | Produktentscheidung; `docs/r12/abschlusspruefung.md` §7 |
| R12.16 Leistung: V1 Rechnen des Lauf-Fehlerbands in einem Modul-Worker (sperrt sonst bis 0,7–0,9 s am Stück bei 4× gedrosselter CPU; neue Bauart, keine Bibliothek); V3 Erkennungs-Einzelstücke beim Verlassen schließen oder behalten (Speicher gegen Ladezeit); V5 Bewegungs-Teilpakete (130 KB gz) im Vorabspeicher lassen | V1 und V3 erst nach Messung am Telefon (die Sperrzeiten stammen aus 4× gedrosselter geteilter CPU; der Worker wäre eine neue Bauart samt CSP-/Vorabspeicher-Folgen); V5 Betreiberentscheidung; `docs/r12/performance.md` §9. **R12.19e:** V1 umgesetzt (Worker, §12.5), V5 entschieden: bleiben (§12.7); V3 offen |
| R12.17/R12.19d/R13.22-P Prüfmodus auf dem Pixel 10 Pro XL: Weg A (USB, lokal) vollständig vorbereitet — **automatisierter Ablauf** `scripts/pixel/pixel-messung.sh` (Vorprüfung `--pruefen`, Messung, Trockenlauf `--simulation`; Bildrate je Modell/GPU/CPU, Dauerlauf mit Speicher, Öffnen/Schließen, GPU-Ausfall-Probe, Akku/CPU-Druck, Kamerazähler mit Aufgaben an den Betreiber; Export JSON+CSV+Bericht nach `kydon-daten/_ergebnisse/pixel/`, vom Dashboard lesbar, Ziele ≥ 20 B/s und Speicher «erreicht / nicht erreicht / nicht gemessen») neben dem Handablauf `start-pixel-test.sh`; gemeinsamer Startbefehl `scripts/pixel/start.sh` (21.12., Anleitung [pixel-lenovo-anleitung.md](r13/pixel-lenovo-anleitung.md)); Befund und Simulation in [pixel-pruefung.md §11](r13/pixel-pruefung.md); Skripte nur ohne Gerät geprüft (Simulation, adb-Attrappe), Windows-Skript am Lenovo und `adb.exe` unter WSL2 noch nie gelaufen, kein Messwert vom Pixel; Weg B/C nicht vorbereitet (gesonderte Freigabe); Messung ohne Kabel (Akku, Wärme) bleibt von Hand; Messpaket erweitert (Netz aus per Flugmodus, Browser-Tab und installierte App getrennt, Batteriestatistik, Drosselung, Latenz, Hardwarebeschleunigung aus der Laufzeit) nur mit Stubs und Simulation geprüft, Checkliste [pixel-messpaket-checkliste.md](r13/pixel-messpaket-checkliste.md) | Betreiber am Gerät: erst `--pruefen`, dann Messung, Ordner zurückgeben; Anleitung `docs/r13/pixel-pruefung.md` (Hand: `docs/r12/pixel-test-anleitung.md`); ohne Messung bleibt die Kamera Stufe 3 und beide Ziele «nicht gemessen» |
| R12.5 Kamera: Glättung des Trackers (VIDEO-Modus glättet selbst, Versatz 0 bis +16,5 ms) festlegen; Rechnen im Worker erst nach Messung; Vorschläge schweres Modell (Apache-2.0, ~26–30 MB, nicht geladen), CSP zusätzlich als `<meta>`, Neigung über DeviceOrientation, Datenschutztext (A13) | Messung am Gerät; Freigabe F2 bzw. Betreiber |

## Wartet auf dich

| Was | Warum |
|---|---|
| Laufvideo (Seitenansicht, Hüfthöhe, ab 5 s, wenn möglich 120/240 fps) | Schritt 2 der Laufanalyse; ohne Clip keine echte Messung – auch die App-Laufanalyse (E2) ist nur künstlich geprüft |
| Hantel-m/s gegen ein Messgerät prüfen (Linearwegaufnehmer, echte Sätze), dann `review` in `src/data/barPathValidation.ts` setzen; erst danach Kennzahlen am Satz speichern (Migration) | bis dahin m/s nur in der Vorschau, Fehlerband nur aus künstlicher Prüfung |
| Hantelvideo (Seitenansicht, Achse zur Kamera) und gelabelte Bilder für den Detektor | klassischer Detektor nur an gerenderten Scheiben geprüft; Feintuning-Rezept wartet auf Daten |
| Roboflow-Datensätze (CC BY 4.0 laut Suchergebnis) freigeben/prüfen | aus dieser Umgebung nicht erreichbar, Lizenz nicht am Original gelesen |
| Pflichttests, Rest: 800 m/1500 m mit den «Kern»-Tests der Mastertabelle v2 ergänzen (Kernsatz heute aus Gesamtmaster v3)? «Zusatz»-Nennungen je Profil hochstufen? | 32 Profile bleiben belegt unter 6 (Liste in `docs/trainingsbibliothek.md`); ohne Entscheidung bleibt es dabei |
| Pages/Actions bei privatem Repo prüfen | GitHub Pages braucht dafür einen bezahlten Plan; Actions-Minuten zählen |
| Kamera: IPF-Tiefenregel am Volltext gegenlesen und prüfen lassen (Name, Datum); weitere Technikgrenzen nur mit Quelle (z. B. Klimmzug-Streckung, Bankdrücken) | bis dahin Tiefe nur im Vorschaubau, alles andere nur als Messwert (`src/data/cameraExercises.ts`) |
| Kamera-Zähler an echten Aufnahmen prüfen (je Übung ein kurzes Video, seitlich/von vorn) | Zählung und Merkmale bisher nur an synthetischen Körperpunkten geprüft |
| Zielpace aus Test fachlich prüfen (Riegel, `data/paceRules.ts`) und ggf. eine belegte Trainingstempo-Regel (Schwelle, CS-Anteil) liefern | bis dahin nur Vorschau, nur 1,5–42,2 km |

## Wartet auf mich

| Was | Stand |
|---|---|
| Bewegungsanalyse: Lauf, Hantel, Sprung in `bewegungsanalyse/` | Kern, Messketten, künstliche Prüfung und pytest gebaut (27.10.); offen: Abgleich an echtem Video (Schritt 4, zweite Hälfte), Halbautomatik der Fersen-/Zehenprüfung am Einzelbild |
| Sprung per Kamera in KYDON | nur als Analyse einer Zeitlupenaufnahme, nach Prüfung gegen Kraftplatte/Sprungmatte |
| Laufanalyse App (E2): Abgleich an echtem Video, Zeitlupe im Browser prüfen, Rechenzeit des Fehlerbands auf älteren Telefonen; Model Card «lite»/«full» am Original | `docs/laufanalyse-app.md`, Abschnitt «Offen» |
| Lizenz des Posenmodells klären (Halpe, Body7) | vor jeder Nutzung in KYDON; MediaPipe (Apache 2.0) läuft dort bereits |
| RepDB | Lizenz neu lesen, Repo ist jetzt privat |
| Reaktionszeit: Messfehler je Gerät auch in Verlauf, Analyse, Jahresrückblick; Volltext Deary-Liewald gegenlesen; Bild im Stil | `docs/reaktionszeit.md`, Abschnitt «Offen» |

## Aus `docs/trainingsbibliothek.md` («Offene Bereiche»)

- Erledigt am 27.10.: 7, 8, 9, 10, 11, 12, 14, 18, 20.
- Gebaut am 27.10. (Schema 47), Server noch nicht eingespielt: 17 (Verschiebungen und Sätze beim Trainer), 19 (Uhrzeit und Erinnerung).
- Erledigt am 27.10. auch 4 (Inhalte der Bibliothek in 8 Sprachen; fachliches Gegenlesen durch Muttersprachler steht aus, Wall-Ball «Kurzhantel-Ball» → Seed-Autor). webcal-Abo: gebaut 28.10. (Abschnitt unten).
- Nur bei Rechteklärung: 13 (Medien).
- Befund an den Seed-Autor (Bereich 7): Entlastungswochen von HYROX Performance 12 W und Powerlifting Peak 8 W liegen außerhalb des Bandes ihrer Regel.

## Nicht in meiner Hand

| Was | Wer |
|---|---|
| Fachliche Prüfung der 2-für-2-Regel und der 37 Methodenregeln | Fachexperte |
| USDA-/BLS-Daten | Netz und Lizenzen geklärt (R12.1a, `docs/lebensmitteldaten.md` §8): Vorschläge liegen in `scripts/foodCore.proposals.json`; ein Mensch bestätigt die Zuordnungen in `scripts/foodCore.curation.json`. BLS 4.0 ist seit 12/2025 CC BY 4.0 — ob der Kern aus dem BLS wachsen soll, ist eine Produktentscheidung |
| Offene Bereiche 1, 3, 5, 6, 15, 16 (Fachprüfung, Messfehler, Redaktion, Seed-Inhalt) | Fachexperte bzw. Autor des Seeds; Einordnung siehe Antwort vom 27.10. |

## Agent C, 28.10.: Kerntests 800/1500 m und Quellenprüfung online

- Erledigt: 800 m (`run_3min_all_out`, `flying_sprint_20m`) und 1500 m (`critical_speed_run`, `run_5min_mas`) mit den «Kern»-Nennungen der Mastertabelle v2 auf je 6 Kerntests ergänzt; einen eigenen 800-/1500-m-Zeitlauf nennt die Tabelle nicht, keiner angelegt. Damit ist die Zeile «Pflichttests, Rest» oben für 800/1500 m erledigt; «Zusatz»-Hochstufung bleibt offen (30 Profile unter 6).
- Quellenprüfung (Befunde: `docs/quellenpruefung.md`, letzter Abschnitt); Prüfstatus überall unverändert «ungeprüft».
- Erledigt am 28.10.: Riegel-Exponent je Gruppe (Männer 1,077, Frauen 1,083, Männer ab 40 1,054; Frauen ab 40 → Frauen; ohne Geschlecht 1,06) in Zielpace und Läufe-Prognose (`domain/riegel.ts`, `tests/riegel.spec.ts`). Prüfstatus bleibt «ungeprüft»; Volltext 1981 nicht gelesen.
- Erledigt: Laufanalyse-Aufnahmehinweis «höchstens etwa 4 m von der Kamera» (Model Card, 8 Sprachen).
- Netzfreigabe nötig für Volltexte: powerlifting.sport (IPF-PDF), link.springer.com (Deary-Liewald, Abstand 1–3 s), jstor.org (Riegel).

## Live eingespielt am 28.10.2026

- Funktion `push` Version 3 (Aktion `training`) ausgeliefert.
- Migrationen `20261027100000_plan_assignment_details.sql` und `20261027110000_push_training.sql` vom Auftraggeber im SQL-Editor eingespielt (vorher lokal gegen Postgres 16 geprüft; Fehler `time` in RETURNS TABLE behoben). Geprüft: Tabellen `plan_assignment_moves`, `push_training` mit RLS, Spalte `share_details`, vier neue Funktionen, Cron `push-training` (`3-59/10 * * * *`).
- Sicherheitsberater danach: nichts Neues zu den neuen Tabellen; die Hinweise «security definer für angemeldete Nutzer» sind das gewollte Muster (Prüfung im Funktionsrumpf). Offen beim Auftraggeber: «Leaked Password Protection» in Supabase Auth einschalten (Dashboard → Authentication → Passwords).

## Schema 48 (28.10.)

Gebaut: Lauf- und Hantelanalyse speichern auf Wunsch die Zusammenfassung (nur
Kennzahlen, fest «nicht validiert», mit Fassung der Auswertung, Liste ohne
Vergleich); eigene Grenzen am Block und Höchstalter des Coachs je Athlet im
Bestand (alte Gerätewerte `kydon.ownBounds.v1`/`kydon.coachMaxAge.v1` beim
ersten Laden übernommen und entfernt); vergessene Einheit auch ins Tagebuch
mit RPE «nicht erfasst» (null + Kennzeichen, keine Last). Damit erledigt:
«Laufanalyse: Werte speichern?», «Vergessene Sitzung ohne RPE auch ins
Tagebuch?», «Eigene Grenzen und Höchstalter ins Schema übernehmen» (oben
gestrichen).

| Was | Warum |
|---|---|
| Datenschutzerklärung: Satz zu gespeicherten Lauf-/Hantel-Kennzahlen (Abgleich wie übrige Athletendaten, keine Videos) | Rechtstext nur nach Rückfrage; `src/features/legal/texts.ts` liegt gerade bei einem anderen Strang |
| Ältere App-Fassungen (Schema 47) im Abgleich verwerfen die neuen Felder beim Zurückschreiben des Athletendokuments | gilt für jede Schemaänderung; erst nach Update aller Geräte unkritisch |

## Agent B, 28.10. (Kalender a, lange Einheit, Reaktionszeit-Messfehler, Datenschutz Kamera)

- Erledigt: «Kalender aktualisieren» ohne Server (Variante a: feste UID, SEQUENCE/LAST-MODIFIED, Absagen als `STATUS:CANCELLED`, Hinweis im Plankalender; Merkzettel `kydon.calendar.export.v1` auf dem Gerät, `docs/kalender-erinnerung.md`) — damit ist die webcal-Zeile oben für Variante a entschieden; Push-Erinnerung (b) gab es schon.
- Erledigt: Zeit-Vollbild über 3 h — Ausnahme bis geplante Dauer + 60 min (Puffer begründet in `src/domain/activeWorkout.ts`); gesicherte Zeit dann bis zur geplanten Dauer, als «angenommen» benannt (`docs/training-starten.md`).
- Erledigt: Reaktionszeit-Messfehler je Gerät in Verlauf, Analyse, Jahresrückblick, Terminvergleich; Verlauf urteilt jetzt für alle Tests gegen den Messfehler.
- Offen: belegter Messfehler (TEM/SWC) für Reaktionszeit am Touch-Bildschirm aus der Literatur — keiner hinterlegt, nichts erfunden; bis dahin «keine Aussage» unter vier Messungen auf demselben Gerät.
- Offen: Trainernachweis (`coachProof.ts`), Hinweise (`insightEngine.ts`) und Fragen an KYDON nehmen bei Reaktionszeit den Messfehler jetzt vom jüngsten Gerät, vergleichen erste/letzte Messung aber noch nicht gerätegetrennt.
- Offen (Rechtstext, Freigabe): Datenschutzerklärung de/en um «Kamera und Video (nur auf dem Gerät)» ergänzt (Stand 28.10.2026 belassen) — bitte gegenlesen (die übrigen Sprachen lesen die englische Fassung).

## Kalender-Abo (webcal), gebaut 28.10.

Entscheidung des Auftraggebers: echtes Abo (die Zeile «webcal-Abo: echtes Abo … oder kostenlos ohne Server» unter «Wartet auf dich» ist damit entschieden). Gebaut ohne Schemaänderung im Client; Einzelheiten `docs/kalender-erinnerung.md` → «Kalender-Abo (webcal), gebaut».

| Was | Stand |
|---|---|
| Migration `supabase/migrations/20261028100000_calendar_feed.sql` einspielen | erledigt 28.10. (SQL-Editor; geprüft: RLS, 4 Richtlinien, Auslöser, anon ohne Zugriff) |
| Edge Function `calendar-feed` ausliefern, danach Abruf prüfen (404 unbekannt, `text/calendar` bekannt) | ausgeliefert 28.10. (Version 1, ohne JWT); Abruf aus der Arbeitsumgebung gesperrt — mit dem ersten echten Abo prüfen |
| Datenschutzerklärung, Abschnitt «Kalender-Abo» (de/en) freigeben | Text steht in `src/features/legal/texts.ts`, Freigabe des Auftraggebers |
| An echten Kalendern prüfen (Apple, Google «Per URL», Outlook): Laden, Aktualisieren, neutrale Titel, Uhrzeit mit TZID | nach dem Ausliefern |
| R13-L Betreiberfragen (zurückgestellt bis zur Entscheidung): Lizenz lokaler Bildmodelle für Produkteinsatz (Apache-2.0: Qwen3-VL, Gemma 4, InternVL3.5, SmolVLM u. a.; eingeschränkt: Qwen2.5-VL-3B, Gemma 3, LFM2.5-VL, moondream3); DSGVO-Status von Skeletten/Winkelverläufen (Personen aus Bewegungsmustern zu 86–89 % zuordenbar); ob Entwicklungsumgebung für eigene Athletenaufnahmen zulässig ist; Schulterbreite mit normalisieren; erstes Modell auf dem Lenovo (Vorschlag automatisch nach GPU: Qwen3-VL 8B/4B/2B) | Betreiber |

## Stand 21.12. — Rechts-, Markt- und PWA-Vorbereitung (D08, D10–D13, D15)

Belege: `docs/rechtsfragen-strukturiert.md`, `docs/markt-altersgrenze.md`, `docs/r13/lokale-verarbeitung-pruefung.md`, `docs/markt-reihenfolge.md`, `docs/pwa-vollendung.md`, `docs/native-vorbereitung.md`, `docs/r13/testgruppe-neu-vorbereitung.md`. Keine Rechtstexte geändert, keine Rechtsfreigabe.

- Altersgrenze: Registrierung fragt kein Alter; Onboarding verlangt Geburtsdatum ohne Untergrenze; Einwilligungen und Rechtstexte nennen 16, Gesundheitsbereich und Trainer-Minderjährigenschutz 18. Betreiber entscheidet 16 oder 18 (Betreiber / Juristen).
- Zielmarkt: D12 (DE, dann DACH) steht im Widerspruch zu `docs/prd.md` und `docs/kydon-gesamtumfang.md` (DACH zuerst). Betreiber bestätigt.
- Konto: `CLAUDE.md` sagt «Konto Pflicht», `docs/store-weg.md` sagt «ohne Konto benutzbar». Betreiber klärt.
- Lokale Videoverarbeitung (D11): kein Upload- und kein Speicherpfad für Videos gefunden. Offen: Rohdaten-Schalter der Prüfmodus-Messung legt Körperpunkte lokal ab (max. 1 MB), Text ergänzen (Juristen); Fotosynchronisation auf Verschlüsselung prüfen.
- PWA (D13): Manifest, Service Worker und Symbole im Build verifiziert. Offen: Installationshinweis (8 Sprachen), Manifest `id` und Screenshots, Offline-Abdeckung je Messart, Update-Prüffall, iOS-Gerätetest (Speicherlöschung, Startbild). Liste in `docs/pwa-vollendung.md` §2.
- Native (D13): Apple 99 USD und 30 %/15 % Provision, Google 25 USD belegt. Übrige Kosten und Google-Testpflicht sind unbelegt (U). Betreiber: Firmenkonto, Abrechnung in der App, Gerätetermin.
- Testgruppe A ist als «vorzeitig ausgewertet – keine unabhängige Endbewertung» geführt (`docs/offen.md`, `docs/r13/vorfall-testgruppe-a.md`, `docs/r13/testgruppe-neu-vorbereitung.md`). Offen: Kennzeichnung in `docs/r13/personenlisten.md` und `docs/r13/verwechslungsmatrix-real.md` (nicht geöffnet, Betreiber oder Stelle mit Zugriff). Neue Testgruppe: Protokoll steht, Personen fehlen (Betreiber).

## Stand 21.12. (Speicher, Worktrees, Auftrag Forschung und Marktanalyse)

Speicher: `/` von 69 GB belegt (377 MB frei) auf 49 GB belegt (21 GB frei). Worktrees: 34 entfernt, 1 übrig. Neun eigenständige Dateien gesichert unter `/home/user/kydon-daten/_sicherung/worktrees-2026-12-21/`. Eine Diagnosedatei (`_diagnose2.spec.ts`, Snapshot c-4b23ecd) ist beim Aufräumen verloren gegangen (Diagnose, kein Produktcode, nicht wiederherstellbar).

Integriert in `kydon-redesign` (gepusht, Stand 7406147): Zählabweichungs-Fallvergleich (429c7cc), Lenovo-Trockenlauf (146a812), Pixel-Messpaket mit Netz-aus, getrennter Anzeige, Dauerlauf (b6f27ab). Tests: Zählabweichung 12/12, Messpaket 16/16, Modellprüfung 11/11, Lint grün.

Integriert in `research/kydon-marktanalyse-m1` (gepusht, Stand 710e765): M1 Pakete I, J, K, L, M. Offen: N (Ausgabe) und Q (Quellenprüfung), erst nach den Entscheidungen D01–D15.

| Was | Stand |
|---|---|
| Schutzbericht: Verwerfung `ec553c872134` (F3) sichtprüfen, Verwerfungsvermerk ja/nein | Betreiber |
| Zyklus-Ruhe `0b3c31c39a78` (F1): Schwellenentscheidung | Betreiber |
| H-Modell: Kündigungsrate 5 % gegen 57 % (RevenueCat) und CAC 365 € gegen Herleitung ~48 USD klären; SOM in L hängt daran | Betreiber / offen |
| Im Auslieferungsbau: Trainingsbereich auf `preview` mit 37 ungeprüften Regeln (`.env.example` verbietet das); Gesundheitsmodule G01–G07 erreichbar (Doktrin §25); Landingpage Termin-Pass 69 € ohne Bau | Betreiber, Prüfung nötig |
| Pixel-App sendet während Messung 22 Anfragen an den Konto-Dienst, obwohl Abgleich im Profil aus ist (Netzprotokoll) | Auf der Prüfseite behoben: lokaler Messbetrieb sperrt Konto-Dienst, Zählung und Sitzungserneuerung (`src/lib/supabase/client.ts`); offizieller Lauf 0 Anfragen. Offen: Widerspruch Service Worker (Reproduktion gegen Lauf), `CoachPushPanel` für Athleten ohne Rollenprüfung (`docs/r13/netz-audit-supabase.md`) | Betreiber (Rollenprüfung), Prüfung (Service Worker) |
| Pixel-Auswertungskonstanten (Mindestablesungen 6, Drosselung 0,8, Thermalstufe 2) | Betreiber |
| RTMPose-L: Prüfsumme nicht im Katalog; echter Lauf mit `--mit-gross` bricht ab | Betreiber |
| Echtgerät (Pixel 10 Pro XL, ThinkPad P15): physische Messung, Checkliste `docs/r13/pixel-messpaket-checkliste.md` | extern, nicht simuliert |
| Impressum-Betreiberfelder leer; Art.-9-Frage; Dritte im Bild; Modellrechte | Betreiber / Juristen |
| Montagsbrief-Meldung (`push.ts`, `weekly`): `weekStartUtc` sperrt nur Doppelsendungen und rechnet richtig. Falsch ist der Sendezeitpunkt für Zeitzonen westlich von UTC−7: Cron `0 7 * * 1` meldet z. B. in Anchorage (UTC−9) am **Sonntag** um 22 Uhr «Deine Montagsübersicht». Behebung braucht eine Zeitzone je Gerät (Schema) oder eine spätere Uhrzeit per Migration; nicht gebaut, kein Deployment | Betreiber |

## Stand 21.12. — Gesundheitsbereich (D02) und Termin-Pass (D04)

- **Erledigt:** Audit G01–G07 in `docs/gesundheit-audit.md` und `.json`. Gewichtstrend-Signal aus über `GEWICHTSTREND_SIGNAL_AKTIV`. Termin-Pass aus dem Verkauf über `TERMIN_PASS_IM_VERKAUF`, Katalog bleibt.
- **Wartet auf dich:** Zuordnung G01–G07 zu §25 bestätigen (im Repo fehlen die Kennungen). Quellen G01, G03 b am Primärtext prüfen. Zielwert-Panel sichtbar ohne Termin-Pass?
- **Offen, D05:** Server-Sperre für `athlete_termin` in `create-checkout` (Edge Function, Deploy nötig).

## Stand 21.12. — Finanzmodell M1 mit organischem Wachstum (Forschungsbranch)

- **Erledigt:** Finanzmodell v2 nutzt jetzt die organischen Registrierungen (Schalter niedrig / mittel / hoch, Standard mittel). Der 300-Registrierungen-Wert bleibt als Vergleich, ohne Quelle. Der Faktor 0,98 der ChatGPT-Vorlage ist entfernt. Zahler der Vorlage stimmen exakt. Die Umsatzabweichung von etwa 2 % ist ungeklärt und im Bericht ausgewiesen. Stand `research/kydon-marktanalyse-m1` c445b5c.
- **Kernzahlen (DE, schlank, 0 € Werbung, Organik mittel):** Jahr 1 34 Registrierungen, Zahler 0,33, Nettoumsatz 14 €, operatives Ergebnis −6.831 €. Jahr 5 Zahler 0,61, Nettoumsatz 55 €, Ergebnis −6.803 €. Kein Break-even im Horizont. Umsatzschwellen 1.000 bis 100.000 € pro Monat in keinem Organik-Szenario erreicht.
- **Wartet auf dich:** Konversionskette widerspricht sich. Finanzmodell: aktiv 35 % × 3 % ≈ 1,05 % je Registrierung, Kündigung 5,3 %. Organik-Modell: Testabo 15 % × Trial-zu-Bezahl 39,9 % ≈ 6 % je Registrierung, Kündigung 10 %. Entscheidung, welche Kette gilt, und Belege für Konversion und Kündigung.
- **Wartet auf dich:** Preise. Das Repo nennt Plus 49 €, Pro 99 €, Elite 199 € jährlich. Die Vorlage nennt 7,99 € und 59,99 €. Welcher Stand gilt?
- **Wartet auf dich:** Im Organik-Modell sind 0 € Werbung im Basisfall. Bestätigen, dass Drittkosten (KI/API 50 €, Video 30 €) als Zusatzkosten gelten.
- **Offen:** DACH und International sind Platzhalter (Reichweitenfaktor 1,0). Umsatz INT = DE. Segmente Coach, Personal Trainer, Studio, Verein haben Platzhalteranteile. Steuern (AT/CH/OSS) und Steuerrücklage sind nicht modelliert.
- **Offen:** 90-Tage-Test vor dem Start mit eigenen Messwerten, Abbruchkriterien vorab festlegen. Ohne Messwerte ist die Reichweite nicht belegt.
- **Offen (Quellen):** K05 (57 % als erste Verlängerung, nicht Monatskündigung) und K03 (CAC 365 € gegen 60 € gegen ~48 USD) am Original prüfen; FX-Kurs bestätigen.
- **Offen (Paket N):** Ausgabe mit Dashboard, HTML, PDF, ZIP, Quellenindex und Empfehlungen. Die 22 Auswertungen brauchen deine Bestätigung (`docs/marktanalyse/m1/paket/N-plan.md`).
- **Hinweis:** Commit-Trailer ohne Modellnamen, weil `CLAUDE.md` das verlangt.

## Stand Sitzung Training — Startpaket-Reserve

- Startpaket 1366 KiB (vorher 1496, Grenze 1500): Anmeldung, Passwort-Zurücksetzen, Vorspann, Einstiegstexte, «Heute», Übersicht und Diagnostik liegen in eigenen Bausteinen. Die übertragene Menge beim ersten Besuch bleibt gleich; der Service Worker hält alles offline vor.
- Nicht gemacht: Demobestand (rund 11 KB) und Referenzbestand (rund 150 KB, braucht die Bewertung beim Start) bleiben im Startpaket.

## Beobachtet, noch offen (Training)

- Der Player lässt sich beenden, bevor die Übungsdaten geladen sind.
- Ein durch einen neuen Block abgelöster Plan steht als «pausiert», nicht als «abgeschlossen».
- Erwachsene bekommen aus der Griffkraft keine Lücke mehr für den berechneten Plan (ab 18 nur Orientierung).
- Fällt der Zusatzteil des Wörterbuchs ganz aus, zeigen Bildschirme Schlüsselnamen.
- Wird die Rundenuhr aus dem Player gestartet, geht die Notiz der Uhr verloren (der Player übernimmt nur Dauer, RPE, Strecke, Runden, Wiederholungen, Puls).

## Training: Abnahmereste und Mathematikpunkte (Zweige cloud/s-training-reste, cloud/s-training-mathe)

- Gegengelesen, nicht abgenommen; die letzte Drop-Jump-Korrektur im Gruppentest ist noch nicht gegengelesen.
- Gruppentest mit sehr vielen Feldern (Hyrox, 16 je Person): bei 250 Personen 39–209 ms je Eingabe, auf dem Telefon nicht gemessen; «Pflichtfeld» erscheint sofort an allen übrigen Feldern.
- Eigene Pläne: bei 3 Sätzen gibt es keinen ganzen Satz mehr dazu (wäre +33 %).

## Ladezeit nach der Teilung des Startpakets (22.12.)

Startseite und Diagnostik liegen wieder im Startpaket, ihre Texte im Hauptwörterbuch;
Wörterbücher anderer Sprachen werden gleichzeitig geholt, Leistenziele im Leerlauf.
Gemessen (CPU 4x, 150 ms, 1,6 Mbit, ohne Service Worker, Median aus 5), Kaltstart
vor der Teilung / jetzt: Deutsch 3,12 / 3,12 s, Englisch 3,61 / 3,65 s,
Französisch 5,16 / 4,67 s. /plan jetzt rund 0,37 s (vor der Teilung 1,0 s),
/diagnostik 0,11 bis 0,16 s.

Danach: `vorab.js` (beim Bau erzeugt, `scripts/vorab.ts`) fordert Wörterbücher und beim
Trainer «Heute» gleichzeitig mit dem Startpaket an: Englisch 3,65 → 3,23 s, Trainer
4,6 → 4,2 s, Französisch unverändert 4,64 s.

**Offen, Ziel 3,2 s verfehlt:**
- Französisch (und die übrigen Fremdsprachen): vor dem ersten Bild sind rund 635 KB
  nötig, das sind bei 1,6 Mbit allein 3,2 s. Weg nur über ein kleineres Startpaket oder
  darüber, die Kataloginhalte nach dem ersten Bild nachzutragen (Namen kurz englisch).
- Vorschlag für mehr Luft im Startpaket, nicht umgesetzt: `referenceBase/*.generated.ts`
  und `staende` (rund 175 KiB) nachladen. Aufwand etwa ein bis zwei Arbeitstage:
  `references.ts`, `referencesBase.ts`, `referencesArchive.ts` und alle Bewertungsstellen
  müssen mit «noch nicht geladen» umgehen, ohne eine Bewertung falsch zu zeigen.
  Erst nach dem Referenzen-Zweig.
- `theme-init.js` blockiert bei Hänger den Start (Frage zur Sicherheitskopfzeile liegt beim Betreiber).
- **Umfangssprung: behoben und unabhängig geprüft** (65a59489): Wochen ohne Eintrag zählen nicht mehr als 0, Fehlwarnungen in der Simulation 5 bis 7 statt 43 %. Restlücke: Fehlen in einer Woche einzelne Läufe, kann weiter falsch gewarnt werden (bei 20 % fehlenden Läufen in 42 % der simulierten Fälle).

## Folgebesuch mit Service Worker (23.12.)

Gemessen wie in `docs/sprint/REGRESSION-2212.md` (CPU 4x, 150 ms, neue Seite im selben
Kontext), hier Median aus 7 bis 15: Trainer vor der Aufteilung 750, 27db9475 792,
jetzt 709 ms. Athlet (Demo) vorher 685 und 746, jetzt 725 und 769 ms; mit eigenem
Bestand vorher 578 bis 699, jetzt 574 ms. Ursache beim Trainer: Die Teile kommen in
Millisekunden aus dem Vorrat, der Platzhalter wurde aber erst rund 0,3 s später
aufgedeckt. «Heute» wird jetzt vor dem ersten Bild geholt. Die Werte der Regression
für Athleten (643 → 810) liessen sich so nicht nachstellen.

## Veränderung hält an (Zweig `cloud/b-gestuetzt`, 23.12.)

- Gebaut nach der Regel der Gegenprüfung VER-3: Bestätigt die Wiederholung einen Rückgang oder Fortschritt, sagt die App das mit Datum, statt nur «innerhalb der Schwankung». Urteile und Zählungen unverändert. Umfang: `docs/sprint/GESTUETZTE-VERAENDERUNG.md`.
- Zweite Prüfung am Stand 30761603: Nein (Satz bei alten Ergebnissen und Blöcken falsch, Widerspruch daneben, Wortlaut). Behoben: Der Satz nennt Anfang und Ende, vergleichbare Messungen und das Mittel als Vergleichswert. Dritte Prüfung (3b791fbd): Nein in drei Punkten (Vergleichswert zweideutig, Verneinung im Leistungsprofil, Verbesserung von vor dem Block). Behoben, vierte Prüfung (01352a5b): Ja, übernommen in `cloud/integration` 484f7cab. Rest daraus: Der Blockvorschlag sagt «in diesem Block». Offen: Gesamtlauf, Durchsicht der Übersetzungen.
- Der Formulierungsdienst (`supabase/functions/_shared/phrase.ts`) lässt die neuen Angaben `heldAbove`, `heldBelow` und `otherWithin` durch, seine Anweisung erklärt sie dem Sprachmodell aber nicht. Änderung und Auslieferung nur mit Freigabe des Betreibers.
- Bekannte Grenze (Entscheid Koordination): Die Trainer-Übersicht zählt je Test den Verlauf über alle Messungen (`trendCounts`) und nennt die Zeitraumangabe nicht. Sie kann «Keine klare Veränderung» melden, während beim Athleten eine Veränderung anhält. Mitzählen schliesst Auflage 2 der Gegenprüfung aus.
- Trainernachweis und Testziel zeigen die Angabe nicht. Stärken und Entwicklungsmöglichkeiten (`cloud/b-staerken`) können `heldChange` nach der Übernahme lesen.
- Die Regel ist eine KYDON-Regel ohne wissenschaftliche Quelle.

## Lagen einer Veränderung (Zweig `cloud/b-veraenderung-lagen`, 23.12.)

Wochenrückblick, Montagsbrief, Wochenbericht, Jahresrückblick mit Jahreskarte und Trainernachweis verneinten einen belegten Rückgang
oder nannten Offenes «keine Veränderung» (Regel 7). Gebaut, nicht abgenommen: eine Fachfunktion (`src/domain/changeSituation.ts`) für
Fortschritt, Rückgang, innerhalb, Schwankung unbekannt und kein Vergleich; die Zahlen gehen überall auf (`tests/veraenderung-lagen.spec.ts`). Offen:
- Nachprüfung durch die Sitzung Regression: Der Jahresrückblick zeigte nach einem Gerätewechsel eine Zahl und den falschen Grund, und er verschwieg wie der Trainernachweis einen Rückgang, wenn nur die erste Messung unter anderen Bedingungen lief. Beides behoben, mit Prüffällen; die zweite Nachprüfung steht aus.
- Dieselbe Rechnung (erste gegen letzte Messung) steht noch in Testziel, Ausgangsvergleich und Verlauf. Dort heisst es dann «kein Urteil», obwohl spätere Messungen vergleichbar wären.
- Der Wochenbericht nennt den belegten Rückgang jedem Empfänger, auch Eltern und Verband. Das ist eine Weitergabe, die der Betreiber kennen soll.
- Der Text für das Sprachmodell (`supabase/functions/_shared/phrase.ts`) ist geändert, aber nicht ausgeliefert. Bis dahin kann die umformulierte Fassung Offenes noch «innerhalb des Messfehlers» nennen.
- Die Jahreskarte ist aus 20fe433a übernommen; der übrige Zweig der Gestaltung nicht.
- Stehen Fortschritt und Rückgang zusammen, wird die Karte im Wochenrückblick am Telefon lang (schmale Spalte): Gestaltung.
- `tests/abnahme-trainer-formeln.spec.ts` («Belastung: Werte von Hand gerechnet») ist schon auf basis-12 rot (veralteter Sollwert); die Koordination berichtigt ihn im gemeinsamen Stand.
- Muttersprachliche Prüfung der neuen Sätze.

## Veränderungen gegen den Zufall (Zweig cloud/b-zufall, 23.12.)

E-1 bis E-8, S-1, S-2, S-3, S-6, «Grösste Verschlechterung» und die Bestätigung durch die nächste Messung sind gebaut
(`docs/sprint/ENTWICKLUNG-BEHEBUNG.md`). Offen:
- Nachprüfung der zwei Punkte aus der Gegenprüfung (Regel und Worte zur nächsten Messung, Hinweis «Verlauf fallend»).
- Die nächste Messung stützt eine Veränderung erst über der ganzen Grenze. Auch echte Veränderungen um 2 Schwankungsbreiten verfehlen das rund jedes zweite Mal; dann steht dort nur, dass die nächste Messung für sich allein nicht in derselben Richtung ausserhalb der üblichen Schwankung liegt, dazu der Verweis auf die Richtung der Messreihe.
- Bestätigung auch in Berichten, Trainernachweis und Jahresrückblick nennen.
- Das Wort «belegt» für die erste, unbestätigte Meldung: Wortwahl noch nicht entschieden.
- Die App übersieht viele echte Veränderungen (Tabelle im Bericht); ein festes Vergleichsfenster könnte helfen, ist aber nicht gerechnet.

## Mathematikprüfung: die letzten 16 Rechenwege (23.12., Zweig cloud/s-formelrest)

Alle 342 Wege sind jetzt nachgerechnet: 299 stimmen, 43 weichen ab. Von den letzten 16
stimmen neun, sieben haben eine Abweichung, alle gering und nicht behoben
([MATHEMATIK-PRUEFUNG.md](sprint/MATHEMATIK-PRUEFUNG.md), «Nachtrag: die letzten 16»).

- **Zu beheben (Koordination verteilt):** M-B53b, M-C78, M-D54, M-D73, M-D75, M-D86, M-D86b, M-D87, M-D87b.
- **Klären bei M-B53b:** Soll der geprüfte Versuch im Median mitzählen? Kommentar und Code widersprechen sich, je nach Lesart.
- **Nicht prüfbar ohne Referenzaufnahmen:** wie genau die Bilderkennung an echten Aufnahmen ist (neun Wege).
- **Nachlesen:** Ablauf des Reaktionstests im Volltext (Deary, Liewald & Nissan 2011).

## Mathematikrest behoben (23.12., Zweig cloud/b-formelrest)

M-B53b, M-C78, M-D54, M-D73, M-D75, M-D86, M-D86b, M-D87, M-D87b behoben, dazu M-C03 (Tag der
Beobachtung). Tagesangaben aus Zeitpunkten laufen über `resultDay` (`src/domain/diary.ts`),
Prüffälle in `tests/ortstag.spec.ts`. Nicht abgenommen.

- **M-B53b:** Median der übrigen Versuche; verworfen wird je Durchgang nur der grösste Abweichler,
  dann neu gerechnet. Gleichstand zweier Lager: «nicht eindeutig, bitte wiederholen».
- **Offen, andere Sitzung (cloud/b-domainrechnen):** `DurationField` verteilt dreistellige Sekunden
  schon beim Tippen (600 → 60 s).
- **M-C78:** Geräte mit 50 oder 75 Hz melden jetzt diese Rate; ältere Messungen tragen 48 oder 72.
- **Gemeldet, nicht geändert:** Altersklasse der Vergleichsgruppe nimmt das UTC-Jahr
  (`communityCohort.ts`, nur an Silvester); der Server-Wochenbeginn in
  `supabase/functions/_shared/push.ts` rechnet in UTC; `compositionChange` (`bodyComposition.ts`)
  schneidet den UTC-Tag ab, hat aber keinen Aufrufer.

## Formelabgleich, neun Bereiche (23.12.)

Nachgerechnet und behoben auf `cloud/b-formelabgleich`: [sprint/FORMELBEFUNDE-NEUN-BEREICHE.md](sprint/FORMELBEFUNDE-NEUN-BEREICHE.md), Zuordnung in [sprint/ZUORDNUNGSMATRIX.md](sprint/ZUORDNUNGSMATRIX.md). **Nicht abgenommen.**

| Offen | Wartet auf |
|---|---|
| Gegenprüfung der zweiten Berichtigung (Sprungprofil, Ziel, Tragetest) und Endurteil; dazu die Zuordnung Register zu Rechenweg | Wissenschaft 1 |
| Sprungprofil: Wert nur mit Vorbehalt, ohne Vergleich, Bestleistung, Ziel und Rang. Soll es dabei bleiben, eine Plausibilitätsgrenze geben oder der Test ruhen? | Betreiber, Quelle zur Messgenauigkeit |
| Abgleich mit dem externen Paket (Spalte in der Matrix ist leer) | Paket |
| Alte Ergebnisse mit falschem Lauftempo (Koppeltest) oder «0 %» bei 0/0: beim Lesen neu ableiten, Bestand bleibt (übernommen, vom Betreiber am 23.12. bestätigt, Nr. 20) | erledigt |
| Alte Gruppenergebnisse ohne Last, Bahnlänge oder Radzeit gelten vorläufig als unbekannt: sichtbar und nachtragbar, aber kein Vergleich, Urteil oder Rang | Bestätigung Betreiber |
| Strecke bei Tragetest, Schlitten, Treppe und Marsch ist freiwillig; ohne Angabe wird nur untereinander verglichen, mit Hinweis. Zum Pflichtfeld machen? | Betreiber |
| Ziele: Dieser Zweig lässt unbrauchbare Messungen nicht zählen, `cloud/b-entwicklung` sperrt «erreicht» bei verschiedenen Ausführungen. Beide Regeln gelten zusammen und treffen sich in `testGoal.ts` | Zusammenführung |
| Schranke 0,7 bei der Schwimmschwelle und Lasthinweis beim Sprungprofil sind Festlegungen von KYDON | Fachprüfung |
| Rechnungen ausserhalb von `src/domain`, S-7, S-9, S-10 (gebaut auf `cloud/b-domainrechnen`): Tempo und Dauer nach dem Lauf aus den gemessenen Sekunden; Dezimalzeichen im CSV-Import aus der ganzen Datei, auch Schweizer Schreibweise (1'234.5); weiter offen: eine unlesbare Zelle neben einer lesbaren wird beim Import nicht gemeldet, und der Aktivitätsimport macht aus «k. A.» eine 0; Energieverfügbarkeit nur aus abgeschlossenen Tagen mit mehr als 0 kcal, unter 4 von 7 Tagen «zu wenig Einträge» | Gegenprüfung Sitzung Regression |
| Laufform vorläufig (gebaut auf `cloud/b-laufform-vorlaeufig`): Von Tag 28 bis 84 des Verlaufs steht «vorläufig» an der Form und an jeder Zahl des Befunds, die aus dem Formmodell stammt (auch «Anstieg» beim Umfangssprung), beim Belastungsbefund schon in der Aussage, mit Tag und Grund, weil der geschätzte Startwert noch nachwirkt (13 % am Tag 84). Am Rechenweg ist nichts geändert. Fälle: `tests/laufform-vorlaeufig.spec.ts` | Gegenprüfung durch eine andere Sitzung |
| S-12 Zeitfeld (`cloud/b-domainrechnen`): dreistellige Sekunden werden beim Tippen nicht mehr umgelegt (600 s waren 60 s, 755 s waren 215 s). Früher so gespeicherte Zeiten lassen sich nicht erkennen und bleiben. «1,5» im Minutenfeld sind 1:30 (kam in Chromium als 15 an), Unlesbares wird am Feld gemeldet; ebenso berichtigt: Temperatur am Testtag und Gramm in der Lebensmittelsuche (21,5 wurde 215). | Gegenprüfung durch eine andere Sitzung |
| Zahlenfelder (`cloud/b-ganzzahlfelder`): `type="number"` ist überall durch das gemeinsame Feld `CheckedNumberInput` ersetzt. «7,5» bleibt stehen, wird am Feld gemeldet und nicht gespeichert; Einheiten pro Woche nehmen 2,5. Getippte fremde Zeichen («1'5», «1:30», «100kg») fallen nirgends mehr still weg: sie bleiben stehen, werden gemeldet und halten das Speichern von Test, Gruppentest, Kiosk und Trainingslog auf; in freiwilligen Feldern von Profil und Tagebuch gilt die Angabe bis zur Berichtigung als leer. Wächter: `tests/ganzzahlfelder.spec.ts` | Gegenprüfung durch eine andere Sitzung |
| Minuten mit Nachkommastelle (Player, eigene Pläne, Stationszeit): Der Speicher nimmt nur ganze Minuten, die Datenbank bei der Dauer ebenso. Darum gemeldet statt angenommen. Sollen halbe Minuten gelten, braucht es eine Schemaänderung und eine Migration | Entscheid Koordination oder Betreiber |
| Verlorene Testtage und Messwerte (`cloud/b-ganzzahlfelder`): Eine Temperatur über 55 °C liess beim Laden den ganzen Testtag wegfallen und mit ihm jedes Gruppen- und Kiosk-Ergebnis dieses Tages, denn sie übernehmen seine Bedingungen. Jetzt wird nur die Temperatur entfernt, mit Meldung; schon Abgewiesenes kommt einmal aus der Quarantäne zurück (`reviveQuarantine.ts`), der Rohwert bleibt dort. Stände ohne Quarantäne (`main`) haben beim Speichern nichts aufgehoben: dort Verlorenes ist auf dem Gerät weg. Ohne Meldung blieb das beim Einlesen einer Datei und bei der Zweitschrift; behoben auf `cloud/b-nebenwerte` (nächste Zeilen) | Gegenprüfung durch eine andere Sitzung |
| Dieselbe Falle an anderen Stellen (gebaut auf `cloud/b-nebenwerte`, baut auf `cloud/b-ganzzahlfelder` auf): Schritte, Gewicht, Schlaf und Verpflegung im Tagebuch, Gewicht und Posing-Minuten der Wettkampfwoche, Referenzgrenzen im Labor sowie Höhenmeter, Kalorien und Kadenz von Aktivitäten werden am Feld (bzw. beim Einlesen) abgewiesen; beim Laden fällt nur die unmögliche Angabe weg, mit Meldung, und früher Herausgefallenes kommt aus der Quarantäne zurück. Laborwerte kommen nur zurück, wenn die Einwilligung seither ununterbrochen gilt. Beim Einlesen von Aktivitäten wird eine weggelassene Angabe nicht gemeldet. Fälle: `tests/nebenwerte.spec.ts`, auch je Erfassungsweg Test, Gruppe und Kiosk | Gegenprüfung durch eine andere Sitzung |
| Mängel der Gegenprüfung zur Rettung (behoben auf `cloud/b-nebenwerte`): Abgewiesenes aus einer fremden Athletendatei ging an die eigene «athlete-1», weil jedes Gerät seine erste Person so nennt; jetzt kommt nur sicher Eigenes zurück (einzige Person, oder Eintrag im Änderungsnachweis bzw. am Termin). Import, Übergabe, Abgleich und Zweitschrift melden, was sie leeren, und behalten den alten Wert, auch bei voller Quarantäne und nach gescheitertem Speichern. «90kg», «55kg» oder «-» halten das Speichern auf statt verloren zu gehen. Im Trainingslog behält ein abgehakter Satz mit «90kg» oder 1500 Text und Haken, auch nach dem Neuladen; wird die Einheit von selbst gesichert, nennt die Notiz den Satz; fehlen dabei die Texte (kein Netz), wartet das Sichern, statt Schlüssel zu speichern. Der Haken kehrt in Liste, Fokus und Vollbild gleich zurück (`withValue`), der Fokus hält den bearbeiteten Satz fest. «Alle Daten löschen» leert auch die Quarantäne, die Zielwerte der letzten Einheiten und Entwürfe des Gruppentests. Fälle: `tests/rettung-gegenpruefung.spec.ts`. Grenzen: Unsicheres bleibt ohne Meldung in der Quarantäne liegen; was der Abgleich ausbessert, wird erst beim nächsten Start gemeldet; ein aus der Quarantäne geholter Eintrag, der auf einem anderen Gerät gelöscht wurde, kann hier wieder erscheinen (Sache des Abgleichs) | Gegenprüfung durch eine andere Sitzung |
| Mögliche Altwerte aus dem Kommafehler: Die Grenzen erkennen sie meist nicht. Trainingsminuten bis 600, Stationszeit bis 120, Gramm bis 5000 und Sekunden je Satz bis 36 000 lassen das Zehnfache durch (7,5 als 75), Einheiten pro Woche bis 21 nur unter 2,2. Im Trainingslog kam ohne Komma dazu: Feld geleert, eine 1 blieb stehen, aus 45 wurde 145. Nichts davon wurde geändert | Entschieden (Koordination): vorerst kein Hinweis |
| Mindestens 4 von 7 belegten Tagen für die Energieverfügbarkeit ist eine Festlegung von KYDON, ohne Quelle | Fachprüfung |
| Rechenwege der Kamera, K-1, K-2, K-3, K-5 (gebaut auf `cloud/b-kamerarechnen-2`): im Mittel höchstens 30 Erkennungen/s, und der Takt selbst senkt sie nicht unter 15 (auf langsamen Geräten können es trotzdem weniger sein, weil die Erkennung Bilder blockiert); lange Verluste nur als Teil der gezählten; 720 nur bei wirklich grösserem Bild; keine Verzögerung am Rand des Suchbereichs. Offen: K-5 mit verrauschten Signalen (Mindestwert der Verstärkung); K-1 am Telefon mit wenig Licht (24 Bilder/s) nachmessen | Sitzung Formelabgleich; Gerät |

## Stand 23.12. — Gegenprüfung Pflichtstrecke und Texte (`cloud/b-texte-pflicht`)

Behoben: Vorbelegung der Strecke nur aus derselben Variante und als solche gekennzeichnet (P-1, P-3); Sprungprofil ohne Wert, wenn ein halber Ableseschritt Pmax um mehr als 5,8 % verschiebt, KYDON-Festlegung nach Lindberg 2021 (P-4, ersetzt die 1-cm-Grenze oben); Haftungssatz, fehlende Vorgabe und Pflichtstern (P-5, P-7).
Offen: P-2 (Grund «Strecke fehlt» in Gruppen) bei Entwicklung B; P-6 bleibt wie beschrieben: der CSV-Import nimmt an, ohne Strecke zählt es nicht im Vergleich; Einseiter aus P-7 mit R3-2 bei Entwicklung B. Neue Texte ohne muttersprachliche Prüfung.

## Startpaket: Reserve von 80 KB (Zweig `cloud/b-startpaket`)

Gemessen auf Integration `b56366f4` + `cloud/s-formelpaket` `e75a69f4`: Einstiegspaket 1 536 092 → 1 450 522 B (gz 465 888 → 442 001), Grenze 1 536 000 B unverändert. Nicht unabhängig abgenommen.

- Beim Bau draussen: JSON-Schema-Ausgabe von zod (`scripts/zodOhneJsonSchema.ts`), Fundstelle/Befund/alte Regelkennungen zurückgezogener Vergleiche, doppelte Angaben der Referenzbasis (`scripts/referenzpaket.ts`).
- Erst mit den Bildschirmen: was der Start nie aufruft, steht in eigenen Dateien neben dem Modul (Kopfzeile «den der Start nicht braucht»). Module mit berechneten Konstanten werden **nicht** von der alten Stelle weitergereicht (`protocolTexts`, `pricingOffers`, `inputValidation`, `testVariantEntry`, `referenceHistory`), sonst kommen sie wieder mit dem Start.

| Was | Wartet auf |
|---|---|
| Zusammenführung mit dem Abgleich-Zweig: Konflikte in `activeWorkout.ts`, `analytics.ts`, `performanceAssessment.ts`, `reactionTime.ts`, `billing.ts`, `coachStatus.ts` — dessen Änderung an einer verschobenen Funktion gehört in die neue Datei. Dessen Auslagerungen (`motionRecord`, `trainingBlock`, `activityImport` u. a.) sind hier absichtlich nicht nachgebaut und kommen dazu | Koordination |
| Weitere Reserve ohne Umbau: `KydonFormen` (Design-Zweig), `adaptation`/`setLog` (Methoden-Zweig), `resultView` | nach diesen Paketen |


## Stand 23.12. — Gegenprüfung Korrektur 3, kleine Punkte (R3-4 bis R3-7)

Behoben auf `cloud/b-k3-rest`: Zeitraumfilter im Verlauf zeigt nicht vergleichbare Messungen statt «keine Messung»; ein Ergebnis ohne Wert deckt keine Fähigkeit ab; Testseite, «Heute» und Analyse sagen nicht mehr «noch keine Messung»; «Deine Entwicklung» zählt Messungen ohne vergleichbaren Wert getrennt; Prüffall B3 schützt jetzt.
R3-1 und R3-2 liegen bei Entwicklung B, der Ruhetag-Teil aus R3-3 bei Training (Nr. 30).

## Stand 23.12. — Abnahme-Rest K3-1 (`cloud/b-k3-basis`)

Behoben: Eine gespeicherte Messung ohne verwertbaren Wert lässt die Achse nicht mehr als «nicht gemessen» erscheinen (Übersicht, Analyse, Bericht, Hinweise, Leistung, Einseiter, Schwerpunkte, Gruppenbericht, Diagnostik-Auswertung): «gemessen, ohne Wert», 8 Sprachen. Neue Texte ohne muttersprachliche Prüfung. Offen: unabhängige Abnahme.

## Sprungprofil: Mindestlast (23.12.2026, für die Fachperson)

Kein Pmax, F0 und v0, wenn die schwerste Zusatzlast unter **50 % der Körpermasse minus 2,5 kg** liegt. KYDON-Festlegung ohne Quelle; sie ersetzt die Sperre nach der Ablesung (5,8 %), die bevorzugt zu niedrige Werte durchliess. Zusätzlich ergibt ein Pmax über 100 W/kg keinen Wert (fast gleiche Höhen trotz Last). Herkunft: keine Studie, keine Quelle; gewählt zwischen den gerechneten Profilen (bis rund 40 W/kg) und den Ausreissern (über 200 W/kg). Bitte mitprüfen.

- Rechnung: `scripts/forschung/sprungprofil-mindestlast.mjs`, Ausgabe `docs/forschung/formeln/sprungprofil-mindestlast.txt`; Einordnung in `gegenpruefung-pflichttexte.md`.
- Einzelwerte streuen auch darüber stark (im mittleren Profil rund 41 % mehr als 10 % daneben). Kein Vergleich, keine Deutung, keine Bestleistung, kein Ziel.
- Kein Oberflächentext nennt die Schwelle oder fordert zu einer Last auf. Die Testanleitung nennt weiter «z. B. 25 % und 50 % der Körpermasse».
- **Frage an die Fachperson:** Sind 50 % (und das Beispiel in der Anleitung) für Jugendliche und Ungeübte vertretbar?
- Gespeicherte Werte bleiben unverändert.

## Stand 24.12. — Referenzansichten 001 und 002 (`cloud/design-r-001-002`)

| Offen | Wer |
|---|---|
| Unabhängige Prüfung von 001/002; Firefox, WebKit und echte Geräte nicht geprüft | Abnahme |
| Keine freigegebenen Fotos: Judo-Hauptkarte zeigt das bisherige Motiv, Klimmzug und Fähigkeiten zeigen Freisteller, Cooper und Judo-Fitnesstest in Listen das bisherige Testbild | Bildproduktion |
| Startzeile nennt nur Datum und kurzes Urteil, Betrag und Bezug stehen aufgeklappt (Designprüfung 001); Prüffälle `design-reste` und `coach-mobil` entsprechend angepasst | Abnahme bestätigt |
