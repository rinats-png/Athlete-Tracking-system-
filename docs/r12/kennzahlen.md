# Kennzahlen der Bewegungserkennung (R12.19b)

<!-- erzeugt von tests/motion/kennzahlen.spec.ts (MOTION_KENNZAHLEN=1), nicht von Hand ändern -->

Synthetisch (Stufe 3), keine realen Aufnahmen, keine Referenzmessung, kein Echtgerät. Zähler a8f76c56fe81cd5f, Generator f0905b7b650ed1de. Vorher: Zähler vor R12.19b, gleiche Fälle (`docs/r12/kennzahlen-r12-18.json`).

«Unterstützt»: Ansichten, die die Regel bewertet (Regelansicht; schräg nur, wenn das Modell schräg trägt). Präzision und Trefferquote beziehen sich auf die eigene Regel der Bewegung; fremde Regeln stehen getrennt als Fehlzählquote je Paar. «Modell»: angenommene Rauschprofile, nicht an den Posenmodellen gemessen (tests/motion/pruefdaten.ts).

### abstimmung — Abstimmungsdaten (zum Einstellen benutzt), Herkunft synthetisch

| | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| vorher: alle Bedingungen | 1032 | 8256 | 6495 | 6313 | 182 | 1943 | 97,2 % | 76,5 % | 0,856 | 18,2 % | 60,9 % | 1,966 |
| vorher: unterstützt | 861 | 6888 | 6455 | 6276 | 179 | 612 | 97,2 % | 91,1 % | 0,941 | 6,3 % | 72,5 % | 0,814 |
| nachher: alle Bedingungen | 1032 | 8256 | 6624 | 6438 | 186 | 1818 | 97,2 % | 78,0 % | 0,865 | 16,6 % | 61,7 % | 1,911 |
| nachher: unterstützt | 861 | 6888 | 6584 | 6401 | 183 | 487 | 97,2 % | 92,9 % | 0,95 | 4,5 % | 73,5 % | 0,748 |

Entwicklungsziele (unterstützt): Präzision ≥ 98,0 % → 97,2 %; Trefferquote ≥ 95,0 % → 92,9 %; exakte Sätze ≥ 95,0 % → 73,5 %; fremde Paare über 10,0 %: 54 (alle Ansichten), 53 (unterstützte Ansichten).

#### Nach Übung

| Übung | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| ausfallschritt | 43 | 344 | 319 | 276 | 43 | 68 | 86,5 % | 80,2 % | 0,832 | 10,0 % | 25,6 % | 2,442 |
| ausfallschritt (unterstützt) | 36 | 288 | 319 | 276 | 43 | 12 | 86,5 % | 95,8 % | 0,909 | 2,2 % | 30,6 % | 1,361 |
| bankdruecken | 43 | 344 | 276 | 272 | 4 | 72 | 98,6 % | 79,1 % | 0,878 | 18,4 % | 69,8 % | 1,767 |
| bankdruecken (unterstützt) | 40 | 320 | 276 | 272 | 4 | 48 | 98,6 % | 85,0 % | 0,913 | 11,9 % | 75,0 % | 1,3 |
| bizepscurl | 43 | 344 | 286 | 282 | 4 | 62 | 98,6 % | 82,0 % | 0,895 | 16,6 % | 69,8 % | 1,535 |
| bizepscurl (unterstützt) | 36 | 288 | 286 | 282 | 4 | 6 | 98,6 % | 97,9 % | 0,982 | 1,9 % | 83,3 % | 0,278 |
| butterfly | 43 | 344 | 315 | 312 | 3 | 32 | 99,0 % | 90,7 % | 0,947 | 0,0 % | 86,0 % | 0,814 |
| butterfly (unterstützt) | 39 | 312 | 315 | 312 | 3 | 0 | 99,0 % | 100,0 % | 0,995 | 0,0 % | 94,9 % | 0,077 |
| clean_and_jerk | 43 | 344 | 53 | 53 | 0 | 291 | 100,0 % | 15,4 % | 0,267 | 83,0 % | 14,0 % | 6,767 |
| clean_and_jerk (unterstützt) | 3 | 24 | 24 | 24 | 0 | 0 | 100,0 % | 100,0 % | 1 | 0,0 % | 100,0 % | 0 |
| crunch | 43 | 344 | 285 | 281 | 4 | 63 | 98,6 % | 81,7 % | 0,894 | 17,9 % | 74,4 % | 1,558 |
| crunch (unterstützt) | 40 | 320 | 285 | 281 | 4 | 39 | 98,6 % | 87,8 % | 0,929 | 11,9 % | 80,0 % | 1,075 |
| dips | 43 | 344 | 277 | 273 | 4 | 71 | 98,6 % | 79,4 % | 0,88 | 14,0 % | 69,8 % | 1,744 |
| dips (unterstützt) | 36 | 288 | 277 | 273 | 4 | 15 | 98,6 % | 94,8 % | 0,967 | 4,8 % | 83,3 % | 0,528 |
| frontkniebeuge | 43 | 344 | 276 | 267 | 9 | 77 | 96,7 % | 77,6 % | 0,861 | 19,8 % | 60,5 % | 1,953 |
| frontkniebeuge (unterstützt) | 36 | 288 | 276 | 267 | 9 | 21 | 96,7 % | 92,7 % | 0,947 | 4,5 % | 72,2 % | 0,778 |
| hampelmann | 43 | 344 | 308 | 304 | 4 | 40 | 98,7 % | 88,4 % | 0,933 | 9,9 % | 74,4 % | 1,023 |
| hampelmann (unterstützt) | 39 | 312 | 308 | 304 | 4 | 8 | 98,7 % | 97,4 % | 0,98 | 0,9 % | 82,1 % | 0,308 |
| hip_thrust | 43 | 344 | 276 | 272 | 4 | 72 | 98,6 % | 79,1 % | 0,878 | 20,6 % | 69,8 % | 1,767 |
| hip_thrust (unterstützt) | 36 | 288 | 276 | 272 | 4 | 16 | 98,6 % | 94,4 % | 0,965 | 5,7 % | 83,3 % | 0,556 |
| kabelrudern | 43 | 344 | 272 | 268 | 4 | 76 | 98,5 % | 77,9 % | 0,87 | 13,7 % | 67,4 % | 1,86 |
| kabelrudern (unterstützt) | 36 | 288 | 272 | 268 | 4 | 20 | 98,5 % | 93,1 % | 0,957 | 4,6 % | 80,6 % | 0,667 |
| kb_clean_press | 43 | 344 | 289 | 287 | 2 | 57 | 99,3 % | 83,4 % | 0,907 | 3,8 % | 62,8 % | 1,326 |
| kb_clean_press (unterstützt) | 39 | 312 | 289 | 287 | 2 | 25 | 99,3 % | 92,0 % | 0,955 | 1,3 % | 69,2 % | 0,641 |
| kettlebell_swing | 43 | 344 | 275 | 274 | 1 | 70 | 99,6 % | 79,7 % | 0,885 | 12,6 % | 67,4 % | 1,651 |
| kettlebell_swing (unterstützt) | 40 | 320 | 275 | 274 | 1 | 46 | 99,6 % | 85,6 % | 0,921 | 12,6 % | 72,5 % | 1,175 |
| klimmzug | 43 | 344 | 278 | 272 | 6 | 72 | 97,8 % | 79,1 % | 0,875 | 9,6 % | 23,3 % | 1,721 |
| klimmzug (unterstützt) | 39 | 312 | 278 | 272 | 6 | 40 | 97,8 % | 87,2 % | 0,922 | 0,6 % | 25,6 % | 1,077 |
| kniebeuge | 43 | 344 | 268 | 263 | 5 | 81 | 98,1 % | 76,5 % | 0,86 | 20,9 % | 60,5 % | 1,907 |
| kniebeuge (unterstützt) | 36 | 288 | 268 | 263 | 5 | 25 | 98,1 % | 91,3 % | 0,946 | 5,8 % | 72,2 % | 0,722 |
| kreuzheben | 43 | 344 | 284 | 276 | 8 | 68 | 97,2 % | 80,2 % | 0,879 | 13,3 % | 62,8 % | 1,767 |
| kreuzheben (unterstützt) | 36 | 288 | 284 | 276 | 8 | 12 | 97,2 % | 95,8 % | 0,965 | 4,0 % | 75,0 % | 0,556 |
| latzug | 43 | 344 | 322 | 311 | 11 | 33 | 96,6 % | 90,4 % | 0,934 | 7,7 % | 79,1 % | 1,023 |
| latzug (unterstützt) | 39 | 312 | 322 | 311 | 11 | 1 | 96,6 % | 99,7 % | 0,981 | 0,3 % | 87,2 % | 0,308 |
| liegestuetz | 43 | 344 | 278 | 272 | 6 | 72 | 97,8 % | 79,1 % | 0,875 | 18,0 % | 65,1 % | 1,814 |
| liegestuetz (unterstützt) | 36 | 288 | 278 | 272 | 6 | 16 | 97,8 % | 94,4 % | 0,961 | 4,7 % | 77,8 % | 0,611 |
| rudern_vorgebeugt | 43 | 344 | 280 | 274 | 6 | 70 | 97,9 % | 79,7 % | 0,879 | 17,7 % | 53,5 % | 1,721 |
| rudern_vorgebeugt (unterstützt) | 36 | 288 | 280 | 274 | 6 | 14 | 97,9 % | 95,1 % | 0,965 | 2,6 % | 63,9 % | 0,5 |
| rumaenisches_kreuzheben | 43 | 344 | 285 | 280 | 5 | 64 | 98,2 % | 81,4 % | 0,89 | 18,5 % | 69,8 % | 1,605 |
| rumaenisches_kreuzheben (unterstützt) | 40 | 320 | 285 | 280 | 5 | 40 | 98,2 % | 87,5 % | 0,925 | 12,5 % | 75,0 % | 1,125 |
| schulterdruecken | 43 | 344 | 277 | 268 | 9 | 76 | 96,8 % | 77,9 % | 0,863 | 11,3 % | 62,8 % | 1,837 |
| schulterdruecken (unterstützt) | 35 | 280 | 266 | 260 | 6 | 20 | 97,7 % | 92,9 % | 0,952 | 1,8 % | 74,3 % | 0,743 |
| situp | 43 | 344 | 259 | 255 | 4 | 89 | 98,5 % | 74,1 % | 0,846 | 14,5 % | 67,4 % | 2,163 |
| situp (unterstützt) | 36 | 288 | 259 | 255 | 4 | 33 | 98,5 % | 88,5 % | 0,932 | 4,3 % | 80,6 % | 1,028 |
| strecksprung | 43 | 344 | 315 | 282 | 33 | 62 | 89,5 % | 82,0 % | 0,856 | 12,4 % | 60,5 % | 2,116 |
| strecksprung (unterstützt) | 36 | 288 | 315 | 282 | 33 | 6 | 89,5 % | 97,9 % | 0,935 | 3,1 % | 72,2 % | 0,972 |
| thruster | 43 | 344 | 271 | 264 | 7 | 80 | 97,4 % | 76,7 % | 0,858 | 20,8 % | 65,1 % | 1,977 |
| thruster (unterstützt) | 36 | 288 | 271 | 264 | 7 | 24 | 97,4 % | 91,7 % | 0,945 | 5,5 % | 77,8 % | 0,806 |

