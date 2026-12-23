# Einbau der veröffentlichten Messfehler

Stand 23.12.2026, Zweig `cloud/b-messfehler-verfahren`. Alle Werte sind nur maschinell gelesen und geprüft, **nicht menschlich fachgeprüft**, und nicht unabhängig abgenommen.
Lesungen und Endurteil: `welle3-bewegung.md` auf `cloud/b-messfehler`.

## Regel

Ein veröffentlichter Messfehler ergibt nur dann ein Urteil, wenn Messverfahren, Variante, Gerät und Gruppe der Messung bekannt sind und zur Quelle passen (`publishedErrorFor` in `src/domain/performanceAssessment.ts`). Unbekannt zählt wie abweichend.
Zum Verfahren gehört auch, wie viele gültige Versuche zählen und dass der beste genommen wurde. Eine vermerkte Abweichung oder ein Abbruch schliesst aus. Alles muss auch für jede frühere Messung gelten, mit der verglichen wird.
Das Gerät ist in der App freier Text. Verlangt wird deshalb bei geräteabhängigen Tests, dass es angegeben und überall dasselbe ist; ob es dem der Quelle gleicht, sagt nur das Messverfahren.
Fehlt nur eine Angabe, nennt `reliable.literatureMissing` sie. **Die Anzeige dazu fehlt noch**, weil der Auftrag auf die Fachlogik begrenzt war.
Sobald die eigene Schwankung bekannt ist (vier frühere Messungen), geht sie unverändert vor.

## Hinterlegte Werte

| Eintrag | Messfehler | Gruppe | Lizenz | Ergibt heute ein Urteil? |
|---|---|---|---|---|
| `reach_chiwaridzo_2021`, Vertikalsprung (Reichhöhe) | 0,97 cm, Grenze 2,7 cm | männlich, 16 bis 18 Jahre, Rugby, Schulliga U19, 41 Personen | CC BY 4.0 | ja: Verfahren Reichhöhe, Absprung aus dem Stand, Gerät angegeben und gleich, mindestens zwei gültige Versuche, ab der dritten Messung |
| `burpee_tai_2022`, Burpees 3 min | 2,8 Wdh. | 17 bis 30 Jahre, Elite, 20 Personen | CC BY 4.0 | **nein, seit der Regel.** Die App fragt das Verfahren nicht ab und hält nicht fest, ob ohne Liegestütz und Sprung gearbeitet wurde |
| `ift_cheng_2025`, 30-15 IFT | 0,35 km/h | männlich, 17 bis 22 Jahre, Fussball, 20 Personen | CC BY 4.0 | **nein, seit der Regel.** Die App fragt weder das Verfahren noch Untergrund und Abbruchregel ab |

Beim Reichhöhensprung steht das Niveau der Quelle nur im Text: Keine Stufe der App entspricht einer Schulliga.

## Vorher und nachher

Alle 161 Tests mit fünf Personen, jedem Messverfahren, mit und ohne volle Angaben, je eine bis acht Messungen (erfundene Reihen), durch die Fachlogik der Integration (`36a733f4`) und dieses Zweigs gerechnet:

- Ihr Urteil verlieren nur Burpees 3 min und 30-15 IFT, und nur bei der dritten und vierten Messung.
- Neu ein Urteil bekommt nur der Vertikalsprung (Reichhöhe) in der Gruppe der Quelle, ebenfalls bei der dritten und vierten Messung.
- Ab der fünften Messung ändert sich nichts, ebenso kein Urteil aus der eigenen Schwankung.

**Wie das Urteil zurückkommt:** mit der fünften Messung aus der eigenen Schwankung, oder früher, wenn die App bei Burpees Zählweise und Ausführung und beim 30-15 IFT Verfahren, Untergrund und Abbruchregel erfasst.

**Rückzüge:** Die Quelle des 30-15 IFT (PMID 41178987) ist eine eigene Messreihe und nach OpenAlex und PubMed am 23.12.2026 nicht zurückgezogen. Sie ist keine der drei zurückgezogenen Studien (PMID 38045739, 33919800, 38556845), die in einer anderen Arbeit, einer Metaanalyse, stecken. Ihr Literaturverzeichnis wurde nicht darauf geprüft.

## Nicht übernommen, und was fehlt

Beobachtungswerte speichern nur Zahl, Datum, Gerät und Notiz. Ausserdem gibt es für sie noch gar kein Urteil über Veränderungen.

| Messgrösse | Messfehler | Quelle | Fehlendes Feld |
|---|---|---|---|
| `countermovement_jump`, Kraftmessplatte | 1,3 cm (abgeleitet) | 10.1016/j.jsams.2025.09.004, CC BY 4.0 | Rechenweg der Platte (Impulsverfahren); ausserdem fehlt die Sportart der Quelle (Australian Football). Griffe für niemanden |
| `sit_and_reach_cm`, Bestwert | 1,42 cm | 10.17159/2078-516x/2021/v33i1a12220, CC BY 4.0 | Nullpunkt des Kastens, Zahl der Versuche mit Auswertung (Bestwert), Prüfer |
| `sit_and_reach_cm`, Mittel aus drei | 2,27 cm (gerechnet) | 10.3389/fphys.2022.911240, CC BY ohne Angabe der Fassung | Nullpunkt, Auswertung (Mittel aus drei), Prüfer |
| `shoulder_rom_deg`, Innenrotation | 5,84° | 10.1186/s40945-020-00084-w, CC BY 4.0 | Richtung, Seite, aktiv oder passiv, Armposition (90° Abduktion), Prüfer |
| `ankle_dorsiflexion_deg`, Knie gebeugt | 1,89° | 10.7717/peerj.11977, CC BY 4.0 | Ausführung (Ausfallschritt), Kniestellung, Seite, Prüfer |
| `ankle_dorsiflexion_deg`, Knie gestreckt | 3,2° | 10.1186/s12891-018-2113-8, CC BY 4.0 | wie oben |
