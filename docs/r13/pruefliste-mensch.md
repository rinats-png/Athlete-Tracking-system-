# R13 – Prüfliste für die menschliche Sichtprüfung

Stand: 2026-12-20 13:44 UTC. Erzeugt von `tools/motion-validation/fehleranalyse/pruefliste.mjs` aus fehleranalyse/2026-12-20.
Nur Fälle, die die automatischen Verfahren nicht auflösen. Kennung = erste 16 Zeichen der SHA-256 der Videodatei;
Bildpfade stehen nur in der lokalen Liste `/home/user/kydon-daten/_video/pruefliste.json`.

- Abweichungen insgesamt: 155
- automatisch erklärt (feste Regel, Sicherheit hoch, kein Widerspruch): 132
- offen für Menschen: 23

Automatisch erklärt heißt nicht menschlich geprüft: diese Fälle tragen weiter die Herkunft `auto_einzelmodell`.

| Nr | Prio | Video | Regel | Zeitbereich (s) | Frage | Grund |
|---|---|---|---|---|---|---|
| 1 | 6 | 34dfd2cd904f696e | deadlift (produktiv) | 0.21–3.64 | Wie viele vollständige Wiederholungen sind im Zeitbereich zu sehen, und wo liegen Beginn und Ende? | keine Regel greift sicher; deadlift: erwartet 1, erkannt 0 |
| 2 | 5 | 1fe950a8d4b26de0 | deadlift (produktiv) | 0.23–1.9 | Ist die Person im Zeitbereich vollständig sichtbar (Schulter, Hüfte, Knie, Sprunggelenk)? Ist das Video auswertbar? | Auswertbarkeit des Videos fraglich (trackingverlust); deadlift: erwartet 1, erkannt 0 |
| 3 | 5 | 4d30300dc64fb6c1 | deadlift (produktiv) | 0–3.13 | Ist die Person im Zeitbereich vollständig sichtbar (Schulter, Hüfte, Knie, Sprunggelenk)? Ist das Video auswertbar? | Auswertbarkeit des Videos fraglich (trackingverlust); deadlift: erwartet 1, erkannt 0 |
| 4 | 5 | 94582cc8bf8b49fa | deadlift (produktiv) | 0–2.3 | Dreht sich die Person im Zeitbereich, oder springt nur die Seitenzuordnung? | Auswertbarkeit des Videos fraglich (seitentausch); deadlift: erwartet 1, erkannt 2 |
| 5 | 5 | e5a17a427bd6bfb1 | deadlift (produktiv) | 0.9–2.77 | Ist die Person im Zeitbereich vollständig sichtbar (Schulter, Hüfte, Knie, Sprunggelenk)? Ist das Video auswertbar? | Auswertbarkeit des Videos fraglich (trackingverlust); deadlift: erwartet 1, erkannt 0 |
| 6 | 5 | ee280eb86030bb1a | deadlift (produktiv) | 1–2.83 | Ist die Person im Zeitbereich vollständig sichtbar (Schulter, Hüfte, Knie, Sprunggelenk)? Ist das Video auswertbar? | Auswertbarkeit des Videos fraglich (trackingverlust); deadlift: erwartet 1, erkannt 0 |
| 7 | 4 | 04196317d47f4fd2 | deadlift (produktiv) | 0.73–3.03 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 8 | 4 | 06e9aef46c600d81 | deadlift (produktiv) | 0.23–2.63 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 9 | 4 | 0b7dc1a2e5c11592 | deadlift (produktiv) | 0.37–2.8 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 10 | 4 | 21db30ca2877ef10 | deadlift (produktiv) | 0.73–2.93 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 11 | 4 | 3e71c9cd1f86b183 | deadlift (produktiv) | 0.33–2.53 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 12 | 4 | 3f06bfef1ff29520 | deadlift (produktiv) | 1–2.93 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 13 | 4 | 404b08a91fbf33b6 | deadlift (produktiv) | 0.3–2.47 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 14 | 4 | 5dffc2d3290d54e7 | deadlift (produktiv) | 0–1.73 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 15 | 4 | 893276982ff51dae | deadlift (produktiv) | 0.2–2.5 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 16 | 4 | 8dfec5debe05cf65 | deadlift (produktiv) | 0.37–2.43 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 17 | 4 | 976d1ad8ed2da812 | deadlift (produktiv) | 0.2–1.6 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 18 | 4 | b2f20a3cb166552c | deadlift (produktiv) | 0.43–2.5 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 19 | 4 | c28d7db2f05512c6 | deadlift (produktiv) | 0.8–2.2 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 20 | 4 | e5eb24612b77255b | deadlift (produktiv) | 0.2–1.9 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 21 | 4 | e640150fae5269fa | deadlift (produktiv) | 0.07–1.67 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 22 | 4 | e93e1aeec85c4d59 | deadlift (produktiv) | 0.03–2.53 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); deadlift: erwartet 1, erkannt 0 |
| 23 | 0 | c28d7db2f05512c6 | hip_hinge | 0.47–1 | Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt? | Ursache nur mit Sicherheit «mittel» (modell_abgelehnt); hip_hinge: erwartet 1, erkannt 0 |

## Regeln

- Offen: Hauptursache «unklar» oder nicht sicher; bei der produktiven Regel Trackingverlust, Sichtbarkeit, Ansicht oder Seitentausch; Widerspruch einer blinden visuellen Prüfung zur Referenz.
- Priorität: produktive Regel +4, KI-Widerspruch +3, «unklar» +2, Auswertbarkeit fraglich +1.
- Blinde visuelle Prüfungen sind für MyDeadlift gesperrt (`kiBildpruefung: ungeklaert`); diese Quelle ist daher derzeit leer.
