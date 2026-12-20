# R13 – Prüfliste für die menschliche Sichtprüfung

Stand: 2026-12-20 11:58 UTC. Erzeugt von `tools/motion-validation/fehleranalyse/pruefliste.mjs` aus fehleranalyse/2026-12-20.
Nur Fälle, die die automatischen Verfahren nicht auflösen. Kennung = erste 16 Zeichen der SHA-256 der Videodatei;
Bildpfade stehen nur in der lokalen Liste `/home/user/kydon-daten/_video/pruefliste.json`.

- Abweichungen insgesamt: 30
- automatisch erklärt (feste Regel, Sicherheit hoch, kein Widerspruch): 30
- offen für Menschen: 0

Automatisch erklärt heißt nicht menschlich geprüft: diese Fälle tragen weiter die Herkunft `auto_einzelmodell`.

_Derzeit keine offenen Fälle._


## Regeln

- Offen: Hauptursache «unklar» oder nicht sicher; bei der produktiven Regel Trackingverlust, Sichtbarkeit, Ansicht oder Seitentausch; Widerspruch einer blinden visuellen Prüfung zur Referenz.
- Priorität: produktive Regel +4, KI-Widerspruch +3, «unklar» +2, Auswertbarkeit fraglich +1.
- Blinde visuelle Prüfungen sind für MyDeadlift gesperrt (`kiBildpruefung: ungeklaert`); diese Quelle ist daher derzeit leer.