#### Nach Ansicht

| Ansicht | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| frontal | 264 | 2112 | 1647 | 1615 | 32 | 497 | 98,1 % | 76,5 % | 0,86 | 13,1 % | 58,0 % | 1,981 |
| frontal (unterstützt) | 213 | 1704 | 1647 | 1615 | 32 | 89 | 98,1 % | 94,8 % | 0,964 | 0,8 % | 71,8 % | 0,54 |
| schraeg | 72 | 576 | 142 | 139 | 3 | 437 | 97,9 % | 24,1 % | 0,387 | 74,4 % | 19,4 % | 6,028 |
| schraeg (unterstützt) | 27 | 216 | 115 | 115 | 0 | 101 | 100,0 % | 53,2 % | 0,695 | 44,0 % | 40,7 % | 3,741 |
| schraeg_hinten | 24 | 192 | 51 | 51 | 0 | 141 | 100,0 % | 26,6 % | 0,42 | 70,5 % | 25,0 % | 5,875 |
| schraeg_hinten (unterstützt) | 9 | 72 | 40 | 40 | 0 | 32 | 100,0 % | 55,6 % | 0,715 | 44,4 % | 55,6 % | 3,556 |
| seitlich | 648 | 5184 | 4648 | 4497 | 151 | 687 | 96,8 % | 86,7 % | 0,915 | 10,1 % | 69,0 % | 1,262 |
| seitlich (unterstützt) | 595 | 4760 | 4646 | 4495 | 151 | 265 | 96,7 % | 94,4 % | 0,955 | 3,8 % | 75,1 % | 0,666 |
| seitlich_rechts | 24 | 192 | 136 | 136 | 0 | 56 | 100,0 % | 70,8 % | 0,829 | 24,0 % | 70,8 % | 2,333 |
| seitlich_rechts (unterstützt) | 17 | 136 | 136 | 136 | 0 | 0 | 100,0 % | 100,0 % | 1 | 0,0 % | 100,0 % | 0 |

#### Nach Bildrate

| Bildrate | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 10 | 24 | 192 | 183 | 183 | 0 | 9 | 100,0 % | 95,3 % | 0,976 | 4,0 % | 91,7 % | 0,375 |
| 10 (unterstützt) | 23 | 184 | 183 | 183 | 0 | 1 | 100,0 % | 99,5 % | 0,997 | 0,0 % | 95,7 % | 0,043 |
| 15 | 24 | 192 | 183 | 183 | 0 | 9 | 100,0 % | 95,3 % | 0,976 | 4,0 % | 91,7 % | 0,375 |
| 15 (unterstützt) | 23 | 184 | 183 | 183 | 0 | 1 | 100,0 % | 99,5 % | 0,997 | 0,0 % | 95,7 % | 0,043 |
| 24 | 24 | 192 | 184 | 184 | 0 | 8 | 100,0 % | 95,8 % | 0,979 | 3,8 % | 95,8 % | 0,333 |
| 24 (unterstützt) | 23 | 184 | 184 | 184 | 0 | 0 | 100,0 % | 100,0 % | 1 | 0,0 % | 100,0 % | 0 |
| 30 | 936 | 7488 | 5890 | 5705 | 185 | 1783 | 96,9 % | 76,2 % | 0,853 | 18,0 % | 58,7 % | 2,068 |
| 30 (unterstützt) | 769 | 6152 | 5850 | 5668 | 182 | 484 | 96,9 % | 92,1 % | 0,944 | 5,1 % | 70,9 % | 0,832 |
| 60 | 24 | 192 | 184 | 183 | 1 | 9 | 99,5 % | 95,3 % | 0,974 | 3,8 % | 87,5 % | 0,417 |
| 60 (unterstützt) | 23 | 184 | 184 | 183 | 1 | 1 | 99,5 % | 99,5 % | 0,995 | 0,0 % | 91,3 % | 0,087 |

#### Nach Modell (Rauschprofil)

| Modell (Rauschprofil) | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| full | 984 | 7872 | 6239 | 6080 | 159 | 1792 | 97,5 % | 77,2 % | 0,862 | 17,4 % | 61,5 % | 1,95 |
| full (unterstützt) | 815 | 6520 | 6199 | 6043 | 156 | 477 | 97,5 % | 92,7 % | 0,95 | 4,8 % | 73,7 % | 0,745 |
| rauschen 0.012 | 24 | 192 | 186 | 183 | 3 | 9 | 98,4 % | 95,3 % | 0,968 | 3,8 % | 83,3 % | 0,5 |
| rauschen 0.012 (unterstützt) | 23 | 184 | 186 | 183 | 3 | 1 | 98,4 % | 99,5 % | 0,989 | 0,0 % | 87,0 % | 0,174 |
| rauschen 0.025 | 24 | 192 | 199 | 175 | 24 | 17 | 87,9 % | 91,1 % | 0,895 | 3,9 % | 50,0 % | 1,708 |
| rauschen 0.025 (unterstützt) | 23 | 184 | 199 | 175 | 24 | 9 | 87,9 % | 95,1 % | 0,914 | 0,8 % | 52,2 % | 1,435 |

#### Nach Körperbau

