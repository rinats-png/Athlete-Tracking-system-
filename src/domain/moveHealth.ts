import type { StoredHealth } from '@/lib/store/localStore'
import { mergeConsents } from './healthConsent'

/** Die leere Gesundheitsschicht, wie sie eine neue Person trägt (`healthSchema`). */
export const emptyHealth = (): StoredHealth => ({ consents: [], labs: [], symptoms: [], cycle: [], selfImage: [], meds: [], photos: [], trainingKcalPerDay: null, updatedAt: null })

/** Nach Kennung vereint; tragen beide dieselbe, gilt die jüngere Fassung. */
function union<T extends { id: string; updatedAt: string }>(mine: T[], more: T[]): T[] {
  const all = new Map(mine.map((e) => [e.id, e]))
  for (const e of more) if (!all.has(e.id) || e.updatedAt > all.get(e.id)!.updatedAt) all.set(e.id, e)
  return [...all.values()]
}

/**
 * Gesundheitsangaben, die auf diesem Gerät unter dem falschen Eintrag lagen, zum richtigen dazu (`healthSelf.ts`). Es fällt
 * nichts weg, und ein Widerruf des einen oder des anderen bleibt einer.
 */
export const joinHealth = (mine: StoredHealth, more: StoredHealth): StoredHealth => ({
  consents: mergeConsents(mine.consents, more.consents),
  labs: union(mine.labs, more.labs),
  symptoms: union(mine.symptoms, more.symptoms),
  cycle: union(mine.cycle, more.cycle),
  selfImage: union(mine.selfImage, more.selfImage),
  meds: union(mine.meds, more.meds),
  photos: union(mine.photos, more.photos),
  trainingKcalPerDay: mine.trainingKcalPerDay ?? more.trainingKcalPerDay,
  updatedAt: [mine.updatedAt, more.updatedAt].filter((at): at is string => at != null).sort().at(-1) ?? null,
})
