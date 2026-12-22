# R11 – Offene Entscheidungen

In dieser Datei stehen nur echte Betreiber-, Experten- und Geräteentscheidungen. Alles, was sich im bestehenden
Umfang ohne Rückfrage beheben ließ, ist in R11 behoben oder steht in `status.md` als laufend.
Belege zu jedem Punkt: `funktionsmatrix.md` (Kennungen in Klammern) und die Paketberichte.

## A. Betreiber (Inhaber) – vor einer kommerziellen Freigabe

| # | Entscheidung | Warum sie nicht im Code fällt | Folgen bis dahin | Kennung |
|---|---|---|---|---|
| A1 | **Impressum:** Betreiberangaben eintragen (Name, Anschrift, Kontakt, ggf. USt-IdNr.) | Rechtlich verpflichtend (§ 5 DDG); Angaben kennt nur der Betreiber | Die Impressumseite meldet fehlende Pflichtangaben; kein öffentlicher Betrieb | R02 |
| A2 | **Termin-Pass (69 €):** Das Versprechen «Zielwerte deines Einstellungstests» streichen oder neu fassen | Es ist nicht gebaut und widerspricht dem Beschluss vom 27.10. («keine Dienst- oder Behördenstandards»). Preise und Werbetexte ändern wir nur nach Rückfrage. | Ein Verkauf würde eine Leistung berechnen, die es nicht gibt. Der Bezahlweg ist im Auslieferungsbau aus. | Z05 |
| A3 | **«3 Athleten» in Plus/Pro/Elite:** einen Weg dafür bauen oder das Merkmal streichen | Das ist eine Produkt- und Preisentscheidung | Das Merkmal ist beworben, im Einzelmodus aber nicht erreichbar | Z06 |
| A4 | **Stripe:** Konto, Preise, Webhook, Kundenportal und Gründer-Gutschein einrichten | Erfordert einen kostenpflichtigen Vertrag und Geheimnisse, die nur auf dem Server liegen | Abos sind nicht kaufbar; die Stufen sind nicht technisch durchgesetzt (Perzentil, Whitelabel und Trainerfunktionen ohne Schranke) | Z03, Z04, Z07 |
| A5 | **Strava/Garmin:** echte Konto-Anbindung bauen oder Werbetext auf «Dateiexport» präzisieren | Entscheidung F4 ist offen; Werbetexte ändern wir nur nach Rückfrage | Die Formulierung «Import aus Strava/Garmin» kann als Konto-Anbindung verstanden werden | D09 |
| A6 | **Rechtstexte:** anwaltliche Prüfung von Datenschutz, Nutzungsbedingungen und AVV; Entscheidung zu Art. 9 DSGVO und zur Abgrenzung von der Medizinprodukte-Verordnung | Rechtsberatung | Die Texte sind vorhanden, aber ungeprüft | R01, G01, C04, C19 |
| A7 | **Merge in den Hauptzweig, Deployment, Umzug auf den IONOS-Server** | Gesonderte Freigabe ist ausdrücklich vorbehalten | Zweig `kydon-redesign` bleibt eine Sicherung | — |
| A8 | **Bezahlte Merkmale ohne Schranke** (`seasonPlan`, `percentile`, `card`, `multiAthlete`, `reportPdf`, `whiteLabel`): je Merkmal sperren oder aus der Paketliste nehmen | Sperren ändert, was Bestandsnutzer heute frei nutzen | Mit eingeschaltetem Bezahlweg zahlte ein Kunde für Freies | M-04 |
| A9 | **Termin-Laufzeit:** Text «bis zum Termin + 30 Tage» oder Umsetzung (heute unbefristet) angleichen | Produkt- und Preisfrage | Versprechen und Umsetzung weichen ab | M-03 |
| A10 | **Zahlungsverzug (`past_due`):** Kulanz während der Stripe-Wiederholungen ja/nein, wie lange | Produktfrage | Heute sofortige Sperre | M-08 |
| A11 | **`npm audit fix`** (10 Befunde, teils Entwicklungswerkzeuge) | Hebt Abhängigkeiten an; neue Fassungen nur nach Rückfrage | Bekannte Schwachstellen bleiben im Bau | S-06 |
| A12 | **Gespeicherte Nutzerwerte nachrechnen:** Shuttle-Run-VO2max (alte, zu niedrige Formel) und fälschlich gespeicherte `sinclair_points` an Kniebeuge/Bank/Kreuzheben | Ändert gespeicherte Nutzerdaten, braucht Migration | Altwerte bleiben sichtbar falsch, neue Messungen stimmen | R11.4 E1 |
| A14 | **IndexedDB als Hauptspeicher** (statt 5 MB localStorage), Fotos als Blob | Eingriff in die Speicherung aller Nutzerdaten, Schema +1, Prüfung auf iOS | Grenze bei rund 2 650 Einheiten; danach Meldung «Speicher voll», Notsicherung in IndexedDB greift | R11.7 E1, E4 |
| A15 | **Vorwarnung ab etwa 80 % Speicher:** Schwelle und Text | Produkt- und Textentscheidung | Erst die Meldung bei vollem Speicher warnt | R11.7 E3 |
| A16 | **Satz-Fokus beim Start einer Einheit in den Blick holen** (360 × 780: Eingabe liegt unter der Navigation) | Verändert das Erscheinungsbild der Trainingsansicht | Einmal scrollen; Erfassen sonst mit einem Tipp je Satz | `ux-ui.md` §4 |
| A17 | **Stripe-Webhook:** Ereignisse `checkout.session.async_payment_succeeded/failed` im Dashboard abonnieren; Server-Patches M-06/07/10 ausrollen | Konto- und Ausrollschritt (A4, A7) | Code fertig, nicht ausgerollt | M-06, M-07, M-10 |
| A18 | **Flaches Querformat im Training** (Höhe unter 540 px): Das Vollbild blendet Nebenknöpfe aus, z. B. «+15 s» in der Pause und die Gewichtsverstellung | Verändert das Erscheinungsbild der Trainingsansicht | Im Querformat Pause nicht verlängerbar; 5 Prüffälle sind im Querformat-Projekt deshalb rot, auf Telefon, Tablet und Desktop grün | `Stage.tsx` `LAND_HIDE`, R11.13 |
| A13 | **Datenschutzerklärung:** Satz zu Kamera, Mikrofon, Standort und lokalem Video | Rechtstext | Verarbeitung findet statt (nur auf dem Gerät), ist aber nicht beschrieben | R11.9 O6 |

