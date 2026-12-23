import type { Measure, Method } from '@/domain/methodClass'

/**
 * Die eingebauten Methoden ohne Uhr- oder Satzform
 * (docs/training/METHODENKLASSEN.md, «Übrige eingebaute Methoden» und «Übungen
 * und Test aus dem Abgleich»). Eine Zuordnung je Methode; Klasse, Herkunft und
 * Quellen wie im Dokument. Nr. 36 ist ein Messverfahren und hat keine Klasse.
 * Nichts davon ist fachlich freigegeben. Kurztexte: `method.builtIn.<id>`.
 */
export type BuiltInId =
  | 'double_progression'
  | 'isometric'
  | 'running_strength'
  | 'concurrent'
  | 'taper'
  | 'session_load'
  | 'warmup'
  | 'anti_rotation'
  | 'nordic'
  | 'split_sessions'
  | 'ankle_squat'
  | 'ring_support'
  | 'adductor_levers'
  | 'hurdle_legs'
  | 'arabesque'

export type BuiltInMethod = (Method | Measure) & { id: BuiltInId; nr: number; status: 'unreviewed'; exercises?: readonly string[] }

const source = (label: string, doi: string, background?: boolean) => ({ label, url: `https://doi.org/${doi}`, ...(background ? { background } : {}) })

export const BUILT_IN_METHODS: readonly BuiltInMethod[] = [
  { id: 'double_progression', nr: 2, klass: 'practice', origin: 'start', status: 'unreviewed', sources: [source('Larsen 2021', '10.7717/peerj.10663', true), source('Plotkin 2022', '10.7717/peerj.14142', true)] },
  { id: 'isometric', nr: 9, klass: 'studied', origin: 'start', status: 'unreviewed', sources: [source('Oranchuk 2019', '10.1111/sms.13375')], exercises: ['EX_CORE_107_UNTERARMSTUTZ', 'EX_BW_049_SEITSTUTZ', 'EX_BW_048_HOLLOW_BODY_HOLD', 'EX_BW_051_SUPERMAN_RUCKENSTRECKEN_HALT', 'EX_COND_128_ISOMETRISCHER_MID_THIGH_PULL'] },
  { id: 'running_strength', nr: 31, klass: 'studied', origin: 'start', status: 'unreviewed', sources: [source('Llanos-Lagos 2024', '10.1007/s40279-023-01978-y')] },
  { id: 'concurrent', nr: 34, klass: 'studied', origin: 'start', status: 'unreviewed', sources: [source('Schumann 2022', '10.1007/s40279-021-01587-7')] },
  { id: 'taper', nr: 35, klass: 'studied', origin: 'start', status: 'unreviewed', sources: [source('Wang 2023', '10.1371/journal.pone.0282838')] },
  { id: 'session_load', nr: 36, klass: null, origin: 'study', status: 'unreviewed', sources: [source('Haddad 2017', '10.3389/fnins.2017.00612')] },
  { id: 'warmup', nr: 37, klass: 'studied', origin: 'start', status: 'unreviewed', sources: [source('Behm 2016', '10.1139/apnm-2015-0235')] },
  { id: 'anti_rotation', nr: 41, klass: 'practice', origin: 'start', status: 'unreviewed', sources: [source('Saeterbakken 2022', '10.1007/s40279-021-01637-0', true)], exercises: ['EX_CORE_109_PALLOF_PRESS', 'EX_CORE_110_DEAD_BUG', 'EX_CORE_111_BIRD_DOG', 'EX_CORE_115_SUITCASE_CARRY'] },
  { id: 'nordic', nr: 43, klass: 'studied', origin: 'start', status: 'unreviewed', sources: [source('van Dyk 2019', '10.1136/bjsports-2018-100045'), source('Al Attar 2017', '10.1007/s40279-016-0638-2'), source('Impellizzeri 2021', '10.1016/j.jclinepi.2021.09.007')], exercises: ['EX_BW_042_NORDIC_HAMSTRING_CURL'] },
  { id: 'split_sessions', nr: 46, klass: 'configurable', origin: 'none', status: 'unreviewed', sources: [] },
  // Konrad 2024 ist CC BY-NC-ND: nur als Verweis.
  { id: 'ankle_squat', nr: 75, klass: 'practice', origin: 'start', status: 'unreviewed', sources: [source('Konrad 2024', '10.1016/j.jshs.2023.06.002', true)], exercises: ['EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION', 'EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_'] },
  { id: 'ring_support', nr: 71, klass: 'practice', origin: 'none', status: 'unreviewed', sources: [{ label: 'Kozin 2021', url: 'https://pubmed.ncbi.nlm.nih.gov/34846050/', background: true }], exercises: ['EX_BW_129_RINGSTUTZ_HALTEN'] },
  { id: 'adductor_levers', nr: 80, klass: 'studied', origin: 'partly', status: 'unreviewed', sources: [source('Harøy 2019', '10.1136/bjsports-2017-098937'), source('Polglass 2019', '10.1136/bmjsem-2019-000570')], exercises: ['EX_CORE_112_COPENHAGEN_ADDUKTION'] },
  { id: 'hurdle_legs', nr: 82, klass: 'practice', origin: 'none', status: 'unreviewed', sources: [], exercises: ['EX_MOB_130_HURDEN_SCHWUNGBEIN', 'EX_MOB_131_HURDEN_NACHZIEHBEIN'] },
  { id: 'arabesque', nr: 83, klass: 'practice', origin: 'none', status: 'unreviewed', sources: [], exercises: ['EX_MOB_132_AKTIVE_ARABESQUE'] },
]
