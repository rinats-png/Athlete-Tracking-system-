# Umsetzung und Abnahme nach Bereich

**Anker sind die sechs App-Ansichten der beiden Originale.** Alle anderen Ansichten übernehmen deren Material, Schrift, Hierarchie und Art der Gruppierung. Die Abbildung legt kein identisches Kachelraster für alle Aufgaben fest. Eine Messwertliste darf gerade und dicht bleiben. Der Blickfang davor gibt dem Bildschirm seine Form.

## Kalibrierung anhand der Originale

Maße näherungsweise aus dem sichtbaren Display in 63461. Prozentangaben beziehen sich auf das Display, soweit keine andere Bezugsgröße genannt ist. Perspektive, Statusleiste und Randradien machen diese Werte zu Vergleichsmaßen. Inhalt, Zoom, Sprache und sichere Ränder haben Vorrang. Die dunklen Zielbilder sind perspektivisch gedreht. Die App selbst bleibt gerade.

| Ansicht | Abgeleitete Geometrie | Unterschied zwischen Hell und Dunkel |
|---|---|---|
| Heute · Fokus | Der Berg reicht bis hinter die Karte. Diese beginnt ungefähr im oberen Drittel, belegt rund 92 % Breite und ein Fünftel der Höhe. Linke Texte und rechte Starttaste stehen auf unterschiedlichen Höhen. | Hell hebt sich rechts eine große lindgrüne Innenwelle an. Dunkel fällt die Oberkante deutlich ab, das grüne Licht bleibt sehr nah am unteren Rand. |
| Heute · Messwerte | Die linke Ringfläche ist etwa so hoch wie der gesamte rechte Stapel aus drei Zeilen. Der Ring misst rund vier Fünftel seiner Fläche in der Breite. Die Woche bildet eine gemeinsame flache Fläche. | Plus hell in Blattgrün, dunkel in warmem Gelb. Ausgewählte Tage und Erledigt-Symbole bleiben mit Text oder Zeichen unterscheidbar. |
| Training · Ring | Optische Mitte des Rings bei etwa 36 % der Displayhöhe. Sichtbarer Durchmesser rund 80 % der Breite. Ringstärke rund 5–6 % des Durchmessers. Zeit deutlich größer als alle Angaben im Ring. | Hell beginnt der Bogen grün, rechts ist er hell und unten salbeifarben. Dunkel startet er gelb und endet links grün. Die Endmarke folgt dem Wert. |
| Training · unterer Bereich | Nach dem freistehenden Ring folgt eine deutlich abgesetzte Gruppe. Darunter stehen die kleinere Folgeübung und der Rückweg in den Ablauf. | Hell genau eine kurze Dreierzeile. Dunkel eine breite Übungsfläche mit Bild, Werten, Status und geformtem Fuß. Umschalten ändert nur die Darstellung. |
| Coach · Übersicht | Segmentleiste oben, dann breite Bilanz mit einer Höhe von knapp einem Viertel der Anzeige. Die Kurve bleibt unter der Textzone. Anschließend etwa 54 zu 46 zwischen Ziel und Ernährung. | Helles Milchglas mit Grünverlauf, dunkles Rauchglas mit schmaler grüner Kante. Das aktivierte Segment ist in beiden Bildern hell mit dunkler Schrift. |
| Coach · Foto | Breite Karte im unteren Viertel. Motiv am rechten Rand, ruhiger Textblock links unten, runde Pfeiltaste rechts unten. | Helle warme Bildfläche beziehungsweise beschränkter Bordeaux-Reflex links, jeweils mit eigenem Kontrastverlauf hinter dem Text. |

**Erste Sichtprüfung.** Ist der Ablauf Begrüßung → Training → Ring neben drei Zeilen → Woche → Dock ohne Erklärung erkennbar? Sobald unter dem Foto vier gleichwertige Kacheln stehen, ist die Vorlage verfehlt. Beim Coach sind die Wochenbilanz und das große Foto die beiden breiten Anker. Im Training bleibt die Uhr der klare Mittelpunkt.

## Die 43 Funktionsordner

Die erste Spalte enthält die Verzeichnisnamen unter `src/features/`. Eine Zeile kann mehrere zusammengehörige Bereiche abdecken. Gehe für die einzelnen Seiten zusätzlich `pruefung/routen.csv` durch.

