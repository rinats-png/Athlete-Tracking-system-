# Audit Gesundheits- und Gewichtsbereich (D02) und Termin-Pass (D04)

Stand: 21.12.2026 · Basis: `kydon-redesign` (30ded73) · maschinenlesbar: `docs/gesundheit-audit.json`

## Vorbemerkungen

- **Kennungen G01–G07:** Im Repo gibt es keine Kennungen dieser Art und keine Datei `docs/r13*` oder `docs/*gesundheit*`. Zugeordnet wurden die sieben Punkte, die `docs/produktdoktrin.md` §25 zurückstellt, in dieser Reihenfolge. **Bitte bestätigen.**
- **Quellen:** Keine Quelle wurde in dieser Sitzung am Primärtext geprüft. Angaben sind nur als „im Repo zitiert“ markiert.

## Ergebnis je Modul

| Kennung | Doktrin §25 | Befund | Quelle | Entscheidung |
|---|---|---|---|---|
| G01 | RED-S Risk Score | Energieverfügbarkeit als Zahl, ohne Schwelle und ohne Einstufung (`EnergyPanel`, `energyAvailability`) | Loucks, Kiens, Wright 2011 (im Code zitiert, nicht verifiziert) | **behalten** |
| G02 | Cycle Recommendation | Nur Protokoll, keine Vorhersage | entfällt | **behalten** |
| G03 | Weight Cut Risk | a) Hinweis zu Wiegen und Abkochen ohne Anleitung · b) Kampfsport-KH-Regel 4–7 g/kg · c) Signal «Gewicht ändert sich schnell» ab 1 %/Woche · d) Peak Week als Protokoll | a/b: Ricci 2025 u. a. (nicht verifiziert) · c: **keine**, Startwert aus v4 | a, b, d **behalten** · c **deaktiviert** |
| G04 | Injury Readiness | Nicht umgesetzt, Kommentare schliessen es aus | entfällt | **behalten** |
| G05 | Medical Readiness | Nicht umgesetzt | entfällt | nichts zu tun |
| G06 | Laborinterpretation | Verlauf, Referenzbereiche vom Nutzer abgeschrieben, keine Wertung | entfällt | **behalten** |
| G07 | Return-to-Sport | Nicht umgesetzt (Rückkehr nach Pause betrifft nur Trainingsstruktur) | entfällt | nichts zu tun |

### Begründungen für die Änderung

- **G03 c (Gewichtstrend):** Die Schwelle von 1 % Körpergewicht je Woche hat keine Quelle (Hartregel 6). Eine Gewichtswarnung kann im Gesundheitsbereich zu riskantem Gewichtsverhalten führen. Deaktiviert über den Schalter `GEWICHTSTREND_SIGNAL_AKTIV = false` in `src/domain/cockpit.ts`. Der Schieber im Cockpit wird ausgeblendet. Der Verlauf bleibt im Tagebuch. Schema und Daten sind unverändert, der Schalter ist umkehrbar.

## Zielwert-Hinweise

- Die Stufenschwellen 97,7 / 84,1 / 50 / 15,9 / 0 Perzentil (`RATING_THRESHOLDS`) entsprechen Mittelwert ± 0, 1, 2 σ. Das ist eine **Konvention, keine Quelle**.
- Der Zielwert (`targetForNextLevel`) ist die Umkehrung der bestehenden Einordnung. Er wird nur aus `mean_sd` und `percentiles` berechnet, nicht aus Bändern. Entscheidung: **behalten**.
- Auffällig: Der Code-Kommentar ordnet die Zielwerte dem Termin-Pass zu (`targetStandards`). Das Panel erscheint aber bei jeder Auswertung. **Betreiberentscheidung** nötig.

## Termin-Pass (D04): aus dem aktiven Verkauf genommen

Der Schalter `TERMIN_PASS_IM_VERKAUF = false` in `src/data/pricing.ts` nimmt die Stufe aus dem Verkauf. Der Katalogeintrag bleibt erhalten.

Geändert:
- `src/data/pricing.ts`: Schalter und `verkaufsPlaene()`
- `src/features/profile/PricingScreen.tsx`: Preisseite nutzt `verkaufsPlaene()`
- `src/features/auth/account.ts`: Registrierung nutzt `verkaufsPlaene()`
- `src/lib/billing.ts`: `startCheckout('termin')` kehrt ohne Kassenaufruf zurück
- `tests/pricing.spec.ts`, `tests/auth.spec.ts`: an den Schalter angepasst

Unverändert: Konzept (`docs/preise.md`, `docs/ausbau.md`), Rang in `entitlement.ts`, Bestandszugänge, Prüffälle in `tests/billing.spec.ts`.

**Offen (nicht geändert):** `supabase/functions/_shared/stripe.ts` und die Edge Function `create-checkout` lassen `athlete_termin` weiterhin zu. Der Client-Schalter allein reicht nicht. Der Server braucht dieselbe Sperre. Das braucht einen Deploy und gehört zu D05.

## Betreiberentscheidungen (gebündelt)

1. Bestätigung der Zuordnung G01–G07 zu §25.
2. G01: EA-Zahl im Elite-Bereich vor Abschluss des RED-S-Konzepts behalten?
3. G03 b: Kampfsport-Regeln und Gewichtsklassen-Hinweis fachlich prüfen (Primärtexte) oder aus dem Fuel-Bereich nehmen.
4. Zielwert-Panel: Stufenbenennung belegen oder als Konvention ausweisen; sichtbar ohne Termin-Pass?
5. Server-Sperre für `athlete_termin` (Edge Function, Deploy, D05).