| Körperbau | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| gross_langarmig | 48 | 384 | 319 | 319 | 0 | 65 | 100,0 % | 83,1 % | 0,908 | 12,1 % | 81,3 % | 1,354 |
| gross_langarmig (unterstützt) | 40 | 320 | 319 | 319 | 0 | 1 | 100,0 % | 99,7 % | 0,998 | 0,0 % | 97,5 % | 0,025 |
| klein_breit | 48 | 384 | 240 | 238 | 2 | 146 | 99,2 % | 62,0 % | 0,763 | 26,8 % | 56,3 % | 3,083 |
| klein_breit (unterstützt) | 30 | 240 | 240 | 238 | 2 | 2 | 99,2 % | 99,2 % | 0,992 | 0,0 % | 90,0 % | 0,133 |
| langbeinig | 48 | 384 | 238 | 236 | 2 | 148 | 99,2 % | 61,5 % | 0,759 | 26,1 % | 52,1 % | 3,125 |
| langbeinig (unterstützt) | 30 | 240 | 238 | 236 | 2 | 4 | 99,2 % | 98,3 % | 0,987 | 0,0 % | 83,3 % | 0,2 |
| langer_rumpf | 48 | 384 | 231 | 230 | 1 | 154 | 99,6 % | 59,9 % | 0,748 | 37,8 % | 56,3 % | 3,188 |
| langer_rumpf (unterstützt) | 32 | 256 | 222 | 222 | 0 | 34 | 100,0 % | 86,7 % | 0,929 | 11,6 % | 81,3 % | 1,063 |
| mittel | 840 | 6720 | 5596 | 5415 | 181 | 1305 | 96,8 % | 80,6 % | 0,88 | 14,8 % | 61,8 % | 1,733 |
| mittel (unterstützt) | 729 | 5832 | 5565 | 5386 | 179 | 446 | 96,8 % | 92,4 % | 0,945 | 4,9 % | 70,8 % | 0,822 |

#### Nach Störung

| Störung | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| bildzeit:luecken | 24 | 192 | 182 | 180 | 2 | 12 | 98,9 % | 93,8 % | 0,963 | 3,9 % | 75,0 % | 0,583 |
| bildzeit:luecken (unterstützt) | 23 | 184 | 182 | 180 | 2 | 4 | 98,9 % | 97,8 % | 0,983 | 0,0 % | 78,3 % | 0,261 |
| bildzeit:ohnePerson5 | 24 | 192 | 183 | 183 | 0 | 9 | 100,0 % | 95,3 % | 0,976 | 3,8 % | 91,7 % | 0,375 |
| bildzeit:ohnePerson5 (unterstützt) | 23 | 184 | 183 | 183 | 0 | 1 | 100,0 % | 99,5 % | 0,997 | 0,0 % | 95,7 % | 0,043 |
| bildzeit:unregelmaessig | 24 | 192 | 183 | 182 | 1 | 10 | 99,5 % | 94,8 % | 0,971 | 3,8 % | 83,3 % | 0,458 |
| bildzeit:unregelmaessig (unterstützt) | 23 | 184 | 183 | 182 | 1 | 2 | 99,5 % | 98,9 % | 0,992 | 0,0 % | 87,0 % | 0,13 |
| bildzeit:verlust20 | 24 | 192 | 184 | 183 | 1 | 9 | 99,5 % | 95,3 % | 0,974 | 3,8 % | 87,5 % | 0,417 |
| bildzeit:verlust20 (unterstützt) | 23 | 184 | 184 | 183 | 1 | 1 | 99,5 % | 99,5 % | 0,995 | 0,0 % | 91,3 % | 0,087 |
| kamera:formatGewechselt | 24 | 192 | 185 | 183 | 2 | 9 | 98,9 % | 95,3 % | 0,971 | 3,8 % | 87,5 % | 0,458 |
| kamera:formatGewechselt (unterstützt) | 23 | 184 | 185 | 183 | 2 | 1 | 98,9 % | 99,5 % | 0,992 | 0,0 % | 91,3 % | 0,13 |
| kamera:hoch | 24 | 192 | 132 | 123 | 9 | 69 | 93,2 % | 64,1 % | 0,76 | 28,7 % | 45,8 % | 3,25 |
| kamera:hoch (unterstützt) | 23 | 184 | 132 | 123 | 9 | 61 | 93,2 % | 66,8 % | 0,778 | 25,9 % | 47,8 % | 3,043 |
| kamera:nah | 24 | 192 | 153 | 151 | 2 | 41 | 98,7 % | 78,6 % | 0,875 | 7,7 % | 75,0 % | 1,625 |
| kamera:nah (unterstützt) | 23 | 184 | 153 | 151 | 2 | 33 | 98,7 % | 82,1 % | 0,896 | 3,5 % | 78,3 % | 1,348 |
| kamera:tief | 24 | 192 | 174 | 172 | 2 | 20 | 98,9 % | 89,6 % | 0,94 | 9,1 % | 75,0 % | 0,917 |
| kamera:tief (unterstützt) | 23 | 184 | 174 | 172 | 2 | 12 | 98,9 % | 93,5 % | 0,961 | 5,5 % | 78,3 % | 0,609 |
| kamera:versetzt | 24 | 192 | 118 | 117 | 1 | 75 | 99,2 % | 60,9 % | 0,755 | 37,6 % | 16,7 % | 3,083 |
| kamera:versetzt (unterstützt) | 23 | 184 | 116 | 115 | 1 | 69 | 99,1 % | 62,5 % | 0,767 | 37,1 % | 17,4 % | 2,957 |
| keine | 552 | 4416 | 3124 | 3087 | 37 | 1329 | 98,8 % | 69,9 % | 0,819 | 24,1 % | 63,9 % | 2,464 |
| keine (unterstützt) | 401 | 3208 | 3086 | 3052 | 34 | 156 | 98,9 % | 95,1 % | 0,97 | 3,7 % | 87,0 % | 0,474 |
| stoerung:mitten | 24 | 192 | 174 | 169 | 5 | 23 | 97,1 % | 88,0 % | 0,923 | 3,7 % | 62,5 % | 1,083 |
| stoerung:mitten (unterstützt) | 23 | 184 | 174 | 169 | 5 | 15 | 97,1 % | 91,8 % | 0,944 | 0,0 % | 65,2 % | 0,783 |
| stoerung:vorNach | 24 | 192 | 181 | 162 | 19 | 30 | 89,5 % | 84,4 % | 0,869 | 5,1 % | 41,7 % | 1,708 |
| stoerung:vorNach (unterstützt) | 23 | 184 | 181 | 162 | 19 | 22 | 89,5 % | 88,0 % | 0,887 | 0,9 % | 43,5 % | 1,435 |
| stoerung:zufall | 24 | 192 | 168 | 163 | 5 | 29 | 97,0 % | 84,9 % | 0,905 | 4,6 % | 45,8 % | 1,417 |
| stoerung:zufall (unterstützt) | 23 | 184 | 168 | 163 | 5 | 21 | 97,0 % | 88,6 % | 0,926 | 0,8 % | 47,8 % | 1,13 |
| stoerung:zweitePerson | 24 | 192 | 179 | 179 | 0 | 13 | 100,0 % | 93,2 % | 0,965 | 5,2 % | 75,0 % | 0,542 |
| stoerung:zweitePerson (unterstützt) | 23 | 184 | 179 | 179 | 0 | 5 | 100,0 % | 97,3 % | 0,986 | 1,0 % | 78,3 % | 0,217 |
| teilwdh:0.3 | 24 | 192 | 200 | 183 | 17 | 9 | 91,5 % | 95,3 % | 0,934 | 3,5 % | 58,3 % | 1,083 |
| teilwdh:0.3 (unterstützt) | 23 | 184 | 200 | 183 | 17 | 1 | 91,5 % | 99,5 % | 0,953 | 0,0 % | 60,9 % | 0,783 |
| teilwdh:0.5 | 24 | 192 | 214 | 182 | 32 | 10 | 85,0 % | 94,8 % | 0,896 | 4,0 % | 33,3 % | 1,583 |
| teilwdh:0.5 (unterstützt) | 23 | 184 | 214 | 182 | 32 | 2 | 85,0 % | 98,9 % | 0,914 | 0,0 % | 34,8 % | 1,304 |
| teilwdh:0.7 | 24 | 192 | 226 | 183 | 43 | 9 | 81,0 % | 95,3 % | 0,876 | 3,9 % | 8,3 % | 2,083 |
| teilwdh:0.7 (unterstützt) | 23 | 184 | 226 | 183 | 43 | 1 | 81,0 % | 99,5 % | 0,893 | 0,0 % | 8,7 % | 1,826 |
| verdeckung:arm_nah | 24 | 192 | 166 | 164 | 2 | 28 | 98,8 % | 85,4 % | 0,916 | 11,5 % | 50,0 % | 1,25 |
| verdeckung:arm_nah (unterstützt) | 23 | 184 | 166 | 164 | 2 | 20 | 98,8 % | 89,1 % | 0,937 | 8,0 % | 52,2 % | 0,957 |
| verdeckung:bein_nah | 24 | 192 | 168 | 166 | 2 | 26 | 98,8 % | 86,5 % | 0,922 | 12,8 % | 54,2 % | 1 |
| verdeckung:bein_nah (unterstützt) | 23 | 184 | 168 | 166 | 2 | 18 | 98,8 % | 90,2 % | 0,943 | 9,2 % | 56,5 % | 0,696 |
| verdeckung:handgelenke | 24 | 192 | 167 | 164 | 3 | 28 | 98,2 % | 85,4 % | 0,914 | 10,6 % | 62,5 % | 1,292 |
| verdeckung:handgelenke (unterstützt) | 23 | 184 | 167 | 164 | 3 | 20 | 98,2 % | 89,1 % | 0,934 | 7,0 % | 65,2 % | 1 |
| verdeckung:unterkoerper | 24 | 192 | 163 | 162 | 1 | 30 | 99,4 % | 84,4 % | 0,913 | 15,3 % | 54,2 % | 1,292 |
| verdeckung:unterkoerper (unterstützt) | 23 | 184 | 163 | 162 | 1 | 22 | 99,4 % | 88,0 % | 0,934 | 11,8 % | 56,5 % | 1 |

