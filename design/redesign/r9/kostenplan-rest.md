# Kostenplan restliche Datenbankübungen (NICHT freigegeben)

Stand nach R9 (19.12.): 64 von 128 Datenbankübungen haben einen Freisteller; alle 59 Übungen, die in den
Plan-Vorlagen vorkommen, sind abgedeckt (100 % der Planverwendungen). Offen sind **64 Übungen**, die nur in
Datenbank, Suche und eigenen Plänen erscheinen; sie zeigen bis dahin das neutrale Ersatzbild
(`/bilder/kydon-neutral*.svg`), ausführliche Anleitungen weiter die Sequenz, wo eine existiert (5 von 64).

Dieser Plan ist **ein Vorschlag**. Es wird nichts erzeugt, bevor der Auftraggeber ihn ausdrücklich freigibt.

## Preisgrundlage

Seedream 5.5, 2K, 1:1, transparent, ohne Referenzbild: **1,0 Credit** je Auftrag (R9-Probelauf,
1 Credit = 0,03 $). Ausschussquote R9: 13 von 75 Aufträgen verworfen (17 %), dazu 1 Motiv ohne Ersatz.

## Restliche Übungen nach Bereich

| Bereich | Anzahl | Übungen | Erwartetes Risiko |
|---|---:|---|---|
| Langhantel | 5 | Power Clean, Zercher-Kniebeuge, Pendlay-Rudern, Snatch-Grip-Kreuzheben, Ausfallschritt mit Langhantel | Power Clean: Frontablage (Fehlerbild aus R9) |
| Kurzhantel, Kabel, Maschine | 2 | Beinstrecker, Beinbeuger am Kabel stehend | Maschine bei 40 px lesbar halten |
| Körpergewicht | 9 | Chin-up, Dips, Diamant-Liegestütz, Pike Push-up, Pistol Squat, Mountain Climbers, Hängendes Beinheben, Bärengang, Superman | **Chin-up nur im Untergriff** (Handflächen zum Gesicht) — darf nie wie der Klimmzug aussehen |
| Plyometrie | 11 | Tiefsprung, CMJ, Standweitsprung, Hockstrecksprung, Hürden-Hops, einbeiniger Hop, Bounding, seitliche Bounds, Drop Landing, Schlittensprint, Squat Jump | viele Sprünge sehen in einer Phase gleich aus; Box/Hürde als Unterscheidung nötig |
| Olympisches Gewichtheben | 8 | Reißen, Umsetzen und Stoßen, Power Snatch, Clean/Snatch Pull, Push Press, Split Jerk, Overhead Squat, Muscle Snatch | hoch: Griffbreite, Frontablage, Stange über Kopf |
| Kettlebell | 5 | KB Snatch, KB Clean & Press, KB Front Rack Squat, KB Windmill, einbeiniges KB-RDL | mittel |
| Sprint, Agilität | 8 | Maximalsprint, Bergsprint, reaktive Agilität, Leiterdrills, A-/B-Skip, Abbremsen, Seitwärts-Shuffle, reaktive Ball-/Partnerspiele | Partner- und Reaktionsübungen sind mit **einem** Athleten nicht darstellbar |
| Mobilität | 4 | 90/90 Hip Switch, Taube, Katze-Kuh, **Aktives Beinschwingen** (in R9 aussortiert) | Beinschwingen: Stütze vollständig, Standbein gestreckt, neue Formulierung |
| Rumpf | 5 | Copenhagen-Adduktion, Kabel-Woodchop, Stir the Pot, Knee Raise → Toes-to-Bar, Russian Twist | Kabel und Ball vollständig zeigen |
| Kondition, funktionell | 7 | Ruderergometer, SkiErg, Air Bike, Sandsack tragen, Schlitten rückwärts ziehen, Medizinball-Brustwurf, IMTP | Geräte groß und markenfrei |

## Varianten

| Variante | Motive | Rücklage | Obergrenze | ≈ US-$ |
|---|---:|---:|---:|---:|
| A — alle 64 | 64 | 16 (25 %, höher als R9 wegen Gewichtheben und Sprüngen) | **80 Credits** | 2,40 |
| B — ohne die zwei Partner-/Reaktionsübungen (bleiben neutral) | 62 | 15 | **77 Credits** | 2,31 |
| C — nur was Nutzer sicher zuerst sehen (Körpergewicht, Langhantel, Kettlebell, Kondition, Rumpf: 33) | 33 | 8 | **41 Credits** | 1,23 |

Kontostand nach R9: 1152,3 Credits — jede Variante ist gedeckt.

## Ablauf (wie R9)

Drei Lose nach Bereich, Probelauf für den Preis, `max_credits` 1 je Auftrag, feste `request_id`
(`kydon-r10-<los>-01`), KI-Sichtprüfung je Los (keine Expertenfreigabe), `freisteller.py`, Schlüssel in
`EXERCISE_CUTOUT_KEYS`, Prüffall, Kontaktbogen 40/64/92 px hell/dunkel, Commit je Los. Gewichtheben und
Frontablage in strenger Seitenansicht mit der R9-Formulierung «Olympic rack: elbows high and forward».
