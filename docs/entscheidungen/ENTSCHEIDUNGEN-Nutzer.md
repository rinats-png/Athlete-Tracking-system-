> Übernommen aus dem lokalen Arbeitsstand (22.12.2026) für die Cloud-Übergabe. Inhalt unverändert bis auf Bereinigung: Pfade, Drive-Link, Hardwarename und konkrete Modellbezeichnungen sind durch neutrale Platzhalter ersetzt (Stufe A = anspruchsvoll, B = Standard, C = leicht).

# Entscheidungen des Nutzers (22.12., nach dem 07:00-Bericht)
1. Marke 17B: Originaldateien aus Commit c99a8fb (Branch kydon-website-light), landing/public/brand/17b/ (Kopie privat/marke17b/) samt Markenregeln; keine Nachzeichnung; Website-Branch NICHT mergen.
2. Tactical: organisationsspezifisch (Polizei, Bundespolizei, Bundeswehr, Feuerwehr, Rettungsdienst, weitere), nur öffentlich dokumentiert. Strikt trennen: Bevölkerungsnorm / Sportreferenz / Mindestanforderung / persönliche Entwicklung. Je Eintrag Quelle, Version, Gültigkeit, Alter, Geschlecht, Protokoll. International erweiterbar. (Ersetzt den Ausschluss in docs/offen.md.)
3. Rolle «beides»: serverseitig speichern (Migration + RLS in derselben Migration, nur lokal/ungeprüft gegen Produktion), ein Konto, getrennte Bereiche, Wechsel jederzeit, Eigenprofil nie als Athlet, keine automatische Freigabe. Text: «Ich möchte KYDON für meine eigenen Leistungstests und zur Betreuung meiner Athleten nutzen. Beide Bereiche bleiben getrennt. Ich entscheide selbst, welche Daten ich mit anderen teile.» Datenschutzhinweise/Einwilligungen gesondert.
4. Agostinho/Kaminsky: versandfertig (Entwürfe in privat/anfragen/, offene Platzhalter), Alternativen recherchieren. KEIN Versand ohne Freigabe.
5. HÖCHSTE PRIORITÄT: Datenverlust beim Abgleich reproduzieren und beheben; Alter zum Messzeitpunkt in allen Auswertungen; alle Protokollfehler prüfen. Keine fachliche Abnahme betroffener Funktionen vor Nachweis.
6. Wissenschaft ab 13:01: mindestens 50 % der Agentenkapazität (bei genug unabhängigen Aufgaben). Matrix je Test (160): Kennung, Protokoll, Verfahren/Einheit, Population, Alter, Geschlecht, Sport/Disziplin, Niveau, n, Werte, Perzentile (nur ableitbare), Quelle/DOI, Nutzungsstatus, Evidenz, Implementierung, Gegenprüfung, Nutzbarkeit, Lücken. Differenz 17 vs. 2 erklären. Eigene Recherchen zuerst. Persönlicher Vergleich für alle vollständig.
7. Berichte: vier Prognosen (technische Fertigstellung, wissenschaftliche Aufarbeitung, vollständige technische Abnahme, Marktreife Kernfunktionen) und Zahl Tests vollständig / teilweise / nur persönlich.

## 22.12. vormittags – Synchronisation und Wiederherstellung (Nutzer, verbindlich; ersetzt die Festlegungen aus umbau/sp-p0sync)