#### Nach Tempo

| Tempo | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 984 | 7872 | 6256 | 6071 | 185 | 1801 | 97,0 % | 77,1 % | 0,859 | 17,3 % | 60,3 % | 1,986 |
| 1 (unterstützt) | 815 | 6520 | 6216 | 6034 | 182 | 486 | 97,1 % | 92,5 % | 0,947 | 4,8 % | 72,3 % | 0,788 |
| 0.6 | 24 | 192 | 183 | 183 | 0 | 9 | 100,0 % | 95,3 % | 0,976 | 3,9 % | 91,7 % | 0,375 |
| 0.6 (unterstützt) | 23 | 184 | 183 | 183 | 0 | 1 | 100,0 % | 99,5 % | 0,997 | 0,0 % | 95,7 % | 0,043 |
| 1.7 | 24 | 192 | 185 | 184 | 1 | 8 | 99,5 % | 95,8 % | 0,976 | 3,8 % | 91,7 % | 0,375 |
| 1.7 (unterstützt) | 23 | 184 | 185 | 184 | 1 | 0 | 99,5 % | 100,0 % | 0,997 | 0,0 % | 95,7 % | 0,043 |

#### Fremde Regeln: Fehlzählquote je Paar

58 fremde Paare mit Zählungen, 7 mit Quote ≥ 50 %, 54 über 10 %. Quote = Zählungen / wahre Wiederholungen (Störungen: je Satz).

| Regel | Bewegung | Art | Sätze | gezählt | Quote | Quote unterstützt | vorher |
|---|---|---|---:|---:|---:|---:|---:|
| jumping_jack | satzvorbereitung | fremd | 6 | 6 | 100,0 % | 150,0 % | 100,0 % |
| back_squat | strecksprung | verwandt | 6 | 32 | 66,7 % | 200,0 % | 66,7 % |
| front_squat | strecksprung | verwandt | 6 | 32 | 66,7 % | 200,0 % | 66,7 % |
| jumping_jack | dehnen | fremd | 6 | 4 | 66,7 % | 100,0 % | 66,7 % |
| lat_pulldown | klimmzug | verwandt | 6 | 32 | 66,7 % | 100,0 % | 66,7 % |
| shoulder_press | latzug | fremd | 6 | 32 | 66,7 % | 100,0 % | 66,7 % |
| hip_hinge | kb_clean_press | fremd | 6 | 31 | 64,6 % | 96,9 % | 64,6 % |
| shoulder_press | thruster | verwandt | 6 | 30 | 62,5 % | 87,5 % | 62,5 % |
| lunge | strecksprung | fremd | 6 | 29 | 60,4 % | 181,3 % | 60,4 % |
| lat_pulldown | schulterdruecken | fremd | 6 | 28 | 58,3 % | 87,5 % | 58,3 % |
| hip_hinge | zufall | fremd | 6 | 3 | 50,0 % | 75,0 % | 50,0 % |
| lat_pulldown | thruster | fremd | 6 | 23 | 47,9 % | 71,9 % | 47,9 % |
| back_squat | aufheben | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| back_squat | frontkniebeuge | verwandt | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| back_squat | hinsetzen_aufstehen | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| back_squat | thruster | verwandt | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| bent_over_row | bankdruecken | fremd | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| bent_over_row | liegestuetz | fremd | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| biceps_curl | handy | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| biceps_curl | zufall | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| crunch | situp | verwandt | 6 | 16 | 33,3 % | 50,0 % | 33,3 % |
| deadlift | clean_and_jerk | fremd | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| dip | handtuch | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| dip | trinken | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| dip | zufall | fremd | 6 | 2 | 33,3 % | 100,0 % | 50,0 % |
| front_squat | aufheben | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| front_squat | hinsetzen_aufstehen | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| front_squat | kniebeuge | verwandt | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| front_squat | thruster | verwandt | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| hip_hinge | kettlebell_swing | verwandt | 6 | 16 | 33,3 % | 50,0 % | 33,3 % |
| lunge | aufheben | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| lunge | frontkniebeuge | fremd | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| lunge | hinsetzen_aufstehen | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| lunge | kniebeuge | fremd | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| lunge | thruster | fremd | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| push_up | rudern_vorgebeugt | fremd | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| shoulder_press | clean_and_jerk | fremd | 6 | 16 | 33,3 % | 6,3 % | 41,7 % |
| squat_jump | aufheben | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| squat_jump | frontkniebeuge | fremd | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| squat_jump | hinsetzen_aufstehen | fremd | 6 | 2 | 33,3 % | 100,0 % | 33,3 % |
| squat_jump | kniebeuge | fremd | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| squat_jump | thruster | fremd | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| thruster | clean_and_jerk | fremd | 6 | 16 | 33,3 % | 100,0 % | 56,3 % |
| thruster | frontkniebeuge | verwandt | 6 | 16 | 33,3 % | 100,0 % | 33,3 % |
| bench_press | crunch | fremd | 6 | 15 | 31,3 % | 46,9 % | 31,3 % |
| bent_over_row | crunch | fremd | 6 | 15 | 31,3 % | 93,8 % | 31,3 % |
| crunch | glute_bridge | fremd | 6 | 14 | 29,2 % | 43,8 % | 29,2 % |
| crunch | hip_thrust | fremd | 6 | 14 | 29,2 % | 43,8 % | 29,2 % |
| deadlift | rumaenisches_kreuzheben | verwandt | 6 | 14 | 29,2 % | 87,5 % | 29,2 % |
| hip_thrust | situp | fremd | 6 | 14 | 29,2 % | 87,5 % | 29,2 % |
| lat_pulldown | kniebeuge | fremd | 6 | 14 | 29,2 % | 43,8 % | 29,2 % |
| sit_up | glute_bridge | fremd | 6 | 14 | 29,2 % | 87,5 % | 29,2 % |
| sit_up | hip_thrust | fremd | 6 | 14 | 29,2 % | 87,5 % | 29,2 % |
| back_squat | ablegen | fremd | 6 | 1 | 16,7 % | 50,0 % | 16,7 % |
| back_squat | ausfallschritt | fremd | 6 | 8 | 16,7 % | 50,0 % | 16,7 % |
| back_squat | step_up | fremd | 6 | 8 | 16,7 % | 50,0 % | 16,7 % |
| biceps_curl | hinsetzen_aufstehen | fremd | 6 | 1 | 16,7 % | 50,0 % | 16,7 % |
| front_squat | ablegen | fremd | 6 | 1 | 16,7 % | 50,0 % | 16,7 % |
| front_squat | ausfallschritt | fremd | 6 | 8 | 16,7 % | 50,0 % | 16,7 % |
| front_squat | step_up | fremd | 6 | 8 | 16,7 % | 50,0 % | 16,7 % |
| hip_hinge | ablegen | fremd | 6 | 1 | 16,7 % | 25,0 % | 16,7 % |
| lunge | ablegen | fremd | 6 | 1 | 16,7 % | 50,0 % | 16,7 % |
| squat_jump | ablegen | fremd | 6 | 1 | 16,7 % | 50,0 % | 16,7 % |
| squat_jump | ausfallschritt | fremd | 6 | 8 | 16,7 % | 50,0 % | 16,7 % |
| squat_jump | step_up | fremd | 6 | 8 | 16,7 % | 50,0 % | 16,7 % |
| thruster | ausfallschritt | fremd | 6 | 8 | 16,7 % | 50,0 % | 16,7 % |
| deadlift | kettlebell_swing | verwandt | 6 | 4 | 8,3 % | 25,0 % | 8,3 % |
| hip_hinge | rudern_vorgebeugt | fremd | 6 | 2 | 4,2 % | 6,3 % | 4,2 % |
| sit_up | crunch | verwandt | 6 | 2 | 4,2 % | 12,5 % | 4,2 % |
| biceps_curl | strecksprung | fremd | 6 | 1 | 2,1 % | 6,3 % | 2,1 % |
| hip_thrust | crunch | fremd | 6 | 1 | 2,1 % | 6,3 % | 2,1 % |
| pull_up | kniebeuge | fremd | 6 | 1 | 2,1 % | 3,1 % | 29,2 % |
| thruster | strecksprung | fremd | 6 | 0 | 0,0 % | 0,0 % | 66,7 % |
| shoulder_press | klimmzug | fremd | 6 | 0 | 0,0 % | 0,0 % | 58,3 % |
| back_squat | clean_and_jerk | fremd | 6 | 0 | 0,0 % | 0,0 % | 56,3 % |
| front_squat | clean_and_jerk | fremd | 6 | 0 | 0,0 % | 0,0 % | 56,3 % |
| lunge | clean_and_jerk | fremd | 6 | 0 | 0,0 % | 0,0 % | 56,3 % |
| squat_jump | clean_and_jerk | fremd | 6 | 0 | 0,0 % | 0,0 % | 52,1 % |
| thruster | aufheben | fremd | 6 | 0 | 0,0 % | 0,0 % | 33,3 % |
| thruster | hinsetzen_aufstehen | fremd | 6 | 0 | 0,0 % | 0,0 % | 33,3 % |
| thruster | kniebeuge | verwandt | 6 | 0 | 0,0 % | 0,0 % | 33,3 % |
| shoulder_press | kniebeuge | fremd | 6 | 0 | 0,0 % | 0,0 % | 31,3 % |
| thruster | ablegen | fremd | 6 | 0 | 0,0 % | 0,0 % | 16,7 % |
| thruster | step_up | fremd | 6 | 0 | 0,0 % | 0,0 % | 16,7 % |
| pull_up | bankdruecken | fremd | 6 | 0 | 0,0 % | 0,0 % | 12,5 % |

