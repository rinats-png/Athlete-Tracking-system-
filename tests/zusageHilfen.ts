import { decryptJson, type HealthKeys } from '../src/lib/health/crypto'
import type { FakeServer } from './syncServer'
import type { Geraet } from './syncKern'

/** Hilfen für die Gegenfälle zu Einwilligung und Widerruf (`fremdpruefung-*.spec.ts`). Kein Prüffall. */

/** Steht als Notiz in jedem Prüfeintrag, damit sein INHALT zu finden ist: die Kennung allein stünde auch in einer Löschmarke. */
export const inhalt = (id: string) => `inhalt-${id}`

/** Ob der Eintrag irgendwo auf dem Gerät noch liegt, auch zurückgehalten. */
export function liegtAufGeraet(g: Geraet, id: string): boolean {
  const alles = [...Array(g.speicher.length).keys()].map((i) => g.speicher.getItem(g.speicher.key(i)!)).join() + JSON.stringify([...g.ablage.values()])
  return alles.includes(inhalt(id))
}

/** Ob ein Eintrag lesbar auf dem Server steht. */
export async function aufServer(server: FakeServer, key: HealthKeys, id: string): Promise<boolean> {
  for (const row of server.health) {
    const klar = (await decryptJson(key, String(row.payload))) as { d?: { id?: string } } | null
    if (klar?.d?.id === id) return true
  }
  return false
}

/**
 * Die Antwort auf «Gilt diese Einwilligung noch?». DIE EINZIGE STELLE, an der die
 * Gegenfälle den Umbau kennen müssen: heisst der Weg dort anders, wird er hier
 * eingetragen. Bis es ihn gibt, sind die beiden Antwortfälle rot.
 */
export async function antworte(g: Geraet, athleteId: string, category: 'lab', gilt: boolean): Promise<void> {
  const weg = (g.k as unknown as { beantworteZusage?: (athleteId: string, category: string, gilt: boolean) => unknown }).beantworteZusage
  if (!weg) throw new Error('Die Nachfrage ist noch nicht gebaut (tests/zusageHilfen.ts, antworte)')
  await weg(athleteId, category, gilt)
}
