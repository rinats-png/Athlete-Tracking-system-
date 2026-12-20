/**
 * R13-M: Zuordnung der ausgeführten Übungen des Datensatzes A (Multi-View
 * Fitness) zu den Kamera-Regeln von KYDON.
 *
 * Grundlage ist die Beschreibung des Originaleintrags (Mendeley
 * 10.17632/kgbb3yn47p.3), nicht die Bilder (keine Bildprüfung durch Agenten):
 *   abs        standing dumbbell side bend       → keine KYDON-Regel (Fremdbewegung)
 *   back       bent-over dumbbell row            → bent_over_row
 *   bicep_curl alternating dumbbell bicep curl   → biceps_curl
 *   push_up    standard push-up                  → push_up
 *   shoulder   standing dumbbell shoulder press  → shoulder_press
 *   squat      bodyweight squat                  → back_squat, front_squat
 *   tricep     overhead dumbbell triceps ext.    → keine KYDON-Regel (Fremdbewegung)
 *
 * «eigen»: Regeln, die die App für diese Übung wählen würde (bzw. bei der
 * Kniebeuge ohne Last beide Kniebeuge-Regeln: die Bibliothek kennt keine
 * Kniebeuge ohne Last; `back_squat` gilt für die Langhantel-Kniebeuge,
 * `front_squat` u. a. für die Goblet-Kniebeuge). Jede Zählung einer eigenen
 * Regel gilt als richtig erkannt (ohne Wiederholungsmarken nur «zählt»).
 * «verwandt»: fremde Regeln mit ähnlichem Bewegungsmuster, bei denen eine
 * Fehlzählung fachlich naheliegt (bekannte Paare aus R13.10 und der
 * synthetischen Matrix). Auch dort ist jede Zählung eine Fehlzählung; die
 * Einteilung dient nur der Auswertung.
 *
 * Diese Datei wird erst in der AUSWERTUNG angelegt. Die Erkennung bekommt
 * weder Übung noch Ansicht (lib/auswahl.mjs `seitenAuftrag`); jede Regel läuft
 * über jedes Video (inference/konfig/multiview.json).
 */

/** Ansicht, aus der jede Kamera-Regel filmt (Spiegel von src/data/cameraExercises.ts, Prüffall hält sie gleich). */
export const REGEL_ANSICHT = {
  back_squat: 'side',
  front_squat: 'side',
  deadlift: 'side',
  hip_hinge: 'side',
  lunge: 'side',
  push_up: 'side',
  dip: 'side',
  pull_up: 'front',
  lat_pulldown: 'front',
  bent_over_row: 'side',
  shoulder_press: 'front',
  bench_press: 'side',
  biceps_curl: 'side',
  sit_up: 'side',
  crunch: 'side',
  jumping_jack: 'front',
  thruster: 'side',
  kettlebell_swing: 'side',
  hip_thrust: 'side',
  squat_jump: 'side',
  seated_cable_row: 'side',
  butterfly: 'front',
  clean_and_jerk: 'front',
  kettlebell_clean_press: 'front',
}
export const REGELN = Object.keys(REGEL_ANSICHT)

export const UEBUNGEN = {
  abs: { name: 'Seitbeuge mit Kurzhantel stehend', eigen: [], verwandt: [], synthetisch: null },
  back: { name: 'vorgebeugtes Kurzhantelrudern', eigen: ['bent_over_row'], verwandt: ['seated_cable_row', 'hip_hinge'], synthetisch: 'rudern_vorgebeugt' },
  bicep_curl: { name: 'Bizepscurl wechselseitig, Kurzhantel', eigen: ['biceps_curl'], verwandt: [], synthetisch: 'bizepscurl' },
  push_up: { name: 'Liegestütz', eigen: ['push_up'], verwandt: ['bench_press', 'dip'], synthetisch: 'liegestuetz' },
  shoulder: { name: 'Schulterdrücken mit Kurzhanteln stehend', eigen: ['shoulder_press'], verwandt: ['lat_pulldown', 'pull_up', 'thruster', 'kettlebell_clean_press', 'clean_and_jerk'], synthetisch: 'schulterdruecken' },
  squat: { name: 'Kniebeuge ohne Last', eigen: ['back_squat', 'front_squat'], verwandt: ['thruster', 'squat_jump', 'lunge'], synthetisch: 'kniebeuge' },
  tricep: { name: 'Trizepsstrecken über Kopf, Kurzhantel', eigen: [], verwandt: ['shoulder_press', 'biceps_curl'], synthetisch: null },
}

/**
 * Art eines Paares (ausgeführt × Regel): 'eigen' | 'verwandt' | 'fremd'.
 * Für Übungen ohne KYDON-Regel (Seitbeuge, Trizepsstrecken) ist jede Regel
 * fremd oder verwandt: Negativkontrolle, jede Zählung ist falsch.
 */
export function paarArt(uebung, regel) {
  const u = UEBUNGEN[uebung]
  if (!u) throw new Error(`Unbekannte Übung «${uebung}»`)
  if (u.eigen.includes(regel)) return 'eigen'
  if (u.verwandt.includes(regel)) return 'verwandt'
  return 'fremd'
}

/**
 * Wird die Regel in dieser Kameraansicht des Datensatzes bewertet?
 * Die Regeln kennen nur seitlich oder frontal; die diagonale Ansicht des
 * Datensatzes ist für keine Regel vorgesehen (die App fordert dort zum
 * Umstellen auf).
 */
export const ansichtUnterstuetzt = (regel, ansicht) => REGEL_ANSICHT[regel] === ansicht

/** Erwartete Antwort von `estimateView` je Kameraansicht des Datensatzes. */
export const ERWARTETE_ANSICHT = { front: 'front', side: 'side', diagonal: 'unclear' }
