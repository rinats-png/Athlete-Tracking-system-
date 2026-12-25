# Auftrag: Tagesregel für Körperwerte und Profil

Stand: 24. Dezember 2026. **Umgesetzt auf `cloud/p0-a5-koerperwerte`, nur im Nachbau geprüft, keine Abnahme.** Es fehlen der echte lokale Stapel und die Nachprüfung durch eine andere Sitzung. Der ursprüngliche Auftrag steht unten unverändert.

## Umgesetzt

Gewählt ist die kleinere Möglichkeit vom Ende des Auftrags: keine Listen, sondern je Feld eine **Kennung der letzten Eingabe** (`src/domain/entryStamps.ts`, Schlüssel `eintrag` am Datensatz). Sie zählt im Fingerabdruck mit. Geleert und gleich wieder eingetragen ist damit eine andere Fassung, und es wird gefragt. Das gilt für alles, was Feld für Feld verglichen wird: Körperwert, Profil, Athletenangaben, Trainingsblock. Alle hatten die Lücke.

Zu den sechs Fragen des Auftrags:

1. **Alte App daneben.** Kein Auslöser, keine Server-Migration. Eine App bis Fassung 54 fasst ein Dokument der Fassung 55 nicht an. Rest: Hat sie es geschrieben, bevor eine neue App es anhob, tragen ihre Werte keine Kennung und werden wie bisher nur nach dem Wert verglichen.
2. **Gesundheitsangaben.** Fällt ein Feld ohne Einwilligung heraus, geht seine Kennung mit.
3. **Umstellung.** Die Migration 54 auf 55 hebt nur die Fassung. Werte ohne Kennung bleiben gültig und bekommen erst bei der nächsten Eingabe eine.
4. **Löschmarken.** Unverändert; ein ganzer Messtag läuft weiter über `deletions`.
5. **Gewicht nie leer.** Unverändert; die Kennungen ändern keinen Wert.
6. **Weitere Wege.** Eine Antwort «meine Fassung» bekommt eine neue Kennung, sonst entstünde dieselbe Lücke über Antworten. Team und Zurückspielen haben je einen Fall.

Tragen zwei Geräte unabhängig denselben Wert ein, wird nicht gefragt; beide Kennungen bleiben stehen.

### Geprüft (nachgebauter Server)

| Prüfung | Ergebnis |
|---|---|
| Typen, `npm run security` | sauber; 4 mässige Hinweise von npm |
| `bekannte-reste`, `sync-kennung`, `reste-datensaetze`, je zwölfmal | 456 von 456 wie erwartet, davon zwei Fälle als erwarteter Fehler (Messergebnis, Training) |
| 29 Prüfdateien des Abgleichs ohne Browser | 548 grün; 15 Fälle, die eine Seite brauchen, liefen im Browserlauf |
| 35 Prüfdateien mit Browser | 484 wie erwartet, 1 übersprungen (`r11-integritaet:149`, verlangt einen anderen Bau) |
| Startwert 970043 | grün, vorher rot |
| Zufallsläufe ab 2200000 | 900 von 900 |
| Zufallsläufe ab 970040 und ab 2100000 | 339 von 340, siehe Startwert 2100217 unten |

Zu den Fassungen 43 und 54, zu Widerruf, Team, Zurückspielen und alter App gibt es je einen Fall in `tests/sync-kennung.spec.ts`. Eine der vier Gruppen ab 2200000 brach beim ersten Mal wegen Speichermangel ab und lief allein wiederholt durch. **Nicht gelaufen:** der echte lokale Stapel und die Prüffälle ausserhalb des Abgleichs.

### Bekannte Reste

