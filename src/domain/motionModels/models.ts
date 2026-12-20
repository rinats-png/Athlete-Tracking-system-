/**
 * Übungsspezifische Bewegungsmodelle je Kamera-Zählregel (R12.2).
 *
 * Vorher zählte der Zähler einen einzigen Winkel; jede Bewegung mit genug
 * Ellbogenbeugung war z. B. ein «Drücken» oder «Ziehen» — fünf Bizepscurls
 * ergaben fünf Wiederholungen Kabelrudern, Butterfly, Umsetzen und Stoßen,
 * Kettlebell Clean & Press oder Medizinball-Brustwurf (externe Prüfung R11).
 * Jetzt verlangt jedes Modell zusätzlich die Merkmale, die die Übung von
 * verwandten Bewegungen unterscheiden und die aus 2D-Körperpunkten
 * beobachtbar sind (Doku: docs/r12/bewegungsmodelle.md).
 *
 * BINDUNG AN DEN BESTAND: Die synthetischen Abläufe aus R11
 * (`tests/cameraCounter.spec.ts`, extern mit 7 Bildraten × 3 Tempi
 * bestätigt) zählen weiter. Merkmale, die diese Abläufe nicht zeigen
 * (z. B. gespreizte Beine beim Hampelmann), sind deshalb KEINE
 * Pflichtmerkmale; die daraus folgenden Verwechslungen stehen in der Doku.
 *
 * SCHWELLEN: Erkennungsparameter oder Teil einer Merkmalsdefinition, je mit
 * Begründung (`why`). Die synthetischen Werte in den Begründungen stammen aus
 * den Prüffällen (Strichfigur), nicht aus Messungen an Menschen.
 * Keine Idealwinkel, keine Normen, keine Technikurteile.
 *
 * SCHRÄGE AUFSTELLUNG (R12.2b, `oblique`): je Modell im Prüfstand R12.3
 * gemessen (45° und 135°, fünf Körperbauten, je 8 Wiederholungen, alle
 * Übungen des Generators unter jeder Regel). «Trägt» heißt: zählt die eigene
 * Übung und zählt fremde nicht häufiger als in der verlangten Ansicht.
 * Sonst ist ein überwiegend schräger Zyklus «nicht bewertbar» (Grund
 * `oblique`, Kamerahinweis). Synthetisch, Stufe 3.
 *
 * R12.19b (Verwechslungen): zusätzliche Merkmale über Gelenke und Körperteile
 * hinweg — Arme ruhig bis zum Umkehrpunkt (Kniebeugemuster gegen Umsetzen und
 * Stoßen), Hantel in der Ablage (Thruster gegen Strecksprung), Schultern auf
 * Höhe (Schulterdrücken gegen Klimmzug), Hände fest (Klimmzug), Hände am
 * Körper (Hüftscharnier), Schultern sinken (Dips). Merkmale, die ein
 * Bestandsprüffall als Pflicht ausschließt, laufen als Hinweis (`advisory`)
 * mit; Merkmale, die nur eine Ansicht trägt, als `views`. Alle Schwellen
 * wurden ausschließlich an den Abstimmungsdaten gewählt
 * (tests/motion/pruefdaten.ts), nie an den Prüfdaten.
 */
import type { MotionModel, MotionRequirement } from './types'

// --- Bausteine -------------------------------------------------------------------------

const KNEE_AND_HIP: MotionRequirement = {
  id: 'kneeAndHip',
  signal: 'kneeHipRatio',
  take: 'turn',
  op: 'atLeast',
  value: 0.8,
  basis: 'parameter',
  why: 'Kniebeugemuster: Knie und Hüfte beugen im Umkehrpunkt in ähnlichem Umfang (Verhältnis Kniebeugung/Hüftbeugung synthetisch 0,9–1,2, auch flach und mit Vorneigung). Beim Kreuzheben und Hüftbeugen überwiegt die Hüfte (synthetisch 0,16–0,74; 0,74 = Kreuzheben mit tiefer Hüfte). 0,8 liegt zwischen beiden Gruppen; Kniebeugen mit sehr stark vorgeneigtem Rumpf und Kreuzheben mit sehr tiefer Hüfte kommen an die Grenze (Zone 0,8–0,85 nimmt auch das Kreuzheben-Modell an).',
}

const HIP_DESCENDS: MotionRequirement = {
  id: 'hipDescends',
  signal: 'hipLevel',
  take: 'drop',
  op: 'atLeast',
  value: 0.05,
  basis: 'parameter',
  why: 'Die Hüfte senkt sich sichtbar. Schon die flachste gezählte Kniebeuge (35° Kniebeugung, Mindestumfang der Regel) senkt sie synthetisch um rund 0,09 Rumpflängen, tiefe um 0,5–1,0. Beugen des Knies ohne Absenken der Hüfte (Beinbeuger im Stand, Beinstrecker im Sitzen) bleibt nahe 0. 0,05 liegt über dem Rauschen der Hüfthöhe (synthetisch etwa 0,01–0,03 Rumpflängen) und unter der flachsten Kniebeuge.',
}

/**
 * R12.2b (Befund R12.3, validierung.md §8.2 Nr. 9): Beim Step-up unter der
 * Ausfallschritt-Regel zählten Zyklen, in denen der Fuß auf den Kasten
 * gehoben wird — das Knie beugt sich um rund 95°, die Hüfte sinkt aber kaum
 * (0,01–0,08 Rumpflängen) und erfüllte knapp `hipDescends`. Eine höhere
 * Schwelle dort hätte flache Kniebeugen gekostet; das Merkmal setzt das
 * Absenken stattdessen ins Verhältnis zur Kniebeugung.
 */
const HIP_FOLLOWS_KNEE: MotionRequirement = {
  id: 'hipFollowsKnee',
  signal: 'hipLevel',
  take: 'dropPerKnee',
  op: 'atLeast',
  value: 0.8,
  basis: 'parameter',
  why: 'Steht der Fuß am Boden, senkt jede Kniebeugung die Hüfte mindestens um Beinlänge × (1 − cos(Kniebeugung/2)) — am wenigsten, wenn Ober- und Unterschenkel gleich weit gekippt sind (Geometrie zweier gleich langer Glieder). Die Beinlänge Hüfte–Knöchel ist etwa 1,7 Rumpflängen (Körperanteile nach Drillis & Contini 1966: 0,491 bzw. 0,288 der Körperhöhe). Gemessen wird dieses Absenken geteilt durch (1 − cos(Kniebeugung/2)); verlangt ist weniger als die Hälfte von 1,7. Hebt sich der Fuß mit dem Knie (Fuß auf den Kasten, Schwungbein, Knieheben), sinkt die Hüfte kaum (synthetisch 0,02–0,3).',
}

const TRUNK_UPRIGHT = (value: number, why: string): MotionRequirement => ({ id: 'trunkUpright', signal: 'trunk', take: 'min', op: 'atLeast', value, basis: 'parameter', why })

const TRUNK_INCLINED: MotionRequirement = {
  id: 'trunkInclined',
  signal: 'trunk',
  take: 'max',
  op: 'atMost',
  value: 55,
  basis: 'parameter',
  why: 'Stütz und vorgebeugtes Rudern: Rumpf schräg bis waagerecht (synthetisch 10–35°). Übungen im Stehen oder Sitzen (Curl, Drücken, Kabelrudern) mit aufrechtem Rumpf (synthetisch 70–90°) nicht. 55° liegt dazwischen und lässt erhöhte Hände bzw. eine steilere Vorneigung zu.',
}

