/**
 * Zentrales Zuordnungsmodul der Fotomotive (docs/design/BILDREGISTER.md):
 * Sportart / Bewegung / Leistungsbereich / Trainerthema → Bild mit
 * Alternativtext (`motiv.alt.*` in `<lang>.extra.json`, acht Sprachen).
 *
 * Ausgeliefert wird nur, was das Register als `geklaert` oder `eigen` führt.
 * Sonst kommt der neutrale Platzhalter — nie das Motiv einer anderen Sportart
 * oder Bewegung. Wird ein Motiv freigegeben: Dateien als
 * `public/motive/<Schlüssel>-<Breite>.webp` ablegen, hier `rechte` und
 * `breiten` setzen, Register nachführen. Die Dateien liegen nicht im
 * Vorab-Zwischenspeicher (vite.config.ts) und werden erst beim Ansehen geladen.
 */
import { exerciseCutoutUrl, pictureProps } from '@/data/exerciseImages'
import { testExerciseKey } from '@/data/testImages'

/** `eigen`: eigene Erzeugung, Herkunft belegt, Dienstbedingungen nicht abgelegt. */
export type BildRechte = 'geklaert' | 'eigen' | 'offen' | 'gesperrt'

export const AUSLIEFERBAR: ReadonlySet<BildRechte> = new Set(['geklaert', 'eigen'])

export interface MotivEintrag {
  /** Kennung im Register: MB-<nr>. */
  nr: number
  rechte: BildRechte
  /** Vorhandene Breiten in `public/motive`, aufsteigend. */
  breiten: readonly number[]
  /** `object-position` beim Beschnitt. */
  fokus: string
}

