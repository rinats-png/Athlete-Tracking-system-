# ENTSCHEIDUNGEN (Übergabe)

Verbindlich sind die Entscheidungen des Nutzers. Wortlaut: [docs/entscheidungen/ENTSCHEIDUNGEN-Nutzer.md](docs/entscheidungen/ENTSCHEIDUNGEN-Nutzer.md);
Aufträge: [docs/masterauftraege/](docs/masterauftraege/). Diese Datei ist ein Register mit Zustand je Entscheidung. «Umgesetzt» heißt
integriert, **nicht abgenommen**, sofern nicht ausdrücklich «abgenommen» steht (bisher: nichts).

## A. Entscheidungen des Nutzers

| Nr. | Entscheidung | Zustand |
|---|---|---|
| N1 | Marke 17B: unveränderte Originaldateien (Zweig `kydon-website-light`, Commit `c99a8fb`, `landing/public/brand/17b/`), keine Nachzeichnung, Website-Zweig nicht mergen | Originale in `src/assets/brand/` übernommen; Gestaltung in Arbeit |
| N2 | Tactical organisationsspezifisch (Polizei, Bundespolizei, Bundeswehr, Feuerwehr, Rettungsdienst, weitere), nur öffentlich dokumentiert; strikt trennen: Bevölkerungsnorm / Sportreferenz / Mindestanforderung / persönliche Entwicklung; je Eintrag Quelle, Version, Gültigkeit, Alter, Geschlecht, Protokoll; international erweiterbar. Ersetzt den früheren Ausschluss in `docs/offen.md` | offen (Recherche und Dokumentation `docs/offen.md` nachführen) |
| N3 | Rolle «beides»: serverseitig speichern (Migration mit RLS in derselben Migration, nur lokal und ungeprüft gegen Produktion), ein Konto, getrennte Bereiche, Wechsel jederzeit, Eigenprofil nie als Athlet, keine automatische Freigabe. Einwilligungstext wörtlich in der Entscheidungsdatei; Datenschutzhinweise gesondert | teilweise (liegt nur lokal; Migration und Rechtsprüfung offen) |
| N4 | Anfragen an Agostinho/Kaminsky versandfertig (Englisch), Alternativen recherchieren; **kein Versand ohne Freigabe** | Entwürfe lokal (nicht übertragen); nicht versendet |
| N5 | HÖCHSTE PRIORITÄT: Datenverlust beim Abgleich reproduzieren und beheben; Alter zum Messzeitpunkt in allen Auswertungen; alle Protokollfehler prüfen; keine fachliche Abnahme betroffener Funktionen vor Nachweis | in Arbeit, **nicht abgenommen** |
| N6 | Wissenschaft ab 13:01 mit mindestens 50 % der Agentenkapazität; Matrix je Test (160) mit festgelegten Spalten; Differenz 17 gegen 2 erklären; eigene Recherchen zuerst; persönlicher Vergleich für alle vollständig | teilweise (Differenz erklärt in [WISSENSCHAFT.md](WISSENSCHAFT.md); Matrix nur heuristisch) |
| N7 | Berichte mit vier Prognosen (technische Fertigstellung, wissenschaftliche Aufarbeitung, vollständige technische Abnahme, Marktreife Kernfunktionen) und Zahl der Tests vollständig / teilweise / nur persönlich | laufende Pflicht |
| N8 | Synchronisation und Wiederherstellung (22.12. vormittags, ersetzt frühere Festlegungen): nur anderswo Geändertes automatisch übernehmen, wenn keine lokale Konkurrenzänderung, mit Server-Revisionen statt nur Gerätezeit; unabhängige Einträge verlustfrei zusammenführen; konkurrierende Änderungen desselben Datensatzes beide erhalten und gegenüberstellen («Meine Version» / «Andere Version» / «Beide behalten»); zwei laufende Trainingspläne nie automatisch abschließen; Wiederherstellung mit Vorschau, nur ausdrücklich gewählte Wiederherstellung gelöschter Einträge, automatische lokale Sicherung vorher, möglichst rückgängig; Löschmarkierungen, Dublettenschutz, Idempotenz, Unterbrechungssicherheit, Offline-Warteschlange, Sync-Anzeige, Besitzerzuordnung, Schutz historischer Bewertungen | Umbau in Arbeit; **nicht abgenommen** |
| N9 | Verbindliche Realprüfung der Synchronisation: echter lokaler Supabase-Teststack (rootless Container-Daemon), keine Produktionsverbindung, mehrere unabhängige Browserkontexte, synthetische Konten, Szenarien siehe [docs/audit/supabase-lokal.md](docs/audit/supabase-lokal.md); danach tatsächlich gespeicherte Daten aller Geräte und der Datenbank prüfen; **Mock-Tests genügen nicht** | Stack lief lokal: 6 von 16 Szenarien grün, RLS 59/60; in der Cloud ggf. blockiert |
| N10 | Bestehende Freigaben: vollständige Cloud-Verlagerung und Maximum-Sprint bleiben; **kein Deployment, keine Veröffentlichung**, kein Merge in `main` | gültig |
| N11 | Ausschlüsse bleiben: Zugangsdaten, private Schlüssel, personenbezogene Daten, ungeklärte Nutzungsrechte, geschützte Forschungsunterlagen und Volltexte | gültig ([docs/AUSSCHLUSS.md](docs/AUSSCHLUSS.md)) |
| N12 | Der Dauerauftrag «wissenschaftliche Aktualisierung» (monatlich, erster Sonntag 02:00 Europe/Berlin, erster regulärer Lauf 03.01.2027) ist Teil des Masterauftrags; keine kostenpflichtigen Zusatzdienste ohne Zustimmung | lokal eingerichtet und getestet; in der Cloud neu einzurichten ([WISSENSCHAFT.md](WISSENSCHAFT.md)) |

