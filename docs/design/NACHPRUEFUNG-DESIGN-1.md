# Nachprüfung Design 1

Unabhängig, nichts davon gebaut. Stand `bfe739fc`, fertiger Bau, Chromium (Telefonprojekt), nur erfundene Daten.
Ansichten: 001 `/`, 002 `/diagnostik`, 007 `/ergebnis/:id`, 056 `/performance`, erstmals 013 `/tests/:slug/details`.

## Urteil

| Ansicht | Urteil | Grund |
|---|---|---|
| 001 Start | **nicht bestanden** | N1, N2 |
| 002 Testauswahl | bestanden mit Mängeln | Rest von M13 |
| 007 Ergebnis | **nicht bestanden** | N1, N2 |
| 056 Leistungsprofil | **nicht bestanden** | N2 (N1 im Widerspruch zum Start), M14 offen |
| 013 Testvorbereitung | **nicht bestanden** | N1, N2, N3 |

N1 und N2 liegen in Speicher- bzw. Fachlogik und sind vermutlich älter als die Gestaltung; gegen einen älteren Bau habe ich das nicht geprüft.

## Mängel aus Prüfung 1

| Nr. | Ergebnis | Eigene Beobachtung |
|---|---|---|
| M1 | behoben | Anderes Verfahren: Start «Ausgangswert unter diesen Bedingungen»; fv_profile: «Mit Vorbehalt, kein Vergleich». Neue Fälle derselben Aussage: N1, N2 |
| M2 | behoben | Profil «Erste unter diesen Bedingungen», kein «ab der zweiten» |
| M3 | behoben | Ergebnis nennt die andere Zahl von Versuchen statt «bester Wert» |
| M4 | behoben | Profil nennt die Versuche als Grund |
| M5 | behoben | `abnahme-design-1` grün |
| M6 | behoben | `abnahme-design-1` grün |
| M7 | behoben für Diagnostik und Start | Bei hängendem Zusatzwörterbuch bleiben `/performance`, `/ergebnis/:id` und 013 nach 15 s ein Gerüst ohne Überschrift; die Navigation bleibt. Ob das neu ist, ist nicht geprüft (Hinweis, S3) |
| M8 | behoben | `abnahme-ladezeit` (Schlüsselnamen) grün |
| M9 | behoben | `abnahme-design-1` grün |
| M10 | behoben | Demo-CMJ: Aussage `best` ohne Feierzeichen |
| M11 | behoben | Zugeklappt, die Kernaussage zur Genauigkeit steht jetzt sichtbar darunter. «Was bedeutet das?» bleibt zugeklappt |
| M12 | behoben | Belegte Veränderung (CMJ) steht trotz drei neuerer Tests auf dem Start |
| M13 | teilweise (S3) | Erklärsatz jetzt hinter ⓘ; Hinweise je Fähigkeit nur noch für Vorlesesoftware (`DiagnosticsHub.tsx:166`, `hidden`) |
| M14 | teilweise / offen (S3) | 007: «Wiederholung planen» ist hervorgehoben, liegt in der Demo aber bei y≈2060 (Fenster 844). 056: keine hervorgehobene Aktion, weder mit Daten noch leer (nur Textverweis) |
| Dateifeld | behoben | Beim Tabben 2-px-Rahmen um «Beleg fotografieren» |

## Neue Mängel

### N1 (S1): Zwei Messungen am selben Tag – die ältere gilt als aktuelle
Nachstellen (09:00 Uhr): CMJ über `/tests/countermovement_jump` mit 38 speichern, dann mit 40.
Ursache: `src/features/tests/TestRunScreen.tsx:334` speichert jede Messung des Tages als 12:00 Uhr; `src/domain/change.ts:427` und `src/domain/coreStatement.ts:55` vergleichen mit `<`.
Beobachtet: Start «38 cm», «Erste Messung, Ausgangswert»; Ergebnis der 40 «Das ist dein persönlicher Ausgangswert.»; Profil «40 cm, +2 cm zur letzten»; 013 «Dein letzter Wert 38 cm».
Eine einzelne heute vor 12 Uhr erfasste Messung und eine frühere plus eine heutige werden richtig dargestellt.