1. Nur anderswo geändert: bestätigt – automatisch synchronisieren, sofern seit dem letzten gemeinsamen Stand keine konkurrierende lokale Änderung vorliegt. Serverseitige Revisionen/Versionsstände verwenden; nicht ausschließlich auf Gerätezeitstempel verlassen.
2. Konflikte (anpassen): Unabhängige Messungen, Trainingseinheiten, Notizen und sonstige eigenständige Einträge automatisch verlustfrei zusammenführen. Konkurrierende Änderungen desselben Datensatzes: beide Versionen erhalten, verständlich gegenüberstellen; Optionen «Meine Version verwenden», «Andere Version verwenden», «Beide behalten» (sofern fachlich sinnvoll). Keine stillen Überschreibungen. Zwei laufende Trainingspläne NIE automatisch als abgeschlossen markieren: beide erhalten, bei Bedarf wählen lassen, welcher aktiv bleibt; den anderen pausieren, sofern das Datenmodell es unterstützt.
3. Wiederherstellung: vorher verständliche Vorschau (neu, geändert, unverändert, zwischenzeitlich gelöscht, mögliche Konflikte). Gelöschte Einträge nur nach ausdrücklicher Auswahl wiederherstellen. Keine unbeabsichtigte Wiederherstellung bewusst gelöschter Daten auf anderen Geräten/Server. Vor jeder Wiederherstellung automatisch lokale Sicherung des aktuellen Zustands. Möglichst rückgängig machbar.
4. Zusätzlich: Löschmarkierungen samt Synchronisation; Dublettenschutz; idempotente Wiederholungen; unterbrechungssichere Synchronisation; Offline-Warteschlange; verständliche Sync-Anzeige; eindeutige Benutzer-/Besitzerzuordnung; korrekter Umgang mit Trainer- und Athletendaten; Schutz historischer Leistungsbewertungen.
5. Verbindliche Realprüfung: Mock-Tests reichen für die Abnahme nicht. Vorbereiteten isolierten Rootless-Docker-Daemon nutzen, lokalen echten Supabase-Teststack einrichten (sofern technisch verfügbar), keine Verbindung zur Produktionsdatenbank. Mehrere unabhängige Browserkontexte, synthetische Konten: gleichzeitige Änderungen auf zwei Geräten; mehrtägiger Offlinebetrieb (simuliert); Verbindungsabbrüche beim Schreiben; konkurrierende Änderungen desselben Messwerts; Löschung auf einem Gerät während das andere offline ist; Restore alter Sicherungen; zwei aktive Trainingspläne; mehrfache Wiederholungen; unterschiedliche Gerätezeiten; Benutzerwechsel; fehlende Berechtigungen; Trennung der Konten; RLS. Nach jedem Szenario die tatsächlich gespeicherten Daten aller Geräte und der Datenbank prüfen. Keine Abnahme der Synchronisation, solange nur Mock-Tests vorliegen.
Übrige Entwicklung und Recherche parallel uneingeschränkt weiter.

## Nachsteuerung 22.12.2026, 16:00

Wortlaut: `docs/masterauftraege/04-NACHSTEUERUNG-1600.md`. Kurzfassung:

- **Judo (SJFT):** Junioren bis einschliesslich 21, Senioren über 21 Jahren, nach DOI 10.3390/sports7080194; Wettkampfklassen davon unabhängig.
- **Messvarianten:** untersuchte Varianten anbieten (Griffkraft sitzend/stehend, Squat Jump 2/3 s, Schlagkraft nach Schlagart/Seite/Gerät, Sprungverfahren, Klimmzug-Griffe); bevorzugt die mit belastbarer Referenz; nichts vermischen; alte Messwerte behalten ihr Protokoll.
- **MediaPipe-Hinweis** freigegeben. **Formvorhersage:** breites Band bleibt, Unsicherheit verständlich zeigen.
- **Rolle «Beides»:** eigenes Profil vollständig vom Teambestand getrennt. Der bezahlte Trainertarif enthält die persönlichen Athleten-Pro-Funktionen; kein zweites Abonnement, kein Athletenplatz.
- **Wissenschaft:** zweite Recherchewelle (Gruppen A–D); rund 37 Tests sind keine Obergrenze. Eigene Referenzdatenbank nur als Konzept, keine Erhebung ohne gesonderte Freigabe.
- **Betrieb:** Rechenlast auf getrennte Cloud-Sitzungen verteilen; stabile Pakete unabhängig abnehmen; Design jetzt vollständig umsetzen (17B und Produktvorschauen verbindlich).

## Nach dem 19:00-Bericht, 22.12.2026

Vergleichsgruppen, Schwimmen/HYROX, Löschung des Arbeitszweigs, Athleteneinladungen, Qualitätssicherung: verbindlicher Wortlaut in [06-BETREIBERENTSCHEIDUNGEN-1900.md](../masterauftraege/06-BETREIBERENTSCHEIDUNGEN-1900.md).