| Verzeichnisse | Bereich | Gestaltung | Besonders prüfen |
|---|---|---|---|
| `today`, `dashboard`, `overview` | Heute, Check-in und Übersicht | Begrüßung und Berglandschaft gehen in genau eine große Aktion über. Ring neben drei Zeilen, dann Wochenleiste. Wettkampf und letzter Test rücken nur bei Relevanz nach oben. | Neu, Test fällig, Training aktiv, Werte fehlen, Check-in gespeichert, Plan aus. |
| `week`, `insights`, `ask`, `brief` | Persönlicher Coach und Rückblicke | Breites Wochenfeld mit Welle, asymmetrisches Paar, Foto. Fragen, Ergebnisse und Montagsbrief haben klare Textabschnitte. | Feste Fragen, Zeitraum, Quellen, keine Ratschläge hinzuerfinden. Rückweg zum aktiven Segment. |
| `plan`, `library` | Planung und Übungskatalog | Nächste Einheit erhält die große Kontur. Kalender und Übungsfolgen erhalten gemeinsame Achsen. Kleine Motive mit längeren Namen in flexiblen Zeilen. | Vorlagen, eigener Block, Zuweisung, Anpassung, Planmodus, freie Einheit und Wiederaufnahme. |
| `workout`, `training` | Durchführung und Protokoll | Kreis und Zeit dominieren die aktive Phase. Die nächste Übung bleibt kleiner. Aktive Leiste, Import und Abschlüsse nutzen reduzierte Glasflächen. | Satz, Intervall, Wiederholung, Pause ±15 s, gesperrt, Abbruch, Konflikt, Neustart, Lauf, Uhr, Import. |
| `motion`, `runs` | Lauf und Bewegung | Ruhiger Rahmen, freie Beobachtungsfläche und Messwerte am Rand. Keine Mattierung vor Kamera, Bewegungsbahn oder Messlinie. | Kamera verweigert, fehlendes Signal, Querformat, Aufzeichnung, Wiederholung und Auswertung. |
| `diagnostics`, `assessments`, `tests` | Diagnostik und Testabläufe | Test oder nächster Schritt groß, dann Protokoll und Messreihe untereinander. Referenz und Messwert klar unterscheiden. | Batterie, Testtag, Kontext, Timer, Fehlversuch, Einheit, Korrektur, Ergebnis und Abbruch. |
| `analysis`, `history`, `performance`, `sport` | Entwicklung und Sportprofil | Leitwert, Zeitraum und tatsächliche Kurve wie im kleinen Analysebild. Kalender und Vergleichstabelle behalten gerade Achsen. | Jahr, externe Vergleiche, fehlende Referenz, Datenlücke, Filter, Erinnerungen, individuelle Bestwerte. |
| `nutrition`, `fuel` | Ernährung und Verpflegung | Energiering links mit Grün und Amber, Makros rechts in Zeilen. Fotomotiv nur mit passendem Inhalt. Planung separat von erfassten Mengen. | Kein Ziel, unvollständiges Tagebuch, Suche, Eintrag, geänderte Portion, Werte über Ziel. |
| `health`, `hrv`, `readiness`, `load` | Gesundheit, Erholung und Belastung | Erholungswert mit leisem grünen Verlauf aus der kleinen hellen Vorlage. Einheiten, Hinweise und Freigaben erhalten gleichbleibende Positionen. | Keine Messung, Messabbruch, eingeschränkte Freigabe, mehrere Einträge, sensible Fotos, Labor und Medikamente. |
| `diary`, `observations`, `cockpit` | Tagebuch, Beobachtung und Entscheidung | Datum als feste Orientierung, eine betonte Frage, dann ruhige gruppierte Eingaben mit ausreichend Platz für Notizen. | Lange Texte, Tastatur, Änderung, Entwurf, Validierung, Speichern, Fehler und Offline-Modus. |
| `coach` | Professioneller Trainerbereich | Trainerstart mit nächster Gruppenaufgabe und Statuszeilen. Teams, Vergleich und Heatmap bleiben präzise. Kiosk erhält eine große getrennte Bedienfläche. | Rollenwechsel, Teambeitritt, fehlende Freigabe, Athletenwechsel, Gruppe, Kiosk, Berichte und Nachweise. |
| `report` | Bericht und Einseiter | Auf dem Bildschirm eine ruhige Zusammenfassung über gegliederten Daten. Im Ausdruck heller Grund, kräftige Schrift, keine Transparenz. | Seitenumbrüche, lange Namen, lokale Einheiten, Druckvorschau, schmale Displays, keine abgeschnittenen Spalten. |
| `auth`, `intro`, `onboarding` | Einstieg und Konto | Einstieg mit ruhigem Morgen- oder Abendmotiv. Eingaben auf deckender Fläche. Ein klarer nächster Schritt pro Ansicht. | Erster Start, Überspringen, Bestandskonto, Entwürfe, falsche Eingabe, Passwortfluss, reduzierte Bewegung. |
| `profile`, `billing`, `push` | Profil, Tarife und Mitteilungen | Profilkopf mit gezielter Rundung, gruppierte Listen für Einstellungen. Preise, Einschränkungen und Einwilligungen vollständig lesbar. | Systemwahl, Hell/Dunkel, CSV-Import, Sync-Fehler, Tarifsperre, Branding und verweigerte Benachrichtigungen. |
| `search`, `more`, `whatsNew` | Suche, weitere Ziele und Neuerungen | Suchzeile und gegliederte Ergebnisse. Mehr-Menü mit klaren Titeln. Dialog ohne zweite konkurrierende Kopfzeile. | Alle bisherigen Navigationsziele, leere Trefferliste, Fokus nach Schließen, Zurück, Deep Links. |
| `admin`, `legal` | Verwaltung und öffentliche Texte | Dichte Übersichten mit eindeutigen Beschriftungen. Öffentliche Texte in einer lesbaren Spalte mit klarer Kapitelstruktur. | Adminrechte, Meldungsentwurf ohne Versand, öffentlich zugängliche Texte, Links, Lesereihenfolge und Druck. |
| `shared` | Geteilte Bausteine | ScreenHeader, TestCard, ScoreSummary, RatingScale und Einwilligungen aus denselben Farbrollen, Textstilen und Abständen ableiten. | Verschachtelte Flächen, Sichtbarkeit von Fokus und Fehlern, lange Übersetzungen, verweigerte Einwilligung, Sync-Hinweis. |

