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

## B. Fachliche Freigaben (Trainer, Sportwissenschaft)

| # | Freigabe | Stand | Werkzeug |
|---|---|---|---|
| B1 | Alle 128 Übungsbilder | KI-Vorprüfung A 92 · B 36 · C 0 · D 0; 6 Motive in R11 ersetzt | `design/redesign/r11/abnahme/index.html` (Urteil je Motiv, JSON-Export) |
| B2 | 37 Methodenregeln, Progressions-, Pace- und Fuel-Regeln | alle «ungeprüft»; Training nur als Vorschau | `docs/training-engine.md`, `docs/r11/sportwissenschaft.md` |
| B3 | Sportmodul-Kennzahlen, Energieverfügbarkeit | Quellen vorhanden, Prüfung offen | `docs/r11/sportwissenschaft.md` |
| B4 | Muttersprachliche Abnahme der 7 Übersetzungen | Schlüssel vollständig (checkLocale); sprachlich nicht abgenommen | `src/i18n/*.json` |
| B5 | `EX_STR_ACC_033`: Name und Inhalt | Ergebnis aus R11.2 | `docs/r11/uebungskatalog-pruefung.md` |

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
