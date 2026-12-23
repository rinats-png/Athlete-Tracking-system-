# Gegenprüfung: Pflichtangaben und Texte

Stand `cloud/b-texte-pflicht` bcc6760f, 23.12.2026. Unbeteiligte KI-Sitzung, keine Freigabe durch eine Fachperson, keine muttersprachliche Prüfung.

**Ergebnis: Nein, erst Punkt 1 beheben. Alles andere stimmt.**

## Geprüft

- **5,8 %:** richtig. Lindberg 2021, Tabelle 3, nennt für Pmax im Squat Jump mit Flugzeit 4,4 % (Test 1–2) und 5,8 % (Test 3–4), [DOI](https://doi.org/10.1371/journal.pone.0245791) (Volltext über PubMed). Als KYDON-Festlegung gekennzeichnet. Übliche Sprünge (80 kg, 35 cm ohne Last) mit 0/10, 0/20, 0/40 und 0/20/40 kg behalten ihr Profil.
- **Strecke:** Pflicht bei neuen Messungen, Vorbelegung nur aus derselben Variante, mit Hinweis. Eine alte Messung ohne Strecke nennt die fehlende Vorgabe.
- **Haftungssatz und Preistext:** entsprechen den Betreiberentscheiden 29 und 33.
- **«ohne Einstufung»:** richtig, denn es kann eine Orientierung geben.
- **Übersetzungen** in sieben Sprachen: Sinn und Zahlen stimmen.
- 186 Prüffälle aus neun Dateien bestanden, Typprüfung und Sprachdateien ohne Befund. Die ganze Suite lief nicht.

## Mängel

1. **Falscher Grund beim Sprungprofil.** Fällt die Höhe mit Last sehr stark, hat das Profil gar keine fallende Gerade. Beispiel: 80 kg, 40 cm ohne Last, 24 cm mit 20 kg. Es erscheint trotzdem «Ein halber Ableseschritt an den Sprunghöhen würde Pmax stark verändern». Kein Wert ist richtig, der Grund nicht. Vorschlag: für diesen Fall «Aus diesen Sprüngen ergibt sich kein Kraft-Geschwindigkeits-Profil. Prüfe Lasten und Sprunghöhen.», dazu ein Prüffall.
2. **Klein:** «Frag KYDON» sagt weiter «{{count}} Dimensionen haben keine Vergleichswerte» (`dimsNoReference`). Gezählt werden Achsen ohne Einstufung, auch solche mit Orientierung. Besser: «{{count}} Dimensionen sind gemessen, aber ohne Einstufung.»

## Die 5,8-%-Regel selbst

**Rechnerisch richtig und besser als die alte 1-cm-Grenze. Als alleinige Sperre rate ich ab, denn sie sortiert nach dem Ergebnis.** Sie lässt vor allem Sprünge durch, deren Rechnung zufällig ein steiles Profil ergibt. Der angezeigte Wert ist dann zu tief, obwohl er geprüft aussieht.

Eigene Rechnung: 80 kg, Abdruckweg 35 cm, Tagesfehler der Sprunghöhe 0,9 bis 1,7 cm wie bei Lindberg 2021, je 20 000 Durchgänge ([Ausgabe](formeln/sprungprofil-ablese.txt), `scripts/forschung/sprungprofil-ablese.mjs`). Beispiel ist eine schnelle Person mit wahrem Pmax 31,5 W/kg:

| Lasten | bekommt einen Wert | mittlerer Wert mit Regel | ohne Regel | mit Regel mehr als 10 % daneben |
|---|---|---|---|---|
| 0/10 kg | 17 % | 25,8 | 34,5 | 100 % |
| 0/20 kg | 32 % | 25,8 | 32,0 | 94 % |
| 0/40 kg | 58 % | 28,5 | 32,0 | 48 % |
| 0/30/60 kg | 73 % | 30,2 | 31,8 | 35 % |

Bei zwei kraftbetonteren Profilen (Pmax 27,0 und 27,6) verzerrt die Regel ab 0/40 kg kaum; 1 bis 17 % der Werte liegen dort mehr als 10 % daneben.

Die Koordination folgt dem Vorschlag, nach der Versuchsanlage zu sperren statt nach dem Ergebnis. Die Schwelle steht im nächsten Abschnitt.

## Mindestlast für das Sprungprofil

**Vorschlag: Pmax, F0 und v0 nur, wenn die grösste Zusatzlast mindestens 50 % der Körpermasse beträgt.** Die Anleitung nennt schon heute 25 % und 50 %.

Zwölf gedachte Profile (25, 35 und 45 cm ohne Last, v0 2,4 bis 4,5 m/s), 80 kg, Abdruckweg 35 cm, je 20 000 Durchgänge, ohne 5,8-%-Regel ([Ausgabe](formeln/sprungprofil-mindestlast.txt), `scripts/forschung/sprungprofil-mindestlast.mjs`). Jede Zahl gilt für das ungünstigste Profil:

| grösste Zusatzlast | Verzerrung, zwei Lasten | Verzerrung, drei Lasten | keine fallende Gerade, zwei / drei Lasten |
|---|---|---|---|
| 12,5 % | 18,6 % | 117,8 % | 20,8 / 35,3 % |
| 20 % | 7,5 % | 22,6 % | 9,2 / 14,4 % |
| 25 % | 5,2 % | 14,2 % | 4,8 / 7,4 % |
| 30 % | 3,7 % | 8,2 % | 2,1 / 3,4 % |
| 40 % | 2,3 % | 5,0 % | 0,4 / 0,7 % |
| **50 %** | **1,9 %** | **3,6 %** | **0,0 / 0,0 %** |
| 60 % | 1,2 % | 3,0 % | 0,0 / 0,0 % |
| 75 % | 1,3 % | 1,8 % | 0,0 / 0,0 % |

Verzerrung heisst: Abweichung des mittleren Werts (Median) vom wahren Pmax.

- **Warum 50 %:** Es ist die kleinste gerechnete Last, bei der auch im ungünstigsten Profil praktisch immer eine fallende Gerade entsteht und die Verzerrung unter dem veröffentlichten Variationskoeffizienten von 4,4 % bleibt. Diese zwei Kriterien habe ich gewählt; die Schwelle ist hergeleitet, aber eine KYDON-Festlegung.
- **Drei Lasten** brauchen keine eigene Schwelle. Die mittlere Last verbessert das Ergebnis hier nicht, es zählt die grösste.
- **Körpermasse und Abdruckweg** (55 bis 110 kg, 30 bis 42 cm) ändern das Bild nicht.
- **Spielraum:** 2,5 kg für übliche Scheiben, also Last ≥ 0,5 × Körpermasse − 2,5 kg. Sonst fiele jemand mit 81 kg und 40 kg Last heraus. Auch das ist eine Festlegung.

**Was die Schwelle nicht leistet:** Der einzelne Wert streut weiter stark. Im mittleren der zwölf Profile liegen bei 50 % noch rund 41 % der Werte mehr als 10 % daneben, im ungünstigsten 70 %. Das ist eher zu streng gerechnet, denn die Fehler sind je Sprung unabhängig angenommen. Trifft ein grosser Teil alle Sprünge eines Tages gleich, sinkt die Streuung deutlich, und mit Lindbergs fünf Lasten kommen ähnliche Werte heraus wie in der Studie. Die Verzerrung bei 50 % bleibt auch dann klein. Der Vorbehalt «Der Messfehler ist gross» muss deshalb bleiben, ebenso der Verzicht auf Bestleistung und Ziel.

**Nicht dazu auffordern, schwerer zu springen.** Wer 50 % nicht sicher beherrscht, bekommt kein Profil; die Sprunghöhen bleiben. Ob 50 % für Jugendliche und Ungeübte vertretbar sind, klärt eine Fachperson.

## Einmischen

Der Zweig steht auf `cloud/basis-2`. Gegen `cloud/basis-10` gibt es Konflikte in 13 Dateien, darunter `entryHints.ts`, `validation.ts`, `groupStats.ts` und `resultCaveats.ts`. Das Urteil gilt nur für den Stand davor; danach sind die Prüffälle erneut nötig.