const ARM_AWAY: MotionRequirement = {
  id: 'armAway',
  signal: 'shoulder',
  take: 'start',
  op: 'atLeast',
  value: 40,
  basis: 'parameter',
  why: 'In der Ausgangsstellung steht der Oberarm vom Rumpf ab (nach vorn gestreckt, im Stütz oder hängend beim vorgebeugten Rudern; synthetisch 80–90°). Beim Curl hängt er am Rumpf (synthetisch 5–15°). 40° liegt deutlich über dem Curl.',
}

const HANDS_OVERHEAD_TURN = (value: number): MotionRequirement => ({
  id: 'handsOverhead',
  signal: 'wristOverNose',
  take: 'turn',
  op: 'atLeast',
  value,
  basis: 'definition',
  why: `Definition «Hände über dem Kopf»: Handmitte im Umkehrpunkt über der Nase; ${String(value).replace('.', ',')} Rumpflängen Abstand, damit die Hände sicher über dem Kopf und nicht auf Kopfhöhe liegen (synthetisch 0,65–0,67).`,
})

/** R12.2b (Befund R12.3 §8.2 Nr. 7): Umsetzen und Stoßen zählte seitlich unter der Dip-Regel (zwei je Wiederholung). */
const HANDS_BELOW_HEAD: MotionRequirement = {
  id: 'handsBelowHead',
  signal: 'wristHeight',
  take: 'max',
  op: 'atMost',
  value: 0.75,
  basis: 'definition',
  why: 'Definition «Stütz»: die Hände stützen auf Holmen neben dem Körper und kommen nicht über den Kopf. Gestreckt über dem Kopf liegen sie 1,0–1,25 Rumpflängen über der Schulter (Stoßen, synthetisch), der Scheitel etwa 0,5. Der Bestandsablauf R11 erreicht im Umkehrpunkt 0,48 (Unterarm nach oben gebeugt), der Generator R12.3 bleibt unter −0,5. 0,75 liegt zwischen Kopfhöhe und gestreckten Armen.',
}

/** R12.2b (Befund R12.3 §8.2 Nr. 7): Projektion in der Seitenansicht — der Ellbogenwinkel im Bild ändert sich, wenn der Oberarm zur Kamera zeigt. */
const UPPER_ARM_IN_PLANE = (value: number, why: string): MotionRequirement => ({
  id: 'upperArmInPlane',
  signal: 'upperArmLength',
  take: 'min',
  op: 'atLeast',
  value,
  basis: 'parameter',
  why: `Der Oberarm bewegt sich in der Bildebene: seitlich gefilmt ist er etwa so lang wie im Körper, rund 0,65 Rumpflängen (Drillis & Contini 1966: Oberarm 0,186, Rumpf 0,288 der Körperhöhe). Zeigt er zur Kamera (Butterfly seitlich gefilmt), ist er im Bild verkürzt (synthetisch 0,02–0,07). ${why}`,
})
const UPPER_ARM_IN_PLANE_DIP = UPPER_ARM_IN_PLANE(0.42, 'Dips: der Oberarm bleibt am Körper (synthetisch ab 0,52, Prüfstand R12.3 ab 0,53, Bestandsablauf R11 0,54). Beim Einnehmen der Butterfly-Haltung zählte der Prüfstand R12.3 bis 0,35 einen Zyklus. 0,42 ≈ 0,65 · cos 50°: der Oberarm darf bis etwa 50° aus der Bildebene zeigen.')
const UPPER_ARM_IN_PLANE_ROW = UPPER_ARM_IN_PLANE(0.3, 'Kabelrudern: der Oberarm zeigt beim Zug nach hinten unten und ist bei tiefer Kamera schon im Ablauf verkürzt (synthetisch ab 0,39 bei Kamerahöhe 0,6 m, Prüfstand R12.3 ab 0,59). 0,3 lässt die Hälfte der Länge als Verkürzung durch Drehung zu.')

const KNEES_BENT = (value: number, why: string): MotionRequirement => ({ id: 'kneesBent', signal: 'knee', take: 'max', op: 'atMost', value, basis: 'parameter', why })

const LYING_START: MotionRequirement = {
  id: 'lying',
  signal: 'trunk',
  take: 'start',
  op: 'atMost',
  value: 20,
  basis: 'parameter',
  why: 'Ausgangslage Rückenlage: Rumpf etwa waagerecht (synthetisch −40° bis 3°). Aus dem Stand oder Sitz (Rumpf 55–90°) beginnt kein Sit-up und kein Crunch. 20° lässt eine Unterlage oder einen leicht erhöhten Kopf zu.',
}

// --- R12.19b: gelenkübergreifende Merkmale und relative Bewegung ------------------------
//
// Werte in den Begründungen: Prüfstand R12.3 (Generator tests/motion, Abstimmungsmenge =
// Teil A der Verwechslungsmatrix, fünf Körperbauten), gemessen im Diagnoselauf zu R12.19b
// (docs/r12/kennzahlen.md). Synthetisch, keine Messung an Menschen; Erkennungsparameter,
// keine fachlichen Normen.

/**
 * Kniebeugemuster: die Arme bleiben bis zum Umkehrpunkt ruhig (gegen das
 * Umsetzen beim Umsetzen und Stoßen). Frontkniebeuge: Ellbogenwinkel (die
 * Hände dürfen dort über dem Kopf sein, Overhead Squat), sonst Handhöhe.
 */
const ARMS_STEADY: MotionRequirement = {
  id: 'armsSteady',
  signal: 'elbow',
  take: 'preTurnSpan',
  op: 'atMost',
  value: 50,
  basis: 'parameter',
  optional: true,
  why: 'Ellbogenwinkel vom Start bis zum Umkehrpunkt: Frontkniebeugen synthetisch 4–9° Spanne; die beim Umsetzen und Stoßen gezählten Kniebeugungen 65–148°. 50° liegt dazwischen. Nicht messbar (Arme verdeckt) entscheidet nicht: die Zählung braucht nur die Beine. Nur bei der Frontkniebeuge: bei starkem Rauschen (Abstimmungsdaten, Rauschen 0,025) schwankt der Winkel gestreckter bzw. locker gehaltener Arme bis 96° (Kniebeuge), dort entscheidet die Handhöhe (`ARMS_STEADY_HANDS`). Nicht beim Thruster: fortlaufend kommt die Hantel beim Absenken aus dem Überkopf in die Ablage.',
}

/** Kniebeuge, Ausfallschritt, Strecksprung: die Hände steigen bis zum Umkehrpunkt nicht (kein Umsetzen). */
const ARMS_STEADY_HANDS: MotionRequirement = {
  id: 'armsSteady',
  signal: 'wristHeight',
  take: 'preTurnRise',
  op: 'atMost',
  value: 0.75,
  basis: 'parameter',
  optional: true,
  why: 'Anstieg der Hände gegenüber der Schulter vom Start bis zum Umkehrpunkt: Kniebeugen synthetisch höchstens 0,15–0,27 Rumpflängen (Spanne; bei starkem Rauschen 0,025 bis 0,61), Ausfallschritt 0,08–0,14, Strecksprung beim Ausholen bis 0,45 (die Arme schwingen nach hinten; beim Abfangen sinken die Hände aus dem Überkopf — kein Anstieg); beim Umsetzen (Hantel vom Hang an die Schulter) 0,85–1,40. 0,75 liegt dazwischen und ist robuster gegen Rauschen als der Ellbogenwinkel. Grenze: holt die Person die Hantel im ersten Zyklus erst auf den Rücken (Satzvorbereitung), zählt dieser Zyklus nicht. Nicht messbar entscheidet nicht.',
}

