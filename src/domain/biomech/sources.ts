/**
 * Quellen der biomechanischen Merkmale (R12.6) und der Kalibrierung (R12.7).
 *
 * Jede Quelle ist in PubMed nachgeschlagen (PMID → DOI, 20.12.2026). `supports`
 * sagt knapp, WOFÜR die Quelle steht — als fachliche Grundlage dafür, dass ein
 * Merkmal beobachtenswert ist, oder als Beleg zur Messgenauigkeit. Keine Quelle
 * liefert hier einen Idealwinkel oder Grenzwert; KYDON leitet daraus keine
 * Bewertung ab (die gehört zu R12.8 und braucht eine geprüfte Regel).
 *
 * Rein: Daten, keine Abhängigkeit.
 */

export interface BiomechSource {
  id: string
  citation: string
  doi: string
  pmid: string
  /** Wofür die Quelle hier steht (kein Zitat). */
  supports: string
  /** Art: fachliche Grundlage oder Messgenauigkeit der Kamera. */
  kind: 'fachlich' | 'messung'
  /** Nachgeschlagen in PubMed (Datum). */
  checked: string
}

const CHECKED = 'PubMed 20.12.2026'

const src = (s: Omit<BiomechSource, 'checked'>): BiomechSource => ({ ...s, checked: CHECKED })