## B. Fachliche Freigaben (Trainer, Sportwissenschaft)

| # | Freigabe | Stand | Werkzeug |
|---|---|---|---|
| B1 | Alle 128 Übungsbilder | KI-Vorprüfung A 92 · B 36 · C 0 · D 0; 6 Motive in R11 ersetzt | `design/redesign/r11/abnahme/index.html` (Urteil je Motiv, JSON-Export) |
| B2 | 37 Methodenregeln, Progressions-, Pace- und Fuel-Regeln | alle «ungeprüft»; Training nur als Vorschau | `docs/training-engine.md`, `docs/r11/sportwissenschaft.md` |
| B3 | Sportmodul-Kennzahlen, Energieverfügbarkeit | Quellen vorhanden, Prüfung offen | `docs/r11/sportwissenschaft.md` |
| B4 | Muttersprachliche Abnahme der 7 Übersetzungen | Schlüssel vollständig (checkLocale); sprachlich nicht abgenommen | `src/i18n/*.json` |
| B5 | `EX_STR_ACC_033`: Name und Inhalt | umbenannt in «Beinbeuger stehend am Kabel», Kennung unverändert; fachlich bestätigen | `docs/r11/uebungskatalog-pruefung.md` §3 |
| B6 | 18 Methodenregeln ohne Quelle in allen 16 Plänen: Quellen nachtragen, Positionen streichen oder Pläne bis dahin ausblenden | ohne Vorschauschalter schon ausgeblendet (Regel 11) | `sportwissenschaft.md` §6, §8 E2 |
| B7 | Rekordregel: e1RM nur aus Sätzen mit Wdh + RIR ≤ 10 (seit R11.4) — sichtbare Rekorde bestehender Nutzer können sich ändern | umgesetzt, Bestätigung offen | `sportwissenschaft.md` K2, `langzeitsimulation.md` |
| B8 | Plan nach langer Pause: belegte Rückkehrregel beschaffen oder neutraler Hinweis «Plan neu starten?» | offen; Regel ohne Quelle verboten | `langzeitsimulation.md` Offen 1 |
| B9 | Plausibilitätsfrage bei Tippfehlern (z. B. 9999 kg → wird Rekord): Schwelle festlegen | offen | `langzeitsimulation.md` Offen 2 |
| B10 | Übungskatalog: Goblet-Dublette (`EX_STR_ACC_021`/`EX_KB_082`), Zahlen ohne Quelle in 7 Coachingtexten, Musterzuordnungen, Komplexität | offen | `uebungskatalog-pruefung.md` §6 |
| B11 | Trendwort und Leave-one-out beim Messfehler; Formvorhersage ohne Steigungsunsicherheit; Blockvergleich 1 % ohne Quelle | Trendwort und Messfehler am 22.12.2026 entschieden und umgesetzt, Blockvergleich offen. Zahlen: `docs/sprint/OFFEN-AENDERUNGSREGEL.md`. Formvorhersage ist seit 22.12.2026 umgesetzt, Freigabe (Bogen U2) offen | `sportwissenschaft.md` U1b, U2, K5, §8 E5 |
| B12 | Kampfsport-Block: beide Maximalkraft-Einheiten an aufeinanderfolgenden Tagen (Abstandsregel nur für `hybrid`) | offen | `funktionsmatrix.md` T04 |
| B13 | Sinclair-Koeffizienten 2025–2028 bei der IWF klären | offen | `sportwissenschaft.md` §8 E4 |
| B14 | ~~Text «Protokoll unbekannt …» bei heutigen Messungen~~ — behoben: Tests ohne dokumentiertes Protokoll zeigen «Für diesen Test ist noch kein Protokoll dokumentiert» (8 Sprachen) | erledigt | `funktionsmatrix.md` M15 |

