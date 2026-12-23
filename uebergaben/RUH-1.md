# Übergabe RUH-1 (Training)

Ziel: Ruhetag (Nr. 30) und b-kunstzahlen zur Abnahme bringen.

SHA: cloud/b-ruhetag-2 c888d94c (auf basis-8 0027ec56); cloud/b-kunstzahlen 9e69e788 (enthält integration 0567e080).

Stand: Ruhetag Endurteil «Übernahme Ja»; Montagsbrief −1 behoben (c888d94c, 174/1, berichtigt 8/8). b-kunstzahlen: K1–K7 behoben (f2bac7c1, 9e69e788), Nachprüfung bei Wissenschaftssitzung offen. Nichts abgenommen.

Befund/Rest:
1. Beim Einbau Stufen 53, 54 vor Ruhetag (54→55); persistence-Stufenkette bis dahin absichtlich rot.
2. Fünf Fälle rot mit VITE_TRAINING_PLAN=on (4 abnahme-training, 1 trainingAudit), schon auf 818e8c7d: prüfen, dass bei «on» abgewiesen wird (docs/offen.md auf cloud/b-methoden-17-20-sperre).
3. abnahme-trainer-formeln (8.820) rot schon auf integration 0567e080; auf b-ruhetag-2 berichtigt (tests/abnahme-ruhetag.spec.ts).
4. Ungeprüft: Formulierungsdienst mit Fakten «basis»; a11y-axe unvollständig; kein voller Lauf.
5. Spanisch mischt AU/UA; Cockpit zeigt noch «Vollständigkeit N %».

Verworfen: b-ruhetag (3a4033c1) direkt einmischen (p0-gesamt-Linie); availability.ts ändern (Betreiber: bleibt).

Nächster Schritt: Nachprüfbefund zu f2bac7c1/9e69e788 bearbeiten, dann Punkt 2.
