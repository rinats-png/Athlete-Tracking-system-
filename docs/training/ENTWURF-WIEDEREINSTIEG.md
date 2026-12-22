# Entwurf: Wiedereinstieg nach Verletzung

Stand 22.12.2026. **Entwurf, nicht eingebaut.** In der App gibt es dazu weder Bildschirm noch Speicherfeld. Vorhanden ist nur die reine Logik `src/domain/returnToTraining.ts` mit den Prüffällen K-044 und K-045 (`tests/wiedereinstieg.spec.ts`).

## Wozu

Eine Fachperson legt fest, was die verletzte Person in welchem Umfang tun darf. KYDON hält das fest und zeigt es im Training an. KYDON gibt nichts frei, stellt keine Diagnose und schlägt keine nächste Stufe vor.

## Regeln

1. Freigabe je Aufgabe: Beweglichkeit, Kraft, Laufen, Sprint, Sprünge, Technik ohne Kontakt, Kontakt, Wettkampf. Eine Aufgabe gibt nie eine andere frei.
2. Eine Freigabe braucht Umfang, Datum und Funktion der Fachperson. Kein Name.
3. Eigene Angaben können nur anhalten. Gute Werte, abgelaufene Uhren und vergangene Tage geben nichts frei.
4. Nach einem Halt gilt erst eine später datierte Entscheidung.
5. Verdacht auf Gehirnerschütterung: am selben Tag kein Wiedereinstieg, für keine Aufgabe. Danach zählt nur eine später erteilte Freigabe. Text: «Heute kein Training mehr. Lass dich ärztlich untersuchen.»

Regel 1 bis 4 sind eigene Vorsichtsregeln, keine Aussage einer Quelle. Was Leitlinien zu einzelnen Verletzungen tragen, steht in [Teil 2 der Quellenprüfung](QUELLENPRUEFUNG-METHODEN-2.md).

Die App kann nicht prüfen, ob eine eingetragene Freigabe wirklich von einer Fachperson stammt. Das muss am Eingabefeld stehen.

## Bedienung

- Im Training eine Zeile je geplanter Aufgabe: «Laufen: 3 × 5 min locker, Physiotherapie, 10.12.» oder «Kontakt: nicht freigegeben».
- Nach der Einheit eine Frage: «Schlechter als vereinbart?» Ja hält an.
- Ein Knopf «Verdacht auf Gehirnerschütterung» während jeder Einheit.

## Was dafür nötig wäre

| Punkt | Vorschlag | Entscheidet |
|---|---|---|
| Speicherort | Eigene Liste in der verschlüsselten Gesundheitsschicht, nicht im Trainingsbestand. Neue Schemaversion | Koordination |
| Einwilligung | Eigene Kategorie in der vorhandenen Einwilligung; Widerruf räumt Gerät und Server wie bei den anderen Kategorien (K-046) | Betreiber, rechtliche Prüfung |
| Sichtbarkeit | Trainer sehen ohne gesonderte Freigabe nichts. Mit Freigabe nur den Stand je Aufgabe, nicht Reaktion oder Anlass | Betreiber, rechtliche Prüfung |
| Alter | Die Gesundheitsschicht ist ab 18. Für Jüngere bleibt der Weg geschlossen, bis er geklärt ist | Betreiber |
| Einordnung | Ob die Funktion als Medizinprodukt gelten könnte | rechtliche Prüfung |
| Texte und Regeln | Fachliche Prüfung der acht Aufgaben und des Hinweises | Fachperson |

Bis das entschieden ist, bleiben Reha-Protokolle aus dem Forschungspaket (Karten 47 bis 56) ausserhalb der App. Ein Knopf für den Verdacht auf Gehirnerschütterung ohne Speicherung wäre vorab möglich, braucht aber ebenfalls eine fachlich geprüfte Formulierung.