- **Zurückgehaltenes (KE, MT-1, MT-2):** Hängt an einem Vergleichsstück Gesundheitsnahes (Termin mit Tagesform, Entscheidung mit gesundheitsnahem Anlass, Erledigung mit Puls oder Beschwerden), hat die Kennung zwei Hälften, `reist~bleibt` (`domain/travelling.ts`). Eine rein gesundheitsnahe Eingabe ändert nur die zweite, und die geht ohne Einwilligung nicht ins Konto.
- **Überflüssige Frage** (Startwert 2100217): Zu einem Körperwert erscheint eine Frage, in der auf der anderen Seite nichts steht. Verloren geht nichts. Der Stand davor (`a617c6f8`) verhält sich gleich.

## Nachtrag: ganze Datensätze (Schema 56)

Messergebnis, Trainingseinheit, Termin, Mahlzeit und alles Übrige, das als Ganzes verglichen wird, hatten dieselbe Lücke. Sie tragen jetzt eine einzige Kennung je Datensatz, unter demselben Namen. Fälle: `tests/reste-datensaetze.spec.ts`, vorher rot.

- Wer etwas löscht oder ändert und es zurückstellt, bevor es jemand erfuhr, hat nichts gesagt: Eine Löschung anderswo gilt dann ohne Frage, wie bisher.
- Die Einordnung der neuen Felder (`tests/abgleichFelder.ts`) fehlte im ersten Stand (`d304e49e`), `abgleich-felder` war dort rot. Behoben in `6b205898`.

| Prüfung am Stand mit Schema 56 (Nachbau) | Ergebnis |
|---|---|
| 159 Prüfdateien ohne Browser | 2742 wie erwartet, 13 übersprungen |
| 47 Prüfdateien mit Browser | 599 wie erwartet, 1 übersprungen, 2 rot; danach 20 davon erneut am Endstand: 308 wie erwartet, 1 übersprungen |
| Zufallsläufe ab 2400000 | 900 von 900 |

Diese Zahlen gelten für `97e5a7a2`. Die zwei roten (Rundreise Export und Import, Startpaket 1523 KB) sind behoben: Ein neuer Eintrag bekommt keine Kennung, und die Übersicht vor dem ersten Ergebnis wird nachgeladen (1467 KB).

| Prüfung mit geteilter Kennung (KE, MT-1, MT-2; Nachbau) | Ergebnis |
|---|---|
| 161 Prüfdateien ohne Browser | 2759 wie erwartet, 13 übersprungen, 1 wegen Speichermangel abgebrochen (`tagesregel-modell`), einzeln wiederholt: wie erwartet |
| Zufallsläufe der Fremdprüfung ab 5000, ein Konto | Datensätze 250 von 250, Körperwerte 250 von 250 |
| Zufallsläufe im Team (`fremdpruefung-datensaetze`, `fremdpruefung-koerperwerte`), je 250 | kein Verlust |
| `sync-zufall` ab 2500000, 900 Läufe | grün |
| Prüfdateien mit Browser, 1024 Fälle | 1012 wie erwartet, 2 übersprungen, 10 rot. Zwei davon ein echter Rückschritt (`startKette`: Startseite ohne Messung wartete auf ein nachgeladenes Paket), im folgenden Commit behoben. Acht unter hoher Nebenlast, einzeln wiederholt wie erwartet |

Folgestand (Löschen über `delete_person`, Verlustfall beim Aktualisieren, Startseite), alles gegen den nachgebauten Server:

| Prüfung | Ergebnis |
|---|---|
| 163 Prüfdateien ohne Browser, Server mit `delete_person` | 2762 wie erwartet, 14 übersprungen, 3 rot: Die Fälle passten ihren Augenblick am alten Löschweg ab; angepasst, wiederholt grün |
| Prüfdateien mit Löschfällen, Server ohne die Funktion | 882 wie erwartet |
| Abgleich mit Browser (9 Dateien) | 210 wie erwartet |
| Startseite, Übersicht, Diagnostik mit Browser (12 Dateien) | 121 wie erwartet |

Der volle Kernlauf entstand vor der Änderung zum Verlustfall; danach liefen die davon betroffenen Dateien erneut.

# Der ursprüngliche Auftrag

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
