/**
 * Mindestqualität einer Wiederholung für Beobachtungen: dieselbe Grenze, unter
 * der das Bewegungsmodell einen Zyklus «nicht bewertbar» nennt (mittlere
 * Sichtbarkeit der benötigten Punkte, `MIN_MEAN_VISIBILITY` = 0,6 in
 * `src/domain/motionModels/evaluate.ts`, R12.2, Erkennungsparameter, nicht
 * vermessen). Für `FeatureValue.quality` (R12.6) gilt dieselbe Grenze, bis
 * R12.6 eine eigene begründet.
 *
 * Eigene Blattdatei ohne Importe (R12.16): Der Gerätespeicher
 * (`src/domain/motionRecord.ts` über `AppDataProvider`) braucht nur diese Zahl
 * und soll beim Start weder den Hinweiskatalog noch die Bewegungsmodelle
 * mitladen. Dass sie gleich `MIN_MEAN_VISIBILITY` bleibt, prüft
 * `tests/feedback.spec.ts`.
 */
export const MIN_OBSERVATION_QUALITY = 0.6
