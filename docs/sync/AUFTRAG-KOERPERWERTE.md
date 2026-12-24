# Auftrag: Tagesregel für Körperwerte und Profil

Stand: 24. Dezember 2026. **Nicht begonnen.** Für die nächste Sitzung, die als einzige am Abgleichkern schreibt. Grundlage: `cloud/p0-a2-integration-2`. Solange das offen ist, bleibt P0-A2 offen.

## Der Verlust

Startwert 970043, einer von 900. Körperfett 14 % steht im Konto. Gerät A leert ihn, Gerät B trägt 14 neu ein, Gerät C hat inzwischen ohne Netz 14 auf 15 geändert. C überschreibt die neue 14 ohne Frage.

Ursache: `mergeFields` in `src/domain/syncMerge.ts` vergleicht den Fingerabdruck des Werts mit dem gemeinsamen Stand. Geht ein Wert weg und kommt gleich wieder, sieht das aus wie «dort unverändert» (`th === bh`), und es gilt der hiesige. Mehr Vergleichen hilft nicht, es fehlt die Kennung des Eintrags.

Fester Fall, heute als erwarteter Fehler: `tests/bekannte-reste.spec.ts`, «gleich wieder eingetragen». Mit dem Tagebuch ist derselbe Ablauf grün. **Zuerst `test.fail` entfernen und rot sehen.** Danach auch `KYDON_SAAT=970043 KYDON_LAEUFE=1` mit `sync-zufall`, «durcheinander».

## Was schon da ist

| Baustein | Ort | Für Körperwerte |
|---|---|---|
| Regeln T1 bis T5, Vereinigen | `src/domain/syncDay.ts` | Rechenkern, vermutlich unverändert; die Feldliste ist auf das Tagebuch zugeschnitten |
| Eingaben eintragen | `src/domain/trackDays.ts` | gleiches Muster, über `measuredOn` statt `day` |
| Kurzform im Gerätespeicher | `src/domain/dayPack.ts` | ebenso nötig, sonst wird der Speicher bei zwölf Personen voll |
| Vergleich, Fragen, Antworten | `src/domain/syncDays.ts` | **nicht übertragbar**: rechnet mit Zeilen und Revisionen. Körperwerte liegen im Dokument des Athleten, also in `mergeDocuments` |
| Listen im Bestand | `athlete.tage`, Schema 54 | eigenes Verzeichnis je Messtag, Version 55, `null` = noch nicht verglichen |

## Vor dem ersten Commit klären

1. **Alte App daneben.** Schreibt eine App ohne die Listen das Dokument zurück, fehlen sie danach. Beim Tagebuch ergänzt sie ein Auslöser am Server (T3 und T5, Migration `20261223100000`, nicht eingespielt). Für das Dokument gibt es nichts Entsprechendes. Entweder ein zweiter Auslöser oder der bekannte Rest wird benannt. Ein Auslöser ist eine Entscheidung des Betreibers.
2. **Gesundheitsangaben.** Körperfett und Ruhepuls fallen ohne Einwilligung heraus (`sensitiveData.ts`). Die Listen dürfen sie dann ebenfalls nicht tragen, sonst gehen sie auf diesem Weg hinaus. Beim Tagebuch waren das die Funde TR1, TD und TE.
3. **Umstellung.** Listen erst beim ersten Vergleich mit dem Konto, nicht beim Aktualisieren. Sonst kommt Geleertes still zurück (`TAGESREGEL.md`, Punkt 3).
4. **Löschmarken.** Ein ganzer gelöschter Messtag läuft über `deletions` («biometrics/Tag»). Festlegen, was gilt, wenn Marke und Liste sich widersprechen.
5. **Gewicht nie leer.** Die App speichert keinen Körperwert ohne Gewicht; das Zusammenführen darf keinen erzeugen.
6. **Weitere Wege, die Körperwerte anfassen:** `documentMerge.ts` (Team), `restore.ts` und `restoreApply.ts` (Zurückspielen), `unsent.ts`, in `sync.ts` das Übernehmen beim Einrichten und das Räumen nach Widerruf.

## Fertig, wenn

- der feste Fall und 970043 grün sind, jeder neue Fall vorher rot war;
- Bestände der Fassungen 43, 54 und eine Datei ohne Listen verlustfrei übernommen sind;
- je ein Fall für Widerruf, Team, Zurückspielen und alte App daneben vorliegt;
- mindestens 900 neue Zufallsläufe ohne Fund und die Prüfdateien des Abgleichs grün sind;
- eine andere Sitzung es nachgeprüft hat. Der Nachbau allein genügt für eine Abnahme nicht.

## Das Profil hat dieselbe Lücke

Derselbe Ablauf mit der Körpergrösse (180, geleert, wieder 180, daneben 181) geht ebenso ohne Frage verloren; der Fall steht neben dem der Körperwerte. Beide laufen durch `mergeFields`. Eine Lösung nur je Messtag reicht darum nicht. Angaben am Athleten und Trainingsblöcke gehen denselben Weg, sind aber nicht einzeln geprüft.

Kleinere Möglichkeit, noch nicht untersucht: statt voller Listen je Feld eine Kennung des letzten Eintrags mitführen und in den gemeinsamen Stand aufnehmen. Dann fiele der Rückweg über «leer» auf. Ob das bei verlorenen Antworten trägt, muss die Zufallsprüfung zeigen.
