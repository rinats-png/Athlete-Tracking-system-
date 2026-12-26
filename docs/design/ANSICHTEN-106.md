# Ansichten nach Designreferenz (Auftrag 14)

Stand 26.12.2026. Verzeichnis der 106 Ansichten mit Umsetzungsstand. Referenzbilder und Archiv liegen privat beim Betreiber und gehören nicht ins Repository.

Stufen: **offen** (Grundgestaltung vorhanden, nicht einzeln ausgearbeitet), **in Arbeit**, **zurückgestellt** (Rohbau auf eigenem Zweig, ungeprüft), **gebaut** (in `cloud/design-stand`, vom Erbauer geprüft), **geprüft** (durch Nichterbauer, nur Chromium; Urteil in der letzten Spalte), **integriert** (in `cloud/integration`, seit 26.12. mit Design 17B Gruppen 1–4; Funktionen der Integration behalten, Urteil wie davor angegeben). «Abgenommen» vergibt nur der Betreiber.

Prüfberichte: `PRUEFUNG-DESIGN-1.md` (001, 002, 007, 056) auf `cloud/s-design-pruefung-1`, `PRUEFUNG-DESIGN-2.md` (098, 102, 104) auf `cloud/s-design-pruefung-2`.

| Nr. | Bereich | Ansicht | Route | Referenzbild | Stand | Abweichung, Prüfung, Aufnahme |
|---|---|---|---|---|---|---|
| 001 | Start & profil | Start für Athleten | / | gesehen | integriert, geprüft | nicht bestanden: «Erste Messung» trotz früherer; behoben, Nachprüfung läuft. Motiv statt Foto, Testzeilen höher. Läuft eine Einheit, steht sie als Hauptkarte (Produktpaket) |
| 002 | Diagnostik | Testauswahl | /diagnostik | gesehen | integriert, geprüft | bestanden mit Mängeln; behoben, Nachprüfung läuft. Motive statt Personenfotos |
| 003 | Diagnostik | Krafttests | `/diagnostik/bereich/:area` | vorhanden (after) | integriert, ungeprüft | Nach Entwurf; Fotos Platzhalter; Funktionen der bisherigen Ansicht behalten |
| 004 | Diagnostik | Deine Termine | `/diagnostik/termine` | fehlt | integriert, ungeprüft | Nach Entwurf; der Rohbau auf `cloud/design-diagnostik-2` ist nicht übernommen |
| 005 | Diagnostik | Sportprofil Judo | `/sport/:id` | vorhanden (after) | integriert, ungeprüft | Nach Entwurf; Fotos Platzhalter; Funktionen der bisherigen Ansicht behalten |
| 006 | Diagnostik | Judo Performance Check | `/batterie/:slug` | vorhanden (after) | integriert, ungeprüft | Nach Entwurf; Fotos Platzhalter; Funktionen der bisherigen Ansicht behalten |
| 007 | Diagnostik | Ergebnis der Griffkraftmessung | Ergebnisseite | fehlt | integriert, geprüft | bestanden mit Mängeln; behoben, Nachprüfung läuft. Referenzbild fehlt |
| 008 | Diagnostik | Tests auswählen | `/diagnostik/neu` | vorhanden (after) | integriert, ungeprüft | Nach Entwurf; Fotos Platzhalter; Funktionen der bisherigen Ansicht behalten |
| 009 | Diagnostik | Abgeschlossener Testtag | `/diagnostik/:id` | fehlt | integriert, ungeprüft | Nach Entwurf; der Rohbau auf `cloud/design-diagnostik-2` ist nicht übernommen |
| 010 | Diagnostik | Deine Ergebnisse | `/diagnostik/:id/abschluss` | fehlt | integriert, ungeprüft | Nach Entwurf; der Rohbau auf `cloud/design-diagnostik-2` ist nicht übernommen |
| 011 | Diagnostik | Testkatalog | `/tests` | vorhanden (after) | integriert, ungeprüft | Nach Entwurf; Fotos Platzhalter; Funktionen der bisherigen Ansicht behalten |
| 012 | Diagnostik | Griffkraft messen | `/tests/:slug` | vorhanden (after) | integriert, ungeprüft | Nach Entwurf; Fotos Platzhalter; Funktionen der bisherigen Ansicht behalten |
| 013 | Diagnostik | Cooper-Test vorbereiten | `/tests/:slug/details` | fehlt | integriert, ungeprüft | erste Prüfung läuft. Referenzbild fehlt, aus den anderen Ansichten abgeleitet |
| 014 | Ergebnisse | Testverlauf | `/verlauf` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten; Leistungsentwicklung wie 015 |
| 015 | Ergebnisse | Verlauf im Cooper-Test | `/verlauf/test/:slug` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten; darunter die Leistungsentwicklung mit Zeitraum, Tempo und nächster Messung; Zeitraumwahl der Integration |
| 016 | Ergebnisse | Deine Messwerte | `/verlauf/werte` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten |
| 017 | Ergebnisse | Kalender | `/verlauf/kalender` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten; keine Trainingseinheiten im Kalender (neue Funktion) |
| 018 | Ergebnisse | Erinnerungen | `/verlauf/erinnerungen` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten; bisherige Felder darunter |
| 019 | Ergebnisse | Deine Entwicklung | `/analyse` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten; bisherige Inhalte darunter |
| 020 | Kamera & bewegung | Läufe | `/analyse/laeufe` | fehlt | offen |  |
| 021 | Ergebnisse | Dein Jahr 2026 | `/analyse/jahr` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten; Zahlen und Jahreskarte darunter |
| 022 | Ergebnisse | Mit anderen vergleichen | `/community` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten |
| 023 | Coach & team | Deine Athleten | `/trainer` | fehlt | offen |  |
| 024 | Coach & team | Team | `/trainer/team` | fehlt | offen |  |
| 025 | Ergebnisse | Fragen an KYDON | `/fragen` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten; ohne erfundene Kurzüberschrift in der Antwort |
| 026 | Ergebnisse | Dein Montagsbrief | `/brief` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten |
| 027 | Training | Training planen | `/plan` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; zusätzliche Zeilen (Kalender, Kraft, Kamera, Timer, «Plan wählen») |
| 028 | Training | Dein Weg zum Plan | `/plan/waehlen` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; berechneter Plan als zusätzliche Zeile |
| 029 | Training | Planbibliothek | `/plan/vorlagen` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Prüfstatus auf der Karte, eigene Vorlagen darunter |
| 030 | Training | Grappling: Basis | `/plan/vorlagen/:id` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Planbegründung hinter ⓘ |
| 031 | Training | Woche anpassen | `/plan/vorlagen/:id/anpassen` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Geräte- und Datumsfelder bleiben |
| 032 | Training | Plankalender | `/plan/kalender` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten |
| 033 | Training | Eigener Plan | `/plan/eigen` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Einheiten und Wochentage erst nach dem Anlegen; Taste «Plan anlegen»; Import bleibt |
| 034 | Training | Planprüfung |  | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten |
| 035 | Coach & team | Plan zuweisen | `/plan/zuweisen` | fehlt | offen |  |
| 036 | Training | Langzeitentwicklung | `/plan/entwicklung` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; mit Block bisherige Inhalte |
| 037 | Training | Übungsbibliothek | `/plan/uebungen` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Schnellmuster-Leiste bleibt, Kacheln niedriger, Zeilen tragen Stufe und Belastung |
| 038 | Training | Übungsdetails | `/plan/uebungen/:id` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Bild, Belastungs- und Sicherheitshinweise bleiben offen; weitere Abschnitte darunter |
| 039 | Training | Fertige Pläne | `/plan/programme` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Filterchips statt vier Reiter; Voraussetzungen und Prüfmarke je Zeile |
| 040 | Training | Ganzkörper · Basis | `/plan/programme/:id` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Start direkt auf der Seite, Wochen offen darunter |
| 041 | Training | Neuer Plan |  | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Grund des fehlenden Plans darunter |
| 042 | Training | Trainingsblock | `/plan/block` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten |
| 043 | Training | Heute trainieren | `/plan/heute` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten |
| 044 | Training | Was willst du trainieren? | `/suche` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Zielchips bleiben, darunter |
| 045 | Training | Wie trainierst du heute? | `/plan/start` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; weitere Wege darunter |
| 046 | Training | Freies Training | `/plan/frei` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten |
| 047 | Training | Einheit auswählen | `/plan/frei/katalog` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten |
| 048 | Training | Eigene Einheit | `/plan/frei/neu` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Quellen zum Aufwärmen bleiben |
| 049 | Training | Rundentimer einstellen | `/plan/uhr` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Formatwahl und Stimme bleiben |
| 050 | Training | Lauf aufzeichnen | `/plan/lauf` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Datenschutz- und Tempohinweis bleiben |
| 051 | Kamera & bewegung | Kamera zählt | `/plan/kamera` | fehlt | offen |  |
| 052 | Kamera & bewegung | Hantelweg | `/plan/hantelweg` | fehlt | offen |  |
| 053 | Training | Zusammenfassung | `/plan/fertig` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; mit offener Einheit bisherige Zusammenfassung |
| 054 | Ergebnisse | Deine Woche | `/woche` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten; Umschalter führt weiter «Hinweise» |
| 055 | Tagebuch | Dein Check-in | `/checkin` | fehlt | integriert, ungeprüft | Nach Entwurf; Funktionen behalten; Antippen einer Skala öffnet das Frageblatt (einziger Speicherweg); das Blatt öffnet weiter von selbst |
| 056 | Ergebnisse | Persönliches Leistungsprofil | /performance | gesehen | integriert, geprüft | nicht bestanden: «Erste Messung» trotz früherer; behoben, Nachprüfung läuft. Sonst übereinstimmend |
| 057 | Start & profil | Athletenübersicht | `/uebersicht` | fehlt | offen |  |
| 058 | Start & profil | Mehr | `/mehr` | fehlt | offen |  |
| 059 | Coach & team | Gruppentest | `/trainer/gruppentest` | fehlt | offen |  |
| 060 | Coach & team | Messstation | `/trainer/kiosk` | fehlt | offen |  |
| 061 | Coach & team | Ersten Testtag planen | `/trainer/testtag` | fehlt | offen |  |
| 062 | Coach & team | Testtag im Judoteam | `/trainer/testtag/:id` | fehlt | offen |  |
| 063 | Coach & team | Athletenvergleich |  | fehlt | offen |  |
| 064 | Coach & team | Wochenbericht | `/trainer/wochenbericht` | fehlt | offen |  |
| 065 | Coach & team | Gruppenbericht | `/trainer/gruppenbericht` | fehlt | offen |  |
| 066 | Coach & team | Messabdeckung im Team | `/trainer/heatmap` | fehlt | offen |  |
| 067 | Coach & team | Entwicklung im Team | `/trainer/nachweis` | fehlt | offen |  |
| 068 | Ergebnisse | Bericht erstellen | `/bericht` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten; ohne Zeitraumwahl (neue Funktion) |
| 069 | Tagebuch | HRV messen | `/hrv-messung` | fehlt | integriert, ungeprüft | Nach Entwurf; Funktionen behalten; Schritte ohne Pfeil (keine Ziele); Einwilligung, Gurtliste und Browserangaben darunter |
| 070 | Tagebuch | Beobachtungswerte | `/beobachtung` | fehlt | integriert, ungeprüft | Nach Entwurf; Funktionen behalten; Fotoplatz ohne Bild; Feldnamen wie bisher; Datum, Gerät, Notiz zugeklappt; Hintergrund und Verlauf darunter |
| 071 | Tagebuch | Tagebuch | `/tagebuch` | fehlt | integriert, ungeprüft | Nach Entwurf; Funktionen behalten; ohne Taste «Eintrag ändern» (Eingaben speichern sofort); Vor-/Folgetag neben dem Titel; Skalenenden und Feldgrenzen bleiben |
| 072 | Training | Trainingsverlauf | `/training` | vorhanden (after) | integriert, ungeprüft | Nach Vorlage; Fotos Platzhalter; Funktionen behalten; Auswertungen darunter |
| 073 | Kamera & bewegung | Laufanalyse | `/training/laufanalyse` | fehlt | offen |  |
| 074 | Tagebuch | Cockpit | `/cockpit` | fehlt | integriert, ungeprüft | Nach Entwurf; Funktionen behalten; Kacheln mit bisherigem Wortlaut (Ø 7 Tage / 4 Wochen davor); Signale, Entscheidungen, Schwellen darunter |
| 075 | Tagebuch | Ernährung | `/ernaehrung` | fehlt | integriert, ungeprüft | Nach Entwurf; Funktionen behalten; Mahlzeiten aufklappbar; Vor-/Folgetag neben dem Titel; Bedarf, Referenz und Bereichsumschalter darunter |
| 076 | Tagebuch | Fuel | `/fuel` | fehlt | integriert, ungeprüft | Nach Entwurf; Funktionen behalten; Vorbehalt und Proteinregel mit bisherigem Wortlaut; Belege, Plan und Supplemente darunter |
| 077 | Tagebuch | Gesundheit | `/gesundheit` | fehlt | integriert, ungeprüft | Nach Entwurf; Funktionen behalten; Hinweis mit dem vollen bisherigen Wortlaut; Abschnitte darunter |
| 078 | Tagebuch | Wettkampfwoche | `/peakweek` | fehlt | integriert, ungeprüft | Nach Entwurf; Funktionen behalten; Fotoplatz ohne Bild; Wettkämpfe und Protokoll unter dem Monatsblatt; Weg zur Gesundheit unten |
| 079 | Diagnostik | Deine Judowerte | `/sportmodul` | vorhanden (after) | integriert, ungeprüft | Nach Entwurf; Fotos Platzhalter; Funktionen der bisherigen Ansicht behalten |
| 080 | Konto & recht | Für mich freigegeben | `/freigaben` | fehlt | offen |  |
| 081 | Konto & recht | Geschützter Bereich |  | fehlt | offen |  |
| 082 | Ergebnisse | Leistung auf einer Seite | `/einseiter` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten; Druckblatt darunter |
| 083 | Ergebnisse | Testtag im Überblick | `/bericht/:id` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten; Druckblatt darunter |
| 084 | Ergebnisse | Sportanalyse | `/sportanalyse` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten |
| 085 | Tagebuch | Trainingslast | `/belastung` | fehlt | integriert, ungeprüft | Nach Entwurf; Funktionen behalten; Wertkarte mit Datenlage; 28/90 Tage, Wochen, Kennwerte darunter |
| 086 | Ergebnisse | Deine Hinweise | `/hinweise` | fehlt | integriert, ungeprüft | Nach Entwurf; Motive/Platzhalter statt Fotos; Funktionen behalten |
| 087 | Start & profil | Persönliches Profil | `/profil` | fehlt | offen |  |
| 088 | Coach & team | Team beitreten | `/team/beitreten` | fehlt | offen |  |
| 089 | Konto & recht | Tarife | `/preise` | fehlt | offen |  |
| 090 | Konto & recht | CSV importieren | `/profil/import` | fehlt | offen |  |
| 091 | Konto & recht | Impressum |  | fehlt | offen |  |
| 092 | Konto & recht | Datenschutz |  | fehlt | offen |  |
| 093 | Konto & recht | Nutzungsbedingungen |  | fehlt | offen |  |
| 094 | Konto & recht | Auftragsverarbeitung |  | fehlt | offen |  |
| 095 | Kamera & bewegung | Kalibrieren | `/plan/kamera/kalibrierung` | fehlt | offen |  |
| 096 | Kamera & bewegung | Sprung per Kamera | `/plan/sprung` | fehlt | offen |  |
| 097 | Kamera & bewegung | Geräteprüfung | `/profil/pruefmodus` | fehlt | offen |  |
| 098 | Coach & team | Start für Coaches | / (Trainer) | gesehen | integriert, geprüft | bestanden mit Mängeln; behoben, Nachprüfung läuft. Motiv statt Foto, sonst übereinstimmend |
| 099 | Start & profil | Anmeldung |  | fehlt | offen |  |
| 100 | Start & profil | Registrierung |  | fehlt | offen |  |
| 101 | Start & profil | Ersteinrichtung | `/ (Einrichtung 1/6)` | fehlt | offen |  |
| 102 | Training | Laufender Rundentimer | /plan/uhr | gesehen | integriert, geprüft | bestanden, übereinstimmend. Kopf mit Gesamtzeit und Sperre bleibt |
| 103 | Start & profil | Willkommen | `/ (Willkommen)` | fehlt | offen |  |
| 104 | Training | Satz erfassen |  | gesehen | integriert, geprüft | nicht bestanden: Kopf fehlt bei reinen Ausdauereinheiten; behoben, Nachprüfung läuft. Teilweise übereinstimmend. Ort, Gerätewahl, Auslassen, Doppeltippschutz und Pausenmeldung aus dem Produktpaket behalten |
| 105 | Start & profil | Passwort zurücksetzen | `/ (Passwort-Link)` | fehlt | offen |  |
| 106 | Start & profil | Sportart wählen |  | fehlt | offen |  |
