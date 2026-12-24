import type { StoredAthlete } from '../src/lib/store/localStore'
import type { Conflict } from '../src/domain/syncMerge'
import { DOC_AREAS, SERIES_AREAS, entriesOf, fieldsOf, hashOf, isFieldArea, listOf, withList, type Entry, type FieldArea, type ListArea } from '../src/domain/syncRecords'
import { emptyAthlete } from '../src/lib/store/schema'
import { athleteWithoutSensitive } from '../src/domain/sensitiveData'

/**
 * Buch über alles, was Menschen getippt haben, und welches Gerät es wann vor sich
 * hatte. Daraus folgt die Zusicherung, um die es beim Abgleich geht: Jeder getippte
 * Wert steht am Ende im Konto, oder ein späteres Tippen hat ihn abgelöst, dessen
 * Gerät ihn kannte. Eine beantwortete Rückfrage ist ein solches Tippen: Wer
 * antwortet, hat beide Fassungen gesehen. Alles andere ist still verloren.
 */

/** Ort («Athlet/Bereich/Kennung/Feld») → Fingerabdruck des Werts; fehlt er, steht dort nichts. Tagesangaben heissen nach dem Tag. */
export type Sicht = ReadonlyMap<string, string>

/** Was von selbst zusammengeführt wird und niemand entscheiden muss (`settle` in `syncMerge.ts`). */
const SETTLED = new Set(['profile//onboardingStep', 'profile//onboardingCompletedAt', 'athlete//diaryFields', 'athlete//isSelf'])

/** Einfaches im Klartext, damit ein Fund lesbar ist; Zusammengesetztes als Fingerabdruck. */
const wertVon = (value: unknown): string => (value && typeof value === 'object' ? `${String((value as Entry).title ?? (value as Entry).decision ?? '')}#${hashOf(value)}` : JSON.stringify(value))

/** `sensitive: false`: ohne die gesundheitsnahen Angaben. */
export function sichtVon(athletes: readonly StoredAthlete[], sensitive: boolean): Sicht {
  const out = new Map<string, string>()
  for (const raw of athletes) {
    const a = sensitive ? raw : athleteWithoutSensitive(raw)
    const fields = (area: FieldArea, id: string, entry: Entry) => {
      for (const [field, value] of fieldsOf(area, entry)) if (!SETTLED.has(`${area}/${id}/${field}`)) out.set(`${a.id}/${area}/${id}/${field}`, wertVon(value))
    }
    fields('profile', '', a.profile as unknown as Entry)
    fields('athlete', '', a as unknown as Entry)
    for (const area of [...DOC_AREAS, ...SERIES_AREAS]) {
      for (const [id, entry] of entriesOf(a, area)) {
        if (isFieldArea(area)) fields(area, area === 'diary' ? String(entry.day) : id, entry)
        else out.set(`${a.id}/${area}/${id}/`, wertVon(entry))
      }
    }
  }
  return out
}

interface Eintrag {
  ort: string
  /** `undefined`: geleert oder gelöscht. */
  wert: string | undefined
  geraet: number
  /** Eine Antwort «dort» tippt nichts Neues: Sie gibt das Eigene auf, und was drüben daraus wurde, gilt. */
  antwort: '' | 'hier' | 'dort'
  /** «Person behalten»: niemand hat diesen Wert dabei eingetragen. Für ihn steht weiter, wer ihn getippt hat. */
  behalten?: true
  /** Der ganze Athlet wurde gelöscht, nicht dieser Wert: Ein späteres «Person behalten» hebt genau das auf. */
  mitPerson?: true
  /** Was dieses Gerät bis dahin schon vor sich gehabt hatte. */
  kannte: ReadonlySet<Eintrag>
}

export class Getippt {
  private readonly buch: Eintrag[] = []
  private readonly gesehen = new Map<number, Set<Eintrag>>()

  /** `sensitive`: wie das Buch geführt wird ({@link sichtVon}); eine Rückfrage wird mit demselben Mass gelesen. */
  constructor(private readonly sensitive = true) {}

  private von(geraet: number): Set<Eintrag> {
    const known = this.gesehen.get(geraet) ?? new Set<Eintrag>()
    this.gesehen.set(geraet, known)
    return known
  }

  /** Was dieses Gerät gerade zeigt. */
  zeigt(geraet: number, sicht: Sicht) {
    const known = this.von(geraet)
    for (const e of this.buch) if (sicht.get(e.ort) === e.wert) known.add(e)
  }

