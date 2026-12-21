# KYDON Marktanalyse M1

Eigenständiges Forschungsprojekt. Verändert keinen Produktcode (`src/`), keine Konfiguration,
keine Datenbank und keine Entwicklungszweige. Trifft keine Betreiberentscheidungen.

## Regeln (verbindlich für alle Pakete)
- Keine erfundenen Kennzahlen, Zitate, Kundenstimmen, Marktgrößen oder Umsätze.
- Fehlende Daten ausdrücklich als `U` (unbekannt) oder `nicht belegt` kennzeichnen.
  Fehlende Informationen zu Funktionen gelten niemals als fehlende Funktion.
- Kostenpflichtige Dienste nicht buchen. Keine Konten anlegen. Keine Zugangsbeschränkungen umgehen.
- Keine eigenständige Kontaktaufnahme mit Unternehmen oder Nutzern.
- Keine privaten Nutzerinformationen sammeln. Nutzernamen weglassen.
- Keine vollständigen fremden Rezensionstexte im Repository. Kurze Zitate nur, wo nötig, und als Zitat markiert.
- Massenabruf (Scraping) nur über öffentlich zulässige Wege und mit Rücksicht auf Nutzungsbedingungen.
- Jede zentrale Aussage mit Quelle, URL, Veröffentlichungs- und Abrufdatum, geografischer Gültigkeit,
  Methodik, Einschränkungen und Vertrauensstufe.
- Beobachtete Tatsachen, Herstellerangaben, Marktschätzungen, eigene Hochrechnungen und Hypothesen
  getrennt ausweisen.

## Vertrauensstufen
- **A** Offizielle Primärquelle oder belastbare wissenschaftliche Untersuchung.
- **B** Nachvollziehbare unabhängige Marktdaten.
- **C** Plausible Sekundärquelle.
- **D** Herstellerbehauptung oder Einzelmeinung.
- **E** Eigene Annahme oder Hochrechnung.

## Quellenregister
Jedes Paket führt seine Quellen in `quellen/<paket>.csv` mit den Spalten:
`id;titel;url;veroeffentlicht;abgerufen;geo;methodik;einschraenkung;stufe;verwendet_in`

## Pakete und Ergebnisse
Je Paket eine Datei in `paket/<paket>.md`. Die Endberichte `01` bis `22` entstehen daraus.
Status: `STATUS.md`.