## Flächen außerhalb der Routenliste

Erfasse zusätzlich die gemeinsamen Komponenten, den App-Start, Menüs, Dialoge, Überlagerungen, lokale und öffentliche Seiten. Die Datei `pruefung/zusatz.csv` ist die zweite Arbeitsliste. Ein Aufruf von `/` im eingeloggten Athletenkonto deckt weder den Trainerstart noch die Erstanmeldung ab. Prüfe dynamische Pfade mit konkreten gültigen Test-IDs. Bei Zugriffsgrenzen getrennt den gesperrten und den zulässigen Fall zeigen.

**Landingpage.** Prüfe zuerst den aktuellen Bestand in `landing/`. Erhalte bestehende Handlungswege, Texte, Metadaten und Rechtslinks. Die breite Bühne darf die ruhigen Glasbögen des dunklen Boards aufnehmen. Verwende dort nur echte Produktoberflächen und zugelassene Bilder. Keine Gerätegehäuse in der PWA. Browser-eigene Ansichten wie ein Systemdialog zum Kamera-Zugriff bleiben plattformspezifisch.

## Bausteine in den Bestand übernehmen

1. Prüfe den tatsächlichen Theme-Import, die Variablen in `src/styles/theme.css` und die bestehende Zuordnung zu Tailwind. Übertrage die benötigten Rollen aus `startcode/kydon.css` an ihre zentrale Quelle. Vermeide konkurrierende Farbdefinitionen. Erhalte Variablen, die von Diagrammen, Print und bestehenden Tests gelesen werden. Die Schriftliste ist eine Präferenz. Wenn Inter lokal fehlt, die runde Systemschrift und reale Umbrüche prüfen.
2. In `Panel` die normalen Gruppen ruhig lassen. `PhotoCard` und `ImageCard` erhalten individuelle Bildverläufe. Bei der Hauptaktion `KydonFocus` als Kontur verwenden und `dark={resolved === 'dark'}` aus `useTheme()` übergeben. Die Starttaste im geschützten rechten unteren Bereich platzieren und im DOM beschriften. Maximal eine primäre Aktion je Fokusfläche. Die Dekoration darf keine Berührung abfangen.
3. `KydonArc` zeichnet nur den Bogen. Der Aufrufer stellt lesbare Zeit, Einheiten, Bedienelemente und gegebenenfalls den zugänglichen Fortschrittswert bereit. Bei fehlendem Gesamtwert `null` setzen. Zeitansagen für Screenreader auf relevante Wechsel beschränken. Die im Bild sichtbaren 32 Sekunden, 72 % oder 1.740 kcal sind Testmotive. Keine hart codierten Produktwerte.
4. `KydonCurve` dient als dekorativer Farbrand. Für echte Zeitreihen bleiben Daten, Skala, Lücken und Textalternative maßgeblich. Die Referenz-Grundfarben sind im CSS von den dunkleren oder helleren Schriftrollen getrennt. Prüfe den Fall ohne Hintergrundfilter, mit reduzierter Transparenz und bei erzwungenen Farben.
5. Lokale Bildquellen zuerst in `src/data/visuals`, vorhandenen Bildzuordnungen und freigegebenen Assets suchen. Verwende für die Berglandschaft getrennte helle und dunkle Lichtstimmungen. Falls ein passendes Motiv fehlt, bilde den Lichtverlauf als Rückfall ab und dokumentiere die Bildlücke. Keine erfundenen Daten, keine fremden Bildabrufe und keine zugeschnittenen Screenshot-Fragmente als Produktionsmaterial.

