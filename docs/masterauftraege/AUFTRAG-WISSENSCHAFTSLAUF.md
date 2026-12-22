> Übernommen aus dem lokalen Arbeitsstand (22.12.2026) für die Cloud-Übergabe. Inhalt unverändert bis auf Bereinigung: Pfade, Drive-Link, Hardwarename und konkrete Modellbezeichnungen sind durch neutrale Platzhalter ersetzt (Stufe A = anspruchsvoll, B = Standard, C = leicht).

# Auftrag 22.12.: dauerhafte wissenschaftliche Aktualisierung (Wortlaut)

document:
KYDON – DAUERHAFTE WISSENSCHAFTLICHE AKTUALISIERUNG

Erweitere den bestehenden Masterauftrag um eine dauerhaft
wiederkehrende wissenschaftliche Recherche-, Prüf- und
Aktualisierungsautomatisierung.

Diese soll ein fester Bestandteil der KYDON-Infrastruktur
werden und über den aktuellen Entwicklungssprint hinaus
bestehen bleiben.

============================================================
1. AUTOMATISIERUNG
============================================================

Richte einen dauerhaft wiederkehrenden Recherchelauf ein.

Zeitpunkt:
Jeden ersten Sonntag im Monat um 02:00 Uhr.
Zeitzone Europe/Berlin einschließlich Sommerzeit.

Erster regulärer Lauf:
03.01.2027 um 02:00 Uhr.

Nutze eine persistente und neustartfeste Automatisierung.

Der Ablauf muss unabhängig von einer dauerhaft geöffneten
Agenten-Unterhaltung funktionieren.

Verwende geeignete verfügbare Zeitplaner, beispielsweise
systemd-Timer mit persistentem Nachholen und einen
versionierten, lokal ausführbaren Rechercheprozess.

Ist der Rechner ausgeschaltet, wird ein verpasster Lauf
beim nächsten verfügbaren Start nachgeholt.

Verhindere parallele Doppelausführungen.

Unterbrochene Rechercheläufe müssen vom letzten
gesicherten Zwischenstand fortgesetzt werden können.

Dokumentiere technische Voraussetzungen und verbleibende
Abhängigkeiten von Anmeldung beim KI-Dienst und Kontingent.

============================================================
2. MONATLICHER RECHERCHEUMFANG
============================================================

Überprüfe bei jedem Lauf sämtliche vorhandenen
Leistungstests, Testprotokolle, Sportarten und
Referenzdatensätze.

Recherchiere insbesondere:

- neue wissenschaftliche Veröffentlichungen
- neue Normwerte und Referenzbereiche
- neue Alters- und Geschlechtsgruppen
- neue sportartspezifische Referenzwerte
- positionsspezifische Leistungsdaten
- neue Erkenntnisse zu Kindern und Jugendlichen
- neue Erkenntnisse zu älteren Sportlern
- neue Erkenntnisse zu Leistungs- und Profisportlern
- neue internationale Vergleichsdaten
- aktualisierte Testprotokolle
- neue Messverfahren
- Reliabilität und Validität
- Messunsicherheit
- wissenschaftlich belegte Veränderungsschwellen
- neue Erkenntnisse zur Trainingsableitung
- neue und aktualisierte Tactical-Anforderungen
- Änderungen bei Nutzungsrechten
- Korrekturen und zurückgezogene Publikationen

Suche zusätzlich nach geeigneten neuen Leistungstests,
die das KYDON-Angebot sinnvoll erweitern könnten.

============================================================
3. INKREMENTELLE RECHERCHE
============================================================

Nutze die bestehende wissenschaftliche Datenbank und
die bereits eingerichteten Recherchewerkzeuge.

Insbesondere:

- BioMCP
- PyAlex
- Biopython und Bio.Entrez
- Europe PMC
- Crossref und Habanero
- PubMed und PubMed Central
- OpenAlex
- ASReview
- BibDedupe
- Docling
- GROBID
- pdfplumber
- Zotero und Pyzotero
- Pydantic und AJV
- geeignete statistische Werkzeuge

Recherchiere seit dem letzten erfolgreichen Lauf mit
mindestens 90 Tagen zeitlicher Überlappung, sofern die
jeweilige Datenbank geeignete Filter unterstützt.

Berücksichtige verspätet indexierte und nachträglich
korrigierte Veröffentlichungen.

Vermeide unnötige vollständige Wiederholungen durch
Caching, DOI-Abgleich und Deduplizierung.

Dokumentiere fehlgeschlagene Datenbankabfragen und
wiederhole sie mit angemessenem zeitlichem Abstand.

============================================================
4. VIERTELJÄHRLICHE VOLLPRÜFUNG
============================================================

Führe zusätzlich im Januar, April, Juli und Oktober
eine umfassende Literaturrecherche durch.

Dabei:

- sämtliche bisherigen Suchstrategien überprüfen
- ältere bislang übersehene Studien berücksichtigen
- Literaturverzeichnisse erneut auswerten
- neue Zitationen bestehender Schlüsselstudien prüfen
- wissenschaftliche Forschungslücken neu bewerten
- sämtliche aktiven Referenzquellen auf Korrekturen
  und Retraktionen kontrollieren