### pruefung — Prüfdaten (unabhängig, NIE zum Einstellen benutzt), Herkunft synthetisch

| | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| vorher: alle Bedingungen | 288 | 2304 | 1115 | 1091 | 24 | 1213 | 97,8 % | 47,4 % | 0,639 | 43,2 % | 39,6 % | 4,226 |
| vorher: unterstützt | 148 | 1184 | 1096 | 1075 | 21 | 109 | 98,1 % | 90,8 % | 0,943 | 7,0 % | 75,7 % | 0,784 |
| nachher: alle Bedingungen | 288 | 2304 | 1138 | 1114 | 24 | 1190 | 97,9 % | 48,4 % | 0,648 | 42,1 % | 41,0 % | 4,181 |
| nachher: unterstützt | 148 | 1184 | 1119 | 1098 | 21 | 86 | 98,1 % | 92,7 % | 0,953 | 5,2 % | 78,4 % | 0,696 |

Entwicklungsziele (unterstützt): Präzision ≥ 98,0 % → 98,1 %; Trefferquote ≥ 95,0 % → 92,7 %; exakte Sätze ≥ 95,0 % → 78,4 %; fremde Paare über 10,0 %: 44 (alle Ansichten), 49 (unterstützte Ansichten).

#### Nach Übung

| Übung | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| ausfallschritt | 12 | 96 | 54 | 48 | 6 | 48 | 88,9 % | 50,0 % | 0,64 | 30,8 % | 33,3 % | 4,5 |
| ausfallschritt (unterstützt) | 6 | 48 | 54 | 48 | 6 | 0 | 88,9 % | 100,0 % | 0,941 | 0,0 % | 66,7 % | 1 |
| bankdruecken | 12 | 96 | 48 | 48 | 0 | 48 | 100,0 % | 50,0 % | 0,667 | 52,0 % | 50,0 % | 4 |
| bankdruecken (unterstützt) | 8 | 64 | 48 | 48 | 0 | 16 | 100,0 % | 75,0 % | 0,857 | 26,2 % | 75,0 % | 2 |
| bizepscurl | 12 | 96 | 48 | 48 | 0 | 48 | 100,0 % | 50,0 % | 0,667 | 49,5 % | 50,0 % | 4 |
| bizepscurl (unterstützt) | 6 | 48 | 48 | 48 | 0 | 0 | 100,0 % | 100,0 % | 1 | 0,0 % | 100,0 % | 0 |
| butterfly | 12 | 96 | 51 | 48 | 3 | 48 | 94,1 % | 50,0 % | 0,653 | 0,0 % | 33,3 % | 4,25 |
| butterfly (unterstützt) | 6 | 48 | 51 | 48 | 3 | 0 | 94,1 % | 100,0 % | 0,97 | 0,0 % | 66,7 % | 0,5 |
| clean_and_jerk | 12 | 96 | 48 | 48 | 0 | 48 | 100,0 % | 50,0 % | 0,667 | 49,5 % | 50,0 % | 4 |
| clean_and_jerk (unterstützt) | 4 | 32 | 32 | 32 | 0 | 0 | 100,0 % | 100,0 % | 1 | 0,0 % | 100,0 % | 0 |
| crunch | 12 | 96 | 49 | 48 | 1 | 48 | 98,0 % | 50,0 % | 0,662 | 50,5 % | 41,7 % | 4,083 |
| crunch (unterstützt) | 8 | 64 | 49 | 48 | 1 | 16 | 98,0 % | 75,0 % | 0,85 | 25,4 % | 62,5 % | 2,125 |
| dips | 12 | 96 | 49 | 48 | 1 | 48 | 98,0 % | 50,0 % | 0,662 | 26,5 % | 41,7 % | 4,083 |
| dips (unterstützt) | 6 | 48 | 49 | 48 | 1 | 0 | 98,0 % | 100,0 % | 0,99 | 0,0 % | 83,3 % | 0,167 |
| frontkniebeuge | 12 | 96 | 48 | 48 | 0 | 48 | 100,0 % | 50,0 % | 0,667 | 50,5 % | 50,0 % | 4 |
| frontkniebeuge (unterstützt) | 6 | 48 | 48 | 48 | 0 | 0 | 100,0 % | 100,0 % | 1 | 0,0 % | 100,0 % | 0 |
| hampelmann | 12 | 96 | 48 | 48 | 0 | 48 | 100,0 % | 50,0 % | 0,667 | 50,0 % | 50,0 % | 4 |
| hampelmann (unterstützt) | 6 | 48 | 48 | 48 | 0 | 0 | 100,0 % | 100,0 % | 1 | 0,0 % | 100,0 % | 0 |
| hip_thrust | 12 | 96 | 48 | 48 | 0 | 48 | 100,0 % | 50,0 % | 0,667 | 50,0 % | 50,0 % | 4 |
| hip_thrust (unterstützt) | 6 | 48 | 48 | 48 | 0 | 0 | 100,0 % | 100,0 % | 1 | 0,0 % | 100,0 % | 0 |
| kabelrudern | 12 | 96 | 49 | 48 | 1 | 48 | 98,0 % | 50,0 % | 0,662 | 25,0 % | 41,7 % | 4,083 |
| kabelrudern (unterstützt) | 6 | 48 | 49 | 48 | 1 | 0 | 98,0 % | 100,0 % | 0,99 | 0,0 % | 83,3 % | 0,167 |
| kb_clean_press | 12 | 96 | 46 | 46 | 0 | 50 | 100,0 % | 47,9 % | 0,648 | 29,4 % | 41,7 % | 4,167 |
| kb_clean_press (unterstützt) | 6 | 48 | 46 | 46 | 0 | 2 | 100,0 % | 95,8 % | 0,979 | 0,0 % | 83,3 % | 0,333 |
| kettlebell_swing | 12 | 96 | 48 | 48 | 0 | 48 | 100,0 % | 50,0 % | 0,667 | 25,0 % | 50,0 % | 4 |
| kettlebell_swing (unterstützt) | 8 | 64 | 48 | 48 | 0 | 16 | 100,0 % | 75,0 % | 0,857 | 25,0 % | 75,0 % | 2 |
| klimmzug | 12 | 96 | 45 | 44 | 1 | 52 | 97,8 % | 45,8 % | 0,624 | 47,1 % | 16,7 % | 4,25 |
| klimmzug (unterstützt) | 6 | 48 | 45 | 44 | 1 | 4 | 97,8 % | 91,7 % | 0,947 | 0,0 % | 33,3 % | 0,5 |
| kniebeuge | 12 | 96 | 48 | 48 | 0 | 48 | 100,0 % | 50,0 % | 0,667 | 49,0 % | 50,0 % | 4 |
| kniebeuge (unterstützt) | 6 | 48 | 48 | 48 | 0 | 0 | 100,0 % | 100,0 % | 1 | 0,0 % | 100,0 % | 0 |
| kreuzheben | 12 | 96 | 49 | 48 | 1 | 48 | 98,0 % | 50,0 % | 0,662 | 25,8 % | 41,7 % | 4,083 |
| kreuzheben (unterstützt) | 6 | 48 | 49 | 48 | 1 | 0 | 98,0 % | 100,0 % | 0,99 | 0,0 % | 83,3 % | 0,167 |
| latzug | 12 | 96 | 49 | 48 | 1 | 48 | 98,0 % | 50,0 % | 0,662 | 45,0 % | 41,7 % | 4,083 |
| latzug (unterstützt) | 6 | 48 | 49 | 48 | 1 | 0 | 98,0 % | 100,0 % | 0,99 | 0,0 % | 83,3 % | 0,167 |
| liegestuetz | 12 | 96 | 48 | 47 | 1 | 49 | 97,9 % | 49,0 % | 0,653 | 51,0 % | 33,3 % | 4,167 |
| liegestuetz (unterstützt) | 6 | 48 | 48 | 47 | 1 | 1 | 97,9 % | 97,9 % | 0,979 | 2,0 % | 66,7 % | 0,333 |
| rudern_vorgebeugt | 12 | 96 | 47 | 46 | 1 | 50 | 97,9 % | 47,9 % | 0,643 | 49,0 % | 33,3 % | 4,083 |
| rudern_vorgebeugt (unterstützt) | 6 | 48 | 47 | 46 | 1 | 2 | 97,9 % | 95,8 % | 0,968 | 0,0 % | 66,7 % | 0,167 |
| rumaenisches_kreuzheben | 12 | 96 | 49 | 48 | 1 | 48 | 98,0 % | 50,0 % | 0,662 | 49,0 % | 41,7 % | 4,083 |
| rumaenisches_kreuzheben (unterstützt) | 8 | 64 | 49 | 48 | 1 | 16 | 98,0 % | 75,0 % | 0,85 | 24,6 % | 62,5 % | 2,125 |
| schulterdruecken | 12 | 96 | 36 | 32 | 4 | 64 | 88,9 % | 33,3 % | 0,485 | 56,8 % | 25,0 % | 5,167 |
| schulterdruecken (unterstützt) | 4 | 32 | 33 | 32 | 1 | 0 | 97,0 % | 100,0 % | 0,985 | 0,0 % | 75,0 % | 0,25 |
| situp | 12 | 96 | 35 | 35 | 0 | 61 | 100,0 % | 36,5 % | 0,535 | 32,1 % | 33,3 % | 5,083 |
| situp (unterstützt) | 6 | 48 | 35 | 35 | 0 | 13 | 100,0 % | 72,9 % | 0,843 | 0,0 % | 66,7 % | 2,167 |
| strecksprung | 12 | 96 | 49 | 48 | 1 | 48 | 98,0 % | 50,0 % | 0,662 | 23,6 % | 41,7 % | 4,083 |
| strecksprung (unterstützt) | 6 | 48 | 49 | 48 | 1 | 0 | 98,0 % | 100,0 % | 0,99 | 0,0 % | 83,3 % | 0,167 |
| thruster | 12 | 96 | 49 | 48 | 1 | 48 | 98,0 % | 50,0 % | 0,662 | 49,5 % | 41,7 % | 4,083 |
| thruster (unterstützt) | 6 | 48 | 49 | 48 | 1 | 0 | 98,0 % | 100,0 % | 0,99 | 0,0 % | 83,3 % | 0,167 |

