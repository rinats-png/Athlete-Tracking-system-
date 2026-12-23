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

## Einmischen

Der Zweig steht auf `cloud/basis-2`. Gegen `cloud/basis-10` gibt es Konflikte in 13 Dateien, darunter `entryHints.ts`, `validation.ts`, `groupStats.ts` und `resultCaveats.ts`. Das Urteil gilt nur für den Stand davor; danach sind die Prüffälle erneut nötig.