- Eignung der bisherigen Bewertungsmethoden überprüfen
- Aktualität der Recherchewerkzeuge prüfen

============================================================
5. WISSENSCHAFTLICHE QUALITÄTSSICHERUNG
============================================================

Für jede neue wissenschaftliche Erkenntnis gelten
dieselben Qualitätsanforderungen wie im Masterauftrag.

Jede neue Referenz benötigt:

- eindeutig identifizierbare Originalquelle
- bestätigte bibliografische Angaben
- genaue Fundstelle
- geeignete Zielpopulation
- passendes Mess- und Testprotokoll
- nachvollziehbare statistische Grundlage
- geprüfte Einheiten
- unabhängige Zweitextraktion der relevanten Zahlen
- geklärten Nutzungsstatus
- automatisierte Plausibilitätsprüfung
- dokumentierte Versionshistorie

Neue Studien dürfen bestehende Referenzwerte nicht
allein aufgrund ihres neueren Erscheinungsdatums ersetzen.

Bewerte methodische Qualität, Repräsentativität,
Stichprobengröße, Protokollübereinstimmung und
Anwendbarkeit.

Bei widersprüchlichen Studien eine nachvollziehbare
Gegenüberstellung erstellen.

Keine frei erfundenen Referenzwerte.
Keine unbelegten Perzentile.
Keine unzulässigen Extrapolationen.

============================================================
6. AUTOMATISCHE INTEGRATION IN KYDON
============================================================

Ordne jede neue Erkenntnis einer Kategorie zu.

KATEGORIE A – AUTOMATISCH INTEGRIERBAR

- bestätigte bibliografische Ergänzungen
- korrigierte Quellenverweise
- zusätzliche wissenschaftliche Quellen
- vollständig geprüfte neue Referenzgruppen innerhalb
  bereits freigegebener Bewertungsmethoden
- fehlerfreie Ergänzungen bestehender Datensätze

Automatisch in eine neue versionierte
Integrationsfassung übernehmen und vollständig testen.

KATEGORIE B – FACHLICHE ENTSCHEIDUNG ERFORDERLICH

- Austausch bisheriger Normwerte
- neue Berechnungsformeln
- geänderte Bewertungsgrenzen
- neue Leistungstests
- veränderte Testprotokolle
- wesentliche Änderungen der Trainingsableitung
- widersprüchliche wissenschaftliche Erkenntnisse

Vollständig zur Entscheidung vorbereiten, einschließlich
Begründung, Quellen, Auswirkungen und Empfehlung.

KATEGORIE C – KRITISCHE ERKENNTNIS

- zurückgezogene Studien
- nachgewiesene fehlerhafte Referenzwerte
- erhebliche methodische Fehler
- sicherheitsrelevante Erkenntnisse

Unverzüglich melden, betroffene Referenzen in der
Integrationsfassung sperren und eine geprüfte
Korrektur vorbereiten.

KATEGORIE D – FORSCHUNGSKANDIDAT

- interessante neue Erkenntnisse
- unzureichende Datenlage
- fehlende Volltexte
- ungeklärte Nutzungsrechte

Archivieren und bei kommenden Läufen erneut prüfen.

Bestehende Freigaberegeln für Git-Push, Veröffentlichung
und produktive Deployments bleiben bestehen.

============================================================
7. VERSIONIERUNG UND HISTORISCHE ERGEBNISSE
============================================================

Jede Änderung der wissenschaftlichen Datengrundlage
erhält eine eindeutige Version.

Beispiel:

KYDON-REFERENCES-2027.01
KYDON-REFERENCES-2027.02
KYDON-REFERENCES-2027.03

Speichere:

- vorherige Version
- neue Version
- Änderungsgrund
- Quellen
- betroffene Tests
- betroffene Referenzgruppen
- Prüfergebnisse
- mögliche Auswirkungen
- Rücknahmemöglichkeit

Historische Leistungsbewertungen bleiben reproduzierbar.

Eine Aktualisierung der Referenzwerte darf niemals
unbemerkt frühere Ergebnisse verändern.

Ermögliche perspektivisch eine transparente zusätzliche
Neubewertung nach aktuellen Referenzwerten.

Die ursprüngliche Bewertung bleibt erhalten.

============================================================
8. AUTOMATISIERTE REGRESSIONSPRÜFUNG
============================================================

Vor jeder Übernahme wissenschaftlicher Änderungen:

- vollständige Schemavalidierung
- Prüfung aller betroffenen Berechnungsformeln
- Altersgrenzen und Gruppenübergänge
- Einheiten und Umrechnungen
- Perzentile und Bewertungsrichtung
- Vergleich mit der bisherigen Referenzversion
- Prüfung historischer Ergebnisse
- Überprüfung von Diagrammen und Ergebnistexten
- Coach- und Athletenansichten
- automatisierte Regressionstests

