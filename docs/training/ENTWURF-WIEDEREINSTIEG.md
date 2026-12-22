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

6. Ein Warnzeichen sperrt alle Aufgaben, bis später neu entschieden wurde. Kein Warnzeichen ist keine Entwarnung, und die App sagt das auch so.

Diese Regeln sind eigene Vorsichtsregeln, keine Aussage einer Quelle. Was Leitlinien zu einzelnen Verletzungen tragen, steht in [Teil 2 der Quellenprüfung](QUELLENPRUEFUNG-METHODEN-2.md).

Noch nicht gelöst: Eine Freigabe lässt sich bisher nicht zurücknehmen, nur anhalten. Das muss vor einer Oberfläche entschieden sein.

Die App kann nicht prüfen, ob eine eingetragene Freigabe wirklich von einer Fachperson stammt. Das muss am Eingabefeld stehen.

## Warnzeichen

Nur Hinweise zum Handeln, keine Diagnose. Übernommen aus Teil 2 der Quellenprüfung, dort stehen die Fundstellen und Grenzen. **Nicht vollständig und von keiner Fachperson geprüft.**

| Wo | Zeichen | Was die App sagen dürfte |
|---|---|---|
| Bein, vor allem nach Knieoperation | Schmerz und Schwellung im Bein zusammen mit Atemnot oder Brustschmerz | sofort Notruf |
| Rücken | Störung von Blase, Darm oder Sexualfunktion, Taubheit im Reithosenbereich | am selben Tag in den Notfall (eigene Vorsichtsregel) |
| Sprunggelenk | Knacken beim Unfall, Fehlstellung, Taubheit oder Kribbeln, blaue, graue oder kalte Haut | sofort in den Notfall |
| Schulter | Verdacht auf Ausrenkung oder Bruch | am selben Tag in den Notfall |
| Nach Knieoperation | Fieber oder Frösteln, Eiter oder Flüssigkeit aus der Wunde, pochender Beinschmerz | dringend ärztlich |
| Schulter nach Unfall | Arm lässt sich nicht mehr heben | dringend ärztlich |
| Achillessehne | Gefühl eines Tritts von hinten, Knall oder Nachgeben an der Ferse | ärztlich abklären (eigene Vorsichtsregel) |
| Hinterer Oberschenkel | Bluterguss, tastbare Lücke, Schwäche oder Gefühlsstörung im Bein | ärztlich abklären (eigene Vorsichtsregel) |

Sprunggelenk und Knieoperation: übersetzt und gekürzt. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).

**Autonome Dysreflexie:** Bei Rückenmarkverletzung, besonders ab Höhe T6 aufwärts, brauchen plötzlicher Kopfschmerz, Schwitzen oder Hautrötung oberhalb der Verletzung rasch medizinische Hilfe. Bevor KYDON Training für Rollstuhlsport anbietet, muss dieser Hinweis samt Notfallplan fachlich geprüft in der App stehen. Heute gibt es dort kein solches Format.

## Was die Quellen nicht tragen

- Keine geprüften Tests, Grenzwerte oder Zeitpunkte für die Rückkehr. Die App zeigt deshalb keine Punktzahl, keine Ampel, kein «bestanden» und keine Wochenangabe.
- Kreuzband: Für die Rückkehrkriterien vermerkt die Leitlinie fehlende Evidenz. Die Karte des Forschungspakets sagte «unterschiedliche» Evidenz und ist falsch.
- Seitenvergleiche allein taugen nicht, auch das andere Bein kann abgebaut haben.
- Vorderer Knieschmerz: Die Aussagen gelten nur für patellofemoralen Schmerz.
- Übungen mit Luftanhalten im Wasser schlägt KYDON gar nicht vor, auch nicht mit Aufsicht.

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