#### Nach Ansicht

| Ansicht | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| frontal | 96 | 768 | 223 | 220 | 3 | 548 | 98,7 % | 28,6 % | 0,443 | 59,1 % | 22,9 % | 5,719 |
| frontal (unterstützt) | 28 | 224 | 223 | 220 | 3 | 4 | 98,7 % | 98,2 % | 0,984 | 0,0 % | 78,6 % | 0,179 |
| schraeg | 48 | 384 | 100 | 94 | 6 | 290 | 94,0 % | 24,5 % | 0,389 | 71,7 % | 18,8 % | 6,042 |
| schraeg (unterstützt) | 18 | 144 | 81 | 78 | 3 | 66 | 96,3 % | 54,2 % | 0,694 | 41,3 % | 38,9 % | 3,833 |
| seitlich | 96 | 672 | 479 | 470 | 9 | 202 | 98,1 % | 69,9 % | 0,816 | 21,8 % | 61,5 % | 2,177 |
| seitlich (unterstützt) | 68 | 476 | 479 | 470 | 9 | 6 | 98,1 % | 98,7 % | 0,984 | 0,2 % | 86,8 % | 0,191 |
| seitlich_rechts | 48 | 480 | 336 | 330 | 6 | 150 | 98,2 % | 68,8 % | 0,809 | 24,8 % | 58,3 % | 3,25 |
| seitlich_rechts (unterstützt) | 34 | 340 | 336 | 330 | 6 | 10 | 98,2 % | 97,1 % | 0,976 | 0,0 % | 82,4 % | 0,471 |

#### Nach Bildrate

| Bildrate | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 12 | 72 | 576 | 401 | 397 | 4 | 179 | 99,0 % | 68,9 % | 0,813 | 23,3 % | 62,5 % | 2,542 |
| 12 (unterstützt) | 51 | 408 | 401 | 397 | 4 | 11 | 99,0 % | 97,3 % | 0,981 | 0,0 % | 88,2 % | 0,294 |
| 20 | 72 | 576 | 162 | 156 | 6 | 420 | 96,3 % | 27,1 % | 0,423 | 64,5 % | 19,4 % | 5,861 |
| 20 (unterstützt) | 23 | 184 | 153 | 148 | 5 | 36 | 96,7 % | 80,4 % | 0,878 | 16,4 % | 56,5 % | 1,696 |
| 30 | 72 | 576 | 414 | 403 | 11 | 173 | 97,3 % | 70,0 % | 0,814 | 22,8 % | 58,3 % | 2,528 |
| 30 (unterstützt) | 51 | 408 | 414 | 403 | 11 | 5 | 97,3 % | 98,8 % | 0,98 | 0,2 % | 82,4 % | 0,275 |
| 50 | 72 | 576 | 161 | 158 | 3 | 418 | 98,1 % | 27,4 % | 0,428 | 64,1 % | 23,6 % | 5,792 |
| 50 (unterstützt) | 23 | 184 | 151 | 150 | 1 | 34 | 99,3 % | 81,5 % | 0,895 | 16,9 % | 69,6 % | 1,522 |

#### Nach Modell (Rauschprofil)

| Modell (Rauschprofil) | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| full | 96 | 576 | 287 | 282 | 5 | 294 | 98,3 % | 49,0 % | 0,654 | 38,1 % | 41,7 % | 3,094 |
| full (unterstützt) | 48 | 288 | 287 | 282 | 5 | 6 | 98,3 % | 97,9 % | 0,981 | 0,3 % | 83,3 % | 0,188 |
| heavy | 96 | 960 | 474 | 468 | 6 | 492 | 98,7 % | 48,8 % | 0,653 | 39,6 % | 41,7 % | 5,188 |
| heavy (unterstützt) | 48 | 480 | 474 | 468 | 6 | 12 | 98,7 % | 97,5 % | 0,981 | 0,0 % | 83,3 % | 0,375 |
| lite | 96 | 768 | 377 | 364 | 13 | 404 | 96,6 % | 47,4 % | 0,636 | 47,3 % | 39,6 % | 4,26 |
| lite (unterstützt) | 52 | 416 | 358 | 348 | 10 | 68 | 97,2 % | 83,7 % | 0,899 | 14,2 % | 69,2 % | 1,462 |

#### Nach Körperbau