/** Kniebeuge, Ausfallschritt, Strecksprung: die Hände sind am Start nicht über dem Kopf (gegen das Eintauchen beim Stoßen). */
const HANDS_NOT_OVERHEAD: MotionRequirement = {
  id: 'handsNotOverhead',
  signal: 'wristHeight',
  take: 'min',
  op: 'atMost',
  value: 0.65,
  basis: 'parameter',
  optional: true,
  why: 'Beim Stoßen (Umsetzen und Stoßen) bleiben die Hände während des Eintauchens bzw. des Ausfallschritts unter der Hantel über dem Kopf (synthetisch ab +0,81 Rumpflängen über der Schulter). Kniebeuge mit Hantel im Nacken, Ausfallschritt und Strecksprung: höchstens +0,49. 0,65 dazwischen. Gemessen als (robuster) tiefster Wert im Zyklus, nicht am Start: ein einzelnes verrauschtes Startbild lag bei Rauschen 0,025 bis +1,0. Nicht bei der Frontkniebeuge (die Overhead Squat einschließt). Nicht messbar entscheidet nicht.',
}

/** Thruster: im tiefsten Punkt liegt die Hantel in der Frontablage (Hände mindestens auf Schulterhöhe). */
const RACK_START: MotionRequirement = {
  id: 'handsAtShoulder',
  signal: 'wristHeight',
  take: 'turn',
  op: 'atLeast',
  value: -0.4,
  basis: 'parameter',
  optional: true,
  why: 'Thruster aus der Frontablage: im tiefsten Punkt Hände auf Schulterhöhe, synthetisch +0,07 bis +0,19 Rumpflängen. Strecksprung: Hände an der Hüfte bzw. nach hinten geschwungen (−0,89 bis −0,66). −0,4 wie beim Schulterdrücken. Im tiefsten Punkt statt am Start gemessen: in den Abstimmungsdaten begann eine Wiederholung nach einer Störung mit hängenden Händen (−1,15), die Hantel kam erst auf dem Weg nach unten in die Ablage. Nicht messbar entscheidet nicht.',
}
/** Thruster: im tiefsten Punkt liegt die Hantel in der Ablage. */
const RACK_TURN: MotionRequirement = {
  id: 'handsAtShoulder',
  signal: 'wristHeight',
  take: 'turn',
  op: 'atMost',
  value: 0.5,
  basis: 'definition',
  optional: true,
  why: 'Definition «Frontkniebeuge mit Drücken»: im tiefsten Punkt liegt die Hantel in der Ablage (synthetisch +0,25). Beim Stoßen (Umsetzen und Stoßen) sind die Arme im tiefsten Punkt schon gestreckt über dem Kopf (synthetisch +1,0 bis +1,1). 0,5 Rumpflängen ≈ Kopfhöhe (wie `RACK_HIGH`). Fortlaufende Thruster erfüllen beides.',
}

/** Ausfallschritt: Schrittstellung. */
const STEP_STANCE: MotionRequirement = {
  id: 'stepStance',
  signal: 'ankleStride',
  take: 'max',
  op: 'atLeast',
  value: 0.6,
  basis: 'parameter',
  optional: true,
  advisory: true,
  views: ['side'],
  why: 'Nur Hinweis, entscheidet nicht: der Bestandsprüffall R11 (`tests/cameraCounter.spec.ts`, Ausfallschritt als seitliche Figur mit deckungsgleichen Beinen) schließt die Pflicht aus. Seitlich gesehen stehen die Füße im Ausfallschritt deutlich hintereinander (synthetisch 1,55–1,72 Rumpflängen Knöchelabstand); bei Kniebeuge und Strecksprung nebeneinander (0–0,09). Der Abstand bleibt gleich, wenn die Erkennung linkes und rechtes Bein vertauscht (der Grund, warum die Schrittstellung bis R12.2 nicht verlangt war). 0,6 lässt kurze Schritte zu. Nur seitlich bewertet (perspektivabhängig): von vorn verkürzt die Tiefe den Abstand. Ein Knöchel nicht erkannt: entscheidet nicht.',
}

/** Ausfallschritt: Knie dominiert — auch, wenn die Hüfte des gemessenen (hinteren) Beins gestreckt bleibt. */
const KNEE_DOMINANT_LUNGE: MotionRequirement = {
  ...KNEE_AND_HIP,
  signal: 'kneeDominance',
  orSignal: 'kneeHipRatio',
  why: 'Wie `kneeAndHip` (Kniebeugung mindestens 0,8 der Hüftbeugung), aber mit `kneeDominance`: misst der Zähler das hintere Bein, beugt dort das Knie tief (synthetisch bis 66°) bei fast gestreckter Hüfte (165–170°). `kneeHipRatio` fehlt dann (Hüftbeugung unter 15°), und der Zyklus war bis R12.19b «verdeckt» — jede zweite Wiederholung im wechselseitigen Ausfallschritt. Die Hüftbeugung zählt hier mindestens 15°.',
}

/** Schulterdrücken: die Schultern bleiben im Raum — die Hände bewegen sich, nicht der Körper an festen Händen. */
const SHOULDERS_STILL: MotionRequirement = {
  id: 'shouldersStill',
  signal: 'shoulderLevel',
  take: 'span',
  op: 'atMost',
  value: 0.5,
  basis: 'parameter',
  why: 'Beim Drücken bleiben die Schultern auf ihrer Höhe (synthetisch 0,04–0,27 Rumpflängen Schwankung, Prüfstand R12.3); beim Klimmzug steigt der ganze Körper an den festen Händen (0,75–1,07). 0,5 liegt dazwischen und lässt das kurze Eintauchen beim Push Press zu. Ein Vergleich der Handwege allein trennt nicht sicher: je nach Kamerahöhe steigen die Hände beim Drücken im Bild nur 0,36 Rumpflängen.',
}

/** Klimmzug: die Hände halten die Stange — sie bleiben im Raum, der Körper steigt. */
const HANDS_FIXED: MotionRequirement = {
  id: 'handsFixed',
  signal: 'wristLevel',
  take: 'span',
  op: 'atMost',
  value: 0.4,
  basis: 'parameter',
  why: 'Am Klimmzug bewegen sich die Hände im Bild kaum (synthetisch 0,04–0,17 Rumpflängen, Rauschen); beim Latzug kommt die Stange herunter (0,89–1,16). 0,4 wie beim Schulterdrücken.',
}

/** Dips: die Schultern sinken zu den Händen. */
const SHOULDERS_SINK: MotionRequirement = {
  id: 'shouldersSink',
  signal: 'wristHeight',
  take: 'rise',
  op: 'atLeast',
  value: 0.1,
  basis: 'parameter',
  optional: true,
  why: 'Nicht messbar (Handgelenke verdeckt) entscheidet nicht. Definition Dip: der Körper senkt sich zwischen den Holmen, die Schultern kommen den Händen näher — die Hand steigt gegenüber der Schulter (synthetisch 0,48–0,63 Rumpflängen). Bei einem flachen Dip mit 35° Ellbogenbeugung (Mindestumfang) dreht der Oberarm etwa 35°: rund 0,65 · (1 − cos 35°) ≈ 0,12. 0,1 liegt darunter und über dem Rauschen (etwa 0,03).',
}

/**
 * Latzug: Sitz und ruhige Hüfte — nur Hinweis (`advisory`). Der Bestandsprüffall
 * R11 (`tests/cameraCounter.spec.ts`, Latzug) verwendet die Klimmzugfigur (Körper
 * steigt, Hände fest); als Pflicht zählte er nicht mehr. Offene Entscheidung
 * (docs/r12/kennzahlen.md).
 */
