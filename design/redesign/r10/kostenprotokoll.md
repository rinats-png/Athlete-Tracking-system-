# R10 Kostenprotokoll Übungsbilder

Genehmigt: Variante A, höchstens **80 Credits** einschließlich aller
Wiederholungen. Modell Seedream 5.5, 1:1, 2K, transparenter Hintergrund,
1,0 Credit je Bild. Prompts: `prompts.json` (erzeugt von `serie.py`),
Originale `originale/<schlüssel>-original-2048.webp`, Ausschuss
`verworfen/<schlüssel>-v<fassung>-512.webp`, Kontaktbögen `kontakt/`.

| Lauf | Batch | request_id | Bilder | Credits | Summe |
|---|---|---|---:|---:|---:|
| Los 1 | `rb_6GausSS8WeTIWiTyN6zSbTJq` | `kydon-r10-los1-01` | 21 | 21 | 21 |
| Los 2 + 3 Nachschüsse Los 1 | `rb_cqr0Ku5Z-_ZpozYr4LvDKW-o` | `kydon-r10-los2-01` | 24 | 24 | 45 |
| Los 3 + 4 Nachschüsse Los 2 | `rb_a4CrnsmFJaXEdhbdjMN_cGrt` | `kydon-r10-los3-01` | 26 | 26 | 71 |
| letzter Nachschuss Los 3 | `rb_CPsp8WVyBUE49vrgoc3upnnX` | `kydon-r10-los4-01` | 5 | 5 | **76** |

Kontostand vor R10 1152,3 → nach R10 **1076,3** (Differenz 76,0).
Rest des Budgets: 4 Credits, nicht verwendet.

## Ergebnis

- 64 Restmotive geplant, **61 aufgenommen**, 3 zurückgestellt.
- 76 Bilder erzeugt: 61 aufgenommen, 15 verworfen (Trefferquote 80 %).
- Vorrang laut Auftrag: Aktives Beinschwingen im ersten Anlauf, A-/B-Skip im
  zweiten (gezeigt: A-Skip, Kniehub mit angezogenem Fuß).

## Verworfen (15)

| Motiv | Fassung | Grund |
|---|---|---|
| A-/B-Skip | v1 | Schwungbein barfuß, Fuß gestreckt statt angezogen |
| Bear Crawl | v1 | Knie am Boden |
| Copenhagen-Adduktion | v1 | Hüfte liegt auf der Bank |
| Copenhagen-Adduktion | v2 | keine Stütze unter dem Unterarm, beide Beine auf der Bank |
| Copenhagen-Adduktion | v3 | Hüfte wieder auf der Bankkante |
| Pendlay-Rudern | v1, v2 | Rumpf 45° statt waagerecht — nicht vom Langhantelrudern zu unterscheiden |
| Ruderergometer | v1 | Schwungrad hinter dem Athleten, Kette in beide Richtungen |
| Isometrischer Mid-Thigh Pull | v1 | aufrecht, Knie und Hüfte gestreckt — wirkt wie Lockout |
| Einbeiniger Hop | v1 | beide Beine zusammen (zweibeinig) |
| Einbeiniger Hop | v2 | drei Füße sichtbar |
| Bounding | v1 | Laufschritt mit Bodenkontakt, vom Sprint nicht zu unterscheiden |
| Drop Landing | v1 | sitzt auf der Box |
| Squat Jump | v1 | aufrecht stehend, keine Hocke |
| Clean Pull | v1 | flach stehend wie Kreuzheben-Lockout, kein Streckzug |

## Zurückgestellt (3) — bleiben beim neutralen Ersatzbild

| Übung | Anläufe | Empfehlung |
|---|---:|---|
| `EX_STR_BAR_013_PENDLAY_RUDERN` | 2 | Foto oder präzise Schemazeichnung; das Modell zieht den Rumpf stets auf 45° |
| `EX_CORE_112_COPENHAGEN_ADDUKTION` | 3 | Schemazeichnung (Stützpunkte Unterarm + Knie/Unterschenkel) |
| `EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE` | 2 | Foto oder Schemazeichnung |

## Anmerkungen zu aufgenommenen Motiven (KI-Sichtprüfung)

- Dips: mittlere statt tiefster Position. Klimmzug Untergriff: Kinn etwa auf
  Stangenhöhe. Taube: hinteres Knie leicht angehoben. Diamant-Liegestütz:
  Hände etwas vor dem Kopf.
- Snatch-Grip-Deadlift: Griff breit, Stange auf Oberschenkelmitte statt
  Hüftbeuge. Windmill: Blick zur Kamera statt zur Kugel.
- Mid-Thigh Pull (v2): Sicherungsstangen nicht sichtbar, Haltung stimmt.
- Countermovement Jump: Arme vorn statt weit hinten.
- Clean Pull (v2): Fersen gehoben, Schulterzug schwach.
- Seitwärts-Shuffle/Crossover zeigt den Shuffle; Umsetzen und Stoßen zeigt das
  Umsetzen; Reißen tiefe Hocke, Power Snatch Viertelhocke (unterscheidbar).
- `EX_STR_ACC_033` (Name «Hip Thrust Maschine/Sissy Squat», Inhalt
  Kabel-Beinbeuger) als stehender Kabel-Beinbeuger dargestellt — Namens-
  inkonsistenz in der Registry, fachlich zu klären.

**Fachliche Freigabe aller Motive steht aus** (ausdrücklich separat).
