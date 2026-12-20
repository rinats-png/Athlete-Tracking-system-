# R13-X2 – neuronaler Zähler (C), DTW (D), Vergleich A–E, Konfidenz

Entwicklungswerkzeuge, kein Produktcode. Daten und Ergebnisse liegen außerhalb des Repositorys
(`/home/user/kydon-daten/_ergebnisse/r13-x2/`). Bericht: `docs/r13/mydeadlift-vergleich.md`, Verfahren:
`docs/r13/klassifikationsverfahren.md` (Abschnitte 2–4).

## Umgebung

```bash
uv venv /home/user/kydon-daten/_venv-neural --python 3.12
uv pip install --python /home/user/kydon-daten/_venv-neural/bin/python --torch-backend cpu numpy torch numba
```
≈ 0,9 GB (PyTorch nur CPU). Modelle werden als npz ohne Objekte gespeichert (kein pickle).

## Ablauf (aus `tools/motion-validation`, immer mit `nice`)

```bash
PY=/home/user/kydon-daten/_venv-neural/bin/python
# 1. Regelbrücke bauen (produktiver Zähler in Node, liest Produktcode nur). Im Worktree liegt node_modules
#    nur im Hauptcheckout; dann dessen esbuild nehmen.
../../node_modules/.bin/esbuild fusion/regelbruecke.ts --bundle --platform=node --format=esm \
  --alias:@=../../src --outfile=/home/user/kydon-daten/_ergebnisse/r13-x2/regelbruecke.mjs
# 2. Synthetische Vergleichsfälle (Generator tests/motion)
$PY -c "import json,sys; sys.path.insert(0,'.'); from fusion import kontrollen as K; json.dump(K.synth_spez(), open('/home/user/kydon-daten/_ergebnisse/r13-x2/synth-spez.json','w'))"
node /home/user/kydon-daten/_ergebnisse/r13-x2/regelbruecke.mjs synth /home/user/kydon-daten/_ergebnisse/r13-x2/synth-spez.json /home/user/kydon-daten/_ergebnisse/r13-x2/synth.json
# 3. Verfahren C und D (personengruppierte Kreuzvalidierung, 5 Falten)
nice $PY -m neural.training --variante real+syn      # auch: real, syn, real+syn-gross
nice $PY -m dtw.zaehler --variante bibliothek         # auch: individuell
# 3b. A auf dem Stand nach R12.19 (eigenes Bündel regelbruecke-r1219.mjs, siehe fusion/a_neu.py)
nice $PY -m fusion.a_neu
# 3c. Grenzwertanalyse der Regeln an realen Werten
nice $PY -m fusion.grenzwerte
# 3d. Nahtstellen-Kontrolle (nach dem Training von C)
nice $PY -m fusion.nahtstellen
# 4. Vergleich A–E, Baselines, Konfidenz, Abweichungen (nur gemeinsame Folgenmenge; R13-X1-Ergebnisse
#    aus _ergebnisse/mydeadlift/{altpose,optflow} werden als eigene Familien eingelesen, falls vorhanden)
nice $PY -m fusion.vergleich
# 5. Reale Punktdaten (Datensatz M, Kniebeugen-Sätze mit Zeitreferenz)
nice $PY -m fusion.kniebeuge_m
# Rechenkosten je Bild in JavaScript
node fusion/kosten.mjs 32 1,2,4,8,16 20 40
```

`--endtest` gibt es in allen Skripten; er wird erst nach Freigabe durch den Koordinator benutzt. Ohne ihn öffnet
`fusion/daten.py` keinen Eintrag der Testgruppe (S04, S07).

## Dateien

| Datei | Inhalt |
|---|---|
| `fusion/daten.py` | Zugang zu Manifest und R13-P-Ergebnissen, Sperre der Testgruppe |
| `fusion/merkmale.py` | Abtastung 15/s, Normierung nach Körperproportionen, Winkel, Bewegungsintervall |
| `fusion/kontrollen.py` | zusammengesetzte Folgen, synthetische Szenarien, fremde reale Bewegungen (C, M) |
| `fusion/falten.py` | personengruppierte Falten über alle Herkünfte |
| `fusion/regelbruecke.ts` | produktiver Regelzähler (A) und Generator in Node |
| `fusion/bewertung.py` | Kennzahlen, Zeitabgleich, Baselines |
| `fusion/konfidenz.py` | Konfidenzmerkmale, logistische Kalibrierung, Stufen |
| `fusion/vergleich.py` | Vergleich A–E, Fehlerarten, Abweichungsdateien |
| `fusion/a_neu.py` | A nach R12.19 auf identischen Folgen |
| `fusion/nahtstellen.py` | Kontrolle: zählt C Schnittstellen zusammengesetzter Folgen? |
| `fusion/grenzwerte.py` | Anforderungswerte je Zyklus, Grenzwert-Durchspiel |
| `fusion/kniebeuge_m.py` | reale Punktdaten mit Zeitreferenz (nur Zähllogik) |
| `fusion/kosten.mjs` | Rechenkosten je Bild (JS) |
| `neural/tcn.py`, `neural/training.py` | Verfahren C |
| `dtw/dtw.py`, `dtw/zaehler.py` | Verfahren D |

Ausgaben für R13-V: `abweichungen-r13v.json` (Format `[{video, verfahren, regel, erwartet, erkannt, zeitraum}]`,
nur reale Clips) für `fehleranalyse/analyse.mjs --abweichungen`; `abweichungen.json` mit Zeitmarken aller Folgen.