  /** Ein Handgriff: alles, was sich dabei änderte, hat dieser Mensch getippt. */
  tippt(geraet: number, vorher: Sicht, nachher: Sicht) {
    this.zeigt(geraet, vorher)
    const kannte = new Set(this.von(geraet))
    const da = new Set([...nachher.keys()].map((ort) => ort.split('/')[0]))
    for (const ort of new Set([...vorher.keys(), ...nachher.keys()])) {
      if (vorher.get(ort) !== nachher.get(ort)) this.buch.push({ ort, wert: nachher.get(ort), geraet, antwort: '', kannte, ...(da.has(ort.split('/')[0]) ? {} : { mitPerson: true as const }) })
    }
    this.zeigt(geraet, nachher)
  }

  /** Eine Rückfrage ist beantwortet. `konto`: was dort in diesem Augenblick steht. */
  antwortet(geraet: number, c: Conflict, antwort: 'hier' | 'dort', vorher: Sicht, nachher: Sicht, konto: Sicht, tag: string) {
    this.zeigt(geraet, vorher)
    const known = this.von(geraet)
    const theirs = new Map<string, string>()
    const orte = new Set<string>()
    if (c.area === 'person') {
      // Gefragt ist nach dem ganzen Athleten, wie er hier und dort steht.
      for (const [ort, wert] of konto) if (ort.startsWith(`${c.athleteId}/`)) theirs.set(ort, wert)
      for (const e of this.buch) if (e.ort.startsWith(`${c.athleteId}/`)) orte.add(e.ort)
    } else {
      const at = `${c.athleteId}/${c.area}/${tag}/`
      if (isFieldArea(c.area)) for (const [field, value] of c.theirs ? fieldsOf(c.area, c.theirs) : []) theirs.set(at + field, wertVon(value))
      else if (c.theirs) {
        const shaped = this.sensitive ? c.theirs : listOf(athleteWithoutSensitive(withList(emptyAthlete(), c.area as ListArea, [c.theirs])), c.area as ListArea)[0]
        if (shaped) theirs.set(at, wertVon(shaped))
      }
      // Ist der Eintrag hier inzwischen gelöscht, steht der ganze gegen «hier gelöscht» (`ConflictList.tsx`), nicht nur das eine Feld.
      const da = [...vorher.keys()].some((ort) => ort.startsWith(at))
      if (c.fields.length > 0 && da) for (const field of c.fields) orte.add(at + field)
      else for (const ort of [...theirs.keys(), ...vorher.keys(), ...nachher.keys()]) if (ort.startsWith(at)) orte.add(ort)
    }
    for (const e of this.buch) if (orte.has(e.ort) && theirs.get(e.ort) === e.wert) known.add(e)
    const behalten = c.area === 'person' && antwort === 'hier'
    for (const ort of orte) {
      const wert = nachher.get(ort)
      // Was behalten wird, löst sich nicht selbst ab: Ginge es danach verloren, muss es auffallen.
      const kannte = new Set([...known].filter((e) => !behalten || e.mitPerson || e.ort !== ort || e.wert !== wert))
      this.buch.push({ ort, wert, geraet, antwort, kannte, ...(behalten ? { behalten } : {}) })
    }
    this.zeigt(geraet, nachher)
  }

  /** Was weder im Konto steht noch von jemandem abgelöst wurde, der es kannte. */
  verloren(konto: Sicht): string[] {
    return this.buch.flatMap((e, i) => {
      const now = konto.get(e.ort)
      if (now === e.wert || e.antwort === 'dort' || e.behalten || this.buch.slice(i + 1).some((later) => later.ort === e.ort && later.kannte.has(e))) return []
      // Wer leert oder löscht, meint, was er vor sich hatte. Anderes, das er nie sah, darf dort stehen.
      if (e.wert === undefined && ![...e.kannte].some((x) => x.ort === e.ort && x.wert === now)) return []
      // Die ganze Geschichte dieses Orts: wer wann was tippte, und welche davon er kannte.
      const story = this.buch.filter((x) => x.ort === e.ort)
      return [`${e.ort}: ${e.wert ?? 'geleert'} von Gerät ${e.geraet}, im Konto ${now ?? 'nichts'}. ${story.map((x, n) => `${n + 1}) Gerät ${x.geraet}${x.antwort && ` antwortet «${x.antwort}»`} ${x.wert ?? 'geleert'} (kannte ${story.flatMap((y, k) => (x.kannte.has(y) ? [k + 1] : [])).join(',') || 'nichts'})`).join(' ')}`]
    })
  }
}
