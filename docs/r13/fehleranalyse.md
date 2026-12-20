# R13 – Fehleranalyse (automatisch)

Stand: 2026-12-20 11:58 UTC. Erzeugt von `tools/motion-validation/fehleranalyse/analyse.mjs`.
Nur aggregierte Angaben; Bilder und Bildbögen liegen lokal unter `/home/user/kydon-daten/_video/fehleranalyse/`.
Videokennung = erste 16 Zeichen der SHA-256 der Datei (keine Dateinamen, keine Personen).

Die Ursachen sind **Vorschläge nach festen Regeln** mit Belegwerten, keine Diagnose. Datensatzwinkel sind
MediaPipe aus dem Datensatz und keine Referenz. Referenz der Zählung: Originalannotation (Datensatzaufbau, 1 Wdh. je Video).

## Umfang

- Videos mit Ergebnis des produktiven Laufs (Entwicklungsgruppe): 32
- Abweichungen: 30 (produktive Regel: 2, Vergleichsregeln: 28)
- Testgruppe: gesperrt, nicht gelesen

## Ursachengruppen

| Verfahren | Regel | produktiv | Art | Hauptursache | Anzahl | Nebenursachen |
|---|---|---|---|---|---|---|
| kydon_produktiv | deadlift | ja | uebersehen | modell_grenzwert | 2 | – |
| kydon_produktiv | hip_hinge | nein | uebersehen | startphase | 28 | modell_abgelehnt 1 |

## Fälle

| Video | Regel | erwartet | erkannt | Zeitraum (s) | Hauptursache | Belege |
|---|---|---|---|---|---|---|
| 00ac077b04680648 | hip_hinge | 1 | 0 | 0.03–3.77 | startphase | {"startWinkel":67.28,"maxWinkel":179.79} |
| bcecb6cf72e80003 | hip_hinge | 1 | 0 | 0.13–4.17 | startphase | {"startWinkel":71.17,"maxWinkel":179.99} |
| 30aee9442944f0a4 | hip_hinge | 1 | 0 | 0.17–4.13 | startphase | {"startWinkel":52.74,"maxWinkel":177.13} |
| c7ff1d2103fdedcd | hip_hinge | 1 | 0 | 0.13–4.1 | startphase | {"startWinkel":57.31,"maxWinkel":179.98} |
| 5eb96368237467b5 | hip_hinge | 1 | 0 | 0.1–4 | startphase | {"startWinkel":45.79,"maxWinkel":179.99} |
| f33631e17430d0e8 | hip_hinge | 1 | 0 | 0.23–4.3 | startphase | {"startWinkel":55.03,"maxWinkel":179.98} |
| ec553c87213451d7 | hip_hinge | 1 | 0 | 0.63–5.07 | startphase | {"startWinkel":53.31,"maxWinkel":179.85} |
| bdb6d6c9209642d7 | hip_hinge | 1 | 0 | 0.13–3.83 | startphase | {"startWinkel":55.44,"maxWinkel":179.93} |
| c26fa9a361072fee | hip_hinge | 1 | 0 | 0.23–4.27 | startphase | {"startWinkel":45.69,"maxWinkel":180} |
| fc3adc0a6d7dcde2 | hip_hinge | 1 | 0 | 0.13–4.43 | startphase | {"startWinkel":44.31,"maxWinkel":179.84} |
| a28e600c6c9a7de1 | hip_hinge | 1 | 0 | 0.2–2.87 | startphase | {"startWinkel":54.31,"maxWinkel":179.98} |
| 7ffe26b4cba0a9f0 | hip_hinge | 1 | 0 | 0.13–2.83 | startphase | {"startWinkel":47.14,"maxWinkel":179.22} |
| 364908f5fb845643 | hip_hinge | 1 | 0 | 0.2–3.07 | startphase | {"startWinkel":38.61,"maxWinkel":179.32} |
| 24d9b7b86af16d4c | hip_hinge | 1 | 0 | 0.1–2.9 | startphase | {"startWinkel":40.82,"maxWinkel":179.78} |
| 074baeb48c4908d2 | hip_hinge | 1 | 0 | 0.17–2.93 | startphase | {"startWinkel":39.11,"maxWinkel":179.85} |
| 949eed8ce92eace4 | hip_hinge | 1 | 0 | 0.27–3.1 | startphase | {"startWinkel":42.22,"maxWinkel":179.86} |
| f816b513bb816eac | hip_hinge | 1 | 0 | 0.17–2.9 | startphase | {"startWinkel":36.38,"maxWinkel":179.26} |
| aed9a6804aee857d | hip_hinge | 1 | 0 | 0.13–2.7 | startphase | {"startWinkel":34.86,"maxWinkel":179.61} |
| c42a21f6a9d75328 | deadlift | 1 | 0 | 0.3–2.8 | modell_grenzwert | {"anforderungen":["hipDominant: kneeHipRatio(start) 0.86 atMost 0.85"]} |
| c42a21f6a9d75328 | hip_hinge | 1 | 0 | 0–0.57 | startphase | {"startWinkel":89.53,"maxWinkel":174.09} |
| d6de1c5e619b0f3f | hip_hinge | 1 | 0 | 0.16–3.59 | startphase | {"startWinkel":64.1,"maxWinkel":176.68} |
| 0271e11079198880 | hip_hinge | 1 | 0 | 0.12–4.05 | startphase | {"startWinkel":72.28,"maxWinkel":176.18} |
| 87279358ef15d58e | hip_hinge | 1 | 0 | 0.04–3.91 | startphase | {"startWinkel":52.36,"maxWinkel":175.19} |
| f90989d6d8f0d0db | deadlift | 1 | 0 | 0.2–3.4 | modell_grenzwert | {"anforderungen":["hipDominant: kneeHipRatio(start) 0.86 atMost 0.85"]} |
| f90989d6d8f0d0db | hip_hinge | 1 | 0 | 0.1–3.67 | startphase | {"startWinkel":78.89,"maxWinkel":168.41} |
| 56fb14869afb5ac1 | hip_hinge | 1 | 0 | 0–1.3 | startphase | {"startWinkel":52.84,"maxWinkel":178.12} |
| ef591c1c45054b4f | hip_hinge | 1 | 0 | 0.03–3.56 | startphase | {"startWinkel":63.76,"maxWinkel":176.14} |
| 023092f319bf880b | hip_hinge | 1 | 0 | 0.69–5.59 | startphase | {"startWinkel":38.79,"maxWinkel":167.59} |
| 8abd56308501bbe2 | hip_hinge | 1 | 0 | 0.33–2.5 | startphase | {"startWinkel":72.02,"maxWinkel":172.12} |
| ee93d59bc097570f | hip_hinge | 1 | 0 | 0.18–3.35 | startphase | {"startWinkel":46.65,"maxWinkel":172.41} |

## Ursachenregeln (Hauptursache = sicherste, bei Gleichstand feste Reihenfolge)

kein_ergebnis (>50 % ohne Ergebnis) · trackingverlust (>20 % fehlende Regelpunkte) · sichtbarkeit_niedrig (Median < 0,5) ·
ansicht (>30 % unpassend) · seitentausch · modell_grenzwert (Anforderung um ≤ 0,05 bzw. ≤ 5 % verfehlt) · modell_abgelehnt · umfang_zu_klein (< Mindestumfang) · startphase (Regel erwartet
Stand, Start > 45° unter Maximum) · zyklus_nicht_geschlossen (< 2 bestätigte Umkehrpunkte) · zusatzzyklen · winkelabweichung
(MAE > 15° zu Datensatzwinkeln) · unklar.