Erzeuge eine Auswirkungsanalyse mit synthetischen
Testpersonen verschiedener Altersgruppen, Geschlechter,
Sportarten und Leistungsniveaus.

Dokumentiere insbesondere, wie viele Bewertungen sich
durch die Aktualisierung verändern würden und warum.

Keine echten personenbezogenen Nutzerdaten für
externe wissenschaftliche Recherchen verwenden.

============================================================
9. MONATLICHER WISSENSCHAFTSBERICHT
============================================================

Erstelle nach jedem abgeschlossenen Recherchelauf
einen verständlichen Bericht auf Deutsch.

Titel:

KYDON – Wissenschaftliches Monatsupdate
Monat / Jahr

Der Bericht enthält:

1. Anzahl gefundener Publikationen
2. Anzahl neu identifizierter Studien
3. Anzahl vollständig geprüfter Studien
4. Anzahl verworfener Studien mit Gründen
5. Neue wissenschaftliche Erkenntnisse
6. Neue Referenzwerte und Vergleichsgruppen
7. Aktualisierte Referenzwerte
8. Neue oder geänderte Testprotokolle
9. Identifizierte fehlerhafte oder zurückgezogene Quellen
10. Automatisch integrierte Änderungen
11. Vorbereitete Änderungen zur Freigabe
12. Auswirkungen auf bestehende Bewertungen
13. Neue interessante Leistungstests
14. Verbleibende wissenschaftliche Forschungslücken
15. Konkrete Handlungsempfehlungen

Zusätzlich eine Vergleichstabelle:

- Gesamtzahl der Tests
- Tests mit wissenschaftlichen Fremdvergleichen
- altersabhängige Referenzen
- geschlechtsspezifische Referenzen
- sportartspezifische Referenzen
- leistungsniveauspezifische Referenzen
- positionsspezifische Referenzen
- echte Perzentilvergleiche
- wissenschaftliche Quellen
- nutzbare Referenzdatensätze

Jeweils mit:

- Vormonat
- aktueller Stand
- absolute Veränderung
- prozentuale Veränderung

Auch bei fehlenden neuen Erkenntnissen einen
Statusbericht erstellen.

Bericht als Markdown und HTML speichern.

Nach Abschluss Benachrichtigung über den bereits
eingerichteten Push-Kanal an mein Smartphone senden.

Bei kritischen wissenschaftlichen Erkenntnissen
sofortige Benachrichtigung unabhängig vom Monatsbericht.

============================================================
10. DAUERHAFTE BETRIEBSFÄHIGKEIT
============================================================

Die wissenschaftliche Aktualisierung muss langfristig
wartbar und auf einen späteren Server übertragbar sein.

Erstelle:

- versioniertes Rechercheprogramm
- Zeitplankonfiguration
- zentrale Konfiguration der Datenquellen
- Literaturdatenbank
- Änderungsprotokoll
- Wiederanlaufmechanismus
- Fehlerprotokoll
- Installationsanleitung
- Anleitung zur Servermigration
- manuell auslösbaren vollständigen Recherchelauf
- manuell auslösbaren inkrementellen Recherchelauf
- Statusabfrage des letzten und nächsten Laufs

Trenne deterministische Recherche und Datenvalidierung
von KI-gestützten Prüfschritten.

Wenn der KI-Dienst vorübergehend nicht verfügbar ist,
sollen die unabhängig ausführbaren Arbeitsschritte
weiterlaufen und die verbleibenden Aufgaben für den
nächsten verfügbaren Zeitpunkt gespeichert werden.

Keine zusätzlichen kostenpflichtigen Dienste ohne
meine ausdrückliche Zustimmung.

============================================================
11. EINRICHTUNG UND ABNAHME
============================================================

Integriere diesen Auftrag in den bestehenden
KYDON-Masterauftrag und Sprintplan.

Richte die Automatisierung vollständig ein.

Teste sie zunächst mit einem kontrollierten Probelauf
für folgende Bereiche:

- Griffkraft
- Cooper-Test
- Countermovement Jump
- VO2max
- judospezifische Leistungsdiagnostik

Prüfe dabei auch:

- wiederholte Ausführung ohne Dubletten
- Verhalten bei fehlender Internetverbindung
- Unterbrechung und Wiederanlauf
- Erkennung geänderter Publikationen
- Zurückweisung fehlerhafter Referenzdaten
- korrekte Berichtserstellung
- Benachrichtigung
- nächster Ausführungstermin

Melde mir anschließend:

1. Welche Automatisierung tatsächlich eingerichtet ist.
2. Wann der erste reguläre Lauf stattfindet.
3. Welche Datenbanken angebunden sind.
4. Welche Repositories eingesetzt werden.
5. Was vollständig autonom funktioniert.
6. Welche Abhängigkeiten weiterhin bestehen.
7. Ergebnis des Probelaufs.
8. Voraussichtliche monatliche Ressourcen und Kosten.

Eine eingerichtete Zeitplanung allein gilt nicht als
erfolgreicher Funktionstest.

Danach den bestehenden KYDON-Gesamtauftrag autonom
und ohne Unterbrechung fortsetzen.