## B. Entscheidungen der Leitung (im Rahmen der Aufträge, nachprüfbar)

| Nr. | Entscheidung | Grund |
|---|---|---|
| L1 | Abgelehnte Zweitlesungs-Einträge entfernen/deaktivieren; Quellen unter CC BY-NC oder ohne Lizenz nur als Fundstelle und Eigenvergleich | konservativ nach Auftrag E |
| L2 | SWFT: Fremdvergleich **sperren** | Quellprotokoll (20 s Pause, Puppe) weicht von der App (30 s Pause, Partner) ab |
| L3 | FRIEND-I: nur Fundstelle; 70-79 nicht auf 120 ausdehnen; keine interpolierten Werte als publiziert | Auftrag E, Lizenz ungeklärt |
| L4 | Griffkraft (Tomkinson): nur Orientierung mit sichtbarem Protokollhinweis, keine Stufe, kein Urteil | Quelle sitzend, App stehend |
| L5 | Dodds bleibt als Quelle; restliche Zeilen skriptgestützt gegenprüfen | nur 11 von 36 Zeilen einzeln zweitgelesen |
| L6 | Unabhängige Abnahme: Ersteller beurteilt die eigene kritische Änderung nicht abschließend | Auftrag B |
| L7 | Schemaänderungen als EINE Versionskette bei einem Eigentümer; nicht mergen: `zz-engines.config.ts`, `zzpflege_tmp.spec.ts` | Schemakonflikt zwischen Zweigen |
| L8 | `scripts/pruefbau.sh` nicht verwenden (produktive Adresse); Prüfbau mit Platzhalter-Backend | Produktionsschutz |

## C. Offene Entscheidungen (Nutzer)

1. Nutzungsanfragen an Agostinho (2018, Special Judo Fitness Test, CC BY-NC) und Kaminsky (2015, VO2max): senden oder nicht?
2. `bundeswehr.de`: Abrufsperre (Impressum untersagt automatisches Auslesen); wie weiter?
3. `planFit` für Kampfsport: Vorlagenauswahl; `gi_grip_hang` gleich `judogi_chin_up_hold`?
4. Rechtliche Prüfung des Einwilligungstextes bei Rolle «beides».
5. Kosten und Kontingent für Cloud-Zeitpläne (Monatslauf, Statusberichte).
6. Integration der drei noch nicht gemergten Arbeitszweige `umbau/sp-maengel`, `umbau/sp-a11y`, `umbau/sp-p0sync` (siehe [MASTERSTATUS.md](MASTERSTATUS.md)); Verbleib der nur lokal gesicherten, nicht committeten Änderungen.
