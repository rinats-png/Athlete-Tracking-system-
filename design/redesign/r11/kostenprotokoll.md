# R11.1 Kostenprotokoll Übungsbilder

Freigabe: höchstens **30 Credits**. Verbraucht: **16,0**. R11.1 hat 8,0 gekostet (Kontostand 1076,3 → 1068,3), die
Nachbesserung aus R11.3 ebenfalls 8,0 (1068,3 → 1060,3). Beide Kontostände wurden vorher und nachher abgefragt. Es bleiben 14 Credits, die nicht verwendet sind.

## Verfahren (neu gegenüber R9/R10)

R10 scheiterte an diesen drei Motiven mit reinem Textprompt (Seedream 5.5): das Modell zog den Rumpf beim
Pendlay-Rudern auf 45°, legte bei der Copenhagen-Adduktion die Hüfte ab und zeigte den einbeinigen Hop
zweibeinig. R11 nutzt GPT Image 2 (1K, echter Alphakanal, 1 Credit je Bild, Preis per Probelauf geprüft)
mit zwei Referenzen:

1. **Identität:** ein bereits abgenommenes eigenes Motiv desselben Athleten (`r9/originale/…`,
   `r10/originale/…`) — eigene Erzeugnisse, keine fremden Rechte.
2. **Pose:** eine selbst gezeichnete Strichfigur mit Gelenkwinkeln und Kontaktpunkten
   (`skizzen/skizze.py`, `skizzen/*.png`) — ebenfalls eigene Arbeit.

Lehre aus Lauf 1: ein Referenzbild mit ähnlicher Übung (Langhantelrudern) überstimmt die Skizze. Ab Lauf 2
diente ein neutrales Motiv (A-Skip, stehend) nur der Identität.

| Lauf | Motiv | Referenzen | Aufträge | berechnet |
|---|---|---|---:|---:|
| 1 | Pendlay-Rudern | `barbell_row` + Skizze | 2 | 2 |
| 1 | Copenhagen-Adduktion | `EX_BW_049_SEITSTUTZ` + Skizze | 2 | 1 (1 Fehllauf, erstattet) |
| 1 | Einbeiniger Hop | `EX_SPD_093_A_SKIP_B_SKIP` + Skizze | 2 | 2 |
| 2 | Pendlay-Rudern | A-Skip (nur Identität) + Skizze | 2 | 1 (1 Fehllauf, erstattet) |
| 2 | Einbeiniger Hop | A-Skip (nur Identität) + Skizze v2 | 2 | 2 |
| | | | **10** | **8** |

## Ergebnis — alle drei aufgenommen (KI-Sichtprüfung, keine Trainerfreigabe)

| Übung | Fassung | Stufe | Begründung |
|---|---|---|---|
| `EX_STR_BAR_013_PENDLAY_RUDERN` | Lauf 2 | B | Reine Seitenansicht, Rumpf etwa 20° über der Waagerechten (Langhantelrudern ≈ 45°), Hüfte weit hinten, Schienbeine senkrecht, Stange unter dem Rumpf angezogen, Scheiben frei über dem Boden. Ungenau: Ellbogen nicht ganz über Rückenhöhe, Rumpf nicht völlig waagerecht. |
| `EX_CORE_112_COPENHAGEN_ADDUKTION` | Lauf 1 | B | Unterarmstütz, Hüfte frei, Körper gerade, oberes Bein auf der Bank, unteres Bein unter der Bank angehoben. Ungenau: Auflage mit dem Fuß statt mit Innenknöchel/Unterschenkel. |
| `EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE` | Lauf 2 (a) | B | Flugphase, ein Sprungbein, Schwungbein hinten gebeugt, beidarmiger Schwung — klar vom A-Skip (Kniehub) und vom Bounding (Spreizschritt) zu unterscheiden. Ungenau: Sprungbein zeigt eher nach vorn-unten (Landevorbereitung) als nach hinten. |

## Verworfen

| Motiv | Fassung | Grund |
|---|---|---|
| Pendlay-Rudern | r11v1, r11v2 | Rumpf ≈ 40°, Stange hängt bei gestreckten Armen — vom Langhantelrudern nicht zu unterscheiden |
| Einbeiniger Hop | r11v1, r11v2 | Kniehub vorn wie beim A-Skip — Verwechslungsgefahr |
| Einbeiniger Hop | r11v4 | fachlich ebenfalls korrekt; Alternative, nicht verwendet |

Originale (1254 px) `originale/`, Ausschuss 512 px `verworfen/`, Kontaktbogen mit Nachbarmotiven bei
276/92/64/40 px hell und dunkel `kontakt/r11-neu.webp`. **Fachliche Freigabe steht aus** (separat).

## Nachbesserung nach der Bildabnahme R11.3 (6 Motive)

Die unabhängige Bildprüfung (`docs/r11/bildabnahme.md`) hat 1 × D (Bird Dog mit drei Armen; am Original
bestätigt) und 5 × C ergeben. Das Verfahren ist dasselbe wie oben: A-Skip-Motiv nur für die Identität und
eine eigene Skizze für die Pose (`skizzen/skizze2.py`). Modell GPT Image 2, 1K, transparent.

| Lauf | Motiv | Aufträge | berechnet | Ergebnis |
|---|---|---:|---:|---|
| 1 | Bird Dog | 2 | 1 | a aufgenommen (1 Fehllauf, erstattet) |
| 1 | Beinpresse | 2 | 0 | 2 Fehlläufe, erstattet |
| 1 | Open Book | 2 | 0 | 2 Fehlläufe, erstattet |
| 1 | Sprunggelenk (Knie zur Wand) | 2 | 2 | b aufgenommen; a verworfen (Fuß an der Wand, Knie nicht vor den Zehen) |
| 1 | SkiErg | 2 | 1 | b aufgenommen (1 Fehllauf, erstattet) |
| 1 | Bergsprints | 2 | 2 | b aufgenommen; a gleichwertig, nicht verwendet |
| 2 | Beinpresse | 2 | 1 | b aufgenommen (1 Fehllauf, erstattet) |
| 2 | Open Book | 2 | 0 | 2 Fehlläufe, erstattet |
| 3 | Open Book (vereinfachter Auftrag) | 2 | 1 | aufgenommen (1 Fehllauf, erstattet) |
| | | **18** | **8** | |

Stufen und Befunde: `docs/r11/bildabnahme.md`, Abschnitt «Nachbesserung». `CUTOUT_VERSION` steht jetzt auf
`r11`, damit bestehende Installationen die ersetzten Dateien neu laden.
