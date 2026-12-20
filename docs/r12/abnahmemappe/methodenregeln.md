# Prüfbögen Methodenregeln (37)

Stand 2026-12-20, R12.15. Grundlage: `src/data/library/programIndex.json` nach den Seed-Korrekturen in `content/library/kydon_program_seed_korrekturen.json`. Alle Regeln sind `DRAFT_UNREVIEWED`; eine Freigabe trägt nur ein Mensch ein (Regel 11). Die Ankreuzfelder sind absichtlich leer.

Quellen sind an PubMed bzw. Crossref geprüft (Titel, Autoren, Jahr, Zeitschrift, DOI) und auf **Abstract-Ebene** gelesen. «Volltext im Seed als geprüft markiert» ist eine Angabe aus dem Seed, die hier nicht nachgeprüft werden konnte.

Legende: **Reichweite** = Planpositionen, deren Dosis unter dieser Regel steht (Hauptübungen über die Einheitenvorlage, Zusatzübungen über MR_TS19/MR_TS28), und Pläne, die die Regel nennen. **Maschinell geprüft** = was `src/domain/library.ts` gegen die Grenzen prüft; alles andere wird nur angezeigt. Laufeinheiten sind `conditioning`-Positionen und werden gegen keine Regel geprüft.

| Priorität | Regeln |
|---|---|
| P1 – zuerst prüfen | [MR_H3](#mr_h3), [MR_K3](#mr_k3), [MR_K4](#mr_k4), [MR_K6](#mr_k6), [MR_L3](#mr_l3), [MR_L7](#mr_l7), [MR_TS5](#mr_ts5), [MR_TS9](#mr_ts9), [MR_TS19](#mr_ts19), [MR_TS25](#mr_ts25), [MR_TS28](#mr_ts28) |
| P2 – Quelle stützt das Prinzip, Dosis prüfen | [MR_H1](#mr_h1), [MR_H2](#mr_h2), [MR_H4](#mr_h4), [MR_K1](#mr_k1), [MR_K2](#mr_k2), [MR_K5](#mr_k5), [MR_K8](#mr_k8), [MR_L1](#mr_l1), [MR_L2](#mr_l2), [MR_L6](#mr_l6), [MR_TS1](#mr_ts1), [MR_TS2](#mr_ts2), [MR_TS3](#mr_ts3), [MR_TS8](#mr_ts8), [MR_TS11](#mr_ts11), [MR_TS13](#mr_ts13), [MR_TS14](#mr_ts14), [MR_TS15](#mr_ts15), [MR_TS16](#mr_ts16), [MR_TS21](#mr_ts21), [MR_TS22](#mr_ts22), [MR_TS26](#mr_ts26), [MR_TS27](#mr_ts27), [MR_TS29](#mr_ts29) |
| P3 – Quelle stützt die Dosis | [MR_TS7](#mr_ts7), [MR_TS23](#mr_ts23) |

---

## MR_H3

**Stations-Kraftausdauer** · Methode H3 · DURABILITY_SPECIFIC_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P1 – zuerst prüfen**

- **Dosis:** `reps` 8–50 · `distance_m` 15–50 · `sets` 2–5 · `rpe` 6–8 · `rest_s` 45–120
- **Häufigkeit / Dauer:** 1–2 je Woche · 6–12 Wochen
- **Qualität/Abbruch:** Stationstechnik vor Dichte
- **Notiz (Seed):** Stationsspezifische Kraftausdauer: sportartspezifische Ableitung, keine direkten Trials.
- **Evidenzhinweis (Seed):** Uebertragung aus allgemeiner Trainingsliteratur; keine direkte MVP-Studie.
- **Reichweite:** 40 Positionen in 1 Plan; genannt in 1: `PLN_HYROX_BASE_8W`
- **Maschinell geprüft (Implementierung):** Planpositionen gegen `reps`, `distance_m`, `sets`, `rpe`; Pause/%1RM gegen `rest_s`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:78` (Regelkette), `tests/library.spec.ts:121` (Pause und %1RM), `tests/library.spec.ts:365` (Anpassung nie ausserhalb der Grenze), `tests/sportwissenschaft-r12.spec.ts:91` (bewusst ohne Quelle)
- **Quellen:**
  - keine (im Plandetail als «ohne Quelle» markiert)
- **Befund:** Keine tragende Quelle gefunden. Die einzige HYROX-spezifische Arbeit (Brandt et al. 2025, Front Physiol 16:1519240, PMID 40230601) ist eine beobachtende Belastungsanalyse an 11 Freizeitathleten (simulierter Wettkampf, Puls, Laktat, RPE) — sie beschreibt die Anforderung, nicht die Wirkung eines Stationstrainings. Eine Dosis (8–50 Wdh., 15–50 m, 2–5 Sätze, RPE 6–8, 45–120 s Pause) lässt sich daraus nicht ableiten.
- **Zielpopulation der Evidenz:** —
- **Gültigkeitsbereich:** —
- **Einschränkungen:** Dosis vollständig Praxisableitung.
- **Evidenzqualität:** Keine (Expertenmeinung).
- **Offene Fragen an die Prüfung:**
  - Regel als Praxisregel ohne Studienbeleg behalten, ändern oder ausblenden? Sie trägt 40 Positionen in PLN_HYROX_BASE_8W.
- **Vorschlag (nicht umgesetzt):** Bis zur Entscheidung im Plandetail weiter «ohne Quelle» zeigen (geschieht bereits). Alternativ die Positionen unter MR_H1 (HIFT, belegt als Methode) führen.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_K3

**Schnellkraft / Reaktivkraft** · Methode K3 · QUALITY_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P1 – zuerst prüfen**

- **Dosis:** `contacts_per_session` 20–60 · `reps` 3–8 · `sets` 3–5 · `rpe` 5–8
- **Häufigkeit / Dauer:** 1–2 je Woche · 4–8 Wochen
- **Qualität/Abbruch:** Volle Pausen; nie erschöpft; Qualitätsabbruch
- **Evidenzhinweis (Seed):** Plyometrie/Ballistik: gute allgemeine Evidenz, kampfsportspezifisch uebertragen.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 2: `PLN_COMBAT_GRAPPLING_BASE_8W`, `PLN_COMBAT_STRIKING_COND_8W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Ojeda-Aravena et al. 2023, Sports (Basel) 11(2):33 — DOI [10.3390/sports11020033](https://doi.org/10.3390/sports11020033) — PMID 36828318 — Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt: Ojeda-Aravena 2023 (Meta-Analyse Plyometrie im Kampfsport): 4–12 Wochen, 2–3 Einheiten/Woche verbessern Maximalkraft, Sprunghöhe, Richtungswechsel; Evidenzsicherheit niedrig bis mittel (GRADE). Die Regel nennt 1–2 Einheiten/Woche — unter der untersuchten Häufigkeit. Stichproben überwiegend männlich und unter 18.
- **Zielpopulation der Evidenz:** Kampfsportler, überwiegend männlich, viele Jugendliche.
- **Gültigkeitsbereich:** 4–12 Wochen.
- **Einschränkungen:** Nicht maschinell geprüft (in keiner Position verwendet).
- **Evidenzqualität:** Meta-Analyse (GRADE niedrig–mittel).
- **Offene Fragen an die Prüfung:**
  - Häufigkeit auf 2–3/Woche anheben oder 1–2 als Erhaltungsdosis begründen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_K4

**Kraftausdauer & RSA** · Methode K4 · DEVELOPMENT_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P1 – zuerst prüfen**

- **Dosis:** `work_s` 20–45 · `rest_s` 15–120 · `rounds` 3–10 · `distance_m` 15–40 · `rpe` 7–9
- **Häufigkeit / Dauer:** 1–2 je Woche · 4–8 Wochen
- **Qualität/Abbruch:** Abbruch bei Technikzerfall
- **Notiz (Seed):** RSA-Protokolle aus HIIT/RSA-Literatur übertragen.
- **Reichweite:** 24 Positionen in 2 Plänen; genannt in 4: `PLN_HYROX_BASE_8W`, `PLN_GENFIT_ALLROUND_12W`, `PLN_COMBAT_GRAPPLING_BASE_8W`, `PLN_COMBAT_STRIKING_COND_8W`
- **Maschinell geprüft (Implementierung):** Planpositionen gegen `work_s`, `distance_m`, `rpe`; Pause/%1RM gegen `rest_s`; nur angezeigt: `rounds`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:78` (Regelkette), `tests/library.spec.ts:121` (Pause und %1RM), `tests/library.spec.ts:365` (Anpassung nie ausserhalb der Grenze), `tests/sportwissenschaft-r12.spec.ts:61` (Buchheit-DOI), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Buchheit & Laursen 2013, Sports Med 43:313–338 (Part I) — DOI [10.1007/s40279-013-0029-x](https://doi.org/10.1007/s40279-013-0029-x) — PMID 23539308 — Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Buchheit & Laursen 2013 (Part I) ist eine narrative Übersicht zur HIIT-Programmierung; die DOI war falsch und ist korrigiert. Die Meta-Analyse zum Wiederholungssprint (Thurlow et al. 2024, Sports Med 54(4):953–974, PMID 38041768) versteht darunter maximale Sprints von höchstens 10 s mit höchstens 60 s Erholung. Die Regel erlaubt Arbeit von 20–45 s; das ist kein Wiederholungssprint in diesem Sinn, sondern Intervall- oder Kraftausdauerarbeit. Der Name verbindet zwei Methoden.
- **Zielpopulation der Evidenz:** Thurlow 2024: gesunde, mindestens trainierte Athletinnen und Athleten, 14–35 Jahre.
- **Gültigkeitsbereich:** Wiederholungssprint: Sprints ≤ 10 s, Erholung ≤ 60 s, 2–12 Wochen (Einschlusskriterien der Meta-Analyse).
- **Einschränkungen:** Für 20–45 s Arbeit mit 15–120 s Pause ist keine eigene Dosis-Wirkungs-Arbeit hinterlegt.
- **Evidenzqualität:** Narrative Übersicht (eingetragen); Meta-Analyse vorhanden, stützt aber eine andere Dosis.
- **Offene Fragen an die Prüfung:**
  - Soll die Regel Wiederholungssprints (≤ 10 s) oder Kraftausdauer-Intervalle (20–45 s) beschreiben?
  - Thurlow 2024 als Quelle aufnehmen, wenn die Regel auf ≤ 10 s geändert wird?
- **Vorschlag (nicht umgesetzt):** Regel teilen: RSA mit work_s ≤ 10 und rest_s ≤ 60 (Thurlow 2024) und eine eigene Kraftausdauer-Intervallregel; oder work_s 20–45 fachlich begründen.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_K6

**Tapering / Peaking** · Methode K6 · PEAK_TAPER_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `DIRECT` · **P1 – zuerst prüfen**

- **Dosis:** `volume_reduction_pct` 41–60 · `intensity` halten · `frequency` halten · `duration_days` 7–21 · `rpe` 3–6
- **Häufigkeit / Dauer:** — · 1–3 Wochen
- **Qualität/Abbruch:** Letzte schwere Einheit 7–10 Tage vor Wettkampf
- **Evidenzhinweis (Seed):** Taper-Dosis aus Wang et al. 2023 (PLOS ONE): Volumen −41–60 %, Intensität/Frequenz halten, ≤ 21 Tage; konsistent mit Bosquet et al. 2007.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 1: `PLN_PL_PEAK_8W`
- **Maschinell geprüft (Implementierung):** Taper-/Entlastungswochen: RPE-Obergrenze (Umfang nur bei Plänen mit MR_TS5); nur angezeigt: `volume_reduction_pct`, `intensity`, `frequency`, `duration_days`, `rpe`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:137` (Entlastungs- und Taperwochen)
- **Quellen:**
  - Bosquet et al. 2007, Med Sci Sports Exerc 39(8):1358–1365 (Meta) — DOI [10.1249/mss.0b013e31806010e0](https://doi.org/10.1249/mss.0b013e31806010e0) — PMID 17762369 — Meta-Analysis — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
  - Wang, Wang, Gao & Zhong 2023, PLOS ONE 18(5):e0282838 (Meta Tapering) — DOI [10.1371/journal.pone.0282838](https://doi.org/10.1371/journal.pone.0282838) — PMID 37163550 — Meta-Analysis, Systematic Review — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Die Dosis (Umfang −41 bis −60 %, Intensität und Häufigkeit halten, bis 21 Tage) steht so in Bosquet 2007 und Wang 2023. Zwei Punkte stehen in keiner Quelle: (1) Der RPE-Bereich 3–6 für alle Einheiten der Taperphase widerspricht «Intensität halten» — die Quellen halten die Intensität der Einheiten, sie senken den Umfang. (2) «Letzte schwere Einheit 7–10 Tage vor dem Wettkampf» ist ohne Quelle und passt nicht zu MR_L7 (72–96 h).
- **Zielpopulation der Evidenz:** Beide Meta-Analysen: überwiegend trainierte Ausdauerathleten.
- **Gültigkeitsbereich:** Ausdauerleistung im Zeitfahren bzw. Wettkampf; Übertragung auf Kraft- und Kampfsport nicht Gegenstand der Quellen.
- **Einschränkungen:** Die Angabe «Volltext geprüft» stammt aus dem Seed und ist hier nicht nachprüfbar.
- **Evidenzqualität:** Zwei Meta-Analysen (Ausdauer).
- **Offene Fragen an die Prüfung:**
  - RPE-Obergrenze 6 in Taperwochen: gewollt (dann Intensität nicht «halten») oder Fehler?
  - Abstand der letzten schweren Einheit: 7–10 Tage (K6) oder 72–96 h (L7)? Quelle?
- **Vorschlag (nicht umgesetzt):** rpe aus dose_bounds streichen oder nur für Umfangseinheiten gelten lassen; quality_cutoff an eine Quelle binden oder als Praxisregel kennzeichnen.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_L3

**VO2max-Intervalle** · Methode L3 · DEVELOPMENT_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `DIRECT` · **P1 – zuerst prüfen**

- **Dosis:** `interval_min` 0.5–5 · `total_work_min` 12–30 · `rpe` 9–10
- **Häufigkeit / Dauer:** 1–2 je Woche · 4–8 Wochen
- **Qualität/Abbruch:** Zeit nahe VO2max maximieren; vollständige Pausen
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 3: `PLN_HYROX_PERF_12W`, `PLN_RUN5K_PERF_8W`, `PLN_RUN10K_THRESHOLD_10W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:61` (Buchheit-DOI), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Helgerud et al. 2007, Med Sci Sports Exerc 39(4):665–671 — DOI [10.1249/mss.0b013e3180304570](https://doi.org/10.1249/mss.0b013e3180304570) — PMID 17414804 — Randomized Controlled Trial — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
  - Buchheit & Laursen 2013, Sports Med 43:313–338 (Part I) — DOI [10.1007/s40279-013-0029-x](https://doi.org/10.1007/s40279-013-0029-x) — PMID 23539308 — Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Helgerud 2007 (RCT) stützt Intervalle mit hoher aerober Intensität (4 × 4 min bei 90–95 % HFmax; 15/15 s). Die Regel verlangt «vollständige Pausen»; bei Helgerud sind die Pausen aktiv (3 min bei etwa 70 % HFmax), Buchheit & Laursen beschreiben unvollständige Erholung, um die Zeit nahe VO2max zu erhöhen. Das widerspricht dem eigenen Ziel der Regel («Zeit nahe VO2max maximieren»). RPE 9–10 ist streng; Helgerud steuert über die Herzfrequenz.
- **Zielpopulation der Evidenz:** Helgerud: 40 gesunde, mässig trainierte Männer.
- **Gültigkeitsbereich:** VO2max-Entwicklung.
- **Einschränkungen:** Nicht maschinell geprüft (conditioning-Positionen).
- **Evidenzqualität:** RCT + narrative Übersicht.
- **Offene Fragen an die Prüfung:**
  - «Vollständige Pausen» durch «aktive Pausen, z. B. 3 min locker» ersetzen?
  - RPE 9–10 als Grenze oder 90–95 % HFmax wie in der Quelle?
- **Vorschlag (nicht umgesetzt):** quality_cutoff an die Quelle angleichen (aktive Erholung).

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_L7

**Tapering & Pacing** · Methode L7 · PEAK_TAPER_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `DIRECT` · **P1 – zuerst prüfen**

- **Dosis:** `volume_reduction_pct` 41–60 · `intensity` halten · `frequency` halten · `duration_days` 7–21 · `rpe` 3–6
- **Häufigkeit / Dauer:** — · 1–2 Wochen
- **Qualität/Abbruch:** Letzter harter Reiz 72–96 h vor Rennen
- **Evidenzhinweis (Seed):** Taper-Dosis aus Wang et al. 2023 (PLOS ONE): Volumen −41–60 %, Intensität/Frequenz halten, ≤ 21 Tage; konsistent mit Bosquet et al. 2007.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 2: `PLN_RUN5K_PERF_8W`, `PLN_RUN10K_THRESHOLD_10W`
- **Maschinell geprüft (Implementierung):** Taper-/Entlastungswochen: RPE-Obergrenze (Umfang nur bei Plänen mit MR_TS5); nur angezeigt: `volume_reduction_pct`, `intensity`, `frequency`, `duration_days`, `rpe`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:137` (Entlastungs- und Taperwochen)
- **Quellen:**
  - Bosquet et al. 2007, Med Sci Sports Exerc 39(8):1358–1365 (Meta) — DOI [10.1249/mss.0b013e31806010e0](https://doi.org/10.1249/mss.0b013e31806010e0) — PMID 17762369 — Meta-Analysis — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
  - Wang, Wang, Gao & Zhong 2023, PLOS ONE 18(5):e0282838 (Meta Tapering) — DOI [10.1371/journal.pone.0282838](https://doi.org/10.1371/journal.pone.0282838) — PMID 37163550 — Meta-Analysis, Systematic Review — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Dieselbe Dosis wie MR_K6, dieselben zwei Probleme (RPE 3–6 gegen «Intensität halten»; Abstand ohne Quelle). Der Abstand hier (72–96 h) widerspricht K6 (7–10 Tage). «Pacing» im Namen ist durch keine Dosis und keine Quelle gedeckt.
- **Zielpopulation der Evidenz:** Wie MR_K6.
- **Gültigkeitsbereich:** Wie MR_K6.
- **Einschränkungen:** Wie MR_K6.
- **Evidenzqualität:** Zwei Meta-Analysen (Ausdauer).
- **Offene Fragen an die Prüfung:**
  - Wie MR_K6; zusätzlich: «Pacing» streichen oder belegen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS5

**Deload / Plateau-Management** · Methode TS5 · DELOAD_MODULE · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `GENERAL` · **P1 – zuerst prüfen**

- **Dosis:** `volume_share_of_normal` 0.5–0.7 · `intensity_pct_1rm` 50–70 · `rpe` 3–6 · `frequency` halten
- **Häufigkeit / Dauer:** — · 1 Wochen
- **Qualität/Abbruch:** Deload ist Planbestandteil, keine Option
- **Notiz (Seed):** Keine belastbare Studienlage für feste Deload-Prozentsätze oder ein universelles 3:1-Schema. Bereich 30–50 % ist Praxis-Orientierung; Deloads sind geplant, aber an Ermüdungsmarker gekoppelt.
- **Evidenzhinweis (Seed):** v4.1: Eigene Grenzen für Deload-Wochen — Volumen 50–70 % der Arbeitswoche, Intensität 50–70 %, RPE ≤ 6; Praxis-Orientierung (GENERAL), an Ermüdungsmarker gekoppelt, kein Pflicht-3:1.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 5: `PLN_HYROX_PERF_12W`, `PLN_PL_OFFSEASON_10W`, `PLN_PL_PEAK_8W`, `PLN_STR_UL_10W`, `PLN_HYP_PPL_12W`
- **Maschinell geprüft (Implementierung):** Entlastungswochen: RPE-Obergrenze und Umfangsanteil; nur angezeigt: `volume_share_of_normal`, `intensity_pct_1rm`, `rpe`, `frequency`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:137` (Entlastungs- und Taperwochen), `tests/sportwissenschaft-r12.spec.ts:91`, `tests/sportwissenschaft-r12.spec.ts:99`
- **Quellen:**
  - keine (im Plandetail als «ohne Quelle» markiert)
- **Befund:** Keine Quelle für die Wirksamkeit fester Deload-Wochen gefunden. Coleman et al. 2024 (PeerJ 12:e16777, PMID 38274324; RCT, 39 Trainierte, 1 Woche Pause in der Mitte von 9 Wochen) fand gleiche Zuwächse bei Muskelgrösse, aber GERINGERE Kraftzuwächse mit Deload — das betrifft eine Trainingspause, nicht die reduzierte Woche der Regel. Rogerson et al. 2024 (Sports Med Open 10:26, PMID 38499934; Befragung von 246 Kraft- und Physique-Athleten) beschreibt die Praxis: Deload etwa alle 5–6 Wochen für etwa 6 Tage, weniger Umfang und Last, gleiche Häufigkeit. Das deckt sich mit der Regel, ist aber Praxisbeschreibung, kein Wirkungsnachweis. Der Hinweis «Bereich 30–50 %» in den Notizen passt nicht zur Dosis (Volumen 50–70 %); gemeint ist vermutlich eine Reduktion um 30–50 %. «Deload ist Planbestandteil, keine Option» ist strenger als die Notiz («an Ermüdungsmarker gekoppelt, kein Pflicht-3:1»).
- **Zielpopulation der Evidenz:** Rogerson: wettkampferfahrene Kraft- und Physique-Athleten.
- **Gültigkeitsbereich:** —
- **Einschränkungen:** Wird maschinell geprüft (Umfangsanteil der Entlastungswochen in 5 Plänen gegen 0,5–0,7, RPE ≤ 6).
- **Evidenzqualität:** Keine Wirksamkeitsquelle; Praxisbefragung; ein RCT zu einer verwandten Frage eher dagegen.
- **Offene Fragen an die Prüfung:**
  - Rogerson 2024 als Praxisbeleg (nicht Wirksamkeit) eintragen?
  - Notiz «30–50 %» klären (Reduktion oder Restumfang?)
  - quality_cutoff «keine Option» mit der Notiz «an Ermüdungsmarker gekoppelt» in Einklang bringen.
- **Vorschlag (nicht umgesetzt):** evidence_default GENERAL belassen, Rogerson 2024 als Praxisquelle mit Kennzeichnung eintragen, quality_cutoff abschwächen («geplant, an Ermüdungsmarker gekoppelt»).

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS9

**Schnellkraft / Explosivkraft** · Methode TS9 · QUALITY_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P1 – zuerst prüfen**

- **Dosis:** `reps` 3–8 · `contacts_per_session` 20–60 · `sets` 2–5 · `rpe` 5–8 · `distance_m` 10–60 · `work_s` 5–30
- **Häufigkeit / Dauer:** 1–2 je Woche · 4–8 Wochen
- **Qualität/Abbruch:** Qualitätsabbruch: Geschwindigkeitsverlust >10 % → Ende
- **Notiz (Seed):** Schnellkraft: Qualität-vor-Volumen ist Praxis-Standard mit begrenzter RCT-Lage.
- **Evidenzhinweis (Seed):** Schnellkraft/Ballistik: allgemeine Plyometrie-Evidenz gut, hier auf MVP-Kontexte uebertragen.
- **Reichweite:** 64 Positionen in 3 Plänen; genannt in 1: `PLN_STR_UL_10W`
- **Maschinell geprüft (Implementierung):** Planpositionen gegen `reps`, `sets`, `rpe`, `distance_m`, `work_s`; nur angezeigt: `contacts_per_session`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:78` (Regelkette), `tests/library.spec.ts:365` (Anpassung nie ausserhalb der Grenze), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Pareja-Blanco et al. 2017, Scand J Med Sci Sports 27(7):724–735 — DOI [10.1111/sms.12678](https://doi.org/10.1111/sms.12678) — PMID 27038416 — Randomized Controlled Trial — Volltext: nicht geprüft — **neu (R12.15)**
  - Jukic et al. 2023, Sports Med 53(1):177–214 — DOI [10.1007/s40279-022-01754-4](https://doi.org/10.1007/s40279-022-01754-4) — PMID 36178597 — Meta-Analysis, Systematic Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt: Pareja-Blanco 2017 (RCT, VL20 gegen VL40) und Jukic 2023 (Meta-Analyse: niedrigere Geschwindigkeitsverlust-Schwellen günstiger für Sprung, Sprint und Geschwindigkeit gegen submaximale Lasten; höhere günstiger für Hypertrophie; Kraft unabhängig von der Schwelle). Die feste Abbruchgrenze 10 % steht in keiner der beiden Quellen (dort 20 % gegen 40 % bzw. ein Bereich). 64 Positionen in 3 Plänen.
- **Zielpopulation der Evidenz:** 22 junge Männer (Pareja-Blanco); gemischt (Jukic).
- **Gültigkeitsbereich:** Kniebeuge mit Geschwindigkeitsmessung.
- **Einschränkungen:** Ohne Geschwindigkeitsmessung ist das Abbruchkriterium im Produkt nicht anwendbar.
- **Evidenzqualität:** RCT + Meta-Analyse; Grenzwert Praxis.
- **Offene Fragen an die Prüfung:**
  - 10 % oder 20 % (Quelle)? Wie wird ohne Messgerät abgebrochen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS19

**Hypertrophie-Programmierung** · Methode TS19 · HYPERTROPHY_PROGRAM · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `DIRECT` · **P1 – zuerst prüfen**

- **Dosis:** `reps` 6–30 · `sets` 1–6 · `rpe` 6–9 · `hard_sets_per_muscle_week` 10–20 · `holds_s` 10–60
- **Häufigkeit / Dauer:** 2–6 je Woche · 6–16 Wochen
- **Qualität/Abbruch:** Doppelprogression: erst Wiederholungen, dann Last
- **Reichweite:** 930 Positionen in 14 Plänen; genannt in 16: `PLN_HYROX_BASE_8W`, `PLN_HYROX_PERF_12W`, `PLN_RUN5K_BASE_8W`, `PLN_RUN5K_PERF_8W`, `PLN_RUN10K_BASE_10W`, `PLN_RUN10K_THRESHOLD_10W`, `PLN_GENFIT_FOUNDATION_8W`, `PLN_GENFIT_ALLROUND_12W`, `PLN_PL_OFFSEASON_10W`, `PLN_PL_PEAK_8W`, `PLN_STR_BASE_8W`, `PLN_STR_UL_10W`, `PLN_HYP_GK_8W`, `PLN_HYP_PPL_12W`, `PLN_COMBAT_GRAPPLING_BASE_8W`, `PLN_COMBAT_STRIKING_COND_8W`
- **Maschinell geprüft (Implementierung):** Planpositionen gegen `reps`, `sets`, `rpe`, `holds_s`; nur angezeigt: `hard_sets_per_muscle_week`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:78` (Regelkette), `tests/library.spec.ts:365` (Anpassung nie ausserhalb der Grenze)
- **Quellen:**
  - Schoenfeld, Ogborn & Krieger 2017, J Sports Sci 35(11):1073–1082 (Meta) — DOI [10.1080/02640414.2016.1210197](https://doi.org/10.1080/02640414.2016.1210197) — PMID 27433992 — Meta-Analysis, Systematic Review — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
  - Grgic et al. 2018, Sports Med 48(5):1207–1220 (Meta Frequenz/Kraft) — DOI [10.1007/s40279-018-0872-x](https://doi.org/10.1007/s40279-018-0872-x) — PMID 29470825 — Meta-Analysis, Systematic Review — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Grösste Reichweite: 930 Positionen in 14 Plänen (alle Zusatzübungen ausser Rumpf). Schoenfeld 2017 (Meta-Analyse): mehr Wochensätze, mehr Hypertrophie; 10+ Sätze je Muskel tendenziell am wirksamsten. Die Obergrenze 20 Sätze und der Wiederholungsbereich 6–30 stehen nicht im Abstract. Grgic 2018 untersucht die Häufigkeit und KRAFT, nicht Hypertrophie.
- **Zielpopulation der Evidenz:** Gemischt (Einzelstudien der Meta-Analysen).
- **Gültigkeitsbereich:** Hypertrophie.
- **Einschränkungen:** «Volltext geprüft» aus dem Seed nicht nachprüfbar.
- **Evidenzqualität:** Zwei Meta-Analysen; Grenzen teils Praxis.
- **Offene Fragen an die Prüfung:**
  - Quelle für 6–30 Wdh. (Last-Spektrum) und die Obergrenze 20 Sätze ergänzen?
  - Grgic 2018 durch eine Häufigkeits-Meta-Analyse zur Hypertrophie ersetzen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS25

**Priming** · Methode TS25 · PRIMING_MODULE · Autonomie `COACH_SENSITIVE` · Evidenz laut Seed `RELATED` · **P1 – zuerst prüfen**

- **Dosis:** `intensity_pct_1rm` 55–70 · `reps` 1–3 · `sets` 1–3 · `rpe` 4–6 · `timing_h_before_event` 24–72
- **Häufigkeit / Dauer:** — · —
- **Qualität/Abbruch:** Nur nach vorheriger individueller Erprobung
- **Notiz (Seed):** Priming: kleine Fallserien/Praxis; nur nach individueller Erprobung.
- **Evidenzhinweis (Seed):** Priming: Praxis-Standard vor Wettkampf, keine trial-getestete Dosis.
- **Reichweite:** 2 Positionen in 1 Plan; genannt in 3: `PLN_HYROX_PERF_12W`, `PLN_RUN5K_PERF_8W`, `PLN_PL_PEAK_8W`
- **Maschinell geprüft (Implementierung):** Planpositionen gegen `reps`, `sets`, `rpe`; Pause/%1RM gegen `intensity_pct_1rm`; nur angezeigt: `timing_h_before_event`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:78` (Regelkette), `tests/library.spec.ts:121` (Pause und %1RM), `tests/library.spec.ts:365` (Anpassung nie ausserhalb der Grenze), `tests/sportwissenschaft-r12.spec.ts:91` (bewusst ohne Quelle)
- **Quellen:**
  - keine (im Plandetail als «ohne Quelle» markiert)
- **Befund:** Die Literatur widerspricht der Dosis. Harrison et al. 2019 (Sports Med 49(10):1499–1514, PMID 31203499; Übersicht): Priming wirkt 1–48 h nach dem Reiz, wirksam sind hohe Lasten (≥ 85 % 1RM) oder ballistische Übungen mit geringer Last. Die Regel setzt 55–70 % 1RM (nicht ballistisch beschrieben) und 24–72 h vor dem Wettkampf. Seitz & Haff 2016 (Meta-Analyse, PMID 26508319) behandeln die akute Potenzierung innerhalb von Minuten, nicht Priming am Vortag.
- **Zielpopulation der Evidenz:** Trainierte Athleten (Übersicht).
- **Gültigkeitsbereich:** 1–48 h vor dem Wettkampf.
- **Einschränkungen:** Datenlage klein; Regel trägt bereits COACH_SENSITIVE und «nur nach individueller Erprobung».
- **Evidenzqualität:** Narrative Übersicht; widerspricht der Regel.
- **Offene Fragen an die Prüfung:**
  - Dosis an Harrison 2019 anpassen (≥ 85 % 1RM oder ballistisch, 1–48 h) oder Regel ausblenden?
- **Vorschlag (nicht umgesetzt):** intensity_pct_1rm und timing_h_before_event nach Harrison 2019 ändern und die Quelle eintragen; bis dahin nicht freigeben.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS28

**Core-/Rumpftraining** · Methode TS28 · SUPPLEMENTAL_PROGRAM · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `GENERAL` · **P1 – zuerst prüfen**

- **Dosis:** `reps` 6–20 · `holds_s` 10–120 · `distance_m` 10–40 · `sets` 1–4 · `rpe` 4–8 · `rest_s` 30–180
- **Häufigkeit / Dauer:** 2–4 je Woche · 4–12 Wochen
- **Qualität/Abbruch:** Qualität der Lagerung vor Dauer
- **Reichweite:** 235 Positionen in 15 Plänen; genannt in 16: `PLN_HYROX_BASE_8W`, `PLN_HYROX_PERF_12W`, `PLN_RUN5K_BASE_8W`, `PLN_RUN5K_PERF_8W`, `PLN_RUN10K_BASE_10W`, `PLN_RUN10K_THRESHOLD_10W`, `PLN_GENFIT_FOUNDATION_8W`, `PLN_GENFIT_ALLROUND_12W`, `PLN_PL_OFFSEASON_10W`, `PLN_PL_PEAK_8W`, `PLN_STR_BASE_8W`, `PLN_STR_UL_10W`, `PLN_HYP_GK_8W`, `PLN_HYP_PPL_12W`, `PLN_COMBAT_GRAPPLING_BASE_8W`, `PLN_COMBAT_STRIKING_COND_8W`
- **Maschinell geprüft (Implementierung):** Planpositionen gegen `reps`, `holds_s`, `distance_m`, `sets`, `rpe`; Pause/%1RM gegen `rest_s`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:78` (Regelkette), `tests/library.spec.ts:121` (Pause und %1RM), `tests/library.spec.ts:365` (Anpassung nie ausserhalb der Grenze), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Saeterbakken et al. 2022, Sports Med 52(7):1599–1622 — DOI [10.1007/s40279-021-01637-0](https://doi.org/10.1007/s40279-021-01637-0) — PMID 35061213 — Meta-Analysis, Systematic Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Reichweite: 235 Positionen in 15 Plänen, in allen 16 Plänen genannt. Neu belegt: Saeterbakken 2022 (Meta-Analyse) — Rumpftraining verbessert ausgewählte Fitnessmasse und sportartspezifische Leistung bei jungen und erwachsenen Athleten; mehr (> 18) und kürzere (≤ 30 min) Einheiten wirksamer. Die Dosis der Regel (6–20 Wdh., 10–120 s Halten, 1–4 Sätze, RPE 4–8) steht nicht in der Quelle.
- **Zielpopulation der Evidenz:** Junge und erwachsene Wettkampfathleten.
- **Gültigkeitsbereich:** Fitness- und Sportleistung.
- **Einschränkungen:** Dosis Praxis.
- **Evidenzqualität:** Meta-Analyse (Prinzip), Dosis Praxis.
- **Offene Fragen an die Prüfung:**
  - Dosisgrenzen als Praxis akzeptieren?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_H1

**Metcon / Conditioning** · Methode H1 · DEVELOPMENT_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `reps` 5–20 · `distance_m` 15–50 · `sets` 2–6 · `rpe` 6–8 · `rest_s` 60–180
- **Häufigkeit / Dauer:** 1–2 je Woche · 4–8 Wochen
- **Qualität/Abbruch:** Nur technik-sichere Bewegungen unter Ermüdung
- **Notiz (Seed):** HYROX/HIFT: Gesamtmaster — RELATED + erste DIRECT (observational 2025). Kein RCT-Fundament.
- **Evidenzhinweis (Seed):** Uebertragung aus allgemeiner Trainingsliteratur; keine direkte MVP-Studie.
- **Reichweite:** 44 Positionen in 2 Plänen; genannt in 2: `PLN_HYROX_PERF_12W`, `PLN_GENFIT_ALLROUND_12W`
- **Maschinell geprüft (Implementierung):** Planpositionen gegen `reps`, `distance_m`, `sets`, `rpe`; Pause/%1RM gegen `rest_s`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:78` (Regelkette), `tests/library.spec.ts:121` (Pause und %1RM), `tests/library.spec.ts:365` (Anpassung nie ausserhalb der Grenze), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Feito et al. 2018, Sports (Basel) 6(3):76 — DOI [10.3390/sports6030076](https://doi.org/10.3390/sports6030076) — PMID 30087252 — Review — Volltext: nicht geprüft — **neu (R12.15)**
  - Villarroel López & Juárez Santos-García 2025, J Funct Morphol Kinesiol 10(4):365 — DOI [10.3390/jfmk10040365](https://doi.org/10.3390/jfmk10040365) — PMID 41133555 — Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt: Feito 2018 definiert HIFT und grenzt es von HIIT ab (Übersicht). Villarroel López 2025 ist ein Scoping-Review zu HIFT in Hybridwettkämpfen (39 Studien). Beide stützen die Methode, keine die Dosis (5–20 Wdh., 2–6 Sätze, RPE 6–8, 60–180 s Pause).
- **Zielpopulation der Evidenz:** Freizeit- und Wettkampfsportler im funktionellen Training (CrossFit, HYROX).
- **Gültigkeitsbereich:** Allgemeine Fitness und Hybridwettkampf.
- **Einschränkungen:** Scoping-Review ohne Effektschätzung; Dosis ist Praxisfestlegung.
- **Evidenzqualität:** Übersicht + Scoping-Review; Dosis Expertenmeinung.
- **Offene Fragen an die Prüfung:**
  - Dosisgrenzen als Praxisregel akzeptieren?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_H2

**Concurrent-/Hybrid-Periodisierung** · Methode H2 · PROGRAM_ARCHITECTURE · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `separation_hours` 6–24 · `order` Kraft vor Ausdauer bei gleichem Tag
- **Häufigkeit / Dauer:** — · 6–16 Wochen
- **Qualität/Abbruch:** Interferenz-Monitoring über RPE/Schlaf
- **Notiz (Seed):** Concurrent-Training gut belegt generell; HYROX-spezifische Hybrid-Periodisierung extrapoliert.
- **Evidenzhinweis (Seed):** Uebertragung aus allgemeiner Trainingsliteratur; keine direkte MVP-Studie.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 1: `PLN_HYROX_PERF_12W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Robineau et al. 2016, J Strength Cond Res 30(3):672–683 — DOI [10.1519/JSC.0000000000000798](https://doi.org/10.1519/JSC.0000000000000798) — PMID 25546450 — Volltext: nicht geprüft — **neu (R12.15)**
  - Eddens et al. 2018, Sports Med 48(1):177–188 — DOI [10.1007/s40279-017-0784-1](https://doi.org/10.1007/s40279-017-0784-1) — PMID 28917030 — Meta-Analysis, Systematic Review — Volltext: nicht geprüft — **neu (R12.15)**
  - Held et al. 2026, Sports Med 56(6):1489–1512 — DOI [10.1007/s40279-026-02401-y](https://doi.org/10.1007/s40279-026-02401-y) — PMID 41762427 — Systematic Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt. Abstand: Robineau 2016 (RCT, 58 Amateur-Rugbyspieler, 0/6/24 h) — Kraftzuwachs bei 0 h geringer; die Autoren raten, weniger als 6 h zwischen gegensätzlichen Reizen zu vermeiden. Reihenfolge: Eddens 2018 (Meta-Analyse, 10 Studien) — Kraft zuerst günstiger für die dynamische Unterkörperkraft. Held 2026 (Umbrella-Review, 17 Meta-Analysen) findet keinen signifikanten Reihenfolgeeffekt. Die Regel (6–24 h, Kraft vor Ausdauer am selben Tag) ist damit gedeckt; «Kraft zuerst» ist eher eine Vorsichtsregel als belegt notwendig.
- **Zielpopulation der Evidenz:** Gesunde Erwachsene, überwiegend untrainiert bis mässig trainiert; Robineau: Amateur-Mannschaftssport.
- **Gültigkeitsbereich:** Kraftentwicklung bei gleichzeitigem Ausdauertraining.
- **Einschränkungen:** HYROX-spezifische Hybridperiodisierung nicht untersucht.
- **Evidenzqualität:** RCT + Meta-Analyse + Umbrella-Review (uneinheitlich zur Reihenfolge).
- **Offene Fragen an die Prüfung:**
  - Reihenfolgeregel als «bevorzugt» statt als Pflicht formulieren?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_H4

**GPP-Grundgerüst** · Methode H4 · GENERAL_FOUNDATION · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `GENERAL` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `reps` 5–20 · `sets` 2–5 · `rpe` 5–8 · `rest_s` 45–150 · `distance_m` 10–60
- **Häufigkeit / Dauer:** 3–5 je Woche · 8–16 Wochen
- **Qualität/Abbruch:** Alle Grundmuster pro Woche abgedeckt
- **Notiz (Seed):** GPP-Gesundheitsgrundgerüst: allgemeine Trainingswissenschaft/Leitlinien.
- **Reichweite:** 136 Positionen in 4 Plänen; genannt in 5: `PLN_HYROX_BASE_8W`, `PLN_RUN5K_BASE_8W`, `PLN_RUN10K_BASE_10W`, `PLN_GENFIT_FOUNDATION_8W`, `PLN_GENFIT_ALLROUND_12W`
- **Maschinell geprüft (Implementierung):** Planpositionen gegen `reps`, `sets`, `rpe`, `distance_m`; Pause/%1RM gegen `rest_s`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:78` (Regelkette), `tests/library.spec.ts:121` (Pause und %1RM), `tests/library.spec.ts:365` (Anpassung nie ausserhalb der Grenze), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Garber et al. 2011, Med Sci Sports Exerc 43(7):1334–1359 — DOI [10.1249/MSS.0b013e318213fefb](https://doi.org/10.1249/MSS.0b013e318213fefb) — PMID 21694556 — Practice Guideline — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt mit dem ACSM-Positionspapier (Garber 2011): an 2–3 Tagen/Woche Kraftübungen für jede grosse Muskelgruppe, dazu neuromotorisches Training; Beweglichkeit an ≥ 2 Tagen/Woche. Wiederholungs- und Satzbereiche der Regel (5–20 Wdh., 2–5 Sätze, RPE 5–8) stehen nicht im Abstract. 136 Positionen in 4 Plänen.
- **Zielpopulation der Evidenz:** Gesunde Erwachsene (Leitlinie), keine Athletenstudie.
- **Gültigkeitsbereich:** Gesundheitsorientiertes Grundtraining.
- **Einschränkungen:** Nur auf Abstract-Ebene gelesen; die Dosistabellen der Leitlinie sind nicht gegengelesen.
- **Evidenzqualität:** Konsens/Positionspapier.
- **Offene Fragen an die Prüfung:**
  - Häufigkeit 3–5 Einheiten/Woche ist höher als das Minimum der Leitlinie — als Obergrenze unkritisch?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_K1

**HIIT / SIT (kampfsportspezifisch)** · Methode K1 · DEVELOPMENT_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `interval_s` 15–240 · `intensity` ≥90 % HFmax bzw. all-out · `rounds` 3–5 · `rpe` 8–10
- **Häufigkeit / Dauer:** 1–2 je Woche · 4–8 Wochen
- **Qualität/Abbruch:** Max. 2 Einheiten/Woche; 48 h Abstand zu hartem Sparring
- **Evidenzhinweis (Seed):** HIIT/SIT allgemein gut belegt (Buchheit & Laursen 2013; Helgerud 2007); kampfsportspezifische Übertragung (Runden-Intervalle) ohne direkte Trials → RELATED. v4.1 von DIRECT heruntergestuft.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 2: `PLN_COMBAT_GRAPPLING_BASE_8W`, `PLN_COMBAT_STRIKING_COND_8W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:61` (Buchheit-DOI), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Buchheit & Laursen 2013, Sports Med 43:313–338 (Part I) — DOI [10.1007/s40279-013-0029-x](https://doi.org/10.1007/s40279-013-0029-x) — PMID 23539308 — Review — Volltext: nicht geprüft — **neu (R12.15)**
  - Helgerud et al. 2007, Med Sci Sports Exerc 39(4):665–671 — DOI [10.1249/mss.0b013e3180304570](https://doi.org/10.1249/mss.0b013e3180304570) — PMID 17414804 — Randomized Controlled Trial — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Helgerud 2007 und Buchheit & Laursen 2013 (DOI korrigiert) stützen HIIT allgemein; Rundenintervalle im Kampfsport sind übertragen (RELATED, so auch in der Regel). 48 h Abstand zu hartem Sparring ist Praxis.
- **Zielpopulation der Evidenz:** Ausdauer- und Mannschaftssport; Kampfsport nicht untersucht.
- **Gültigkeitsbereich:** HIIT.
- **Einschränkungen:** Nicht maschinell geprüft.
- **Evidenzqualität:** RCT + Übersicht, übertragen.
- **Offene Fragen an die Prüfung:**
  - Übertragung auf Kampfsport akzeptieren?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_K2

**Maximalkrafttraining (Kampfsport)** · Methode K2 · DEVELOPMENT_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `intensity_pct_1rm` 85–92 · `reps` 1–5 · `sets` 3–5 · `rest_s` 180–300 · `rpe` 7–9
- **Häufigkeit / Dauer:** 2–3 je Woche · 6–12 Wochen
- **Qualität/Abbruch:** RPE-Deckel 9; ≥6 h Abstand zu hartem Sparring
- **Evidenzhinweis (Seed):** Maximalkraft-Dosis allgemein meta-analytisch belegt (Rhea 2003; Ralston 2017); die kampfsportspezifische Einbettung ist übertragen → RELATED. v4.1 von DIRECT heruntergestuft.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 2: `PLN_COMBAT_GRAPPLING_BASE_8W`, `PLN_COMBAT_STRIKING_COND_8W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED)
- **Quellen:**
  - Rhea et al. 2003, Med Sci Sports Exerc 35:456–464 (Meta Dosis-Wirkung Kraft) — DOI [10.1249/01.MSS.0000053727.63505.D4](https://doi.org/10.1249/01.MSS.0000053727.63505.D4) — PMID 12618576 — Comparative Study, Evaluation Study, Meta-Analysis — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
  - Ralston et al. 2017, Sports Med 47(12):2585–2601 (Meta Satzvolumen/Kraft) — DOI [10.1007/s40279-017-0762-7](https://doi.org/10.1007/s40279-017-0762-7) — PMID 28755103 — Meta-Analysis, Review — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Rhea 2003 und Ralston 2017 wie MR_TS8; 85–92 % 1RM liegt über der Spitzenintensität aus Rhea 2003 (80 % für Trainierte). «≥ 6 h Abstand zu hartem Sparring» ist Praxis (vgl. Robineau 2016 für Kraft/Ausdauer).
- **Zielpopulation der Evidenz:** Gemischt; Kampfsport nicht untersucht.
- **Gültigkeitsbereich:** Maximalkraft.
- **Einschränkungen:** Nicht maschinell geprüft.
- **Evidenzqualität:** Zwei Meta-Analysen, übertragen.
- **Offene Fragen an die Prüfung:**
  - Robineau 2016 für den 6-h-Abstand ergänzen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_K5

**Aerobe Basis (Kampfsport, niedrig dosiert)** · Methode K5 · BASE_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `intensity_pct_hfmax` 60–75 · `duration_min` 20–60 · `rpe` 3–5
- **Häufigkeit / Dauer:** 2–3 je Woche · 6–16 Wochen
- **Qualität/Abbruch:** Modalitätsneutral zur Gelenkentlastung; kein Ausdauer-Volumen
- **Evidenzhinweis (Seed):** Aerobe Basis gut belegt (Seiler 2010); kampfsportspezifische Dosierung übertragen → RELATED. v4.1 von DIRECT heruntergestuft.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 2: `PLN_COMBAT_GRAPPLING_BASE_8W`, `PLN_COMBAT_STRIKING_COND_8W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED)
- **Quellen:**
  - Seiler 2010, Int J Sports Physiol Perform 5(3):276–291 (TID Best Practice) — DOI [10.1123/ijspp.5.3.276](https://doi.org/10.1123/ijspp.5.3.276) — PMID 20861519 — Review — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Seiler 2010 stützt den Wert aerober Grundlage, nicht die kampfsportspezifische Dosis (60–75 % HFmax, 20–60 min, 2–3/Woche). Übertragen (RELATED).
- **Zielpopulation der Evidenz:** Ausdauerathleten.
- **Gültigkeitsbereich:** Aerobe Grundlage.
- **Einschränkungen:** Nicht maschinell geprüft.
- **Evidenzqualität:** Übersicht, übertragen.
- **Offene Fragen an die Prüfung:**
  - Keine; Übertragung bestätigen.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_K8

**Concurrent Training / Einheiten-Integration** · Methode K8 · PROGRAM_ARCHITECTURE · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `separation_hours` 6–24
- **Häufigkeit / Dauer:** — · 6–16 Wochen
- **Qualität/Abbruch:** Kraft vor Conditioning; ≥6 h Abstand wo möglich
- **Evidenzhinweis (Seed):** Concurrent-Integration: Abstandsregeln aus Praxis und allgemeiner Concurrent-Literatur.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 2: `PLN_COMBAT_GRAPPLING_BASE_8W`, `PLN_COMBAT_STRIKING_COND_8W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Robineau et al. 2016, J Strength Cond Res 30(3):672–683 — DOI [10.1519/JSC.0000000000000798](https://doi.org/10.1519/JSC.0000000000000798) — PMID 25546450 — Volltext: nicht geprüft — **neu (R12.15)**
  - Eddens et al. 2018, Sports Med 48(1):177–188 — DOI [10.1007/s40279-017-0784-1](https://doi.org/10.1007/s40279-017-0784-1) — PMID 28917030 — Meta-Analysis, Systematic Review — Volltext: nicht geprüft — **neu (R12.15)**
  - Held et al. 2026, Sports Med 56(6):1489–1512 — DOI [10.1007/s40279-026-02401-y](https://doi.org/10.1007/s40279-026-02401-y) — PMID 41762427 — Systematic Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Wie MR_H2: Abstand ≥ 6 h (Robineau 2016), Reihenfolge Kraft vor Conditioning (Eddens 2018; Held 2026 ohne signifikanten Reihenfolgeeffekt).
- **Zielpopulation der Evidenz:** Wie MR_H2.
- **Gültigkeitsbereich:** Wie MR_H2.
- **Einschränkungen:** Nicht maschinell geprüft.
- **Evidenzqualität:** RCT + Meta-Analyse + Umbrella-Review.
- **Offene Fragen an die Prüfung:**
  - Wie MR_H2.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_L1

**Grundlagenausdauer & Long Runs** · Methode L1 · BASE_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `DIRECT` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `intensity_pct_hfmax` 60–75 · `duration_min` 25–120 · `long_run_share_pct_weekly_volume` 25–35
- **Häufigkeit / Dauer:** 2–5 je Woche · 6–16 Wochen
- **Qualität/Abbruch:** Talk-Test negativ → Tempo senken
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 8: `PLN_HYROX_BASE_8W`, `PLN_HYROX_PERF_12W`, `PLN_RUN5K_BASE_8W`, `PLN_RUN5K_PERF_8W`, `PLN_RUN10K_BASE_10W`, `PLN_RUN10K_THRESHOLD_10W`, `PLN_GENFIT_ALLROUND_12W`, `PLN_PL_PEAK_8W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED)
- **Quellen:**
  - Seiler 2010, Int J Sports Physiol Perform 5(3):276–291 (TID Best Practice) — DOI [10.1123/ijspp.5.3.276](https://doi.org/10.1123/ijspp.5.3.276) — PMID 20861519 — Review — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Seiler 2010 stützt das Prinzip (viel Umfang bei niedriger Intensität, wenige intensive Einheiten). Die Zahlen der Regel (60–75 % HFmax, 25–120 min, Long-Run-Anteil 25–35 % des Wochenumfangs) stehen so nicht im Abstract; der Long-Run-Anteil hat keine Quelle.
- **Zielpopulation der Evidenz:** Gut trainierte bis Elite-Ausdauerathleten (Übersicht).
- **Gültigkeitsbereich:** Intensitätsverteilung im Ausdauertraining.
- **Einschränkungen:** Die Dosis wird nicht maschinell geprüft: Laufeinheiten sind in den Plänen «conditioning»-Positionen, die gegen keine Regel geprüft werden. «Volltext geprüft» aus dem Seed nicht nachprüfbar.
- **Evidenzqualität:** Übersicht (Best Practice), Dosis Praxis.
- **Offene Fragen an die Prüfung:**
  - Quelle für 60–75 % HFmax und den Long-Run-Anteil 25–35 %?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_L2

**Schwellentraining LT1/LT2** · Methode L2 · THRESHOLD_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `DIRECT` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `threshold_volume_per_session_km` 3–10 · `continuous_min` 15–40 · `rpe` 7–8
- **Häufigkeit / Dauer:** 1–2 je Woche · 4–8 Wochen
- **Qualität/Abbruch:** Schwelle = ~60-min-Tempo; Drift >5 % → abbrechen
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 3: `PLN_HYROX_PERF_12W`, `PLN_RUN5K_PERF_8W`, `PLN_RUN10K_THRESHOLD_10W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED)
- **Quellen:**
  - Seiler 2010, Int J Sports Physiol Perform 5(3):276–291 (TID Best Practice) — DOI [10.1123/ijspp.5.3.276](https://doi.org/10.1123/ijspp.5.3.276) — PMID 20861519 — Review — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Seiler 2010 stützt Schwellentraining als Teil der Verteilung, nicht die Dosis (3–10 km bzw. 15–40 min an der Schwelle, RPE 7–8). «Drift > 5 % → abbrechen» hat keine Quelle.
- **Zielpopulation der Evidenz:** Wie MR_L1.
- **Gültigkeitsbereich:** Ausdauertraining.
- **Einschränkungen:** Nicht maschinell geprüft (conditioning-Positionen).
- **Evidenzqualität:** Übersicht, Dosis Praxis.
- **Offene Fragen an die Prüfung:**
  - Quelle für das Abbruchkriterium «Drift > 5 %» (Herzfrequenz oder Tempo?)

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_L6

**Krafttraining für Läufer** · Methode L6 · SUPPORT_STRENGTH_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `DIRECT` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `reps` 5–15 · `holds_s` 10–90 · `sets` 2–4 · `rpe` 5–8
- **Häufigkeit / Dauer:** 1–2 je Woche · 8–12 Wochen
- **Qualität/Abbruch:** Keine Ermüdung, die die Laufqualität senkt
- **Notiz (Seed):** Krafttraining für Läufer: Laufökonomie-Verbesserung belegt; Dosisrahmen an TID-/Best-Practice-Literatur (Seiler 2010) angelehnt.
- **Evidenzhinweis (Seed):** Krafttraining für Läufer: Rønnestad & Mujika 2014 — schweres/explosives Krafttraining verbessert Laufökonomie und vVO2max-Leistung (DIRECT). Vormals fälschlich Seiler 2010 zugeordnet (Ausdauer-TID, kein Kraft-Papier) — korrigiert in v4.1.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 4: `PLN_RUN5K_BASE_8W`, `PLN_RUN5K_PERF_8W`, `PLN_RUN10K_BASE_10W`, `PLN_RUN10K_THRESHOLD_10W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED)
- **Quellen:**
  - Rønnestad & Mujika 2014, Scand J Med Sci Sports 24(4):603–612 (Review Krafttraining für Läufer/Radfahrer) — DOI [10.1111/sms.12104](https://doi.org/10.1111/sms.12104) — PMID 23914932 — Review — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Rønnestad & Mujika 2014 (Übersicht): schweres oder explosives Krafttraining zusätzlich zum Ausdauertraining verbessert die Laufleistung. Die Dosis der Regel (5–15 Wdh., 2–4 Sätze, RPE 5–8) ist eher Kraftausdauer; die Übersicht beschreibt schweres Training (niedrige Wiederholungszahlen, hohe Lasten) als wirksam.
- **Zielpopulation der Evidenz:** Trainierte Läufer und Radfahrer.
- **Gültigkeitsbereich:** Laufökonomie, Leistung bei VO2max.
- **Einschränkungen:** In den Plänen laufen diese Übungen als Zusatzpositionen unter MR_TS19/MR_TS28, nicht unter MR_L6; die Regel wird für keine Position geprüft.
- **Evidenzqualität:** Übersicht.
- **Offene Fragen an die Prüfung:**
  - Soll die Regel schweres Krafttraining (z. B. 4–6 Wdh.) zulassen, wie die Quelle es beschreibt?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS1

**Lineare Periodisierung** · Methode TS1 · PERIODIZATION_ARCHITECTURE · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `intensity_pct_1rm` 55–85 · `reps` 3–10 · `sets` 2–6 · `rest_s` 90–300 · `rpe` 5–9 · `holds_s` 10–90
- **Häufigkeit / Dauer:** — · 8–16 Wochen
- **Qualität/Abbruch:** Scheitert ein Satz → Gewicht halten, nicht steigern
- **Notiz (Seed):** Periodisierung meta-analytisch belegt (Rhea & Alderman 2004); die konkreten Wochensteigerungen (+2,5–5 %) sind Praxis-Standard, nicht trial-getestet — daher RELATED.
- **Reichweite:** 295 Positionen in 7 Plänen; genannt in 6: `PLN_HYROX_BASE_8W`, `PLN_HYROX_PERF_12W`, `PLN_PL_OFFSEASON_10W`, `PLN_PL_PEAK_8W`, `PLN_STR_BASE_8W`, `PLN_STR_UL_10W`
- **Maschinell geprüft (Implementierung):** Planpositionen gegen `reps`, `sets`, `rpe`, `holds_s`; Pause/%1RM gegen `intensity_pct_1rm`, `rest_s`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:78` (Regelkette), `tests/library.spec.ts:121` (Pause und %1RM), `tests/library.spec.ts:365` (Anpassung nie ausserhalb der Grenze), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Rhea & Alderman 2004, Res Q Exerc Sport 75:413–422 (Meta Periodisierung) — DOI [10.1080/02701367.2004.10609174](https://doi.org/10.1080/02701367.2004.10609174) — PMID 15673040 — Comparative Study, Meta-Analysis — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
  - Moesgaard et al. 2022, Sports Med 52(7):1647–1666 — DOI [10.1007/s40279-021-01636-1](https://doi.org/10.1007/s40279-021-01636-1) — PMID 35044672 — Meta-Analysis, Systematic Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Rhea & Alderman 2004 (Meta-Analyse) zeigt einen Vorteil periodisierten Trainings, aber nicht volumengleich. Neu ergänzt: Moesgaard 2022 (Meta-Analyse, volumengleich) — periodisiert > nicht periodisiert für 1RM, kein Unterschied für Hypertrophie. Die Wochensteigerung (+2,5–5 %) steht in keiner Quelle; das sagt die Regel selbst (RELATED).
- **Zielpopulation der Evidenz:** Gemischt, untrainiert bis trainiert.
- **Gültigkeitsbereich:** Maximalkraft (1RM).
- **Einschränkungen:** 295 Positionen in 7 Plänen — zweitgrösste Reichweite.
- **Evidenzqualität:** Zwei Meta-Analysen; Progressionsschritte Praxis.
- **Offene Fragen an die Prüfung:**
  - Progressionsschritte als Praxisregel akzeptieren?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS2

**Blockperiodisierung** · Methode TS2 · PERIODIZATION_ARCHITECTURE · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `block_weeks` 2–6 · `foci_per_block` 1
- **Häufigkeit / Dauer:** — · 6–16 Wochen
- **Qualität/Abbruch:** Ein Fokus pro Block
- **Notiz (Seed):** Blockperiodisierung: Periodisierungs-Meta-Evidenz, spezifische Blockmodelle weniger direkt belegt.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 1: `PLN_PL_PEAK_8W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Rhea & Alderman 2004, Res Q Exerc Sport 75:413–422 (Meta Periodisierung) — DOI [10.1080/02701367.2004.10609174](https://doi.org/10.1080/02701367.2004.10609174) — PMID 15673040 — Comparative Study, Meta-Analysis — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
  - Issurin 2010, Sports Med 40(3):189–206 — DOI [10.2165/11319770-000000000-00000](https://doi.org/10.2165/11319770-000000000-00000) — PMID 20199119 — Review — Volltext: nicht geprüft — **neu (R12.15)**
  - Issurin 2016, Sports Med 46(3):329–338 — DOI [10.1007/s40279-015-0425-5](https://doi.org/10.1007/s40279-015-0425-5) — PMID 26573916 — Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Rhea & Alderman 2004 untersucht nicht die Blockperiodisierung. Neu ergänzt: Issurin 2010 und 2016 (narrative Übersichten desselben Autors) beschreiben das Blockmodell und berichten Vorteile gegenüber traditioneller Vorbereitung. Keine Meta-Analyse; die Blocklänge 2–6 Wochen ist eine Modellannahme.
- **Zielpopulation der Evidenz:** Leistungssport (verschiedene Sportarten).
- **Gültigkeitsbereich:** Mehrjährige Leistungsentwicklung.
- **Einschränkungen:** Autor ist zugleich Urheber des Modells.
- **Evidenzqualität:** Narrative Übersichten.
- **Offene Fragen an die Prüfung:**
  - Ausreichend für eine Freigabe als Orientierungsregel?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS3

**Undulierende Periodisierung (WUP/DUP)** · Methode TS3 · PERIODIZATION_ARCHITECTURE · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `heavy_intensity_pct` 75–85 · `volume_intensity_pct` 65–72 · `rpe` 7–9
- **Häufigkeit / Dauer:** — · 6–16 Wochen
- **Qualität/Abbruch:** Wechsel schwer/Volumen innerhalb der Woche
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 2: `PLN_STR_UL_10W`, `PLN_HYP_PPL_12W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Rhea & Alderman 2004, Res Q Exerc Sport 75:413–422 (Meta Periodisierung) — DOI [10.1080/02701367.2004.10609174](https://doi.org/10.1080/02701367.2004.10609174) — PMID 15673040 — Comparative Study, Meta-Analysis — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
  - Moesgaard et al. 2022, Sports Med 52(7):1647–1666 — DOI [10.1007/s40279-021-01636-1](https://doi.org/10.1007/s40279-021-01636-1) — PMID 35044672 — Meta-Analysis, Systematic Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Rhea & Alderman 2004 vergleicht keine undulierende mit linearer Periodisierung. Neu ergänzt: Moesgaard 2022 — undulierend > linear für 1RM, aber nur bei Trainierten; Hypertrophie ohne Unterschied. Die Prozentbereiche (schwer 75–85 %, Volumen 65–72 % 1RM) stehen so nicht in der Quelle.
- **Zielpopulation der Evidenz:** Trainierte (für den Vorteil).
- **Gültigkeitsbereich:** Maximalkraft.
- **Einschränkungen:** Kein Vorteil für Einsteiger belegt.
- **Evidenzqualität:** Meta-Analyse (Subgruppe).
- **Offene Fragen an die Prüfung:**
  - Regel auf Trainierte beschränken?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS8

**Maximalkrafttraining** · Methode TS8 · DEVELOPMENT_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `DIRECT` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `intensity_pct_1rm` 85–95 · `reps` 1–5 · `sets` 1–6 · `rest_s` 180–420 · `rpe` 7–9
- **Häufigkeit / Dauer:** 2–3 je Woche · 6–12 Wochen
- **Qualität/Abbruch:** RPE-Deckel 9; kein Grinding als Planbestandteil
- **Reichweite:** 13 Positionen in 1 Plan; genannt in 2: `PLN_PL_PEAK_8W`, `PLN_STR_UL_10W`
- **Maschinell geprüft (Implementierung):** Planpositionen gegen `reps`, `sets`, `rpe`; Pause/%1RM gegen `intensity_pct_1rm`, `rest_s`
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/library.spec.ts:78` (Regelkette), `tests/library.spec.ts:121` (Pause und %1RM), `tests/library.spec.ts:365` (Anpassung nie ausserhalb der Grenze)
- **Quellen:**
  - Rhea et al. 2003, Med Sci Sports Exerc 35:456–464 (Meta Dosis-Wirkung Kraft) — DOI [10.1249/01.MSS.0000053727.63505.D4](https://doi.org/10.1249/01.MSS.0000053727.63505.D4) — PMID 12618576 — Comparative Study, Evaluation Study, Meta-Analysis — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
  - Ralston et al. 2017, Sports Med 47(12):2585–2601 (Meta Satzvolumen/Kraft) — DOI [10.1007/s40279-017-0762-7](https://doi.org/10.1007/s40279-017-0762-7) — PMID 28755103 — Meta-Analysis, Review — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Rhea 2003 (Meta-Analyse): grösste Zuwächse bei mittlerer Intensität 60 % 1RM (Untrainierte) bzw. 80 % (Trainierte), 4 Sätze je Muskelgruppe, 2–3 Tage/Woche. Ralston 2017: mehr Wochensätze, mehr Kraft. Die Regel setzt 85–95 % 1RM — höher als die Spitzenwerte der Quelle. Das ist für Maximalkraftblöcke üblich, aber nicht aus der Quelle.
- **Zielpopulation der Evidenz:** Gemischt, untrainiert bis trainiert.
- **Gültigkeitsbereich:** Maximalkraft.
- **Einschränkungen:** «Volltext geprüft» aus dem Seed nicht nachprüfbar.
- **Evidenzqualität:** Zwei Meta-Analysen; Intensitätsbereich Praxis.
- **Offene Fragen an die Prüfung:**
  - 85–95 % 1RM fachlich begründen oder Untergrenze senken?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS11

**Kraftausdauer** · Methode TS11 · DEVELOPMENT_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `load_pct_1rm` 40–60 · `reps` 12–20 · `sets` 2–4 · `rest_s` 30–60
- **Häufigkeit / Dauer:** 1–3 je Woche · 4–8 Wochen
- **Qualität/Abbruch:** Tempo und Bewegungsqualität konstant
- **Evidenzhinweis (Seed):** Intervall-/Wiederholungsstruktur: aus Ausdauer- und HIIT-Literatur abgeleitet.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 2: `PLN_GENFIT_ALLROUND_12W`, `PLN_STR_UL_10W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - ACSM 2009, Med Sci Sports Exerc 41(3):687–708 — DOI [10.1249/MSS.0b013e3181915670](https://doi.org/10.1249/MSS.0b013e3181915670) — PMID 19204579 — Practice Guideline, Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt mit ACSM 2009 (lokale Muskelausdauer: leichte bis mittlere Lasten 40–60 % 1RM, mehr als 15 Wdh., kurze Pausen). Die Regel (40–60 %, 12–20 Wdh., 30–60 s) passt. Der Evidenzhinweis der Regel («Intervall-/Wiederholungsstruktur: aus Ausdauer- und HIIT-Literatur abgeleitet») passt nicht zur Regel; er ist unverändert.
- **Zielpopulation der Evidenz:** Gesunde Erwachsene (Positionspapier).
- **Gültigkeitsbereich:** Muskuläre Kraftausdauer.
- **Einschränkungen:** Positionspapier, keine Dosis-Wirkungs-Studie.
- **Evidenzqualität:** Konsens/Positionspapier.
- **Offene Fragen an die Prüfung:**
  - Evidenzhinweis ersetzen (Vorschlag: «Kraftausdauer nach ACSM 2009»)? Braucht Übersetzung in 7 Sprachen.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS13

**Drop Sets** · Methode TS13 · SET_STRUCTURE_MODULE · Autonomie `COACH_TEMPLATE` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `load_drop_pct` 20–25 · `application` nur letzter Satz
- **Häufigkeit / Dauer:** — · —
- **Qualität/Abbruch:** Nur bei Isolations-/Maschinenarbeit; Ermüdungskosten beachten
- **Notiz (Seed):** Intensifikatoren: wenig direkte Evidenz, Ermüdungskosten beachten.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 1: `PLN_HYP_PPL_12W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:99` (Evidenzhinweis), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Sødal et al. 2023, Sports Med Open 9:66 — DOI [10.1186/s40798-023-00620-5](https://doi.org/10.1186/s40798-023-00620-5) — PMID 37523092 — Systematic Review — Volltext: nicht geprüft — **neu (R12.15)**
  - Angleri et al. 2017, Eur J Appl Physiol 117(2):359–369 — DOI [10.1007/s00421-016-3529-1](https://doi.org/10.1007/s00421-016-3529-1) — PMID 28130627 — Comparative Study, Randomized Controlled Trial — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt: Sødal 2023 (Meta-Analyse) — Drop Sets ohne Vorteil gegenüber normalen Sätzen bei gleichem Volumen, aber zeitsparend. Angleri 2017 (RCT, gut trainierte Männer, 12 Wochen, ein Bein je Protokoll) — kein Unterschied. Die Absenkung 20–25 % steht nicht in den Quellen. Der falsch zugeordnete Supersatz-Hinweis ist entfernt (Korrektur 17).
- **Zielpopulation der Evidenz:** Trainierte Erwachsene.
- **Gültigkeitsbereich:** Hypertrophie.
- **Einschränkungen:** Nur in PLN_HYP_PPL_12W genannt, keine geprüfte Position.
- **Evidenzqualität:** Meta-Analyse + RCT (kein Vorteil).
- **Offene Fragen an die Prüfung:**
  - Absenkung 20–25 % als Praxis akzeptieren?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS14

**Rest-Pause** · Methode TS14 · SET_STRUCTURE_MODULE · Autonomie `COACH_TEMPLATE` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `pause_s` 10–20 · `application` nur letzter Satz
- **Häufigkeit / Dauer:** — · —
- **Qualität/Abbruch:** Wie TS13: gezielt, nicht flächendeckend
- **Evidenzhinweis (Seed):** Myo-Reps/Rest-Pause: hypertrophiebezogene Einzelstudienlage, uebertragen.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 1: `PLN_HYP_PPL_12W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Prestes et al. 2019, J Strength Cond Res 33 Suppl 1:S113–S121 — DOI [10.1519/JSC.0000000000001923](https://doi.org/10.1519/JSC.0000000000001923) — PMID 28617715 — Comparative Study — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt: Prestes 2019 (randomisierter Vergleich, 18 Trainierte, 14 Männer und 4 Frauen, 6 Wochen) — gleiche Kraftzuwächse wie klassische Sätze, mehr lokale Kraftausdauer (Beinpresse) und mehr Oberschenkel-Muskeldicke. Pausenlänge 10–20 s nicht am Volltext geprüft.
- **Zielpopulation der Evidenz:** Trainierte Erwachsene (n = 18).
- **Gültigkeitsbereich:** Hypertrophie/Kraftausdauer.
- **Einschränkungen:** Eine Studie, kleine Stichprobe.
- **Evidenzqualität:** Einzelstudie (Vergleich).
- **Offene Fragen an die Prüfung:**
  - Pausenlänge 10–20 s gegen das Protokoll der Studie prüfen.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS15

**Supersätze** · Methode TS15 · SESSION_STRUCTURE_MODULE · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `pairing` antagonistisch bevorzugt · `rest_after_pair_s` 60–120
- **Häufigkeit / Dauer:** — · —
- **Qualität/Abbruch:** Keine Supersätze bei technisch komplexen Grundübungen
- **Evidenzhinweis (Seed):** Supersatz-/Dichte-Module: Effizienzgewinn praxisbelegt, keine direkten Trials im MVP-Kontext.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 1: `PLN_HYP_PPL_12W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:99` (Evidenzhinweis), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Zhang et al. 2025, Sports Med 55(4):953–975 — DOI [10.1007/s40279-025-02176-8](https://doi.org/10.1007/s40279-025-02176-8) — PMID 39903375 — Systematic Review, Meta-Analysis, Comparative Study — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt: Zhang 2025 (Meta-Analyse) — Supersätze erreichen ähnliche Wiederholungszahlen und ähnliches Volumen in kürzerer Zeit; antagonistische Paarung erhält das Volumen besser als gleichartige. Das stützt «antagonistisch bevorzugt». Der Hinweis «keine direkten Trials» (vom bisherigen MR_TS13 übernommen) ist damit teilweise überholt.
- **Zielpopulation der Evidenz:** Gemischt.
- **Gültigkeitsbereich:** Trainingseffizienz.
- **Einschränkungen:** Pausen 60–120 s nach dem Paar nicht aus der Quelle.
- **Evidenzqualität:** Meta-Analyse.
- **Offene Fragen an die Prüfung:**
  - Evidenzhinweis anpassen (Übersetzung nötig)?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS16

**Pyramidentraining** · Methode TS16 · LOADING_SCHEME_MODULE · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `GENERAL` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `steps` 3–5 · `scheme` aufsteigend/absteigend
- **Häufigkeit / Dauer:** — · —
- **Qualität/Abbruch:** Gesamtvolumen der Einheit einhalten
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 1: `PLN_HYP_GK_8W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Angleri et al. 2017, Eur J Appl Physiol 117(2):359–369 — DOI [10.1007/s00421-016-3529-1](https://doi.org/10.1007/s00421-016-3529-1) — PMID 28130627 — Comparative Study, Randomized Controlled Trial — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt: Angleri 2017 (RCT) — aufsteigende Pyramide ohne grössere Zuwächse als klassische Sätze bei gleichem Volumen. Stützt «Gesamtvolumen einhalten», keine Überlegenheit.
- **Zielpopulation der Evidenz:** Trainierte Männer.
- **Gültigkeitsbereich:** Hypertrophie/Kraft.
- **Einschränkungen:** Eine Studie; absteigende Pyramide nicht untersucht.
- **Evidenzqualität:** RCT (kein Vorteil).
- **Offene Fragen an die Prüfung:**
  - Formulierung als gleichwertige Variante akzeptieren?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS21

**Autoregulation / RPE** · Methode TS21 · CONTROL_LAYER · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `DIRECT` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `scale` 1–10 · `default_cap` 7–8
- **Häufigkeit / Dauer:** — · —
- **Qualität/Abbruch:** RPE-Deckel des Plans gilt vor %-Vorgabe
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 4: `PLN_PL_OFFSEASON_10W`, `PLN_PL_PEAK_8W`, `PLN_STR_BASE_8W`, `PLN_HYP_GK_8W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Scott et al. 2016, Sports Med 46(5):687–698 (RPE-Monitoring) — DOI [10.1007/s40279-015-0454-0](https://doi.org/10.1007/s40279-015-0454-0) — PMID 26780346 — Review — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
  - Helms et al. 2018, Front Physiol 9:247 — DOI [10.3389/fphys.2018.00247](https://doi.org/10.3389/fphys.2018.00247) — PMID 29628895 — Volltext: nicht geprüft — **neu (R12.15)**
  - Zourdos et al. 2016, J Strength Cond Res 30(1):267–275 — DOI [10.1519/JSC.0000000000001049](https://doi.org/10.1519/JSC.0000000000001049) — PMID 26049792 — Comparative Study — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Scott 2016 ist eine Übersicht zum Belastungsmonitoring, keine Studie zur Laststeuerung. Neu ergänzt: Helms 2018 (RCT, 21 trainierte Männer, 8 Wochen) — RPE-Steuerung und %1RM beide wirksam, kleiner möglicher Vorteil für RPE; Zourdos 2016 — RIR-basierte RPE-Skala. Der Deckel 7–8 ist Praxis.
- **Zielpopulation der Evidenz:** Trainierte Männer.
- **Gültigkeitsbereich:** Krafttraining.
- **Einschränkungen:** Selbsteinschätzung ist fehlerbehaftet, besonders bei Einsteigern.
- **Evidenzqualität:** RCT + Validierungsstudie + Übersicht.
- **Offene Fragen an die Prüfung:**
  - Standarddeckel 7–8 als Praxisregel akzeptieren?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS22

**Polarized Training (80/20)** · Methode TS22 · BASE_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `low_intensity_share_pct` 80–90 · `high_intensity_share_pct` 10–20
- **Häufigkeit / Dauer:** — · 6–16 Wochen
- **Qualität/Abbruch:** Verteilung gilt für Gesamtumfang, nicht als Dogma pro Einheit
- **Notiz (Seed):** Gesamtdokument: kein universelles 80/20 — Orientierung, keine Pflichtverteilung. Gesamtdokument v3: kein universelles 80/20. Polarisierte Verteilung ist für Ausdauer gut belegt, aber als Orientierung, nicht als Pflichtdogma — daher RELATED statt DIRECT.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 6: `PLN_HYROX_PERF_12W`, `PLN_RUN5K_BASE_8W`, `PLN_RUN5K_PERF_8W`, `PLN_RUN10K_BASE_10W`, `PLN_RUN10K_THRESHOLD_10W`, `PLN_GENFIT_ALLROUND_12W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Stöggl & Sperlich 2014, Front Physiol 5:33 — DOI [10.3389/fphys.2014.00033](https://doi.org/10.3389/fphys.2014.00033) — PMID 24550842 — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
  - Silva Oliveira et al. 2024, Sports Med 54(8):2071–2095 (Systematic Review/Meta) — DOI [10.1007/s40279-024-02034-z](https://doi.org/10.1007/s40279-024-02034-z) — PMID 38717713 — Meta-Analysis, Systematic Review, Comparative Study — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Stöggl & Sperlich 2014 (Interventionsstudie, gut trainierte Ausdauerathleten): polarisiertes Training mit den grössten Verbesserungen. Silva Oliveira 2024 (Meta-Analyse; Erstautor korrigiert): polarisiert besser für VO2peak, vor allem bei kurzen Interventionen und hoch Trainierten; für andere Ausdauerkenngrössen gleich wie andere Verteilungen. Die Regel nennt sich selbst «Orientierung, kein Dogma» — das passt zur Quellenlage.
- **Zielpopulation der Evidenz:** Trainierte bis hoch trainierte Ausdauerathleten.
- **Gültigkeitsbereich:** Intensitätsverteilung.
- **Einschränkungen:** Nicht maschinell geprüft.
- **Evidenzqualität:** Meta-Analyse + Interventionsstudie.
- **Offene Fragen an die Prüfung:**
  - Keine.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS26

**Maintenance-Dosis (Erhaltungsminimum)** · Methode TS26 · MAINTENANCE_PROGRAM · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `RELATED` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `volume_share_of_training` 0.3–0.5 · `intensity` halten
- **Häufigkeit / Dauer:** 1–3 je Woche · —
- **Qualität/Abbruch:** Intensität/Qualität bleibt, Umfang sinkt
- **Notiz (Seed):** Maintenance-Dosis: Erhaltungsminimum aus Detraining-Literatur abgeleitet.
- **Evidenzhinweis (Seed):** Erhaltungsdosis: Detraining-Literatur qualitativ, Prozentsaetze sind Praxis-Orientierung.
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 2: `PLN_RUN5K_PERF_8W`, `PLN_RUN10K_THRESHOLD_10W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Spiering et al. 2021, J Strength Cond Res 35(5):1449–1458 — DOI [10.1519/JSC.0000000000003964](https://doi.org/10.1519/JSC.0000000000003964) — PMID 33629972 — Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt mit Spiering 2021 (narrative Übersicht): Ausdauer bleibt bis 15 Wochen erhalten mit 2 Einheiten/Woche oder einem um 33–66 % reduzierten Umfang; Kraft bis 32 Wochen mit 1 Einheit und 1 Satz je Übung — jeweils bei gehaltener Intensität. Der Umfangsanteil der Regel 0,3–0,5 entspricht einer Reduktion um 50–70 %; die Quelle nennt 33–66 % (Restanteil 0,34–0,67). Das untere Ende der Regel liegt darunter. Für Athleten nennt die Quelle zu wenig Daten.
- **Zielpopulation der Evidenz:** Allgemeinbevölkerung; Athleten laut Quelle unzureichend untersucht.
- **Gültigkeitsbereich:** Erhalt über Wochen bis Monate.
- **Einschränkungen:** Nicht maschinell geprüft.
- **Evidenzqualität:** Narrative Übersicht.
- **Offene Fragen an die Prüfung:**
  - Umfangsanteil auf 0,34–0,67 anheben (Quelle) oder 0,3–0,5 begründen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS27

**Mobility** · Methode TS27 · SUPPLEMENTAL_PROGRAM · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `GENERAL` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `holds_s` 20–90 · `sets` 1–4 · `rpe` 3–6 · `reps` 5–20
- **Häufigkeit / Dauer:** 2–5 je Woche · 4–12 Wochen
- **Qualität/Abbruch:** Nur erforderliche Bewegungsumfänge
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 5: `PLN_HYROX_BASE_8W`, `PLN_HYROX_PERF_12W`, `PLN_RUN5K_BASE_8W`, `PLN_RUN10K_BASE_10W`, `PLN_GENFIT_FOUNDATION_8W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Garber et al. 2011, Med Sci Sports Exerc 43(7):1334–1359 — DOI [10.1249/MSS.0b013e318213fefb](https://doi.org/10.1249/MSS.0b013e318213fefb) — PMID 21694556 — Practice Guideline — Volltext: nicht geprüft — **neu (R12.15)**
  - Konrad et al. 2024, J Sport Health Sci 13(2):186–194 — DOI [10.1016/j.jshs.2023.06.002](https://doi.org/10.1016/j.jshs.2023.06.002) — PMID 37301370 — Meta-Analysis, Systematic Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt: Garber 2011 (ACSM, Beweglichkeit ≥ 2 Tage/Woche, etwa 60 s je Übung) und Konrad 2024 (Meta-Analyse: chronisches Dehnen vergrössert den Bewegungsumfang). Die Regel (20–90 s, 1–4 Sätze, 2–5 Tage/Woche) liegt im Rahmen.
- **Zielpopulation der Evidenz:** Gesunde Erwachsene.
- **Gültigkeitsbereich:** Bewegungsumfang.
- **Einschränkungen:** Leistungs- oder Verletzungseffekte sind nicht Gegenstand der Quellen (und dürfen nicht behauptet werden).
- **Evidenzqualität:** Positionspapier + Meta-Analyse.
- **Offene Fragen an die Prüfung:**
  - Keine.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS29

**Recovery-Modalitäten** · Methode TS29 · RECOVERY_LAYER · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `GENERAL` · **P2 – Quelle stützt das Prinzip, Dosis prüfen**

- **Dosis:** `sleep_h` 7–9 · `protein_g_per_kg` 1.6–2.2
- **Häufigkeit / Dauer:** — · —
- **Qualität/Abbruch:** Schlaf/Protein/Lastmanagement vor Gadgets
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 1: `PLN_GENFIT_FOUNDATION_8W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Hirshkowitz et al. 2015, Sleep Health 1(1):40–43 — DOI [10.1016/j.sleh.2014.12.010](https://doi.org/10.1016/j.sleh.2014.12.010) — PMID 29073412 — Volltext: nicht geprüft — **neu (R12.15)**
  - Morton et al. 2018, Br J Sports Med 52(6):376–384 — DOI [10.1136/bjsports-2017-097608](https://doi.org/10.1136/bjsports-2017-097608) — PMID 28698222 — Meta-Analysis, Systematic Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Neu belegt: Hirshkowitz 2015 (National Sleep Foundation, Konsens: 7–9 h für Erwachsene 18–64 J.) und Morton 2018 (Meta-Analyse: über etwa 1,6 g/kg/Tag kein weiterer Zuwachs an fettfreier Masse). Schlaf und Untergrenze Protein entsprechen den Quellen; die Obergrenze 2,2 g/kg steht nicht im Abstract.
- **Zielpopulation der Evidenz:** Erwachsene; Morton: gesunde Erwachsene im Krafttraining.
- **Gültigkeitsbereich:** Erholung, Muskelaufbau.
- **Einschränkungen:** Obergrenze 2,2 g/kg am Volltext prüfen (Vertrauensbereich der Meta-Regression).
- **Evidenzqualität:** Konsens + Meta-Analyse.
- **Offene Fragen an die Prüfung:**
  - Keine.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS7

**HIIT / SIT** · Methode TS7 · DEVELOPMENT_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `DIRECT` · **P3 – Quelle stützt die Dosis**

- **Dosis:** `interval_s` 30–240 · `intensity` 90–100 % HFmax bzw. all-out (SIT) · `sessions_max_per_week` 1–2
- **Häufigkeit / Dauer:** 1–2 je Woche · 4–8 Wochen
- **Qualität/Abbruch:** Max. 2 HIIT-Einheiten/Woche; 48 h Abstand
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 1: `PLN_GENFIT_ALLROUND_12W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED), `tests/sportwissenschaft-r12.spec.ts:61` (Buchheit-DOI), `tests/sportwissenschaft-r12.spec.ts:77` (neue Quellen: DOI-Form, Volltext nicht als geprüft ausgegeben)
- **Quellen:**
  - Buchheit & Laursen 2013, Sports Med 43:313–338 (Part I) — DOI [10.1007/s40279-013-0029-x](https://doi.org/10.1007/s40279-013-0029-x) — PMID 23539308 — Review — Volltext: nicht geprüft — **neu (R12.15)**
- **Befund:** Buchheit & Laursen 2013 (Part I, DOI korrigiert) beschreibt HIIT- und SIT-Formate mit 30–240 s und hoher Intensität. Die Höchstzahl von zwei Einheiten pro Woche und 48 h Abstand sind Praxis; die Dosis liegt im beschriebenen Rahmen.
- **Zielpopulation der Evidenz:** Ausdauer- und Mannschaftssport.
- **Gültigkeitsbereich:** HIIT/SIT.
- **Einschränkungen:** Narrative Übersicht; nicht maschinell geprüft.
- **Evidenzqualität:** Narrative Übersicht (Expertenkonsens).
- **Offene Fragen an die Prüfung:**
  - 48-h-Abstand als Praxisregel akzeptieren?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 

---

## MR_TS23

**Norwegian 4×4** · Methode TS23 · DEVELOPMENT_BLOCK · Autonomie `AUTO_WITH_RULES` · Evidenz laut Seed `DIRECT` · **P3 – Quelle stützt die Dosis**

- **Dosis:** `intervals` 4 · `work_min` 4 · `intensity_pct_hfmax` 90–95 · `rest_min` 3
- **Häufigkeit / Dauer:** 1–2 je Woche · 4–8 Wochen
- **Qualität/Abbruch:** HF in Minute 2–4 prüfen; max. 1–2×/Woche
- **Reichweite:** 0 Positionen in 0 Plänen; genannt in 1: `PLN_RUN10K_THRESHOLD_10W`
- **Maschinell geprüft (Implementierung):** nichts — die Werte werden nur im Plandetail angezeigt
- **Referenztests:** `tests/library.spec.ts:155` (alle ungeprüft, Quellen nur mit DOI), `tests/sportwissenschaft-r12.spec.ts:67` (Prüfstatus bleibt DRAFT_UNREVIEWED)
- **Quellen:**
  - Helgerud et al. 2007, Med Sci Sports Exerc 39(4):665–671 — DOI [10.1249/mss.0b013e3180304570](https://doi.org/10.1249/mss.0b013e3180304570) — PMID 17414804 — Randomized Controlled Trial — Volltext: im Seed als geprüft markiert (hier nicht nachprüfbar)
- **Befund:** Helgerud 2007 (RCT): 4 × 4 min bei 90–95 % HFmax mit 3 min aktiver Pause bei 70 % HFmax steigert die VO2max stärker als Dauer- und Schwellentraining. Die Dosis der Regel entspricht der Quelle; die Quelle trainierte 3 Einheiten/Woche über 8 Wochen, die Regel deckelt bei 1–2 (vorsichtiger).
- **Zielpopulation der Evidenz:** 40 gesunde, mässig trainierte Männer.
- **Gültigkeitsbereich:** VO2max.
- **Einschränkungen:** Nicht maschinell geprüft.
- **Evidenzqualität:** RCT.
- **Offene Fragen an die Prüfung:**
  - Keine; Bestätigung.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________  
Anmerkung: 
