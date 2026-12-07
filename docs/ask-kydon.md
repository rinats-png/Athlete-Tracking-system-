# Fragen an KYDON und Coach Copilot (Etappe 5)

Umsetzung von Produktdoktrin §28–§31. Die Werkzeugschicht berechnet Antworten lokal. Die optionale Modellfunktion ordnet freigegebene Fakten für eigene Daten.

## Aufbau

| Teil | Ort | Aufgabe |
|---|---|---|
| Fragen und Fakten | `src/domain/askKydon.ts` | `answer(frage, eingabe, stichtag)` liefert Fakten (Schlüssel plus Zahlen) |
| Antwortvertrag | `supabase/functions/_shared/phrase.ts` | prüft die vollständige Reihenfolge gebundener Aussage-IDs |
| Coach Copilot | `src/domain/coachCopilot.ts` | Wochenzusammenfassung und Entwürfe je markiertem Athleten |
| Bildschirm | `src/features/ask/AskScreen.tsx` (`/fragen`, Eintrag in Mehr) | schreibt die Fakten in der Nutzersprache aus |
| Trainer-Karte | `CopilotCard` in `src/features/coach/CoachToday.tsx` | Zusammenfassung, bearbeitbare Entwürfe, Kopieren |
| Texte | `ask.*` und `coachToday.copilot.*` in allen `*.extra.json` | 8 Sprachen |

## Die sieben festen Fragen

Entwicklung eines Tests · was sich belegt verändert hat · was überfällig ist ·
warum ein Test als unverändert gilt · was noch fehlt · ob die Messungen
vergleichbar sind · wie sicher die Datenlage ist. Freitext gibt es nicht.

## Werkzeuge (§31) und ihre Rechenstelle

| Frage | Rechenstelle |
|---|---|
| Entwicklung, unverändert | `changeReport`, `typicalErrorPercent` (`domain/change.ts`) |
| belegt verändert | `recentChanges` (`domain/performanceView.ts`) |
| überfällig | `overdueTests` (`domain/reminders.ts`) |
| fehlt | `athleteToday` → Assessment Coverage als Anzahl |
| vergleichbar | `comparableResults` (`domain/change.ts`) prüft Gerät, Protokollversion, Methode und Untergrund. `personalComparison` (`domain/dataQuality.ts`) grenzt die Messqualität für persönliche Vergleiche ab. |
| Datenlage | `dataConfidence`, `confidenceScore` |

Jede Antwort nennt, woher sie kommt, und verlinkt auf die Details. Leere
Antworten sagen, was fehlt; sie raten nicht.

## ATMOSPHERE-Antwortvertrag

Der Client schickt nach einem bewussten Aufruf und gültiger Einwilligung die zulässigen Fakten mit der Vertragsversion `kydon-fact-order/1`. Client und Edge prüfen die Antwort als vollständige Reihenfolge der angebotenen Aussage-IDs. Gerendert werden die lokalen Vorlagen. In ihnen bleiben Zahlen, Richtung, Einheit, Unsicherheit und Beleg gebunden. Bei einem Fehler zeigt der Client die bestehende Auswertung. Der historische Zahlenwächter `passesGuard` kann Semantik nicht prüfen und wird für die Anzeige im neuen Client nicht verwendet. Der Vorschlag für eine zusätzliche Modellrolle steht in [Diagnose und Intelligence](kydon-atmosphere-intelligence.md).

Der Client wartet höchstens 15 Sekunden auf die Edge-Function-Anfrage. Die Edge Function begrenzt den Anbieterabruf einschließlich Antwortkörper auf acht Sekunden. Der Client prüft die lokale Einwilligung zusätzlich unmittelbar vor dem Request und nach der Antwort. Bei Widerruf zwischen Versand und Rückkehr verwirft er das Ergebnis. Die feste lokale Antwort bleibt auch bei Monatsgrenze, nicht auswertbarer Anbieter-JSON oder einer alten reinen Textantwort sichtbar. Modell- und Budgetbetrieb im zugelassenen Testprojekt sind getrennte Abnahmen unter [R09](atmosphere-abnahme/offene-arbeit.md).