| Körperbau | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| gross_langarmig | 41 | 326 | 187 | 184 | 3 | 142 | 98,4 % | 56,4 % | 0,717 | 27,8 % | 41,5 % | 3,537 |
| gross_langarmig (unterstützt) | 23 | 190 | 187 | 184 | 3 | 6 | 98,4 % | 96,8 % | 0,976 | 0,0 % | 73,9 % | 0,391 |
| klein_breit | 41 | 332 | 157 | 155 | 2 | 177 | 98,7 % | 46,7 % | 0,634 | 47,4 % | 46,3 % | 4,268 |
| klein_breit (unterstützt) | 21 | 164 | 155 | 155 | 0 | 9 | 100,0 % | 94,5 % | 0,972 | 4,6 % | 90,5 % | 0,429 |
| langbeinig | 41 | 330 | 147 | 144 | 3 | 186 | 98,0 % | 43,6 % | 0,604 | 48,2 % | 39,0 % | 4,512 |
| langbeinig (unterstützt) | 20 | 154 | 146 | 144 | 2 | 10 | 98,6 % | 93,5 % | 0,96 | 4,8 % | 80,0 % | 0,5 |
| langer_rumpf | 41 | 328 | 161 | 160 | 1 | 168 | 99,4 % | 48,8 % | 0,655 | 43,7 % | 46,3 % | 4,122 |
| langer_rumpf (unterstützt) | 22 | 176 | 153 | 152 | 1 | 24 | 99,3 % | 86,4 % | 0,924 | 14,0 % | 81,8 % | 1,136 |
| mittel | 42 | 330 | 158 | 151 | 7 | 179 | 95,6 % | 45,8 % | 0,619 | 46,1 % | 33,3 % | 4,381 |
| mittel (unterstützt) | 19 | 152 | 158 | 151 | 7 | 1 | 95,6 % | 99,3 % | 0,974 | 0,0 % | 73,7 % | 0,316 |
| p_gross_schmal | 41 | 324 | 159 | 153 | 6 | 171 | 96,2 % | 47,2 % | 0,633 | 40,6 % | 39,0 % | 4,317 |
| p_gross_schmal (unterstützt) | 20 | 156 | 151 | 145 | 6 | 11 | 96,0 % | 92,9 % | 0,944 | 0,0 % | 75,0 % | 0,85 |
| p_klein_kurzarmig | 41 | 334 | 169 | 167 | 2 | 167 | 98,8 % | 50,0 % | 0,664 | 39,4 % | 41,5 % | 4,122 |
| p_klein_kurzarmig (unterstützt) | 23 | 192 | 169 | 167 | 2 | 25 | 98,8 % | 87,0 % | 0,925 | 11,7 % | 73,9 % | 1,174 |

#### Nach Störung

| Störung | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| keine | 123 | 990 | 509 | 504 | 5 | 486 | 99,0 % | 50,9 % | 0,672 | 40,7 % | 47,2 % | 3,976 |
| keine (unterstützt) | 66 | 532 | 500 | 496 | 4 | 36 | 99,2 % | 93,2 % | 0,961 | 5,7 % | 86,4 % | 0,606 |
| mitten:handtuch | 41 | 330 | 147 | 143 | 4 | 187 | 97,3 % | 43,3 % | 0,599 | 45,0 % | 39,0 % | 4,561 |
| mitten:handtuch (unterstützt) | 20 | 154 | 137 | 135 | 2 | 19 | 98,5 % | 87,7 % | 0,928 | 9,9 % | 75,0 % | 1,05 |
| teilwdh:0.4 | 40 | 318 | 168 | 160 | 8 | 158 | 95,2 % | 50,3 % | 0,658 | 44,0 % | 30,0 % | 4,05 |
| teilwdh:0.4 (unterstützt) | 22 | 178 | 168 | 160 | 8 | 18 | 95,2 % | 89,9 % | 0,925 | 8,3 % | 54,5 % | 1 |
| verdeckung:arm_fern | 42 | 330 | 162 | 161 | 1 | 169 | 99,4 % | 48,8 % | 0,655 | 40,1 % | 45,2 % | 4,048 |
| verdeckung:arm_fern (unterstützt) | 21 | 162 | 162 | 161 | 1 | 1 | 99,4 % | 99,4 % | 0,994 | 0,0 % | 90,5 % | 0,095 |
| vorNach:stehen/gehen | 42 | 336 | 152 | 146 | 6 | 190 | 96,1 % | 43,5 % | 0,599 | 43,0 % | 31,0 % | 4,667 |
| vorNach:stehen/gehen (unterstützt) | 19 | 158 | 152 | 146 | 6 | 12 | 96,1 % | 92,4 % | 0,942 | 0,0 % | 68,4 % | 0,947 |

#### Nach Tempo

| Tempo | Sätze | wahr | gezählt | richtig | FP | FN | Präzision | Trefferquote | F1 | nicht bewertbar | exakt | MAE/Satz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 58 | 460 | 223 | 219 | 4 | 241 | 98,2 % | 47,6 % | 0,641 | 41,0 % | 39,7 % | 4,19 |
| 1 (unterstützt) | 31 | 238 | 222 | 219 | 3 | 19 | 98,6 % | 92,0 % | 0,952 | 6,5 % | 74,2 % | 0,71 |
| 0.8 | 58 | 466 | 238 | 234 | 4 | 232 | 98,3 % | 50,2 % | 0,665 | 41,3 % | 44,8 % | 3,966 |
| 0.8 (unterstützt) | 31 | 252 | 236 | 234 | 2 | 18 | 99,2 % | 92,9 % | 0,959 | 6,2 % | 83,9 % | 0,581 |
| 0.9 | 57 | 460 | 243 | 241 | 2 | 219 | 99,2 % | 52,4 % | 0,686 | 39,9 % | 43,9 % | 3,877 |
| 0.9 (unterstützt) | 30 | 252 | 235 | 233 | 2 | 19 | 99,1 % | 92,5 % | 0,957 | 6,5 % | 80,0 % | 0,7 |
| 1.3 | 58 | 460 | 205 | 196 | 9 | 264 | 95,6 % | 42,6 % | 0,589 | 46,0 % | 36,2 % | 4,707 |
| 1.3 (unterstützt) | 27 | 204 | 205 | 196 | 9 | 8 | 95,6 % | 96,1 % | 0,958 | 3,4 % | 77,8 % | 0,63 |
| 1.15 | 57 | 458 | 229 | 224 | 5 | 234 | 97,8 % | 48,9 % | 0,652 | 42,2 % | 40,4 % | 4,158 |
| 1.15 (unterstützt) | 29 | 238 | 221 | 216 | 5 | 22 | 97,7 % | 90,8 % | 0,941 | 3,1 % | 75,9 % | 0,862 |

#### Fremde Regeln: Fehlzählquote je Paar

78 fremde Paare mit Zählungen, 28 mit Quote ≥ 50 %, 44 über 10 %. Quote = Zählungen / wahre Wiederholungen (Störungen: je Satz).