## Prüfplan im echten Checkout

Die folgende Befehlsauswahl ist auf den untersuchten Stand abgestimmt. Befehle nach dem jeweils passenden Projektsetup und mit lokalen synthetischen Testdaten ausführen. Fehler pro Schritt erfassen. Vorher und nachher dieselben Testfälle nutzen. Tests mit Live-Zugangsdaten gehören nicht in diesen Durchlauf.

```bash
npm run lint
npm run build
for lang in en fr es sv da nb nl
do
  node scripts/checkLocale.mjs "$lang"
done
./node_modules/.bin/playwright test tests/{design-system,contrast,navigation,touch-targets,horizontal-overflow,a11y,mobile-tablet,athleteToday,coachToday,timer,workout,vollbild,loading,i18n}.spec.ts --project=phone
./node_modules/.bin/playwright test tests/navigation.spec.ts --project=phone-split-viewport
env -u E2E_SUPABASE_URL -u E2E_SUPABASE_KEY npm run test -- --grep-invert "authz-live"
npm --prefix landing run build
```

Vor dem vollständigen Lauf Umgebung und Tests auf externe Ziele prüfen. Den vollständigen lokalen Testlauf ohne echte Zugangsdaten starten. Die vorhandene Konfiguration enthält zusätzlich `phone-landscape`, `tablet` und `desktop`. Ergänze für den Bildvergleich 390 × 844 und für kleine Geräte 360 × 800. Neben normalen Texten die längsten Übersetzungen, Tastatur und Scrollverhalten prüfen. Altes Größenbudget und Kontrastschwellen erhalten.

**Reproduzierbarkeit.** Bei 390 × 844 immer ohne Geräterahmen und mit `scale: 'css'` aufnehmen. Nutze feste Testdaten und Zeit, warte auf lokale Schriften und Bilddekodierung. Den Timer im selben Zustand anhalten. Den gesetzten Modus und den sichtbaren Zielinhalt vor dem Screenshot überprüfen. Bei einem Overlay den Statusbalken der Vorlage nur als Größenorientierung betrachten. Namen und Testdaten dürfen in Belegen keine echten Personen identifizieren.

**Abnahme.** Pro Route und zusätzlichem Zustand das Feld für Hell und Dunkel auf `geprüft`, `offen`, `blockiert` oder `Fehler` setzen. Rollen und Zustand, Testfall oder Screenshotpfade und verbleibende Abweichungen dokumentieren. Getrennte Belege für beide Modi behalten. Eine bereits geprüfte gemeinsame Komponente entbindet nicht von der Ansichtskontrolle. Die Zahl der erfassten Routen darf nur nach Prüfung des aktuellen Routers angepasst werden.
