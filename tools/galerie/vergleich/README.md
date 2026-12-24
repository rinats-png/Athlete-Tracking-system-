# Vergleich Vorher / Referenz / Ist

Referenz und fertige Vergleiche gehören **nicht ins Repository**; alle Ausgaben in einen Ordner ausserhalb (`$A`).
Vorher-Stand `566c7e11`, Ist-Stand der verschickten Bilder `1232db2c`. Daten: die eingebaute Demo, Uhr fest auf 23.12.2026, 09:30.

```bash
# je Stand in einem eigenen Arbeitsbaum bauen (ergibt /tmp/dist-vorher, /tmp/dist-ist samt .env)
bash bau.sh <baum-566c7e11> vorher && bash bau.sh <baum-ist> ist
python3 -I entpacke.py $A/ref <teil1.zip> <teil2.zip> <teil3.zip>      # ergibt before/ und after/<nr>.webp
for s in vorher ist; do
  node tools/galerie/aufnahme.mjs /tmp/dist-$s $A/$s --port 4763 --nur start,diagnostik,ergebnis,testdetails,profil,trainer
  # *.spec.ts.txt vorübergehend als tests/zz_*.spec.ts in den Arbeitsbaum des Stands legen, danach löschen
  SHOT=$A/$s KYDON_DIST=/tmp/dist-$s KYDON_PORT=4763 npx playwright test tests/zz_satz.spec.ts tests/zz_uhr.spec.ts \
    --project=phone --workers=1 --trace off
done
python3 -I vergleich.py 001 "Start Athlet" $A/vorher $A/ist $A/ref start $A/vergleich
```

| Nr. | Aufnahme | Nr. | Aufnahme |
|---|---|---|---|
| 001 | start | 056 | profil |
| 002 | diagnostik | 098 | trainer |
| 007 | ergebnis | 102 | timer-laeuft |
| 013 | testdetails | 104 | satz |

Im Vorher-Stand fehlen einzelne Prüfkennungen der Satzerfassung und der Uhr; die Aufnahmeskripte dort bei Bedarf anpassen.
Die Skripte wurden für die Ablage bereinigt (Pfade als Argumente) und in dieser Form nicht erneut ausgeführt.
