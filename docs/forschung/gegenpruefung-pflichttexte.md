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

**Vorschlag:** nach der Versuchsanlage sperren statt nach dem Ergebnis, also kein Pmax, wenn die schwerste Zusatzlast unter einem festen Anteil der Körpermasse liegt. Mit 50 % (hier 40 kg) liegt der mittlere Wert ohne die 5,8-%-Regel nahe am wahren. Auch 50 % wäre eine KYDON-Festlegung. Ohne fallende Gerade gibt es weiter keinen Wert. Der Vorbehalt «Der Messfehler ist gross» muss in jedem Fall bleiben. Das entscheidet eine Fachperson; bis dahin ist die Regel als Übergang vertretbar.

## Einmischen

Der Zweig steht auf `cloud/basis-2`. Gegen `cloud/basis-10` gibt es Konflikte in 13 Dateien, darunter `entryHints.ts`, `validation.ts`, `groupStats.ts` und `resultCaveats.ts`. Das Urteil gilt nur für den Stand davor; danach sind die Prüffälle erneut nötig.
