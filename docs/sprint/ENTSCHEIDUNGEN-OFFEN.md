# Offene Betreiberentscheidungen (Stand 22.12.2026)

Quellen: `ENTSCHEIDUNGEN.md`, `docs/entscheidungen/`, `docs/entscheidungen.md`, `docs/offen.md`, `MASTERSTATUS.md`,
Sprintauftrag (`docs/masterauftraege/02-SPRINTAUFTRAG.md`), Prüfberichte unter `docs/`. Nur Punkte, die offen und
entscheidungsreif sind und die nur der Betreiber entscheiden oder freigeben kann. Keiner hält den Sprint insgesamt an.

## Jetzt entscheiden

| Nr. | Frage | Davon blockiert | Empfehlung |
|---|---|---|---|
| 1 | Prüfst du in der Produktionsdatenbank (nur lesend, SQL unten), ob Konten ohne `profiles`-/`athletes`-Zeile existieren? | Aussage, ob Trainer-Verknüpfung, Planzuweisung und Freigaben für echte Konten funktionieren; Umfang der Migration `20261222110000` | Ja, Abfrage selbst ausführen und nur die Zahl melden. Einspielen erst mit gesonderter Freigabe. |
| 2 | Darfst du die 10 `npm audit`-Befunde (2 kritisch, 1 hoch, 7 mittel) durch Anheben der betroffenen Abhängigkeiten beheben lassen? | Sicherheitsprüfung E11, Betareife | Ja, auf einem Arbeitszweig: erst Versionssprünge innerhalb der Hauptversion mit Suite; Hauptversionssprünge einzeln vorlegen. |
| 3 | Darf die App für Kampfsport Taekwondo, Karate, Ju-Jutsu und Pencak Silat dem Planziel Kampfsport zuordnen (Fechten bleibt «anderer Schwerpunkt»), und bleiben `gi_grip_hang` und `judogi_chin_up_hold` zwei getrennte Tests? | `planFit`, Protokollfehler P0, Zuordnung der Klimmzug-Kennzahlen | Ja zu beidem; Agostinho-Werte keinem der beiden zuordnen, solange Protokoll und Nutzung nicht geklärt sind. |
| 4 | Soll der berechnete Plan ohne geprüfte Fremdreferenz auf Eigenwerte ausweichen? | Entwicklungsblock für Erwachsene (z. B. BJJ entsteht heute keiner) | Kein automatisches Stärke-/Schwäche-Urteil aus Eigenwerten; stattdessen Schwerpunkt selbst wählen lassen, sichtbar so benannt. |
| 5 | Gilt «Start ab 18» (D10) nur für eigene Konten, während Trainer Minderjährige mit Elternzustimmung weiter führen dürfen (Entscheidung vom 5.10.)? | Onboarding-Sperre, Rechtstexte (16 gegen 18), Nutzen der Jugendreferenzen | Ja. Sperre im Onboarding in 8 Sprachen bauen, Rechtstexte erst mit dem Anwalt ändern. |

## Vor einem öffentlichen Test entscheiden

| Nr. | Frage | Davon blockiert | Empfehlung |
|---|---|---|---|
| 6 | Läuft die Beta ohne Bezahlung (kein Stripe, keine Paketschranken)? | Stripe-Einrichtung, bezahlte Merkmale ohne Schranke, Preisstand (49/99/199 € gegen 7,99/59,99 €), Marktreife | Ja, kostenlose Beta; Preise und Bezahlweg danach in einer Runde entscheiden. |
| 7 | Bis wann beauftragst du die anwaltliche Prüfung (Datenschutz inkl. Art. 9, AVV, Einwilligung Rolle «beides», Alter, Kamera, Kalender-Abo)? | Öffentlicher Betrieb, Betareife | Jetzt anfragen (Vorlauf über die Feiertage), als ein Paket; Vorlage `docs/rechtsfragen-strukturiert.md`. |
| 8 | Wer prüft fachlich (Trainingsregeln, Planlogik, Vorlagen, Übungsbilder, Abnahmemappe)? | «fachlich geprüft»/Abnahme des Trainingsbereichs; 30 von 37 Methodenregeln offen | Eine Person mit Sportwissenschaft/Trainerqualifikation benennen; bis dahin bleibt alles «ungeprüft». |
| 9 | Welche Impressumsangaben gelten (Name, Anschrift, Kontakt, ggf. USt-IdNr.)? | Jeder öffentliche Zugang (`src/data/operator.ts` ist leer) | Vor der ersten Testperson eintragen; bedenke, dass sie damit im öffentlichen Repository stehen. |

## Externe Freigaben (nichts wird ohne Antwort getan)

| Nr. | Frage | Davon blockiert | Empfehlung |
|---|---|---|---|
| 10 | Gibst du die Nutzungsanfragen an Agostinho und Kaminsky zum Versand frei? | Fremdvergleich SJFT (Kadetten, Frauen) und VO2max aus diesen Quellen | Ja, sobald die versandfertigen Entwürfe in der Cloud neu vorliegen; Versand aus deinem Postfach. |
| 11 | Wie soll mit `bundeswehr.de` (automatisches Auslesen untersagt) verfahren werden? | Tactical-Anforderungen der Bundeswehr (N2) | Sperre beibehalten; schriftliche Erlaubnis anfragen oder ein Dokument selbst beistellen; mit Polizei und Feuerwehr beginnen. |
| 12 | Bleibt es bis zur Beta bei MediaPipe, ohne neue Modelle und Bibliotheken (R12.13 F1–F4, MoveNet, RTMPose, LiteHRNet)? | Modellvergleich-Folgearbeiten der Bewegungsanalyse | Ja; Rechtefrage K2 erst danach klären. |

## Nur du kannst es tun (keine Entscheidung)

- Messung am Pixel 10 Pro XL und echte Videos (Lauf, Hantel, Kamera-Zähler), ggf. Kraftplatte oder Wegaufnehmer: `docs/r13/pixel-lenovo-anleitung.md`.
- Produktvorschauen aus dem externen Ordner in der Cloud zugänglich machen, falls das Design dagegen geprüft werden soll.

## Abfrage zu Nr. 1 (nur lesend)

```sql
select count(*) from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
   or not exists (select 1 from public.athletes a where a.user_id = u.id);
```

## Bewusst nicht erneut gefragt (entschieden)

Push auf Arbeitszweige; cloudseitige Automatisierung von Monatsforschung und Statusberichten ohne kostenpflichtige
Zusatznutzung; maximale Parallelisierung; Integration von `sp-maengel`, `sp-a11y`, `sp-p0sync`; Marke 17B; Tactical nach
Organisation (N2); Rolle «beides» samt Einwilligungswortlaut; Regeln für Abgleich und Wiederherstellung (N8, N9); kein
Merge in `main`, kein Deployment; Trainingsbereich in der Testphase als Vorschau (5.10.); Termin-Pass aus dem Verkauf;
Marktreihenfolge Deutschland, DACH, international (D12, nur ältere Produktdokumente nachzuführen); Konto ist Pflicht.
Muay Thai steht im Katalog.