### N2 (S1): Abgebrochene Messung wird als Ausgangswert dargestellt
Nachstellen: `back_squat_1rm` mit Abbruchgrund «Wade gezogen» als einzige Messung speichern.
Beobachtet: Start «Dein Start ist gemacht.», «Erste Messung, Ausgangswert»; Ergebnis «Das ist dein persönlicher Ausgangswert.» **mit Feierzeichen**; Profil «Erste Messung … Ab der zweiten gleichen Messung»; 013 «Dein letzter Wert 22,0 kg» ohne Hinweis. Der Abbruch steht nur auf der Ergebnisseite unter «So wurde gemessen».
Mit früherer gültiger Messung: «Ausgangswert unter diesen Bedingungen», ebenfalls ohne das Wort Abbruch.
Stellen: `src/domain/coreStatement.ts:47-60` (`standingOf` kennt `abortReason` nicht), `src/domain/resultCaveats.ts` (`resultMark` ohne Kennzeichen), `src/features/tests/TestDetailScreen.tsx:65-75`.

### N3 (S3): Bereich doppelt in der Kennzeile (013)
`/tests/loaded_march/details`: «KRAFTAUSDAUER / METCON / KRAFTAUSDAUER». `TestDetailScreen.tsx:107-109` vergleicht nur ganze Zeichenketten.

### N4 (S3): Leerer Bestand, zwei verschiedene Empfehlungen
Ohne Messung: Start «Dein erster Test: Countermovement Jump», Profil «Empfohlener nächster Test: Hang am gestreckten Arm».

Weitere Beobachtung (vorbestehend): Nach Sprung mit der Tastatur und nach «Zurück» liegt der Fokus auf `body` (Start, Diagnostik, Profil, 013).

## Prüfläufe

| Lauf | Ergebnis |
|---|---|
| `abnahme-design-1`, `abnahme-ladezeit`, `kernsatz`, `profil-bezug`, `horizontal-overflow`, `touch-targets`, `abnahme-a11y` | 160 bestanden, 20 übersprungen, 5 rot |
| davon rot | 4 × `abnahme-ladezeit` vorab.js (Überschrift); 1 × `abnahme-a11y:857` «Expected to fail, but passed» (die Markierung `test.fail` ist für diesen Weg überholt) |
| `a11y-axe`, eingeschränkt auf die betroffenen Ansichten, Athlet und Trainer, hell/dunkel, 390/320, 100/200 % | 16 von 16 bestanden |
| `abnahme-design-3` (neu) | 7 rot, wie erwartet (N1 ×2, N2 ×3, N3, M14) |

Eigene Messungen: axe hell/dunkel, 320/390 bei 100 und 200 %: kein Verstoss, kein Überlauf, keine Tippziele unter 44 px. 820×1180, 1440×900, 844×390: kein Überlauf, axe ohne Verstoss. Acht Sprachen bei 320 px: kein Überlauf, keine rohen Schlüssel. Offline nach erstem Laden: alle fünf Ansichten da. 013 mit hängendem Bild: vollständig. 013 Tastatur: Reihenfolge schlüssig, Fokus überall sichtbar; neun Tests aus verschiedenen Bereichen, mit/ohne Messung und mit (auch erreichtem) Ziel: Texte passen, eine Hauptaktion, Sicherheitshinweis vor dem Knopf, Ungeprüftes gekennzeichnet.

## Vorschlag zu `abnahme-ladezeit` (nicht geändert, braucht Freigabe)
Nur die Überschrift ist veraltet. In den Zeilen mit `/Aperçu|Vue|ensemble/` (vorab.js, drei Stellen, vier Fälle) stattdessen `/^(Bonjour|Bonne journée|Bonsoir)/` (Zeilen 172, 186, 207; der französische Gruss wechselt mit der Tageszeit). Geprüft mit einer Wegwerfkopie (nur `Bonjour|Bonsoir`): alle 7 vorab.js-Fälle grün.

## Nicht geprüft
Firefox, WebKit, echte Geräte, Vorlesesoftware; 013 für die Trainerrolle (nur axe-Lauf der Liste oben); Inhalt der Übersetzungen; die vollständige `a11y-axe` über alle Seiten; Vergleich mit einem älteren Bau; sehr lange Termin- und Wettkampfnamen.

## Abschliessende Nachprüfung