const SEATED_HINT: MotionRequirement = {
  id: 'seated',
  signal: 'hipOverKnee',
  take: 'start',
  op: 'atMost',
  value: 0.5,
  basis: 'parameter',
  advisory: true,
  why: 'Im Sitz liegt die Hüfte etwa auf Kniehöhe, von vorn verkürzt der Oberschenkel zur Kamera (synthetisch 0,05–0,35 Rumpflängen); stehend oder hängend deutlich darüber (Schulterdrücken 0,73–1,07, Klimmzug 0,5–1,1). 0,5 dazwischen. Nur Hinweis.',
}
const HIP_STILL_HINT: MotionRequirement = {
  id: 'hipStill',
  signal: 'hipLevel',
  take: 'span',
  op: 'atMost',
  value: 0.35,
  basis: 'parameter',
  advisory: true,
  why: 'Im Sitz bleibt die Hüfte im Bild fast stehen (synthetisch 0,04–0,31 Rumpflängen Spanne); beim Klimmzug steigt der Körper (0,76–1,15). 0,35 über dem Latzug. Nur Hinweis.',
}

// --- Modelle ---------------------------------------------------------------------------

const SQUAT_LIMITS = [
  'Kniebeuge, Frontkniebeuge, Strecksprung ohne Absprung und Thruster ohne Drücken sind im Kniebeugemuster nicht unterscheidbar (gleicher Winkelverlauf der sichtbaren Seite). Der Thruster verlangt seit R12.19b die Hantel in der Ablage; Umsetzen und Stoßen scheidet über die ruhigen Arme aus.',
  'Kniebeugen mit stark vorgeneigtem Rumpf und Sumo-Kreuzheben überlappen beim Verhältnis Knie-/Hüftbeugung (0,7–0,85).',
  'Die Lage der Hände wird nicht verlangt (die synthetischen Bestandsabläufe zeigen hängende Arme); verlangt wird seit R12.19b nur, dass die Arme bis zum Umkehrpunkt ruhig bleiben und (außer bei der Frontkniebeuge, die Overhead Squat einschließt) die Hände am Start nicht über dem Kopf sind.',
]

/**
 * Ablage auf den Schultern (Umsetzen): Hand zwischen 0,4 Rumpflängen unter
 * und 0,5 über der Schulter. Erkennungsparameter: in der Ablage liegt die
 * Hand etwa auf Schulter- bis Schlüsselbeinhöhe; die Hände sind näher an der
 * Kamera als die Schultern und erscheinen von vorn je nach Kamerahöhe etwas
 * höher (synthetisch +0,3 bis +0,4). Über Kopf liegen sie über +0,9.
 */
const RACK_LOW = -0.4
const RACK_HIGH = 0.5
/**
 * Mindestdauer der Ablage beim Umsetzen und Stoßen (s). Erkennungsparameter
 * (Annahme, nicht vermessen): Nach dem Umsetzen steht man mit der Hantel auf
 * den Schultern auf, bevor gestoßen wird — das dauert länger als eine halbe
 * Sekunde. Beim Reißen durchquert die Hand die Ablagezone in einem Zug ohne
 * Halt. Bei 12 Bildern/s sind 0,5 s sechs Bilder.
 */
const CLEAN_RACK_HOLD_S = 0.5
/** Wie oben für die Kettlebell (Ablage vor dem Drücken, kürzer; Kettlebell-Reißen ohne Halt). */
const KB_RACK_HOLD_S = 0.3

