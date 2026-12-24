/**
 * Übungskennungen in Freitexten der Bibliothek («EX_SPD_093 A-/B-Skip») lesbar machen.
 * Rein: keine Oberfläche, kein Speicher.
 *
 * Folgt der Kennung schon ein Name, fällt sie weg; sonst (Aufzählung, direkt
 * die Menge) tritt der Übungsname an ihre Stelle. Unbekannte Kennungen bleiben.
 */
/** Wörter für «je» in den acht Sprachen: sie beginnen eine Menge, keinen Namen. */
const JE = /^ (?!(?:je|each|cada|chacun|elk|hver|vardera)\b)\p{L}/u

export function readableIds(text: string, exercises: readonly { id: string; name: string }[]): string {
  return text.replace(/(EX_[A-Z]+_\d+(?:_[A-Z0-9_]+)?)( ?)/g, (all, id: string, gap: string, at: number) => {
    const name = exercises.find((e) => e.id === id || e.id.startsWith(`${id}_`))?.name
    if (!name) return all
    return JE.test(text.slice(at + id.length)) ? '' : name + gap
  })
}
