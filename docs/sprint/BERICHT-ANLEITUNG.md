# Statusbericht: feste Zeiten und Inhalt

Zeiten (Europe/Berlin, täglich): 07:00, 13:00, 19:00; einmalig am 22.12. zusätzlich 14:01 und 16:00.
Die geplanten Läufe starten um 06:52/12:52/18:52, damit der Bericht zur vollen Stunde vorliegt.

Ablauf: Fakten selbst erheben (Git, Prüfläufe, Agentenstände, `get_session` für Modell und Kontingentfenster),
nie aus früheren Berichten abschreiben. Speichern unter `docs/sprint/berichte/JJJJ-MM-TT_HHMM.md` (öffentlich:
keine Modellbezeichnungen, keine Personenangaben), committen, pushen, im Chat ausgeben, PushNotification.

Inhalt: Sprintauftrag §20 und die Abschnitte A–I des Auftrags vom 22.12., 13 Uhr (docs/masterauftraege/03-STATUSAUDIT.md):
A Gesamtfortschritt (mit Berechnungsgrundlage und Veränderung) · B Erledigt (implementiert / integriert /
getestet / unabhängig abgenommen) · C Offen (Priorität, Stand, Abhängigkeit, Restaufwand) · D Wissenschaft ·
E Technische Qualität (inkl. aller Synchronisationsfälle) · F Produkt und Design · G Cloud und Sprint ·
H Prognose (optimistisch/realistisch/pessimistisch) · I Betreiberentscheidungen mit Empfehlung.

Nichts als funktionsfähig melden, was nur geplant ist. Unbekanntes als unbekannt führen.

Ab 22.12., 19:00 zusätzlich (Nachsteuerung Ziffer 11): tatsächlich aktive Cloud-Umgebungen (`list_sessions` mit `children`),
produktive Agentenzahl und Last je Umgebung (von den Sitzungen gemeldet, sonst «unbekannt»), behobene und verbleibende
Synchronisationsfehler (Ausgang: 15), Zahl unabhängig abgenommener Pakete, Fortschritt der zweiten Recherchewelle je Gruppe und
Status, zusätzliche Testvarianten, tatsächlich nutzbare Fremdvergleiche, Fortschritt der Designumsetzung (Ansichten x von y),
neue Fertigstellungstermine. Getroffene Entscheidungen nicht erneut vorlegen.

Ab dem Auftrag vom 22.12. abends (docs/masterauftraege/05-ZWEITRECHERCHE-UND-REFERENZDATENBANK.md) zusätzlich zwei eigene Abschnitte:
**Zweitrecherche** (von 123 Fällen: bestätigte Passung, neue Variante nötig, abgelehnt, blockiert mit Gründen; tatsächlich neu
auswertbare Tests; umgesetzte Funktionen; Fehler im Paket; je abgenommener Änderung Commit, Prüffall, Anzeige) und **Referenzdatenbank**
(untersuchte Projekte von 107, geladene Datensätze, verwertbare Messungen, neue Referenzgruppen, zusätzlich auswertbare Tests, neue
Trainingsmethoden und Übungen, ausgeschlossene Daten mit Grund, Stand der automatischen Aktualisierung). Quellen, Tabellenzeilen
und Tests nie addieren.

Ab den Betreiberentscheidungen vom 22.12. (docs/masterauftraege/06-BETREIBERENTSCHEIDUNGEN-1900.md) zusätzlich: Auswirkungen der neuen
Mindestgruppengrössen; Anzahl zusätzlich nutzbarer Vergleichsgruppen; Anzahl zusätzlich auswertbarer Tests; Anzahl der tatsächlich
eingebauten Trainingsmethoden; Stand der mathematischen Gesamtprüfung; Stand der unabhängigen Abnahmen; verbleibende P0-Fehler;
aktualisierte Fertigstellungsprognose. Neu heisst auch strenger: verlorene Einstufungen ebenso nennen wie gewonnene.

Ab den Betreiberentscheidungen vom 23.12. (docs/masterauftraege/08-BETREIBERENTSCHEIDUNGEN-2312.md) zusätzlich: Anzahl Tests mit
wissenschaftlicher Normierung, empirischem Vergleich, Orientierungsvergleich, persönlicher Entwicklung, Zielerreichung und ohne sinnvolle
Auswertung; Ergebnis des externen Formelvergleichs mit neuen und übereinstimmenden Befunden; tatsächlich integrierte Korrekturen; Status der
Zahlungs- und Kontofunktionen; Fortschritt der Bewertungsarchitektur. Ein Test kann mehrere Auswertungsarten haben, die Zahlen nicht addieren.

**Designabschnitt** (verbindlich seit 24.12., Abschnitt «Bericht» in [../design/AUFTRAG-17B.md](../design/AUFTRAG-17B.md)), in jedem Bericht
um 07:00, 13:00 und 19:00 Uhr: Ansichten gesamt · nach Originalvorlage umgesetzt · unabhängig geprüft · zurückgewiesen · integriert ·
abgenommen · Bewertung der acht Referenzansichten · offene Bildmotive · offene Abweichungen · aktive interne Aufträge · Durchsatz ·
voraussichtliche Fertigstellung. Der Verbrauch steht nur im Chat, nicht in der Datei. Vergleichstafeln als Dateien an den Betreiber, dazu
ein mobil nutzbares HTML und ein PDF, je unter 10 MB.

**Kontingent** (seit den Betreiberentscheidungen vom 25.12., nur im Chat und in der PushNotification, nicht in der Datei):
verbleibendes Wochenkontingent in Prozent (nicht ablesbar, dann «unbekannt») · Verbrauch seit dem letzten Bericht ·
zulässiger und tatsächlicher Verbrauch je Stunde · voraussichtlicher Erschöpfungszeitpunkt · belegte Einsparung ·
aktive Agenten je Modell · Fortschritt und neue Fertigstellungsprognose.

**Ergänzungspaket Produktverbesserung** (seit 26.12., Stand je Fall in [PRODUKTPAKET.md](PRODUKTPAKET.md)), in jedem Regelbericht:
Arbeitspakete abgeschlossen x/13 · Abnahmeszenarien bestanden x/39 (gegen die App, nicht gegen die Referenztests) · vorhanden /
verbessert / neu · Eingaben je Trainingssatz · Zeit bis zum ersten bestätigten Satz · Wiederaufnahme abgebrochener Trainings ·
Datenverluste und Abgleichfehler · Ergebnisse der unabhängigen Nutzerprüfung · Integrations- und Auslieferungsstand · Restaufwand
und Prognose. Nicht Gemessenes heisst «nicht gemessen».

**Werkzeuge und Ressourcen** (seit 26.12.), in jedem Regelbericht kompakt: tatsächlich eingesetzte neue Werkzeuge und belegter Nutzen ·
Tokenersparnis nur, soweit gemessen (Zahlen nur im Chat) · Entwicklungstempo · Prozessor, Arbeitsspeicher, Auslagerung · aktive Sitzungen und
Arbeiter · behobene Fehler · fertige Funktionen · Folgen für die Prognose. Automatische Personaprüfungen und Prüfungen durch Menschen getrennt
ausweisen. Ein neues Werkzeug wird nur bei Bedarf isoliert installiert, nach Prüfung von Lizenz, Abhängigkeiten und Datenabfluss.