export const MOTION_MODELS: Record<string, MotionModel> = {
  back_squat: { id: 'back_squat', laterality: 'bilateral', requires: [KNEE_AND_HIP, HIP_DESCENDS, HIP_FOLLOWS_KNEE, ARMS_STEADY_HANDS, HANDS_NOT_OVERHEAD], sequence: [], suitability: 'suitable', stage: 3, oblique: { assessable: false, why: 'Schräg zählt die eigene Übung, unterscheidet aber schlechter: im Prüfstand R12.3 (45° und 135°, fünf Körperbauten) zählte die Regel Kreuzheben 43 von 40 (seitlich 0), Hip Thrust 36 von 80 (seitlich 0) und Glute Bridge 35 von 80 (seitlich 7). Der Bildwinkel von Knie und Hüfte ist schräg verzerrt.' }, limits: SQUAT_LIMITS },
  front_squat: { id: 'front_squat', laterality: 'bilateral', requires: [KNEE_AND_HIP, HIP_DESCENDS, HIP_FOLLOWS_KNEE, ARMS_STEADY], sequence: [], suitability: 'suitable', stage: 3, oblique: { assessable: false, why: 'Wie Kniebeuge: schräg Kreuzheben, Hip Thrust und Glute Bridge mitgezählt (Prüfstand R12.3).' }, limits: SQUAT_LIMITS },
  thruster: {
    id: 'thruster',
    laterality: 'bilateral',
    requires: [KNEE_AND_HIP, HIP_DESCENDS, HIP_FOLLOWS_KNEE, RACK_START, RACK_TURN],
    sequence: [],
    suitability: 'limited',
    stage: 3,
    oblique: { assessable: false, why: 'Wie Kniebeuge: schräg Kreuzheben, Hip Thrust und Glute Bridge mitgezählt (Prüfstand R12.3).' },
    limits: [...SQUAT_LIMITS, 'Das Drücken über Kopf ist Merkmal (Messwert), keine Pflicht: der Bestandsprüffall verlangt, dass ein Thruster ohne Drücken zählt und das Merkmal «nein» zeigt.'],
  },
  squat_jump: {
    id: 'squat_jump',
    laterality: 'bilateral',
    requires: [KNEE_AND_HIP, HIP_DESCENDS, HIP_FOLLOWS_KNEE, ARMS_STEADY_HANDS, HANDS_NOT_OVERHEAD],
    sequence: [],
    suitability: 'limited',
    stage: 3,
    oblique: { assessable: false, why: 'Wie Kniebeuge: schräg Kreuzheben, Hip Thrust und Glute Bridge mitgezählt (Prüfstand R12.3).' },
    limits: [
      'Die Flugphase folgt nach der Zählung und ist Merkmal, keine Pflicht: eine Kniebeuge ohne Absprung zählt als Wiederholung mit «Füße vom Boden: nein» (Bestandsprüffall). Kniebeugen und Strecksprünge sind deshalb nicht unterscheidbar, solange nicht abgesprungen wird.',
      'Das Abfangen nach der Landung beugt das Knie wie das Ausholen. Bis R12.2 zählte es als zweite Wiederholung je Sprung; jetzt zählt ein Zyklus nach einer Flugphase nur, wenn wieder eine folgt (`landing`).',
      ...SQUAT_LIMITS.slice(0, 1),
    ],
    landing: {
      feature: 'flight',
      why: 'Je Sprung zwei Kniebeugungen (Ausholen, Abfangen): mit Pause dazwischen zwei Zyklen, fortlaufend einer. Gezählt wird der Zyklus, auf den eine Flugphase folgt.',
    },
  },
  lunge: {
    id: 'lunge',
    laterality: 'bilateral',
    requires: [
      KNEE_DOMINANT_LUNGE,
      HIP_DESCENDS,
      HIP_FOLLOWS_KNEE,
      ARMS_STEADY_HANDS,
      HANDS_NOT_OVERHEAD,
      STEP_STANCE,
      {
        id: 'feetStayDown',
        signal: 'lowFootLevel',
        take: 'drop',
        op: 'atMost',
        value: 0.35,
        basis: 'parameter',
        why: 'Beim Ausfallschritt bleiben beide Füße auf Bodenhöhe; beim Herabsteigen vom Kasten (Step-up) sinkt der tiefere Fuß um die Kastenhöhe (bei 30–50 cm Kasten etwa 0,6–1 Rumpflänge). 0,35 lässt Rauschen des Knöchelpunkts und eine leicht verdrehte Kamera zu.',
      },
    ],
    sequence: [],
    suitability: 'limited',
    stage: 3,
    oblique: { assessable: false, why: 'Schräg zählte die Regel im Prüfstand R12.3 nur 4 von 40 Ausfallschritten (45°), dazu wie die Kniebeuge fremde Übungen.' },
    limits: ['Ausfallschritt, Kniebeuge und Strecksprung sind nicht unterscheidbar: die Schrittstellung wird seit R12.19b seitlich gemessen und gemeldet, aber nicht verlangt, weil der Bestandsprüffall den Ausfallschritt mit deckungsgleichen Beinen zeigt (Vorschlag in docs/r12/bewegungsmodelle.md §6.2).', 'Gezählt wird die sichtbare Seite; beim Seitenwechsel im Satz ändert sich die gemessene Seite.'],
  },
  deadlift: {
    id: 'deadlift',
    laterality: 'bilateral',
    requires: [
      {
        id: 'hipDominant',
        signal: 'kneeHipRatio',
        take: 'start',
        op: 'atMost',
        value: 0.85,
        basis: 'parameter',
        why: 'Kreuzheben vom Boden: in der Ausgangsstellung beugt die Hüfte deutlich stärker als das Knie (synthetisch 0,58); bei der Kniebeuge liegt das Verhältnis um 1. 0,85 lässt Sumo-Varianten mit mehr Kniebeugung zu.',
      },
      {
        id: 'handsBelowKnee',
        signal: 'wristOverKnee',
        take: 'start',
        op: 'atMost',
        value: 0.1,
        basis: 'definition',
        why: 'Definition «Hantel am Boden»: in der Ausgangsstellung liegen die Hände auf oder unter Kniehöhe (synthetisch −0,19); 0,1 Rumpflängen Toleranz für die Lage des Handpunkts zur Stange.',
      },
    ],
    sequence: [],
    suitability: 'suitable',
    stage: 3,
    oblique: { assessable: false, why: 'Schräg (45°) im Prüfstand R12.3 32 von 40 Wiederholungen (8 als «Beugung aus der Hüfte» verworfen), dazu Step-up 19 von 40 (seitlich 1).' },
    limits: ['Rumänisches Kreuzheben bis unter das Knie erfüllt beide Merkmale und zählt als Kreuzheben (Ablegen der Hantel wird nicht erkannt).', 'Seitlich verdeckt die Hantelscheibe Hand und Knie der nahen Seite; gemessen wird dann die ferne Seite.'],
  },
  hip_hinge: {
    id: 'hip_hinge',
    laterality: 'bilateral',
    requires: [
      {
        id: 'hipDominant',
        signal: 'kneeHipRatio',
        take: 'turn',
        op: 'atMost',
        value: 0.5,
        basis: 'parameter',
        why: 'Rumänisches Kreuzheben und Good Morning beugen fast nur die Hüfte, die Knie bleiben leicht gebeugt (synthetisch 0,16). 0,5 trennt sie von Kniebeuge (um 1) und klassischem Kreuzheben (synthetisch 0,58).',
      },
    ],
    sequence: [],
    suitability: 'limited',
    stage: 3,
    oblique: { assessable: true, why: 'Im Prüfstand R12.3 schräg (45° und 135°) 80 von 80 gezählt; fremde Übungen wie seitlich (Kettlebell Swing und Clean & Press sind bekannte Grenzen).' },
    limits: [
      'Kettlebell-Schwung erfüllt das Merkmal und zählt hier mit (die Armhaltung wird nicht verlangt, weil Good Morning die Hände an den Schultern hat).',
      'Kettlebell Clean & Press seitlich mit verdeckter Arbeitshand zählt mit: sichtbar ist nur die freie Hand, die am Körper bleibt (Abstimmungsdaten R12.19b: 31 von 16 Wiederholungen seitlich, von vorn und schräg 0). Die Arbeitshand zur Kamera trennt die Übungen («Hände am Körper»).',
      'Start in der Beugung (Hantel vom Boden) ist kein Hüftscharnier dieser Regel: Rumänisches Kreuzheben und Good Morning beginnen im Stand (erste Phase exzentrisch); vom Boden zählt die Regel Kreuzheben.',
    ],
  },
  kettlebell_swing: {
    id: 'kettlebell_swing',
    laterality: 'bilateral',
    requires: [
      {
        id: 'hipDominant',
        signal: 'kneeHipRatio',
        take: 'turn',
        op: 'atMost',
        value: 0.6,
        basis: 'parameter',
        why: 'Der Schwung ist eine Hüftbewegung: im Umkehrpunkt überwiegt die Hüftbeugung (synthetisch 0,35); eine Kniebeuge mit Glocke (um 1) nicht.',
      },
      {
        id: 'handsForward',
        signal: 'wristHeight',
        take: 'afterMax',
        op: 'atLeast',
        value: -0.65,
        basis: 'parameter',
        why: 'Nach dem Strecken der Hüfte schwebt die Glocke nach vorn etwa bis Brusthöhe (synthetisch 0,44 Rumpflängen unter der Schulter); beim Rumänischen Kreuzheben hängen die Hände an der Hüfte (um 1 Rumpflänge darunter). −0,65 liegt dazwischen. Seit R12.2b NACH der Zählung gemessen (bis 1 s, `AFTER_WINDOW_S`): bis dahin in der Ausgangsstellung, dann fehlte jede Wiederholung, die aus dem Hang beginnt — die erste jedes Satzes und jeder Dead-Stop-Swing (Befund R12.3, validierung.md §8.2 Nr. 1).',
      },
    ],
    sequence: [],
    suitability: 'suitable',
    stage: 3,
    oblique: { assessable: true, why: 'Im Prüfstand R12.3 schräg 77 von 80 gezählt, keine fremde Übung.' },
    limits: ['Good Morning (Hände an den Schultern) erfüllt beide Merkmale.'],
  },
  hip_thrust: {
    id: 'hip_thrust',
    laterality: 'bilateral',
    requires: [
      KNEES_BENT(130, 'Füße aufgestellt: Knie gebeugt (synthetisch 90°). Hüftstrecken im Stand oder mit gestreckten Beinen nicht. 130° lässt weiter vorn stehende Füße zu.'),
      {
        id: 'shouldersElevated',
        signal: 'shoulderOverAnkle',
        take: 'start',
        op: 'atLeast',
        value: 0.3,
        basis: 'parameter',
        why: 'Beim Hip Thrust liegen die Schultern auf einer Bank, in der Ausgangsstellung deutlich über den Knöcheln (synthetisch 0,47 Rumpflängen); bei der Glute Bridge liegen sie am Boden, etwa auf Knöchelhöhe. 0,3 trennt beide.',
      },
    ],
    sequence: [],
    suitability: 'suitable',
    stage: 3,
    oblique: { assessable: false, why: 'Schräg zählte die Regel im Prüfstand R12.3 die Glute Bridge 40 von 40 (seitlich 0): der Abstand der Schultern über den Knöcheln ist schräg nicht trennscharf.' },
    limits: ['Die Bankhöhe muss im Bild deutlich über den Füßen liegen; eine Kamera auf Bankhöhe verkleinert den Abstand.'],
  },
  push_up: {
    id: 'push_up',
    laterality: 'bilateral',
    requires: [
      TRUNK_INCLINED,
      ARM_AWAY,
      {
        id: 'legsStraight',
        signal: 'knee',
        take: 'min',
        op: 'atLeast',
        value: 140,
        basis: 'parameter',
        why: 'Stütz auf Händen und Füßen: Beine gestreckt (synthetisch 178°). Bankdrücken mit aufgestellten Füßen (90°) und Dips mit angezogenen Beinen (120°) nicht. 140° lässt leicht gebeugte Knie zu.',
      },
    ],
    sequence: [],
    suitability: 'suitable',
    stage: 3,
    oblique: { assessable: false, why: 'Schräg von hinten (135°) zählte die Regel im Prüfstand R12.3 keinen Liegestütz (0 von 40).' },
    limits: ['Liegestütz auf den Knien wird nicht gezählt (Beine gebeugt).', 'Lage der Hände unter den Schultern wird nicht verlangt (der synthetische Bestandsablauf zeigt sie darüber).'],
  },
  dip: {
    id: 'dip',
    laterality: 'bilateral',
    requires: [
      TRUNK_UPRIGHT(45, 'Im Stütz am Barren hängt der Körper aufrecht bis leicht vorgeneigt (synthetisch 52°); Liegestütz und Bankdrücken (unter 35°) nicht.'),
      {
        id: 'upperArmBack',
        signal: 'shoulder',
        take: 'turn',
        op: 'atLeast',
        value: 35,
        basis: 'parameter',
        why: 'Im Umkehrpunkt steht der Oberarm nach hinten vom Rumpf ab (synthetisch 50°); beim Curl bleibt er am Rumpf (synthetisch 15°).',
      },
      HANDS_BELOW_HEAD,
      UPPER_ARM_IN_PLANE_DIP,
      SHOULDERS_SINK,
      {
        id: 'armAtSide',
        signal: 'shoulder',
        take: 'start',
        op: 'atMost',
        value: 40,
        basis: 'parameter',
        why: 'Oben im Stütz liegt der Oberarm am Rumpf (synthetisch um 10°). Beim Kabelrudern ist er in der Ausgangsstellung nach vorn gestreckt (über 60°) — R12.2b: das zählte die Dip-Regel im Prüfstand R12.3 seitlich bei jeder Wiederholung. 40° wie beim Curl.',
      },
    ],
    sequence: [],
    suitability: 'suitable',
    stage: 3,
    oblique: { assessable: false, why: 'Schräg von hinten (135°) im Prüfstand R12.3 2 von 40 Dips; schräg (45°) zählte sie vorgebeugtes Rudern 40 von 40 und Medizinball-Brustwürfe.' },
    limits: ['Bankdips (Hände hinter dem Körper auf einer Bank) erfüllen die Merkmale je nach Rumpfneigung.'],
  },
  pull_up: {
    id: 'pull_up',
    laterality: 'bilateral',
    requires: [
      {
        id: 'handsOverhead',
        signal: 'wristOverNose',
        take: 'start',
        op: 'atLeast',
        value: 0.2,
        basis: 'definition',
        why: 'Definition «Hang»: die Hände greifen die Stange über dem Kopf (Handmitte über der Nase; 0,2 Rumpflängen, synthetisch 0,76).',
      },
      {
        id: 'bodyRises',
        signal: 'hipLevel',
        take: 'rise',
        op: 'atLeast',
        value: 0.25,
        basis: 'parameter',
        why: 'Beim Klimmzug hebt sich der Körper zur Stange (synthetisch 0,44 Rumpflängen beim halben, 0,77 beim ganzen Weg); beim Latzug sitzt der Körper fest und die Stange kommt herunter. 0,25 trennt beide und lässt Teilwiederholungen zu.',
      },
      HANDS_FIXED,
    ],
    sequence: [],
    suitability: 'suitable',
    stage: 3,
    oblique: { assessable: true, why: 'Hände und Körper bewegen sich senkrecht, das ist von vorn wie schräg gleich: im Prüfstand R12.3 schräg 76 von 80 gezählt, fremde Übungen seltener als frontal.' },
    limits: ['Von hinten gefilmt gilt dieselbe Ansicht wie von vorn.'],
  },
  lat_pulldown: {
    id: 'lat_pulldown',
    laterality: 'bilateral',
    requires: [
      {
        id: 'handsOverhead',
        signal: 'wristOverNose',
        take: 'preTurnMax',
        op: 'atLeast',
        value: 0.2,
        basis: 'definition',
        why: 'Definition: die Hände greifen die Stange über dem Kopf (Handmitte über der Nase; synthetisch 0,76), vor dem Zug. R12.2b: größter Wert bis zum Umkehrpunkt statt Ausgangsstellung — im Prüfstand R12.3 begann der Zyklus schon mit den gestreckt hängenden Armen vor dem Griff zur Stange (der Ellbogen ist dort gestreckter als an der Stange), und der erste Zug wurde an «Hände unten» gemessen.',
      },
      {
        id: 'handsOverhead',
        signal: 'wristOverNose',
        take: 'end',
        op: 'atLeast',
        value: 0.2,
        basis: 'definition',
        why: 'Wie oben, bei der Zählung (Rückweg der Stange nach oben, synthetisch 0,71). R12.2b (Befund R12.3): am Satzende zählte das Absenken der Arme nach dem Loslassen der Stange als weitere Wiederholung — dabei kommen die Hände nicht wieder über den Kopf.',
      },
      TRUNK_UPRIGHT(55, 'Latzug im Sitz: Rumpf aufrecht bis leicht zurückgelehnt (synthetisch 80–90°). Bankdrücken im Liegen (Rumpf waagerecht) nicht — R12.2b, Befund R12.3 §8.2 Nr. 4: es zählte bis dahin zu 100 %.'),
      SEATED_HINT,
      HIP_STILL_HINT,
    ],
    sequence: [],
    suitability: 'limited',
    stage: 3,
    oblique: { assessable: true, why: 'Wie Klimmzug: senkrechter Weg, im Prüfstand R12.3 schräg 78 von 80 gezählt, fremde Übungen wie frontal.' },
    limits: ['Ein Klimmzug, Schulterdrücken und der Thruster zählen hier mit: Sitz und ruhige Hüfte werden seit R12.19b gemessen und als Hinweis gemeldet («Sitzposition nicht erkannt», «Hüfte bewegt sich mit»), aber nicht verlangt, weil der synthetische Bestandsablauf den Körper hebt (Vorschlag in docs/r12/bewegungsmodelle.md §6.2).'],
  },
  bent_over_row: {
    id: 'bent_over_row',
    laterality: 'bilateral',
    requires: [TRUNK_INCLINED, ARM_AWAY],
    sequence: [],
    suitability: 'suitable',
    stage: 3,
    oblique: { assessable: false, why: 'Schräg (45°) zählte die Regel im Prüfstand R12.3 kein vorgebeugtes Rudern (0 von 40, Rumpf im Bild steiler).' },
    limits: ['Ein Curl mit vorgeneigtem Oberkörper erfüllt die Merkmale.'],
  },
  seated_cable_row: {
    id: 'seated_cable_row',
    laterality: 'bilateral',
    requires: [
      ARM_AWAY,
      {
        id: 'handPathLevel',
        signal: 'wristHeight',
        take: 'span',
        op: 'atMost',
        value: 0.45,
        basis: 'parameter',
        why: 'Beim Rudern zieht die Hand etwa waagerecht zum Rumpf (synthetisch Höhenunterschied unter 0,3 Rumpflängen); beim Curl steigt sie von der Hüfte zur Schulter (synthetisch 0,83). 0,45 lässt eine leicht ansteigende Zugrichtung zu.',
      },
      TRUNK_UPRIGHT(50, 'Sitzend, Oberkörper aufrecht bis leicht zurückgelehnt (synthetisch um 75°); vorgebeugtes Rudern (unter 55°) gehört zur eigenen Regel.'),
      UPPER_ARM_IN_PLANE_ROW,
      {
        id: 'seated',
        signal: 'hip',
        take: 'max',
        op: 'atMost',
        value: 140,
        basis: 'parameter',
        why: 'Sitz mit Beinen nach vorn: Hüfte gebeugt (synthetisch um 95°); im Stand ist die Hüfte gestreckt (um 178°). 140° lässt Zurücklehnen am Ende des Zugs zu.',
      },
    ],
    sequence: [],
    suitability: 'suitable',
    stage: 3,
    oblique: { assessable: false, why: 'Schräg (45°) im Prüfstand R12.3 18 von 40 Wiederholungen; Butterfly 80 von 40 mitgezählt.' },
    limits: ['Nur seitlich: von vorn zeigen die Arme zur Kamera und der Ellbogenwinkel ist verkürzt.'],
  },
  shoulder_press: {
    id: 'shoulder_press',
    laterality: 'bilateral',
    requires: [
      TRUNK_UPRIGHT(55, 'Drücken im Stand oder Sitz: Rumpf aufrecht (synthetisch 79°). Bankdrücken im Liegen nicht.'),
      {
        id: 'handsAtShoulder',
        signal: 'wristHeight',
        take: 'start',
        op: 'atLeast',
        value: -0.4,
        basis: 'parameter',
        why: 'Ausgangsstellung: Hantel auf Schulterhöhe (synthetisch 0,43 Rumpflängen darüber). Hängende Arme (um −1) nicht. −0,4 lässt eine tiefere Ablage auf der Brust zu.',
      },
      HANDS_OVERHEAD_TURN(0.2),
      SHOULDERS_STILL,
    ],
    sequence: [],
    suitability: 'suitable',
    stage: 3,
    oblique: { assessable: false, why: 'Schräg (45°) zählte die Regel im Prüfstand R12.3 5 von 40 Wiederholungen (frontal 32).' },
    limits: ['Schulterdrücken, Push Press und Split Jerk sind nicht unterscheidbar (Beinarbeit wird nicht ausgewertet).', 'Latzug hat im Bild denselben Armweg (Hände zwischen Schulter und über dem Kopf, Schultern auf Höhe) und zählt mit; der Sitz trennt nicht, weil Schulterdrücken auch sitzend ausgeführt wird.'],
  },
  bench_press: {
    id: 'bench_press',
    laterality: 'bilateral',
    requires: [
      {
        id: 'lying',
        signal: 'trunk',
        take: 'max',
        op: 'atMost',
        value: 35,
        basis: 'parameter',
        why: 'Auf der Bank liegend: Rumpf waagerecht oder Kopf tiefer (synthetisch −68°). Drücken im Stand oder Sitz (über 55°) nicht. 35° lässt eine leicht erhöhte Schulter zu; eine Schrägbank darüber wird nicht gezählt.',
      },
      {
        id: 'handsAboveShoulders',
        signal: 'wristHeight',
        take: 'min',
        op: 'atLeast',
        value: -0.15,
        basis: 'definition',
        why: 'Definition «Drücken nach oben im Liegen»: die Hände bleiben über der Schulter (synthetisch ab 0,06); beim Liegestütz stützen sie unter ihr. −0,15 Rumpflängen Toleranz für den Handpunkt an der Brust.',
      },
      ARM_AWAY,
      KNEES_BENT(140, 'Füße am Boden: Knie gebeugt (synthetisch 90°); Liegestütz mit gestreckten Beinen (178°) nicht.'),
    ],
    sequence: [],
    suitability: 'suitable',
    stage: 3,
    oblique: { assessable: true, why: 'Im Prüfstand R12.3 schräg 80 von 80 gezählt, keine fremde Übung.' },
    limits: ['Schrägbankdrücken über 35° Rumpfneigung wird nicht gezählt.'],
  },
  biceps_curl: {
    id: 'biceps_curl',
    laterality: 'bilateral',
    requires: [
      {
        id: 'armAtSide',
        signal: 'shoulder',
        take: 'max',
        op: 'atMost',
        value: 40,
        basis: 'parameter',
        why: 'Beim Curl bleibt der Oberarm am Rumpf (synthetisch bis 15°); beim Rudern, Drücken und Fliegen steht er ab (über 45°). 40° lässt ein leichtes Vorschwingen des Ellbogens zu.',
      },
      {
        id: 'handRises',
        signal: 'wristHeight',
        take: 'span',
        op: 'atLeast',
        value: 0.5,
        basis: 'parameter',
        why: 'Die Hand steigt von der Hüfte zur Schulter (synthetisch 0,83 Rumpflängen); beim waagerechten Rudern kaum (unter 0,3).',
      },
      TRUNK_UPRIGHT(55, 'Curl im Stand oder Sitz: Rumpf aufrecht (synthetisch 70°); vorgebeugtes Rudern (unter 35°) nicht.'),
    ],
    sequence: [],
    suitability: 'suitable',
    stage: 3,
    oblique: { assessable: false, why: 'Zählt schräg die eigene Übung, aber im Prüfstand R12.3 von hinten schräg auch Dips 38 von 40 (seitlich 0).' },
    limits: ['Hammercurls und Kurzhantelcurls sind gleich (Handdrehung ist nicht sichtbar).'],
  },
  sit_up: { id: 'sit_up', laterality: 'bilateral', requires: [LYING_START, KNEES_BENT(130, 'Füße aufgestellt: Knie gebeugt (synthetisch 80°).')], sequence: [], suitability: 'suitable', stage: 3, oblique: { assessable: false, why: 'Schräg von hinten zählte die Regel im Prüfstand R12.3 Crunches 40 von 40 (seitlich 1): der Umfang des Aufrichtens ist schräg verkürzt.' }, limits: ['Sit-up und Crunch unterscheiden sich nur im Umfang des Aufrichtens.'] },
  crunch: { id: 'crunch', laterality: 'bilateral', requires: [LYING_START, KNEES_BENT(130, 'Füße aufgestellt: Knie gebeugt (synthetisch 101°).')], sequence: [], suitability: 'suitable', stage: 3, oblique: { assessable: true, why: 'Im Prüfstand R12.3 schräg 80 von 80 gezählt; fremde Übungen wie seitlich (Sit-up ist bekannte Grenze).' }, limits: ['Ein Sit-up enthält den Weg eines Crunchs und zählt hier mit.'] },
  jumping_jack: {
    id: 'jumping_jack',
    laterality: 'bilateral',
    requires: [
      HANDS_OVERHEAD_TURN(0.2),
      {
        id: 'handsLow',
        signal: 'wristHeight',
        take: 'start',
        op: 'atMost',
        value: -0.4,
        basis: 'parameter',
        why: 'Ausgangsstellung: Arme hängen seitlich (synthetisch 0,95 Rumpflängen unter der Schulter). Drücken aus der Schulterablage (darüber) nicht.',
      },
      {
        id: 'armsStraight',
        signal: 'elbow',
        take: 'min',
        op: 'atLeast',
        value: 130,
        basis: 'parameter',
        why: 'Arme bleiben gestreckt (synthetisch 175°); Schulterdrücken beugt den Ellbogen (synthetisch 75°). 130° lässt leicht gebeugte Arme zu.',
      },
      TRUNK_UPRIGHT(55, 'Im Stand: Rumpf aufrecht (synthetisch 79°).'),
    ],
    sequence: [],
    suitability: 'limited',
    stage: 3,
    oblique: { assessable: true, why: 'Hände über dem Kopf und Arme gestreckt sind schräg so sichtbar wie von vorn: im Prüfstand R12.3 schräg 80 von 80, keine fremde Übung.' },
    limits: ['Seitheben der gestreckten Arme bis über den Kopf ohne Sprung zählt mit: gespreizte Beine werden nicht verlangt (der synthetische Bestandsablauf bewegt nur die Arme).', 'Seitheben nur bis Schulterhöhe zählt nicht (Hände nicht über dem Kopf).'],
  },
  butterfly: {
    id: 'butterfly',
    laterality: 'bilateral',
    requires: [
      {
        id: 'handsAtChest',
        signal: 'wristHeight',
        take: 'min',
        op: 'atLeast',
        value: -0.6,
        basis: 'parameter',
        why: 'Die Hände bewegen sich etwa auf Brust- bis Schulterhöhe zusammen (synthetisch −0,2 bis 0); Seitheben aus hängenden Armen beginnt um −1. −0,6 lässt eine tiefere Zugrichtung am Kabel zu.',
      },
      {
        id: 'handsAtChest',
        signal: 'wristHeight',
        take: 'max',
        op: 'atMost',
        value: 0.5,
        basis: 'parameter',
        why: 'Die Hände bleiben unter Kopfhöhe; beim Hampelmann gehen sie über den Kopf (synthetisch 0,97).',
      },
    ],
    sequence: [],
    suitability: 'limited',
    stage: 3,
    oblique: { assessable: true, why: 'Der Handabstand wird gegen die Schulterbreite gemessen; beide verkürzen sich schräg gleich. Im Prüfstand R12.3 schräg 80 von 80, keine fremde Übung.' },
    limits: [
      'Nur von vorn: gezählt wird der Abstand der Hände quer im Bild; seitlich ist er nicht sichtbar.',
      'Kein Merkmal «Arme fast gestreckt»: zeigt der Oberarm zur Kamera, ist der Ellbogenwinkel im Bild verkürzt und nicht messbar.',
      'Reverse Butterfly (Hände auseinander statt zusammen) ist von vorn derselbe Weg rückwärts und zählt mit.',
      'Polster der Butterfly-Maschine können Hände und Ellbogen verdecken (dann nicht bewertbar).',
    ],
  },
  clean_and_jerk: {
    id: 'clean_and_jerk',
    laterality: 'bilateral',
    requires: [
      {
        id: 'handsBelowKnee',
        signal: 'wristOverKnee',
        take: 'start',
        op: 'atMost',
        value: 0.1,
        basis: 'definition',
        why: 'Definition «Zug vom Boden»: in der Ausgangsstellung liegen die Hände auf oder unter Kniehöhe; 0,1 Rumpflängen Toleranz.',
      },
      HANDS_OVERHEAD_TURN(0.3),
      {
        id: 'armsLocked',
        signal: 'elbow',
        take: 'turn',
        op: 'atLeast',
        value: 140,
        basis: 'parameter',
        why: 'Oben sind die Arme gestreckt (synthetisch 175°). 140° lässt die Unschärfe des Ellbogenpunkts von vorn zu.',
      },
    ],
    sequence: [
      { id: 'pull', when: [{ signal: 'wristOverKnee', op: 'atMost', value: 0.1 }], holdS: 0, why: 'Zug: Hände auf oder unter Kniehöhe (Hantel am Boden oder im Hang). Die Hüftbeugung ist von vorn nicht sichtbar (der Rumpf neigt sich zur Kamera) und wird deshalb nicht verlangt.' },
      {
        id: 'rack',
        when: [{ signal: 'wristHeight', op: 'atLeast', value: RACK_LOW }, { signal: 'wristHeight', op: 'atMost', value: RACK_HIGH }],
        holdS: CLEAN_RACK_HOLD_S,
        why: 'Umsetzen: Hände in der Ablage auf den Schultern, mindestens 0,5 s ohne Unterbrechung (Aufstehen mit der Hantel auf den Schultern). Beim Reißen durchquert die Hantel diese Zone in einem Zug. Erkennungsparameter, nicht vermessen.',
      },
      { id: 'overhead', when: [{ signal: 'wristOverNose', op: 'atLeast', value: 0.3 }], holdS: 0, why: 'Stoß: Hände über dem Kopf.' },
    ],
    suitability: 'limited',
    stage: 3,
    oblique: { assessable: false, why: 'Schräg von hinten (135°) im Prüfstand R12.3 15 von 40 (Hände in der Ausgangsstellung nicht unter Kniehöhe erkannt).' },
    limits: [
      'Zählt nur den vollständigen Ablauf Zug → Umsetzen → Stoß; Fehlversuche und Teilbewegungen zählen nicht.',
      'Reißen (ohne Halt auf den Schultern) zählt nicht.',
      'Von vorn verdecken Scheiben die Hände selten; seitlich verdeckt die nahe Scheibe Hand und Knie.',
      'Schnelle Phasen: bei unter 15 Bildern/s ist das Umsetzen oft nicht bewertbar.',
    ],
  },
  kettlebell_clean_press: {
    id: 'kettlebell_clean_press',
    laterality: 'unilateral',
    requires: [
      {
        id: 'handsOverhead',
        signal: 'wristHeightMax',
        take: 'turn',
        op: 'atLeast',
        value: 0.6,
        basis: 'definition',
        why: 'Definition «Hand über dem Kopf» für eine Hand: höher über der Schulter als der Kopf (Scheitel etwa eine halbe Rumpflänge über der Schulterlinie; synthetisch 1,0).',
      },
      {
        id: 'armsLocked',
        signal: 'elbow',
        take: 'turn',
        op: 'atLeast',
        value: 140,
        basis: 'parameter',
        why: 'Oben ist der Arm gestreckt (synthetisch 175°).',
      },
      {
        id: 'otherHandLow',
        signal: 'wristHeightMin',
        take: 'turn',
        op: 'atMost',
        value: 0.3,
        basis: 'definition',
        why: 'Definition «einarmig»: wenn die Arbeitshand oben ist, bleibt die andere unter Kopfhöhe (Scheitel etwa 0,5 Rumpflängen über der Schulterlinie) — hängend, an der Hüfte oder zur Seite gestreckt (um 0). Beim Umsetzen und Stoßen sind beide Hände oben (synthetisch 1,0–1,25). R12.2b, Befund R12.3 §8.2 Nr. 5: das zählte bis dahin zu 100 %. Ist die andere Hand nicht erkannt, ist der Zyklus nicht bewertbar.',
      },
    ],
    sequence: [
      { id: 'low', when: [{ signal: 'wristHeightMax', op: 'atMost', value: -0.6 }], holdS: 0, why: 'Glocke unten: Hand unter Brusthöhe (Schwung zwischen den Beinen oder hängend).' },
      {
        id: 'rack',
        when: [{ signal: 'wristHeightMax', op: 'atLeast', value: RACK_LOW }, { signal: 'wristHeightMax', op: 'atMost', value: RACK_HIGH }],
        holdS: KB_RACK_HOLD_S,
        why: 'Umsetzen: Glocke in der Ablage an der Schulter, mindestens 0,3 s (Ablage vor dem Drücken). Beim Kettlebell-Reißen passiert die Hand die Zone ohne Halt. Erkennungsparameter, nicht vermessen.',
      },
      { id: 'overhead', when: [{ signal: 'wristHeightMax', op: 'atLeast', value: 0.6 }], holdS: 0, why: 'Drücken: Hand über dem Kopf.' },
    ],
    suitability: 'limited',
    stage: 3,
    oblique: { assessable: true, why: 'Im Prüfstand R12.3 schräg 77 von 80 gezählt, keine fremde Übung.' },
    limits: [
      'Je Wiederholung ein vollständiger Ablauf unten → Schulter → über Kopf → zurück nach unten; mehrfaches Drücken aus der Ablage zählt als eine Wiederholung.',
      'Gemessen wird die höhere Hand; die andere muss dabei unten bleiben. Clean & Press mit zwei Glocken zählt deshalb nicht (wie Umsetzen und Stoßen).',
      'Kettlebell-Reißen ohne Halt auf der Schulter zählt nicht.',
    ],
  },
}

/** Das Modell einer Zählregel; null = Regel ohne Modell (Muster der Übungsdatenbank, nur Winkel). */
export const motionModelFor = (ruleId: string): MotionModel | null => MOTION_MODELS[ruleId] ?? null