## C. Echtgeräte und Messgeräte

Der vollständige Plan steht in `echtgeraete-pruefplan.md` (R11.9). Kurz zusammengefasst:

- Kamera-Wiederholungszähler, Lauf- und Hantelanalyse an echten Videos (W12, A01, A02)
- Brustgurte (Polar, Garmin), GPS-Lauf, Bewegungssensor (M18, W05, W10, W13)
- Push-Zustellung, Kalender-Abo in Apple, Google und Outlook (U01, C14, T11)
- Bildschirmleser (TalkBack, VoiceOver), Systemschriftgröße, Glas auf schwachen Android-Geräten (X03, X04)
- Messgerät: Hantel-m/s gegen einen Linearwegaufnehmer, Sprunghöhe gegen eine Kraftplatte (A02, M25)

## D. Live-Durchlauf gegen Supabase

Abgleich, Teams, Planzuweisung, Freigaben, Kalender-Abo und KI-Umformulierung sind nur gegen einen
nachgebildeten Server geprüft. Ein Durchlauf mit zwei echten Testkonten braucht Schreibzugriffe auf das
Projekt. Die waren in R11 ausdrücklich nicht freigegeben (S01–S03, C12, T11, T18, T19, G04, G05, H06).

## E. Lizenzen und Daten

- RepDB-Daten: Die Lizenzfrage ist ungeklärt, deshalb ist nichts davon im Repo.
- USDA-/BLS-Lebensmitteldaten: nicht eingebunden (N06).