| Regel | Bewegung | Art | Sätze | gezählt | Quote | Quote unterstützt | vorher |
|---|---|---|---:|---:|---:|---:|---:|
| biceps_curl | zufall | fremd | 2 | 3 | 150,0 % | 300,0 % | 150,0 % |
| back_squat | strecksprung | verwandt | 12 | 96 | 100,0 % | 200,0 % | 100,0 % |
| front_squat | strecksprung | verwandt | 12 | 96 | 100,0 % | 200,0 % | 100,0 % |
| hip_hinge | zufall | fremd | 2 | 2 | 100,0 % | 100,0 % | 100,0 % |
| jumping_jack | satzvorbereitung | fremd | 2 | 2 | 100,0 % | 200,0 % | 100,0 % |
| lunge | strecksprung | fremd | 12 | 90 | 93,8 % | 187,5 % | 93,8 % |
| hip_hinge | kb_clean_press | fremd | 12 | 88 | 91,7 % | 137,5 % | 91,7 % |
| deadlift | clean_and_jerk | fremd | 12 | 50 | 52,1 % | 104,2 % | 52,1 % |
| lunge | thruster | fremd | 12 | 50 | 52,1 % | 102,1 % | 51,0 % |
| back_squat | thruster | verwandt | 12 | 49 | 51,0 % | 102,1 % | 51,0 % |
| crunch | situp | verwandt | 12 | 49 | 51,0 % | 76,6 % | 51,0 % |
| front_squat | thruster | verwandt | 12 | 49 | 51,0 % | 102,1 % | 51,0 % |
| lat_pulldown | klimmzug | verwandt | 12 | 49 | 51,0 % | 102,1 % | 51,0 % |
| squat_jump | thruster | fremd | 12 | 49 | 51,0 % | 102,1 % | 51,0 % |
| thruster | clean_and_jerk | fremd | 12 | 49 | 51,0 % | 102,1 % | 71,9 % |
| back_squat | aufheben | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| back_squat | frontkniebeuge | verwandt | 12 | 48 | 50,0 % | 100,0 % | 50,0 % |
| back_squat | hinsetzen_aufstehen | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| bent_over_row | bankdruecken | fremd | 12 | 48 | 50,0 % | 100,0 % | 50,0 % |
| bent_over_row | liegestuetz | fremd | 12 | 48 | 50,0 % | 100,0 % | 50,0 % |
| biceps_curl | handy | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| biceps_curl | hinsetzen_aufstehen | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| dip | handtuch | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| front_squat | aufheben | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| front_squat | hinsetzen_aufstehen | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| front_squat | kniebeuge | verwandt | 12 | 48 | 50,0 % | 100,0 % | 50,0 % |
| hip_hinge | ablegen | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| hip_hinge | kettlebell_swing | verwandt | 12 | 48 | 50,0 % | 75,0 % | 50,0 % |
| jumping_jack | dehnen | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| kettlebell_swing | zufall | fremd | 2 | 1 | 50,0 % | 50,0 % | 50,0 % |
| lunge | aufheben | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| lunge | frontkniebeuge | fremd | 12 | 48 | 50,0 % | 100,0 % | 50,0 % |
| lunge | hinsetzen_aufstehen | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| lunge | kniebeuge | fremd | 12 | 48 | 50,0 % | 100,0 % | 50,0 % |
| squat_jump | aufheben | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| squat_jump | frontkniebeuge | fremd | 12 | 48 | 50,0 % | 100,0 % | 50,0 % |
| squat_jump | hinsetzen_aufstehen | fremd | 2 | 1 | 50,0 % | 100,0 % | 50,0 % |
| thruster | frontkniebeuge | verwandt | 12 | 48 | 50,0 % | 100,0 % | 50,0 % |
| push_up | rudern_vorgebeugt | fremd | 12 | 47 | 49,0 % | 97,9 % | 49,0 % |
| shoulder_press | latzug | fremd | 12 | 47 | 49,0 % | 100,0 % | 49,0 % |
| squat_jump | kniebeuge | fremd | 12 | 47 | 49,0 % | 97,9 % | 49,0 % |
| shoulder_press | thruster | verwandt | 12 | 45 | 46,9 % | 90,6 % | 46,9 % |
| deadlift | rumaenisches_kreuzheben | verwandt | 12 | 42 | 43,8 % | 87,5 % | 43,8 % |
| crunch | hip_thrust | fremd | 12 | 41 | 42,7 % | 64,1 % | 42,7 % |
| hip_thrust | situp | fremd | 12 | 41 | 42,7 % | 85,4 % | 42,7 % |
| lat_pulldown | schulterdruecken | fremd | 12 | 41 | 42,7 % | 85,4 % | 42,7 % |
| sit_up | hip_thrust | fremd | 12 | 41 | 42,7 % | 85,4 % | 42,7 % |
| back_squat | ausfallschritt | fremd | 12 | 31 | 32,3 % | 64,6 % | 32,3 % |
| front_squat | ausfallschritt | fremd | 12 | 31 | 32,3 % | 64,6 % | 32,3 % |
| thruster | ausfallschritt | fremd | 12 | 31 | 32,3 % | 64,6 % | 32,3 % |
| lat_pulldown | thruster | fremd | 12 | 30 | 31,3 % | 62,5 % | 31,3 % |
| squat_jump | ausfallschritt | fremd | 12 | 30 | 31,3 % | 62,5 % | 31,3 % |
| bent_over_row | crunch | fremd | 12 | 27 | 28,1 % | 56,3 % | 28,1 % |
| bench_press | crunch | fremd | 12 | 26 | 27,1 % | 40,6 % | 27,1 % |
| kettlebell_swing | kb_clean_press | fremd | 12 | 20 | 20,8 % | 31,3 % | 20,8 % |
| thruster | kniebeuge | verwandt | 12 | 16 | 16,7 % | 33,3 % | 50,0 % |
| shoulder_press | clean_and_jerk | fremd | 12 | 12 | 12,5 % | 0,0 % | 19,8 % |
| lat_pulldown | kniebeuge | fremd | 12 | 9 | 9,4 % | 18,8 % | 9,4 % |
| sit_up | crunch | verwandt | 12 | 9 | 9,4 % | 18,8 % | 9,4 % |
| hip_thrust | crunch | fremd | 12 | 8 | 8,3 % | 16,7 % | 8,3 % |
| back_squat | clean_and_jerk | fremd | 12 | 7 | 7,3 % | 14,6 % | 71,9 % |
| hip_hinge | rudern_vorgebeugt | fremd | 12 | 7 | 7,3 % | 10,9 % | 7,3 % |
| lunge | clean_and_jerk | fremd | 12 | 7 | 7,3 % | 14,6 % | 71,9 % |
| squat_jump | clean_and_jerk | fremd | 12 | 7 | 7,3 % | 14,6 % | 66,7 % |
| butterfly | ausfallschritt | fremd | 12 | 4 | 4,2 % | 8,3 % | 4,2 % |
| deadlift | kettlebell_swing | verwandt | 12 | 3 | 3,1 % | 6,3 % | 3,1 % |
| jumping_jack | kettlebell_swing | fremd | 12 | 3 | 3,1 % | 6,3 % | 3,1 % |
| dip | clean_and_jerk | fremd | 12 | 2 | 2,1 % | 4,2 % | 2,1 % |
| dip | frontkniebeuge | fremd | 12 | 2 | 2,1 % | 4,2 % | 2,1 % |
| pull_up | kniebeuge | fremd | 12 | 2 | 2,1 % | 4,2 % | 20,8 % |
| shoulder_press | klimmzug | fremd | 12 | 2 | 2,1 % | 0,0 % | 45,8 % |
| butterfly | kniebeuge | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| dip | ausfallschritt | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| dip | bizepscurl | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| dip | butterfly | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| dip | hampelmann | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| dip | kabelrudern | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| dip | kb_clean_press | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| dip | kettlebell_swing | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| dip | kniebeuge | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| dip | latzug | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| dip | strecksprung | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| front_squat | clean_and_jerk | fremd | 12 | 1 | 1,0 % | 2,1 % | 71,9 % |
| hip_hinge | ausfallschritt | fremd | 12 | 1 | 1,0 % | 1,6 % | 1,0 % |
| hip_hinge | kabelrudern | fremd | 12 | 1 | 1,0 % | 1,6 % | 1,0 % |
| kettlebell_swing | ausfallschritt | fremd | 12 | 1 | 1,0 % | 1,6 % | 1,0 % |
| kettlebell_swing | rudern_vorgebeugt | fremd | 12 | 1 | 1,0 % | 1,6 % | 1,0 % |
| lat_pulldown | clean_and_jerk | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| lunge | dips | fremd | 12 | 1 | 1,0 % | 0,0 % | 0,0 % |
| lunge | kettlebell_swing | fremd | 12 | 1 | 1,0 % | 0,0 % | 0,0 % |
| pull_up | bankdruecken | fremd | 12 | 1 | 1,0 % | 2,1 % | 17,7 % |
| shoulder_press | kniebeuge | fremd | 12 | 1 | 1,0 % | 3,1 % | 25,0 % |
| thruster | butterfly | fremd | 12 | 1 | 1,0 % | 2,1 % | 1,0 % |
| thruster | strecksprung | fremd | 12 | 0 | 0,0 % | 0,0 % | 100,0 % |
| thruster | aufheben | fremd | 2 | 0 | 0,0 % | 0,0 % | 50,0 % |
| thruster | hinsetzen_aufstehen | fremd | 2 | 0 | 0,0 % | 0,0 % | 50,0 % |
| back_squat | butterfly | fremd | 12 | 0 | 0,0 % | 0,0 % | 1,0 % |
| back_squat | latzug | fremd | 12 | 0 | 0,0 % | 0,0 % | 1,0 % |
| front_squat | butterfly | fremd | 12 | 0 | 0,0 % | 0,0 % | 1,0 % |
| front_squat | latzug | fremd | 12 | 0 | 0,0 % | 0,0 % | 1,0 % |
| lunge | butterfly | fremd | 12 | 0 | 0,0 % | 0,0 % | 1,0 % |
| lunge | latzug | fremd | 12 | 0 | 0,0 % | 0,0 % | 1,0 % |
| pull_up | latzug | verwandt | 12 | 0 | 0,0 % | 0,0 % | 1,0 % |
| pull_up | situp | fremd | 12 | 0 | 0,0 % | 0,0 % | 1,0 % |
| squat_jump | butterfly | fremd | 12 | 0 | 0,0 % | 0,0 % | 1,0 % |
| squat_jump | latzug | fremd | 12 | 0 | 0,0 % | 0,0 % | 1,0 % |
| thruster | latzug | fremd | 12 | 0 | 0,0 % | 0,0 % | 1,0 % |

