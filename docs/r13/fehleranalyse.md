# R13 – Fehleranalyse (automatisch)

Stand: 2026-12-20 13:44 UTC. Erzeugt von `tools/motion-validation/fehleranalyse/analyse.mjs`.
Nur aggregierte Angaben; Bilder und Bildbögen liegen lokal unter `/home/user/kydon-daten/_video/fehleranalyse/`.
Videokennung = erste 16 Zeichen der SHA-256 der Datei (keine Dateinamen, keine Personen).

Die Ursachen sind **Vorschläge nach festen Regeln** mit Belegwerten, keine Diagnose. Datensatzwinkel sind
MediaPipe aus dem Datensatz und keine Referenz. Referenz der Zählung: Originalannotation (Datensatzaufbau, 1 Wdh. je Video).

## Umfang

- Videos mit Ergebnis des produktiven Laufs (Entwicklungsgruppe): 131
- Abweichungen: 155 (produktive Regel: 28, Vergleichsregeln: 127)
- Testgruppe: gesperrt, nicht gelesen

## Ursachengruppen

| Verfahren | Regel | produktiv | Art | Hauptursache | Anzahl | Nebenursachen |
|---|---|---|---|---|---|---|
| kydon_produktiv | deadlift | ja | uebersehen | modell_abgelehnt | 16 | winkelabweichung 5 |
| kydon_produktiv | deadlift | ja | uebersehen | modell_grenzwert | 6 | – |
| kydon_produktiv | deadlift | ja | uebersehen | trackingverlust | 4 | seitentausch 1, modell_abgelehnt 4, winkelabweichung 2 |
| kydon_produktiv | deadlift | ja | doppelt | seitentausch | 1 | zusatzzyklen 1, winkelabweichung 1 |
| kydon_produktiv | deadlift | ja | uebersehen | unklar | 1 | – |
| kydon_produktiv | hip_hinge | nein | uebersehen | startphase | 125 | seitentausch 1, winkelabweichung 24, modell_abgelehnt 6, ansicht 2 |
| kydon_produktiv | hip_hinge | nein | uebersehen | trackingverlust | 1 | startphase 1, ansicht 1, modell_abgelehnt 1, winkelabweichung 1 |
| kydon_produktiv | hip_hinge | nein | uebersehen | modell_abgelehnt | 1 | winkelabweichung 1 |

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
| 32c1e00ba9193fc3 | hip_hinge | 1 | 0 | 0.13–4.4 | startphase | {"startWinkel":41.12,"maxWinkel":179.99} |
| 7ac3bca2a6e804a4 | hip_hinge | 1 | 0 | 0.13–4.1 | startphase | {"startWinkel":48.59,"maxWinkel":179.88} |
| c5bd39ff851d5636 | hip_hinge | 1 | 0 | 0.13–4.3 | startphase | {"startWinkel":63.64,"maxWinkel":179.99} |
| f06be9f8597d9247 | hip_hinge | 1 | 0 | 0.27–4.57 | startphase | {"startWinkel":46.03,"maxWinkel":176.55} |
| b73aa1d9b4103ca0 | hip_hinge | 1 | 0 | 0.1–4.27 | startphase | {"startWinkel":46.33,"maxWinkel":178.6} |
| 340d8b637c52ecb5 | hip_hinge | 1 | 0 | 0.13–4.6 | startphase | {"startWinkel":45.77,"maxWinkel":169.52} |
| 4760532304ce60d7 | hip_hinge | 1 | 0 | 0.13–4.47 | startphase | {"startWinkel":46.33,"maxWinkel":170.24} |
| 8c51b59007814aaa | hip_hinge | 1 | 0 | 0.07–5 | startphase | {"startWinkel":35.59,"maxWinkel":166.99} |
| 1c0fe80123fe5ab0 | hip_hinge | 1 | 0 | 0.1–4 | startphase | {"startWinkel":43.9,"maxWinkel":179.95} |
| ffb26e58d25020d6 | hip_hinge | 1 | 0 | 0.33–4.5 | startphase | {"startWinkel":67.04,"maxWinkel":179.71} |
| 4d30300dc64fb6c1 | deadlift | 1 | 0 | 0–3.13 | trackingverlust | {"anteil":0.24} |
| 4d30300dc64fb6c1 | hip_hinge | 1 | 0 | 0.2–4.07 | startphase | {"startWinkel":123.02,"maxWinkel":179.7} |
| aed345cc36e5468f | hip_hinge | 1 | 0 | 0.17–3.63 | startphase | {"startWinkel":61.05,"maxWinkel":179.97} |
| c5836b0b1c1b7674 | hip_hinge | 1 | 0 | 0.3–4.43 | startphase | {"startWinkel":58.76,"maxWinkel":179.95} |
| fe52dc59ddf08bbc | hip_hinge | 1 | 0 | 0.13–2.63 | startphase | {"startWinkel":48.55,"maxWinkel":179.66} |
| cb548369f291b256 | hip_hinge | 1 | 0 | 0.07–2.6 | startphase | {"startWinkel":56.89,"maxWinkel":179.73} |
| a3c10f3592d09731 | hip_hinge | 1 | 0 | 0.13–2.77 | startphase | {"startWinkel":48.5,"maxWinkel":179.56} |
| 94582cc8bf8b49fa | deadlift | 1 | 2 | 0–2.3 | seitentausch | {"wechsel":1} |
| 32aa8a4bb62e8bea | hip_hinge | 1 | 0 | 0.13–2.7 | startphase | {"startWinkel":49.35,"maxWinkel":179.96} |
| eabde52da6e5bd47 | hip_hinge | 1 | 0 | 0.1–2.7 | startphase | {"startWinkel":48.1,"maxWinkel":179.98} |
| b2ea98a9ca15401e | hip_hinge | 1 | 0 | 0.1–2.47 | startphase | {"startWinkel":44.6,"maxWinkel":179.94} |
| 4d7e1baa5bb8f7a6 | hip_hinge | 1 | 0 | 0.1–2.37 | startphase | {"startWinkel":46.87,"maxWinkel":179.97} |
| 35166b84ba2e30ab | hip_hinge | 1 | 0 | 0.13–2.73 | startphase | {"startWinkel":48.81,"maxWinkel":179.73} |
| e261715bc33d72e4 | hip_hinge | 1 | 0 | 0.1–2.83 | startphase | {"startWinkel":50.12,"maxWinkel":179.74} |
| 6dde140dca066677 | hip_hinge | 1 | 0 | 0.67–0.97 | trackingverlust | {"anteil":1} |
| 3f06bfef1ff29520 | deadlift | 1 | 0 | 1–2.93 | modell_abgelehnt | {"verworfen":["unassessable:occluded"],"anforderungen":["hipDominant: kneeHipRatio(start) null atMost 0.85"]} |
| 3f06bfef1ff29520 | hip_hinge | 1 | 0 | 0.87–2.93 | startphase | {"startWinkel":49.76,"maxWinkel":177.69} |
| ee280eb86030bb1a | deadlift | 1 | 0 | 1–2.83 | trackingverlust | {"anteil":0.22} |
| ee280eb86030bb1a | hip_hinge | 1 | 0 | 1.07–3.17 | startphase | {"startWinkel":46.41,"maxWinkel":163.79} |
| e5a17a427bd6bfb1 | deadlift | 1 | 0 | 0.9–2.77 | trackingverlust | {"anteil":0.28} |
| e5a17a427bd6bfb1 | hip_hinge | 1 | 0 | 1.03–3.1 | startphase | {"startWinkel":42.48,"maxWinkel":176.62} |
| 976d1ad8ed2da812 | deadlift | 1 | 0 | 0.2–1.6 | modell_abgelehnt | {"verworfen":["rejected:hipDominant"],"anforderungen":["hipDominant: kneeHipRatio(start) 0.92 atMost 0.85"]} |
| 976d1ad8ed2da812 | hip_hinge | 1 | 0 | 0.1–1.93 | startphase | {"startWinkel":32.98,"maxWinkel":156.68} |
| 8dfec5debe05cf65 | deadlift | 1 | 0 | 0.37–2.43 | modell_abgelehnt | {"verworfen":["rejected:hipDominant"],"anforderungen":["hipDominant: kneeHipRatio(start) 0.95 atMost 0.85"]} |
| 8dfec5debe05cf65 | hip_hinge | 1 | 0 | 0.77–2.73 | startphase | {"startWinkel":34.57,"maxWinkel":166.79} |
| e93e1aeec85c4d59 | deadlift | 1 | 0 | 0.03–2.53 | modell_abgelehnt | {"verworfen":["rejected:hipDominant"],"anforderungen":["hipDominant: kneeHipRatio(start) 0.94 atMost 0.85"]} |
| e93e1aeec85c4d59 | hip_hinge | 1 | 0 | 1.53–2.33 | startphase | {"startWinkel":33.47,"maxWinkel":163.3} |
| 5dffc2d3290d54e7 | deadlift | 1 | 0 | 0–1.73 | modell_abgelehnt | {"verworfen":["rejected:hipDominant"],"anforderungen":["hipDominant: kneeHipRatio(start) 0.94 atMost 0.85"]} |
| 5dffc2d3290d54e7 | hip_hinge | 1 | 0 | 0.13–2.1 | startphase | {"startWinkel":35.56,"maxWinkel":165.53} |
| e640150fae5269fa | deadlift | 1 | 0 | 0.07–1.67 | modell_abgelehnt | {"verworfen":["rejected:hipDominant"],"anforderungen":["hipDominant: kneeHipRatio(start) 0.96 atMost 0.85"]} |
| e640150fae5269fa | hip_hinge | 1 | 0 | 0.17–2 | startphase | {"startWinkel":36.71,"maxWinkel":171.46} |
| 7da951a09535756d | hip_hinge | 1 | 0 | 0.27–2.8 | startphase | {"startWinkel":50.62,"maxWinkel":178.57} |
| cc0a98ec3759abee | hip_hinge | 1 | 0 | 0.1–2.43 | startphase | {"startWinkel":51.52,"maxWinkel":175.85} |
| ff83e25f0e138658 | hip_hinge | 1 | 0 | 0.27–2.6 | startphase | {"startWinkel":48.14,"maxWinkel":177.81} |
| 25e0e71f5f76092c | hip_hinge | 1 | 0 | 0.3–2.5 | startphase | {"startWinkel":46.48,"maxWinkel":176.71} |
| 1539142db9a4acdd | hip_hinge | 1 | 0 | 0.43–2.67 | startphase | {"startWinkel":58.27,"maxWinkel":176.94} |
| a04df2ea15ddfe84 | hip_hinge | 1 | 0 | 0.23–2.4 | startphase | {"startWinkel":43.47,"maxWinkel":179.62} |
| 0d16e17a41f40e21 | hip_hinge | 1 | 0 | 0.23–2.33 | startphase | {"startWinkel":46.56,"maxWinkel":179.76} |
| 44d8d2f2c8e3b121 | hip_hinge | 1 | 0 | 0.23–2.5 | startphase | {"startWinkel":46.51,"maxWinkel":179.42} |
| 12d4a60cf84ed3bc | hip_hinge | 1 | 0 | 0.13–2.47 | startphase | {"startWinkel":46.67,"maxWinkel":178.97} |
| 75ca726e65e663fb | hip_hinge | 1 | 0 | 0.33–2.87 | startphase | {"startWinkel":45.19,"maxWinkel":179.83} |
| c28d7db2f05512c6 | deadlift | 1 | 0 | 0.8–2.2 | modell_abgelehnt | {"verworfen":["rejected:handsBelowKnee"],"anforderungen":["handsBelowKnee: wristOverKnee(start) 0.36 atMost 0.1"]} |
| c28d7db2f05512c6 | hip_hinge | 1 | 0 | 0.47–1 | modell_abgelehnt | {"verworfen":["rejected:hipDominant"],"anforderungen":["hipDominant: kneeHipRatio(turn) 0.81 atMost 0.5"]} |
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
| 0b3c31c39a78162d | hip_hinge | 1 | 0 | 0.63–3.2 | startphase | {"startWinkel":62.3,"maxWinkel":170.23} |
| 1fe950a8d4b26de0 | deadlift | 1 | 0 | 0.23–1.9 | trackingverlust | {"anteil":0.41} |
| 1fe950a8d4b26de0 | hip_hinge | 1 | 0 | 0.27–2.23 | startphase | {"startWinkel":42.71,"maxWinkel":159.1} |
| 857677d8d287deac | hip_hinge | 1 | 0 | 0.6–3.13 | startphase | {"startWinkel":53.68,"maxWinkel":170.21} |
| e5eb24612b77255b | deadlift | 1 | 0 | 0.2–1.9 | modell_abgelehnt | {"verworfen":["unassessable:occluded"],"anforderungen":["hipDominant: kneeHipRatio(start) null atMost 0.85"]} |
| e5eb24612b77255b | hip_hinge | 1 | 0 | 0.3–2.27 | startphase | {"startWinkel":68.73,"maxWinkel":154.55} |
| 3d134d7269ba9b0f | hip_hinge | 1 | 0 | 0.17–0.73 | startphase | {"startWinkel":90.21,"maxWinkel":179.88} |
| fc954eddeff0c1f2 | hip_hinge | 1 | 0 | 0–0.6 | startphase | {"startWinkel":82.5,"maxWinkel":179.74} |
| a9fbc5f180b9fa32 | hip_hinge | 1 | 0 | 0.13–2.43 | startphase | {"startWinkel":74.26,"maxWinkel":179.74} |
| 844ec5a50589ff99 | hip_hinge | 1 | 0 | 0.13–2.43 | startphase | {"startWinkel":48.44,"maxWinkel":179.56} |
| 591a813d6aedf302 | hip_hinge | 1 | 0 | 0.23–2.73 | startphase | {"startWinkel":62.08,"maxWinkel":179.25} |
| 08ffa24afec24a1c | hip_hinge | 1 | 0 | 0.2–2.93 | startphase | {"startWinkel":52.04,"maxWinkel":179.33} |
| 752b3de6dc958104 | hip_hinge | 1 | 0 | 0.13–2.6 | startphase | {"startWinkel":76.9,"maxWinkel":179.98} |
| f6cdd568fe90322c | hip_hinge | 1 | 0 | 0.13–2.5 | startphase | {"startWinkel":59.91,"maxWinkel":179.15} |
| 6d7fbf54fc9357c3 | hip_hinge | 1 | 0 | 0–0.57 | startphase | {"startWinkel":79.96,"maxWinkel":179.96} |
| 7e5fc12bc1879eac | hip_hinge | 1 | 0 | 0.17–2.63 | startphase | {"startWinkel":83.52,"maxWinkel":179.87} |
| 2626f3a5837acfcb | hip_hinge | 1 | 0 | 0.1–3 | startphase | {"startWinkel":33.48,"maxWinkel":179.84} |
| 0b7dc1a2e5c11592 | deadlift | 1 | 0 | 0.37–2.8 | modell_abgelehnt | {"verworfen":["rejected:hipDominant"],"anforderungen":["hipDominant: kneeHipRatio(start) 0.9 atMost 0.85"]} |
| 0b7dc1a2e5c11592 | hip_hinge | 1 | 0 | 0.3–3.17 | startphase | {"startWinkel":64.85,"maxWinkel":179.82} |
| 404b08a91fbf33b6 | deadlift | 1 | 0 | 0.3–2.47 | modell_abgelehnt | {"verworfen":["rejected:hipDominant"],"anforderungen":["hipDominant: kneeHipRatio(start) 0.94 atMost 0.85"]} |
| 404b08a91fbf33b6 | hip_hinge | 1 | 0 | 0.23–3.03 | startphase | {"startWinkel":61.29,"maxWinkel":174.36} |
| 893276982ff51dae | deadlift | 1 | 0 | 0.2–2.5 | modell_abgelehnt | {"verworfen":["rejected:hipDominant"],"anforderungen":["hipDominant: kneeHipRatio(start) 0.95 atMost 0.85"]} |
| 893276982ff51dae | hip_hinge | 1 | 0 | 0.2–3.03 | startphase | {"startWinkel":52.11,"maxWinkel":175.6} |
| 1a3d744cf9a218bd | deadlift | 1 | 0 | 0.37–2.67 | modell_grenzwert | {"anforderungen":["hipDominant: kneeHipRatio(start) 0.89 atMost 0.85"]} |
| 1a3d744cf9a218bd | hip_hinge | 1 | 0 | 0.3–3.27 | startphase | {"startWinkel":64.3,"maxWinkel":177} |
| 67b900c9f3318c73 | deadlift | 1 | 0 | 0.3–2.53 | modell_grenzwert | {"anforderungen":["hipDominant: kneeHipRatio(start) 0.85 atMost 0.85"]} |
| 67b900c9f3318c73 | hip_hinge | 1 | 0 | 0.13–3.03 | startphase | {"startWinkel":53.78,"maxWinkel":173.91} |
| b6ec1ff9ad3a6680 | deadlift | 1 | 0 | 0.33–2.63 | modell_grenzwert | {"anforderungen":["hipDominant: kneeHipRatio(start) 0.87 atMost 0.85"]} |
| b6ec1ff9ad3a6680 | hip_hinge | 1 | 0 | 0.27–3.2 | startphase | {"startWinkel":63.82,"maxWinkel":178.34} |
| e26926692d50dab1 | hip_hinge | 1 | 0 | 0.13–2.8 | startphase | {"startWinkel":25.73,"maxWinkel":179.98} |
| 4eb0171af983247e | deadlift | 1 | 0 | 0.4–2.83 | modell_grenzwert | {"anforderungen":["hipDominant: kneeHipRatio(start) 0.89 atMost 0.85"]} |
| 4eb0171af983247e | hip_hinge | 1 | 0 | 0.33–3.2 | startphase | {"startWinkel":50.6,"maxWinkel":179.97} |
| 3e71c9cd1f86b183 | deadlift | 1 | 0 | 0.33–2.53 | modell_abgelehnt | {"verworfen":["rejected:hipDominant"],"anforderungen":["hipDominant: kneeHipRatio(start) 0.91 atMost 0.85"]} |
| 3e71c9cd1f86b183 | hip_hinge | 1 | 0 | 0–0.7 | startphase | {"startWinkel":100.75,"maxWinkel":176.95} |
| 6828b5542b936345 | hip_hinge | 1 | 0 | 0.11–4.14 | startphase | {"startWinkel":48.52,"maxWinkel":179.31} |
| 34dfd2cd904f696e | deadlift | 1 | 0 | 0.21–3.64 | unklar | {} |
| 34dfd2cd904f696e | hip_hinge | 1 | 0 | 0.21–3.64 | startphase | {"startWinkel":47.98,"maxWinkel":179.92} |
| bc8241d923e6e082 | hip_hinge | 1 | 0 | 0.02–1.58 | startphase | {"startWinkel":36.28,"maxWinkel":179.8} |
| fc6d0949dda597ab | hip_hinge | 1 | 0 | 0.14–4.54 | startphase | {"startWinkel":44.93,"maxWinkel":179.33} |
| e2180a562ab86dde | hip_hinge | 1 | 0 | 0.21–4.27 | startphase | {"startWinkel":53.49,"maxWinkel":175.81} |
| d08e803888a6555c | hip_hinge | 1 | 0 | 0.02–3.58 | startphase | {"startWinkel":46.63,"maxWinkel":176.17} |
| 271d05b8a8ae289c | hip_hinge | 1 | 0 | 0.06–3.36 | startphase | {"startWinkel":59.07,"maxWinkel":179.26} |
| a91aef2f08973b82 | hip_hinge | 1 | 0 | 0.21–3.75 | startphase | {"startWinkel":49.23,"maxWinkel":179.99} |
| 8623f548646a12cc | hip_hinge | 1 | 0 | 0.29–4.26 | startphase | {"startWinkel":43.68,"maxWinkel":178.96} |
| 06e9aef46c600d81 | deadlift | 1 | 0 | 0.23–2.63 | modell_abgelehnt | {"verworfen":["unassessable:occluded"],"anforderungen":["hipDominant: kneeHipRatio(start) null atMost 0.85"]} |
| 06e9aef46c600d81 | hip_hinge | 1 | 0 | 0.13–2.7 | startphase | {"startWinkel":41.8,"maxWinkel":171.9} |
| 04196317d47f4fd2 | deadlift | 1 | 0 | 0.73–3.03 | modell_abgelehnt | {"verworfen":["unassessable:occluded"],"anforderungen":["hipDominant: kneeHipRatio(start) null atMost 0.85"]} |
| 04196317d47f4fd2 | hip_hinge | 1 | 0 | 0.63–3.43 | startphase | {"startWinkel":43.46,"maxWinkel":176.46} |
| b2f20a3cb166552c | deadlift | 1 | 0 | 0.43–2.5 | modell_abgelehnt | {"verworfen":["unassessable:occluded"],"anforderungen":["hipDominant: kneeHipRatio(start) null atMost 0.85"]} |
| b2f20a3cb166552c | hip_hinge | 1 | 0 | 0.2–2.77 | startphase | {"startWinkel":46.79,"maxWinkel":176.35} |
| 21db30ca2877ef10 | deadlift | 1 | 0 | 0.73–2.93 | modell_abgelehnt | {"verworfen":["unassessable:occluded"],"anforderungen":["hipDominant: kneeHipRatio(start) null atMost 0.85"]} |
| 21db30ca2877ef10 | hip_hinge | 1 | 0 | 0.6–3.33 | startphase | {"startWinkel":41.16,"maxWinkel":176.67} |
| baebf494ff56eeef | hip_hinge | 1 | 0 | 0.47–2.8 | startphase | {"startWinkel":52.04,"maxWinkel":175.87} |
| d143d43a1404d122 | hip_hinge | 1 | 0 | 0.13–2.57 | startphase | {"startWinkel":53.67,"maxWinkel":175.5} |
| 39b5abf2d4cd0786 | hip_hinge | 1 | 0 | 0.4–2.63 | startphase | {"startWinkel":49.68,"maxWinkel":173.77} |
| ac1b09b272452edb | hip_hinge | 1 | 0 | 0.13–2.6 | startphase | {"startWinkel":51.38,"maxWinkel":169.79} |
| 92d2cb9eee5ae9b4 | hip_hinge | 1 | 0 | 0.17–2.63 | startphase | {"startWinkel":59.24,"maxWinkel":173.67} |
| 70a8fb4381db788e | hip_hinge | 1 | 0 | 0.4–3 | startphase | {"startWinkel":61.06,"maxWinkel":177} |
| af2d759ec7b77cab | hip_hinge | 1 | 0 | 0.1–2.23 | startphase | {"startWinkel":54.27,"maxWinkel":174.23} |
| 1c3741983ab5d9b7 | hip_hinge | 1 | 0 | 0.1–2.73 | startphase | {"startWinkel":55.91,"maxWinkel":172.74} |
| 76b025ffe2a51168 | hip_hinge | 1 | 0 | 0.27–2.63 | startphase | {"startWinkel":56.8,"maxWinkel":172.14} |
| 4187848f6150c3a3 | hip_hinge | 1 | 0 | 0.27–2.77 | startphase | {"startWinkel":70.63,"maxWinkel":168.28} |
| 9e362d3b817603bf | hip_hinge | 1 | 0 | 0.33–3.4 | startphase | {"startWinkel":29.77,"maxWinkel":175.43} |
| 2f217b22fd3bdb69 | hip_hinge | 1 | 0 | 0.3–3.37 | startphase | {"startWinkel":29.91,"maxWinkel":176.44} |
| b132053a465613c6 | hip_hinge | 1 | 0 | 0.13–3.2 | startphase | {"startWinkel":35.89,"maxWinkel":174.88} |
| a004f518bcb1ce0a | hip_hinge | 1 | 0 | 0.37–3.07 | startphase | {"startWinkel":38.25,"maxWinkel":179.17} |
| dc8aad6d7f613776 | hip_hinge | 1 | 0 | 0.33–3.03 | startphase | {"startWinkel":38.69,"maxWinkel":178.93} |
| 39aeec7761a9f364 | hip_hinge | 1 | 0 | 0.13–3.43 | startphase | {"startWinkel":41.27,"maxWinkel":176.62} |
| 7d00449981c6ce71 | hip_hinge | 1 | 0 | 0.13–3.07 | startphase | {"startWinkel":46.31,"maxWinkel":179.69} |
| 6ab81a3a401fcc47 | hip_hinge | 1 | 0 | 0.23–3.27 | startphase | {"startWinkel":43.26,"maxWinkel":176.8} |
| f45213938622a79f | hip_hinge | 1 | 0 | 0.2–3.3 | startphase | {"startWinkel":35.29,"maxWinkel":178.21} |
| 9a7938cb9d8cb4b0 | hip_hinge | 1 | 0 | 0.33–3.4 | startphase | {"startWinkel":43.7,"maxWinkel":179.57} |

## Ursachenregeln (Hauptursache = sicherste, bei Gleichstand feste Reihenfolge)

kein_ergebnis (>50 % ohne Ergebnis) · trackingverlust (>20 % fehlende Regelpunkte) · sichtbarkeit_niedrig (Median < 0,5) ·
ansicht (>30 % unpassend) · seitentausch · modell_grenzwert (Anforderung um ≤ 0,05 bzw. ≤ 5 % verfehlt) · modell_abgelehnt · umfang_zu_klein (< Mindestumfang) · startphase (Regel erwartet
Stand, Start > 45° unter Maximum) · zyklus_nicht_geschlossen (< 2 bestätigte Umkehrpunkte) · zusatzzyklen · winkelabweichung
(MAE > 15° zu Datensatzwinkeln) · unklar.