## Gegenläufige Zielentwicklungen

Heute, Leistung, Fragen, Hinweise, Ergebnisdetail und der interne Trainer-Wochenbericht führen die beiden belegten Entwicklungen mit derselben Vergleichsgruppe zusammen. Die Vergleichsgruppe schließt fragliche Versuche aus. Alter und Geschlecht sind für den persönlichen Vergleich entbehrlich. Die Wissenschaftsgrenze bleibt die aus der eigenen Reihe geschätzte Streuung. Die wiederholte negative Auffälligkeit beruht auf zwei vergleichbaren jüngsten Messungen gegen den Median der vorigen Werte. Das Ergebnisdetail berücksichtigt nur Daten bis zum gewählten Messzeitpunkt. Der Paarbefund im Trainerbericht bleibt auf die Bildschirmansicht mit Empfänger Athlet begrenzt. Die bestehende Freigabe und der Umfang von Druck und Zwischenablage gelten weiterhin.

## Coach Copilot

Die Entwürfe sprechen nur über die Datenlage (fällig, fehlende Messung,
fallender Verlauf). Kein Training, keine Ursache. KYDON sendet nichts: der
Trainer bearbeitet, kopiert und verschickt selbst.

## Prüfung

`tests/ask.spec.ts` (Fachlogik mit handgerechneten Werten, Wächter, Copilot,
Bildschirm), `tests/doctrine.spec.ts` (keine Ratgeber- oder Kausalsprache).

## Vorhandene Sprachmodell-Schicht

Entscheidungen des Inhabers: Anthropic-API in der EU-Region, nur Fakten ohne
Namen, nur Pro, 30 Aufrufe je Konto und Monat. Zugelassen sind Montagsbrief und Antworten auf Fragen zu eigenen Daten. Trainer-Nachrichtenentwürfe bleiben lokal bearbeitbar.

| Teil | Ort |
|---|---|
| Regeln (was hinausgeht, Auftrag an das Modell, Grenze, Stufen) | `supabase/functions/_shared/phrase.ts` |
| Edge Function | `supabase/functions/phrase/index.ts` |
| Zähler mit RLS, Schreiben nur über `ai_usage_bump` | `supabase/migrations/20261004110000_ai_usage.sql` |
| Client mit Vertrag und Rückfall | `src/lib/supabase/phrase.ts`, `src/components/PhraseButton.tsx` |

Vor dem Anbieteraufruf bereinigen Client und Edge die Fakten. Die Edge prüft Konto, Stufe, Freigabe, Einwilligung und Monatsgrenze. Der neue Vertrag liefert eine validierte Auswahl für die lokale Anzeige. Bei Ausfall und bei einer älteren Serverantwort bleibt die feste Vorlage sichtbar.

**Stand 5. Oktober 2026: in der Auslieferung EINGESCHALTET** (`netlify.toml`, Entscheidung des Inhabers, der AVV, Region, Datenschutztext und das Einrichten der Edge Function `phrase` selbst übernimmt). Ohne eingerichtete Funktion fällt jede Antwort auf die feste Vorlage zurück, ohne Fehler (`src/lib/supabase/phrase.ts`). Zurücknehmen: Zeile in `netlify.toml` entfernen. Ursprüngliche Vorgabe: `VITE_AI_PHRASE=on` (Bau). Produktiv aus, bis AVV, Region und
Datenschutztext stehen.

**Einzurichten vom Inhaber, nicht im Repo:** Funktions-Umgebung
`ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL` (die EU-Adresse des Anbieters),
`ANTHROPIC_MODEL`, `APP_ORIGIN`; Migration einspielen; Funktion
`phrase` ausrollen. Die Region ist nicht im Code festgelegt, weil sie vom
Vertrag abhängt.

**Noch nicht gebaut:** Wochenbericht für Eltern oder Verband (Baustein B2).