export const MOTIVE = {
  krafttraining: { nr: 1, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  kraftdreikampf: { nr: 2, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  gewichtheben: { nr: 3, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  laufen: { nr: 4, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  sprint: { nr: 5, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  weitsprung: { nr: 6, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  trail: { nr: 7, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  schwimmen: { nr: 8, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  freiwasser: { nr: 9, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  rad: { nr: 10, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  gravel: { nr: 11, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  bahnrad: { nr: 12, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  triathlon: { nr: 13, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  rudern: { nr: 14, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  hyrox: { nr: 15, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  funktional: { nr: 16, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  fitness: { nr: 17, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  calisthenics: { nr: 18, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  boxen: { nr: 19, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  kickboxen: { nr: 20, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  muaythai: { nr: 21, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  mma: { nr: 22, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  judo: { nr: 23, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  bjj: { nr: 24, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  ringen: { nr: 25, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  taekwondo: { nr: 26, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  karate: { nr: 27, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  jujutsu: { nr: 28, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  silat: { nr: 29, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  fechten: { nr: 30, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  fussball: { nr: 31, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  handball: { nr: 32, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  basketball: { nr: 33, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  volleyball: { nr: 34, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  tennis: { nr: 35, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  rugby: { nr: 36, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  cricket: { nr: 37, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  ocr: { nr: 38, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  polizei: { nr: 39, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  feuerwehr: { nr: 40, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  militaer: { nr: 41, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  spezial: { nr: 42, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  rettung: { nr: 43, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  mobility: { nr: 44, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  stabilisation: { nr: 45, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  regeneration: { nr: 46, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  wiedereinstieg: { nr: 47, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  diagnostik: { nr: 48, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  team: { nr: 49, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  klimmzug_judogi: { nr: 50, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  bahnlauf: { nr: 51, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  griffkraft: { nr: 52, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  kreuzheben: { nr: 53, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  bereich_kraft: { nr: 54, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  bereich_ausdauer: { nr: 55, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  bereich_explosivitaet: { nr: 56, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  bereich_schnelligkeit: { nr: 57, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  gruppentest: { nr: 58, rechte: 'offen', breiten: [], fokus: '70% 25%' },
  messstation: { nr: 59, rechte: 'offen', breiten: [], fokus: '70% 25%' },
} satisfies Record<string, MotivEintrag>

export type MotivSchluessel = keyof typeof MOTIVE

/** Ruhige Fläche ohne Motiv; dunkel, weil darauf helle Schrift steht. */
export const PLATZHALTER = '/bilder/motiv-platzhalter.svg'

/** Jede Disziplin aus `data/sportProfiles*.ts` hat genau einen Eintrag. */
export const SPORT_MOTIV: Record<string, MotivSchluessel> = {
  judo: 'judo', wrestling: 'ringen', bjj: 'bjj', boxing: 'boxen', kickboxing: 'kickboxen', muay_thai: 'muaythai',
  taekwondo: 'taekwondo', mma: 'mma', karate: 'karate', ju_jutsu: 'jujutsu', pencak_silat: 'silat', fencing: 'fechten',
  hyrox: 'hyrox', functional_fitness: 'funktional', general_fitness: 'fitness', ocr: 'ocr',
  run_800m: 'laufen', run_1500m: 'laufen', run_5k_discipline: 'laufen', run_10k_discipline: 'laufen',
  half_marathon: 'laufen', marathon: 'laufen', trail_running: 'trail', ultramarathon: 'trail',
  road_race: 'rad', time_trial: 'rad', track_cycling: 'bahnrad', mtb: 'gravel', gravel: 'gravel',
  freestyle: 'schwimmen', backstroke: 'schwimmen', breaststroke: 'schwimmen', butterfly: 'schwimmen', open_water: 'freiwasser',
  triathlon_sprint: 'triathlon', triathlon_olympic: 'triathlon', triathlon_70_3: 'triathlon', triathlon_ironman: 'triathlon',
  police: 'polizei', firefighter: 'feuerwehr', military: 'militaer', special_forces: 'spezial', ems: 'rettung',
  football: 'fussball', basketball: 'basketball', handball: 'handball', volleyball: 'volleyball', rugby: 'rugby', cricket: 'cricket',
  long_jump: 'weitsprung', sprint_athletics: 'sprint', rowing: 'rudern', powerlifting: 'kraftdreikampf',
}

/** Bewegung (Testschlüssel) mit eigenem Fotomotiv. */
export const BEWEGUNG_MOTIV: Record<string, MotivSchluessel> = {
  judogi_chin_up_reps: 'klimmzug_judogi',
  judogi_chin_up_hold: 'klimmzug_judogi',
  gi_grip_hang: 'klimmzug_judogi',
  cooper_12min: 'bahnlauf',
  sprint_10m: 'sprint',
  sprint_20m: 'sprint',
  sprint_30m: 'sprint',
  grip_strength: 'griffkraft',
  grip_hang_time: 'griffkraft',
  deadlift_1rm: 'kreuzheben',
}

/** Leistungsbereich (`domain/areas`): eigenes Motiv und, solange es fehlt, eine passende Übung. */
export const BEREICH_MOTIV = {
  strength: { motiv: 'bereich_kraft', uebung: 'back_squat' },
  endurance: { motiv: 'bereich_ausdauer', uebung: 'rowing_erg' },
  power: { motiv: 'bereich_explosivitaet', uebung: 'box_jump' },
  speed: { motiv: 'bereich_schnelligkeit', uebung: 'EX_SPD_087_MAXIMAL_SPRINTS' },
} satisfies Record<string, { motiv: MotivSchluessel; uebung: string }>

export type TrainerThema = 'team' | 'gruppentest' | 'messstation' | 'diagnostik'

/** Ansicht: grosse Bildkarte, Kachel oder Listenzeile. */
export type Ansicht = 'held' | 'kachel' | 'zeile'

const SIZES: Record<Ansicht, { sizes: string; px: number }> = {
  held: { sizes: '(min-width: 1024px) 640px, calc(100vw - 32px)', px: 276 },
  kachel: { sizes: '(min-width: 1024px) 280px, 46vw', px: 184 },
  zeile: { sizes: '66px', px: 66 },
}

/** Genau eine Angabe zählt, in dieser Reihenfolge: Bewegung, Thema, Bereich, Sport. */
export interface MotivAnfrage {
  /** Testschlüssel oder Übungskennung. */
  bewegung?: string | null
  thema?: TrainerThema | null
  bereich?: keyof typeof BEREICH_MOTIV | null
  /** Disziplin-ID. */
  sport?: string | null
  ansicht: Ansicht
}

export interface Motiv {
  /** `foto`: flächig beschneiden; `freisteller`: ganz zeigen (`contain`); `platzhalter`: Schmuckfläche. */
  art: 'foto' | 'freisteller' | 'platzhalter'
  schluessel: MotivSchluessel | null
  src: string
  srcSet?: string
  sizes?: string
  fokus: string
  /** Übersetzungsschlüssel; `null` beim Platzhalter (`alt=""`). `name` füllt `motiv.uebung`. */
  altKey: string | null
}

function foto(key: MotivSchluessel | null, ansicht: Ansicht): Motiv | null {
  if (!key) return null
  const m: MotivEintrag = MOTIVE[key]
  if (!AUSLIEFERBAR.has(m.rechte) || !m.breiten.length) return null
  const url = (w: number) => `/motive/${key}-${w}.webp`
  return {
    art: 'foto', schluessel: key, src: url(m.breiten[0]), srcSet: m.breiten.map((w) => `${url(w)} ${w}w`).join(', '),
    sizes: SIZES[ansicht].sizes, fokus: m.fokus, altKey: `motiv.alt.${key}`,
  }
}

/** Freisteller derselben Übung (eigene Erzeugung); der Alternativtext braucht den Übungsnamen. */
function freisteller(uebung: string | null, key: MotivSchluessel | null, ansicht: Ansicht): Motiv | null {
  const url = uebung ? exerciseCutoutUrl(uebung) : null
  if (!url) return null
  const p = pictureProps(url, SIZES[ansicht].px)
  return {
    art: 'freisteller', schluessel: key, src: p.src, srcSet: p.srcSet, sizes: p.sizes, fokus: '50% 50%',
    altKey: key ? `motiv.alt.${key}` : 'motiv.uebung',
  }
}

const eigen = <T>(tabelle: Record<string, T>, k: string | null | undefined): T | null =>
  k && Object.hasOwn(tabelle, k) ? tabelle[k] : null

export function motivFuer({ bewegung, thema, bereich, sport, ansicht }: MotivAnfrage): Motiv {
  let treffer: Motiv | null = null
  if (bewegung) {
    const key = eigen(BEWEGUNG_MOTIV, bewegung)
    // Kein Ausweichen auf Sport oder Bereich: das zeigte eine andere Bewegung.
    // Der Alternativtext des Freistellers nennt die Übung, nicht das geplante Foto.
    treffer = foto(key, ansicht) ?? freisteller(testExerciseKey(bewegung) ?? bewegung, null, ansicht)
  } else if (thema) {
    treffer = foto(thema, ansicht)
  } else if (bereich) {
    const b = BEREICH_MOTIV[bereich]
    treffer = foto(b.motiv, ansicht) ?? freisteller(b.uebung, b.motiv, ansicht)
  } else {
    treffer = foto(eigen(SPORT_MOTIV, sport), ansicht)
  }
  return treffer ?? { art: 'platzhalter', schluessel: null, src: PLATZHALTER, fokus: '50% 50%', altKey: null }
}