export const BIOMECH_SOURCES = {
  schoenfeld2010: src({
    id: 'schoenfeld2010',
    citation: 'Schoenfeld BJ. Squatting kinematics and kinetics and their application to exercise performance. J Strength Cond Res 2010;24(12):3497–3506.',
    doi: '10.1519/JSC.0b013e3181bac2d7',
    pmid: '20182386',
    supports: 'Übersicht zur Kniebeuge: Bewegung von Sprung-, Knie- und Hüftgelenk sowie Rumpf; Tiefe und Rumpfneigung als beschreibende Größen.',
    kind: 'fachlich',
  }),
  escamilla2001: src({
    id: 'escamilla2001',
    citation: 'Escamilla RF. Knee biomechanics of the dynamic squat exercise. Med Sci Sports Exerc 2001;33(1):127–141.',
    doi: '10.1097/00005768-200101000-00020',
    pmid: '11194098',
    supports: 'Kniebeugung im Verlauf der Kniebeuge; Kniewinkel als zentrale Größe der Kniebeuge.',
    kind: 'fachlich',
  }),
  yavuz2015: src({
    id: 'yavuz2015',
    citation: 'Yavuz HU, Erdağ D, Amca AM, Aritan S. Kinematic and EMG activities during front and back squat variations in maximum loads. J Sports Sci 2015;33(10):1058–1066.',
    doi: '10.1080/02640414.2014.984240',
    pmid: '25630691',
    supports: '2D-Kinematik: Rückenkniebeuge mit größerer Rumpfneigung als Frontkniebeuge, Knie ohne Unterschied.',
    kind: 'fachlich',
  }),
  gullett2009: src({
    id: 'gullett2009',
    citation: 'Gullett JC, Tillman MD, Gutierrez GM, Chow JW. A biomechanical comparison of back and front squats in healthy trained individuals. J Strength Cond Res 2009;23(1):284–292.',
    doi: '10.1519/JSC.0b013e31818546bb',
    pmid: '19002072',
    supports: 'Vergleich Rücken- und Frontkniebeuge (Gelenkbelastung); Varianten unterscheiden sich in der Mechanik.',
    kind: 'fachlich',
  }),
  macrum2012: src({
    id: 'macrum2012',
    citation: 'Macrum E, Bell DR, Boling M, Lewek M, Padua D. Effect of limiting ankle-dorsiflexion range of motion on lower extremity kinematics and muscle-activation patterns during a squat. J Sport Rehabil 2012;21(2):144–150.',
    doi: '10.1123/jsr.21.2.144',
    pmid: '22100617',
    supports: 'Eingeschränkte Dorsalflexion (Keil unter dem Vorfuß) verringerte die Kniebeugung und vergrößerte die mediale Kniebewegung in der Kniebeuge — Sprunggelenk, Fußstellung und frontale Kniebewegung gehören zur Beobachtung.',
    kind: 'fachlich',
  }),
  hooper2014: src({
    id: 'hooper2014',
    citation: 'Hooper DR, Szivak TK, Comstock BA, et al. Effects of fatigue from resistance training on barbell back squat biomechanics. J Strength Cond Res 2014;28(4):1127–1134.',
    doi: '10.1097/JSC.0000000000000237',
    pmid: '24662156',
    supports: 'Ermüdung verändert Knie- und Hüftwinkel sowie Rumpfneigung in der Rückenkniebeuge (2D-Analyse) — Veränderung im Satz ist beobachtenswert.',
    kind: 'fachlich',
  }),
  sanchezMedina2011: src({
    id: 'sanchezMedina2011',
    citation: 'Sánchez-Medina L, González-Badillo JJ. Velocity loss as an indicator of neuromuscular fatigue during resistance training. Med Sci Sports Exerc 2011;43(9):1725–1734.',
    doi: '10.1249/MSS.0b013e318213f880',
    pmid: '21311352',
    supports: 'Geschwindigkeitsverlust (längere konzentrische Dauer) im Satz als Ermüdungszeichen.',
    kind: 'fachlich',
  }),
  satoHeise2012: src({
    id: 'satoHeise2012',
    citation: 'Sato K, Heise GD. Influence of weight distribution asymmetry on the biomechanics of a barbell back squat. J Strength Cond Res 2012;26(2):342–349.',
    doi: '10.1519/JSC.0b013e318220e0a3',
    pmid: '22228110',
    supports: 'Seitenungleiche Gewichtsverteilung in der Rückenkniebeuge und ihre Folgen für die Mechanik — Seitenvergleich ist beobachtenswert.',
    kind: 'fachlich',
  }),
  bishop2018: src({
    id: 'bishop2018',
    citation: 'Bishop C, Turner A, Read P. Effects of inter-limb asymmetries on physical and sports performance: a systematic review. J Sports Sci 2018;36(10):1135–1144.',
    doi: '10.1080/02640414.2017.1361894',
    pmid: '28767317',
    supports: 'Übersicht: Zusammenhang von Seitenunterschieden mit Leistung ist uneinheitlich — Seitenunterschiede nur beschreiben, nicht bewerten.',
    kind: 'fachlich',
  }),
  munro2012: src({
    id: 'munro2012',
    citation: 'Munro A, Herrington L, Carolan M. Reliability of 2-dimensional video assessment of frontal-plane dynamic knee valgus during common athletic screening tasks. J Sport Rehabil 2012;21(1):7–11.',
    doi: '10.1123/jsr.21.1.7',
    pmid: '22104115',
    supports: 'Frontaler Projektionswinkel des Knies (FPPA) aus 2D-Video: Messfehler (SEM 2,7–3,0°) und kleinste erkennbare Veränderung (7,5–8,9°), nur für einbeinige Kniebeuge, Drop Jump und einbeinige Landung; nicht auf beidbeinige Kniebeugen oder Ausfallschritte übertragbar.',
    kind: 'messung',
  }),
  noyes2005: src({
    id: 'noyes2005',
    citation: 'Noyes FR, Barber-Westin SD, Fleckenstein C, Walsh C, West J. The drop-jump screening test: difference in lower limb control by gender and effect of neuromuscular training in female athletes. Am J Sports Med 2005;33(2):197–207.',
    doi: '10.1177/0363546504266484',
    pmid: '15701605',
    supports: 'Videotest von vorn: Abstand der Knie (und Knöchel) normiert auf den Hüftabstand als Beschreibung der frontalen Beinachse; der Wert veränderte sich durch Training.',
    kind: 'messung',
  }),
  lorenzetti2018: src({
    id: 'lorenzetti2018',
    citation: 'Lorenzetti S, Ostermann M, Zeidler F, et al. How to squat? Effects of various stance widths, foot placement angles and level of experience on knee, hip and trunk motion and loading. BMC Sports Sci Med Rehabil 2018;10:14 (Korrektur: 2020;12:7).',
    doi: '10.1186/s13102-018-0103-7',
    pmid: '30026952',
    supports: 'Standbreite und Fußstellung verändern seitliche Kniebewegung, Bewegungsumfang und Rumpf — frontale Kniebewegung hängt vom Stand ab.',
    kind: 'fachlich',
  }),
  demers2018: src({
    id: 'demers2018',
    citation: 'Demers E, Pendenza J, Radevich V, Preuss R. The effect of stance width and anthropometrics on joint range of motion in the lower extremities during a back squat. Int J Exerc Sci 2018;11(1):764–775.',
    doi: '10.70252/BWZE8275',
    pmid: '29997725',
    supports: 'Körperproportionen (Rumpf/Oberschenkel, Oberschenkel/Unterschenkel) beeinflussen die Gelenkumfänge der Kniebeuge — Grundlage für individuelle Referenzen statt pauschaler Idealwinkel.',
    kind: 'fachlich',
  }),
  vandenTillaar2014: src({
    id: 'vandenTillaar2014',
    citation: 'van den Tillaar R, Andersen V, Saeterbakken AH. The existence of a sticking region in free weight squats. J Hum Kinet 2014;42:63–71.',
    doi: '10.2478/hukin-2014-0061',
    pmid: '25414740',
    supports: 'Verlauf der Aufwärtsbewegung in der Kniebeuge (Bereich geringer Geschwindigkeit) — zeitlicher Verlauf der Streckung.',
    kind: 'fachlich',
  }),
  hales2009: src({
    id: 'hales2009',
    citation: 'Hales ME, Johnson BF, Johnson JT. Kinematic analysis of the powerlifting style squat and the conventional deadlift during competition: is there a cross-over effect between lifts? J Strength Cond Res 2009;23(9):2574–2580.',
    doi: '10.1519/JSC.0b013e3181bc1d2a',
    pmid: '19910816',
    supports: 'Wettkampfanalyse: Kniebeuge als gleichzeitige, Kreuzheben als aufeinanderfolgende (segmentierte) Bewegung von Hüfte und Knie — Verhältnis und Reihenfolge der Streckung.',
    kind: 'fachlich',
  }),
  escamilla2000: src({
    id: 'escamilla2000',
    citation: 'Escamilla RF, Francisco AC, Fleisig GS, et al. A three-dimensional biomechanical analysis of sumo and conventional style deadlifts. Med Sci Sports Exerc 2000;32(7):1265–1275.',
    doi: '10.1097/00005768-200007000-00013',
    pmid: '10912892',
    supports: 'Kreuzheben: Hüft-, Knie- und Rumpfwinkel sowie Hantelstrecke zu Zeitpunkten (Abheben, Kniedurchgang); 3D genauer als 2D.',
    kind: 'fachlich',
  }),
  schellenberg2013: src({
    id: 'schellenberg2013',
    citation: 'Schellenberg F, Lindorfer J, List R, Taylor WR, Lorenzetti S. Kinetic and kinematic differences between deadlifts and goodmornings. BMC Sports Sci Med Rehabil 2013;5(1):27.',
    doi: '10.1186/2052-1847-5-27',
    pmid: '24314057',
    supports: 'Kreuzheben und Good Morning unterscheiden sich in Knie- und Hüftbeugung, kaum im Rumpf — Knie-/Hüftverhältnis beschreibt das Muster.',
    kind: 'fachlich',
  }),
  lee2018: src({
    id: 'lee2018',
    citation: 'Lee S, Schultz J, Timgren J, et al. An electromyographic and kinetic comparison of conventional and Romanian deadlifts. J Exerc Sci Fit 2018;16(3):87–93.',
    doi: '10.1016/j.jesf.2018.08.001',
    pmid: '30662500',
    supports: 'Klassisches und rumänisches Kreuzheben unterscheiden sich in Knie- und Sprunggelenksmomenten — Kniebeteiligung beschreibt die Variante.',
    kind: 'fachlich',
  }),
  farrokhi2008: src({
    id: 'farrokhi2008',
    citation: 'Farrokhi S, Pollard CD, Souza RB, et al. Trunk position influences the kinematics, kinetics, and muscle activity of the lead lower extremity during the forward lunge exercise. J Orthop Sports Phys Ther 2008;38(7):403–409.',
    doi: '10.2519/jospt.2008.2634',
    pmid: '18591759',
    supports: 'Ausfallschritt: Rumpfstellung verändert Kinematik des vorderen Beins — Rumpfneigung gehört zur Beobachtung.',
    kind: 'fachlich',
  }),
  mackey2021: src({
    id: 'mackey2021',
    citation: 'Mackey ER, Riemann BL. Biomechanical differences between the Bulgarian split-squat and back squat. Int J Exerc Sci 2021;14(1):533–543.',
    doi: '10.70252/CIYT8956',
    pmid: '34055144',
    supports: 'Bulgarische Kniebeuge: andere Gelenkwege als die Rückenkniebeuge — Knie- und Hüftbeugung je Bein.',
    kind: 'fachlich',
  }),
  donkers1993: src({
    id: 'donkers1993',
    citation: 'Donkers MJ, An KN, Chao EY, Morrey BF. Hand position affects elbow joint load during push-up exercise. J Biomech 1993;26(6):625–632.',
    doi: '10.1016/0021-9290(93)90026-b',
    pmid: '8514808',
    supports: 'Liegestütz: Ellbogenbeugung und Handstellung bestimmen die Belastung am Ellbogen.',
    kind: 'fachlich',
  }),
  howarth2008: src({
    id: 'howarth2008',
    citation: 'Howarth SJ, Beach TAC, Callaghan JP. Abdominal muscles dominate contributions to vertebral joint stiffness during the push-up. J Appl Biomech 2008;24(2):130–139.',
    doi: '10.1123/jab.24.2.130',
    pmid: '18579905',
    supports: 'Liegestütz verlangt Stabilisierung der Lendenwirbelsäule durch die Bauchmuskulatur — Körperlinie (Rumpf) ist beobachtenswert.',
    kind: 'fachlich',
  }),
  youdas2010: src({
    id: 'youdas2010',
    citation: 'Youdas JW, Amundson CL, Cicero KS, et al. Surface electromyographic activation patterns and elbow joint motion during a pull-up, chin-up, or perfect-pullup rotational exercise. J Strength Cond Res 2010;24(12):3404–3414.',
    doi: '10.1519/JSC.0b013e3181f1598c',
    pmid: '21068680',
    supports: 'Klimmzug und Chin-up: Ellbogenbewegungsumfang gemessen — Ellbogenweg als Merkmal.',
    kind: 'fachlich',
  }),
  duffey2007: src({
    id: 'duffey2007',
    citation: 'Duffey MJ, Challis JH. Fatigue effects on bar kinematics during the bench press. J Strength Cond Res 2007;21(2):556–560.',
    doi: '10.1519/R-19885.1',
    pmid: '17530967',
    supports: 'Bankdrücken unter Ermüdung: längere Hebezeit, veränderter Hantelweg — Zeit und Hantelweg im Satzverlauf.',
    kind: 'fachlich',
  }),
  mausehund2023: src({
    id: 'mausehund2023',
    citation: 'Mausehund L, Krosshaug T. Understanding bench press biomechanics — training expertise and sex affect lifting technique and net joint moments. J Strength Cond Res 2023;37(1):9–17.',
    doi: '10.1519/JSC.0000000000004191',
    pmid: '35157403',
    supports: 'Bankdrücken: Kraftdreikämpfer wählten einen anderen Hantelweg mit kürzeren Gelenkumfängen als Freizeitsportler — Hantelweg und Umfang sind individuell, nur beschreibend messen.',
    kind: 'fachlich',
  }),
  signorile2017: src({
    id: 'signorile2017',
    citation: 'Signorile JF, Rendos NK, Heredia Vargas HH, et al. Differences in muscle activation and kinematics between cable-based and selectorized weight training. J Strength Cond Res 2017;31(2):313–322.',
    doi: '10.1519/JSC.0000000000001493',
    pmid: '28129277',
    supports: 'Bizepscurl, Brust- und Schulterdrücken: Gelenkwinkel zu Beginn und Ende sowie Bewegungsumfang unterscheiden sich je Gerät — Umfang als Merkmal.',
    kind: 'fachlich',
  }),
  marcolin2018: src({
    id: 'marcolin2018',
    citation: 'Marcolin G, Panizzolo FA, Petrone N, et al. Differences in electromyographic activity of biceps brachii and brachioradialis while performing three variants of curl. PeerJ 2018;6:e5165.',
    doi: '10.7717/peerj.5165',
    pmid: '30013836',
    supports: 'Bizepscurl: konzentrische und exzentrische Phase über den Ellbogenwinkel bestimmt (Goniometer).',
    kind: 'fachlich',
  }),
  fenwick2009: src({
    id: 'fenwick2009',
    citation: 'Fenwick CMJ, Brown SHM, McGill SM. Comparison of different rowing exercises: trunk muscle activation and lumbar spine motion, load, and stiffness. J Strength Cond Res 2009;23(5):1408–1417.',
    doi: '10.1519/JSC.0b013e3181b07334',
    pmid: '19620925',
    supports: 'Ruderübungen unterscheiden sich in Rumpfbewegung und Lendenwirbelsäulenbelastung — Rumpfbewegung beim Rudern beobachten.',
    kind: 'fachlich',
  }),
  brazil2021: src({
    id: 'brazil2021',
    citation: 'Brazil A, Needham L, Palmer JL, Bezodis IN. A comprehensive biomechanical analysis of the barbell hip thrust. PLoS One 2021;16(3):e0249307.',
    doi: '10.1371/journal.pone.0249307',
    pmid: '33780488',
    supports: 'Hip Thrust: Hüft- und Kniewinkelverlauf, Hüftstreckung im oberen Umkehrpunkt.',
    kind: 'fachlich',
  }),
  mcgill2012: src({
    id: 'mcgill2012',
    citation: 'McGill SM, Marshall LW. Kettlebell swing, snatch, and bottoms-up carry: back and hip muscle activation, motion, and low back loads. J Strength Cond Res 2012;26(1):16–27.',
    doi: '10.1519/JSC.0b013e31823a4063',
    pmid: '21997449',
    supports: 'Kettlebell-Swing: Hüftscharnier mit Hüftbeugung und -streckung, Rumpf- und Hüftbewegung gemessen.',
    kind: 'fachlich',
  }),
  bobbert1988: src({
    id: 'bobbert1988',
    citation: 'Bobbert MF, van Ingen Schenau GJ. Coordination in vertical jumping. J Biomech 1988;21(3):249–262.',
    doi: '10.1016/0021-9290(88)90175-3',
    pmid: '3379084',
    supports: 'Vertikalsprung: Streckung von proximal nach distal (Hüfte vor Knie vor Sprunggelenk) — Reihenfolge der Streckung.',
    kind: 'fachlich',
  }),
  ota2020: src({
    id: 'ota2020',
    citation: 'Ota M, Tateuchi H, Hashiguchi T, et al. Verification of reliability and validity of motion analysis systems during bilateral squat using human pose tracking algorithm. Gait Posture 2020;80:62–67.',
    doi: '10.1016/j.gaitpost.2020.05.027',
    pmid: '32485426',
    supports: 'Kniebeuge von der Seite gefilmt, Posenerkennung gegen Marker-System: Rumpf-, Hüft-, Knie- und Sprunggelenkswinkel mit festen und proportionalen Abweichungen.',
    kind: 'messung',
  }),
  wade2023: src({
    id: 'wade2023',
    citation: 'Wade L, Needham L, Evans M, et al. Examination of 2D frontal and sagittal markerless motion capture: implications for markerless applications. PLoS One 2023;18(11):e0293917.',
    doi: '10.1371/journal.pone.0293917',
    pmid: '37943887',
    supports: '2D-Posenerkennung aus einer Kamera: verdeckte Seite mit doppelt so weiten Übereinstimmungsgrenzen; Sprunggelenk ± 12° (zu hoch für die Praxis); frontale Hüfte/Knie ± 3,7–4,2°.',
    kind: 'messung',
  }),
  washabaugh2022: src({
    id: 'washabaugh2022',
    citation: 'Washabaugh EP, Shanmugam TA, Ranganathan R, Krishnan C. Comparing the accuracy of open-source pose estimation methods for measuring gait kinematics. Gait Posture 2022;97:188–195.',
    doi: '10.1016/j.gaitpost.2022.08.008',
    pmid: '35988434',
    supports: 'Posenerkennung im Gang gegen Marker-System: mittlere Fehler Hüfte 3,7°, Knie 5,1° (beste Methode) — andere Posenmodelle, beim Gehen; nicht auf das Modell der App übertragbar.',
    kind: 'messung',
  }),
  needham2021: src({
    id: 'needham2021',
    citation: 'Needham L, Evans M, Cosker DP, et al. The accuracy of several pose estimation methods for 3D joint centre localisation. Sci Rep 2021;11(1):20673.',
    doi: '10.1038/s41598-021-00212-x',
    pmid: '34667207',
    supports: 'Gelenkmitten aus Posenerkennung systematisch verschoben (Hüfte, Knie ~30–50 mm) — Segmentlängen und Lagen nur relativ und mit Fehler.',
    kind: 'messung',
  }),
  hopkins2000: src({
    id: 'hopkins2000',
    citation: 'Hopkins WG. Measures of reliability in sports medicine and science. Sports Med 2000;30(1):1–15.',
    doi: '10.2165/00007256-200030010-00001',
    pmid: '10907753',
    supports: 'Typischer Messfehler und Übereinstimmungsgrenzen: Veränderung nur jenseits des Messfehlers deuten (Grundlage von «über dem Messfehler»).',
    kind: 'messung',
  }),
} as const satisfies Record<string, BiomechSource>

export type BiomechSourceId = keyof typeof BIOMECH_SOURCES