Stand `cloud/design-stand` (Commit `1232db2c` eingemischt), Bau `/tmp/dist-stand11`, Chromium, nur erfundene Daten, `src/` unverändert. Dieser Abschnitt ersetzt das Urteil oben.

| Ansicht | Urteil | Rest |
|---|---|---|
| 001 Start | **nicht bestanden** | N1-Rest |
| 002 Testauswahl | bestanden mit Mängeln | M13 (S3, unverändert) |
| 007 Ergebnis | **nicht bestanden** | N1-Rest |
| 013 Testvorbereitung | **nicht bestanden** | N1-Rest, N5 |
| 056 Leistungsprofil | **nicht bestanden** | N1-Rest; N4 (S3) |
| 104 Satzerfassung | bestanden mit Mängeln | N4 und V3 aus Prüfung 2 nicht nachgeprüft |

098 und 102 wurden nicht neu beurteilt.

### N1: beim Erfassen behoben, beim Ändern des Datums offen (S1)
Über die Oberfläche geprüft und in Ordnung: drei Messungen an einem Tag (12:00:00, :01, :02; Start, 013, 056 zeigen die dritte, nur die erste ist Ausgangswert), nachgetragener früherer Tag, zwei verschiedene Tests am selben Tag.
**Offen:** CMJ 38 gestern und 40 heute erfassen, dann bei der 40 «Wert korrigieren» → Messtag gestern. Beide stehen auf 12:00:00. Start und 013 zeigen 38 («Erste Messung, Ausgangswert»), beide Ergebnisseiten sagen «persönlicher Ausgangswert», 056 zeigt «40 cm, +2 cm zur letzten». Ursache: `moveToDay` (`src/domain/diary.ts:102`, Aufruf `EditResultPanel.tsx:111`) behält die Uhrzeit.
Nur gelesen: `useStationSave.ts:30`, `KioskScreen.tsx:199` und `CsvImportScreen.tsx:75` setzen weiterhin fest 12:00.
Der Prüffall in `abnahme-design-3` bildet jetzt diesen Weg ab; der frühere Saatbestand mit gleicher Zeit ist entfernt.

### N5 (S2, neu durch die Behebung): Abbruchsatz ohne Bezug
Gültige Messung, danach ein abgebrochener Versuch: Unter dem gültigen Wert steht auf 013 (ebenso im Verlauf) nur «Der Versuch wurde abgebrochen.» Er liest sich, als sei der gezeigte Wert abgebrochen. `src/features/shared/ExcludedNote.tsx:28` gibt den Grund ohne Anzahl oder Datum aus.

### Erledigt
| Mangel | Eigene Beobachtung |
|---|---|
| N2 / Fach-M1 | Nur abgebrochen: 001 «Noch kein gültiger Wert», 007 «kein Ausgangswert», 056 und 013 «Abgebrochen»; kein Feiern. Rest (S3): Der Verlauf führt den Wert unter «Erste» und «Letzte», mit Kennzeichen «Abgebrochen» |
| Fach-M2 | Abbruch nach belegtem Rückschritt: Rückschritt bleibt auf 001, 056 und im Verlauf; gültig vor Abbruch bleibt der Stand |
| Fach-M3 | 30 m erreicht, 10 m offen: Schnellkraft «noch kein Anteil», nicht 100 % |
| N3 | Bereich nicht mehr doppelt |
| M14 | 056: «Test starten» hervorgehoben. 007 unverändert (Aktion erst weit unten, S3) |
| Prüfung 2, N1 | Escape und erneutes Öffnen: Notiz und RPE bleiben |
| Prüfung 2, N2 | Fünf Plan-Einheiten ohne rohe Kennungen |
| Prüfung 2, N3 | 390 px/200 % und 320×568: Taste deckt das Gewichtsfeld nicht (bei 200 % liegt sie beim ersten Blick unter dem Rand) |
| Prüfung 2, V1 / V2 | Fokus bleibt im Kamera- bzw. Abschlussblatt, Escape gibt ihn zurück |

`abnahme-design-3`: 5 grün, 2 rot (N1-Rest, N5). Übrige Läufe auf Anweisung nicht wiederholt; `abnahme-a11y` läuft beim Auftraggeber. Nicht erneut geprüft: Breiten, Schrift, Sprachen, axe, offline.
