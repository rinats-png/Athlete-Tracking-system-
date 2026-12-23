/**
 * Zweitnamen für die Suche: Synonyme, Oberbegriffe und übliche Schreibweisen
 * in den acht Sprachen (de, en, da, es, fr, nb, nl, sv).
 *
 * Nur gebräuchliche Bezeichnungen derselben Sache — nichts Erfundenes und
 * nichts bloss Verwandtes (Gewichtheben ist kein Kraftdreikampf, Cross-Country
 * kein Trailrunning). Kein Oberflächentext: nichts davon wird angezeigt.
 *
 * Die Listen sind nicht nach Sprache getrennt: gesucht wird sprachübergreifend,
 * weil Sportnamen oft in der Fremdsprache getippt werden. Die Anzeigenamen
 * selbst kommen aus den Inhalten (`i18n/content`) und stehen hier nicht doppelt,
 * ausser sie sollen auch ohne geladene Sprache gefunden werden.
 */
import type { SportCategoryId } from '@/data/sportProfiles'
import type { TestCategory } from '@/types/domain'

/** «a|b|c» → Liste. */
const list = (s: string) => s.split('|')

const ENDURANCE_SPORTS = list('Ausdauersport|endurance sports|udholdenhedssport|deportes de resistencia|sports d’endurance|utholdenhetsidrett|duursport|uthållighetsidrott')

/** Oberbegriffe je Sportbereich. */
export const CATEGORY_SYNONYMS: Record<SportCategoryId, string[]> = {
  combat: list('Kampfsport|Kampfkunst|combat sports|martial arts|fighting|kampsport|kampkunst|deportes de combate|deportes de contacto|artes marciales|sports de combat|arts martiaux|vechtsport|vechtsporten|kampidrett|kampsporter'),
  hybrid: list('Functional Fitness|hybrid fitness|fitness funcional|fitness fonctionnel|funktionel fitness|funksjonell trening|functionele fitness|funktionell träning'),
  running: [...list('Laufsport|running|løb|løping|løp|löpning|carrera|correr|atletismo de fondo|course à pied|hardlopen|jogging'), ...ENDURANCE_SPORTS],
  cycling: [...list('Radsport|Radfahren|cycling|bike|cykling|cykel|sykling|sykkel|ciclismo|bici|cyclisme|vélo|wielrennen|fietsen'), ...ENDURANCE_SPORTS],
  swimming: [...list('Schwimmsport|swimming|svømning|svømming|simning|natación|nadar|natation|nager|zwemmen'), ...ENDURANCE_SPORTS],
  triathlon: [...list('Triathlon|triatlon|triatlón|triathlonsport'), ...ENDURANCE_SPORTS],
  tactical: list('Einsatzkräfte|Behörden|tactical|uniformed services|beredskab|beredskap|uniformados|forces de l’ordre|hulpdiensten|blåljus'),
  team: list('Teamsport|Mannschaftssport|Ballsport|team sports|ball sports|holdsport|boldspil|deportes de equipo|sports collectifs|sports d’équipe|lagidrett|ballidrett|teamsporten|balsport|lagidrott|bollsport'),
  athletics: list('Leichtathletik|athletics|track and field|atletik|atletismo|athlétisme|friidrett|atletiek|friidrott'),
  rowing: [...list('Rudersport|rowing|roning|roing|rodd|remo|aviron|roeien'), ...ENDURANCE_SPORTS],
  strength: list('Kraftsport|strength sports|styrkesport|deportes de fuerza|sports de force|styrkeidrett|krachtsport|styrkeidrott'),
}

/** Zweitnamen je Disziplin, zusätzlich zu Namen und `aliases` im Profil. */
export const DISCIPLINE_SYNONYMS: Record<string, string[]> = {
  wrestling: list('Freistil-Ringen|freestyle wrestling|Greco-Roman|lucha libre olímpica|lucha grecorromana|lutte libre|lutte gréco-romaine|fribrydning|fribryting|fribrottning|Ringkampf|wrestler'),
  bjj: list('Jiu Jitsu|Jiujitsu|brazilian jujitsu'),
  boxing: list('Faustkampf|pugilism|boxe anglaise|pugilismo'),
  muay_thai: list('Thaiboksning|thaiboksing|thaiboxning|thaiboksen|boxe thaï|boxe thaïlandaise|boxeo tailandés'),
  mma: list('Mixed Martial Arts|artes marciales mixtas|arts martiaux mixtes'),
  taekwondo: list('Tae Kwon Do|TKD'),
  ju_jutsu: list('Jujutsu|Ju Jitsu|Jujitsu'),
  pencak_silat: list('Silat'),
  fencing: list('Fechtsport|fægtning|fekting|fäktning|schermen|escrime|esgrima|Säbelfechten|Degenfechten|fencer'),
  functional_fitness: list('Cross Fit'),
  ocr: list('Hindernislauf|obstacle race|obstacle run|obstacle course race|hinderbana'),
  run_800m: list('800m|Mittelstrecke|middle distance|mellemdistance|media distancia|demi-fond|mellomdistanse|middellange afstand|medeldistans'),
  run_1500m: list('1500m|Mittelstrecke|middle distance|mellemdistance|media distancia|demi-fond|mellomdistanse|middellange afstand|medeldistans'),
  run_5k_discipline: list('5km|5k|5000 m'),
  run_10k_discipline: list('10km|10k|10000 m'),
  half_marathon: list('HM|21 km|medio maraton|semi'),
  marathon: list('42 km|maraton|maratón'),
  ultramarathon: list('Ultra|Ultralauf|ultra running|ultratrail'),
  trail_running: list('Trail|Traillauf|trail run|trailløp|traillöpning|Berglauf'),
  road_race: list('Radrennen|road cycling|Strassenradsport|ciclismo de ruta|cyclisme sur route|wielrennen op de weg|landsväg|landevei|landevej|landevejscykling|landsvägscykling|landeveissykling'),
  time_trial: list('TT|Einzelzeitfahren|ITT|crono|temporitt'),
  track_cycling: list('Bahnrad|piste|velodrome'),
  mtb: list('MTB|mountain biking|VTT|BTT|terrengsykling|vélo tout terrain'),
  gravel: list('Gravelbike|gravel cycling|grusvei|grusväg'),
  freestyle: list('Kraul|Kraulschwimmen|Freistilschwimmen|front crawl|crawl|crol|frisvømning|crawlsvømning|borstcrawl|frisim|crawlsim|estilo libre|natación libre|fritt simsätt'),
  backstroke: list('Rückenschwimmen|Rückenkraul|rygsvømning|ryggsvømming|ryggsim|estilo espalda|dos crawlé|rugcrawl'),
  breaststroke: list('Brustschwimmen|breast stroke|brystsvømming|bröstsim|estilo braza|schoolslag'),
  butterfly: list('Delfin|Delphin|Delfinschwimmen|butterfly stroke|mariposa|papillon|vlinderslag|fjäril|Schmetterlingsschwimmen'),
  open_water: list('Freiwasserschwimmen|open water swimming|open-water|åpent vann|öppet vatten'),
  triathlon_sprint: list('Sprintdistanz|sprint distance'),
  triathlon_olympic: list('Kurzdistanz|olympische Distanz|olympic distance|distance olympique|distancia olímpica'),
  triathlon_70_3: list('70.3|half ironman|Halbdistanz|Mitteldistanz'),
  triathlon_ironman: list('Langdistanz|long distance triathlon|full distance'),
  police: list('Polizei|Polizist|police officer|politibetjent|policía|policier|politie|polis'),
  firefighter: list('Feuerwehrmann|Feuerwehrfrau|fire service|fire fighter|brannmann|brandman|brandweerman|pompier|bomberos'),
  military: list('Militär|Soldat|soldier|army|armée|ejército|leger|forsvaret|Bundeswehr|armée de terre|soldado'),
  special_forces: list('Spezialkräfte|Spezialeinheit|special operations'),
  ems: list('Sanitäter|Rettungssanitäter|Notfallsanitäter|paramedic|EMS|ambulance|redder'),
  basketball: list('Basket|baloncesto|básquetbol'),
  handball: list('Hand ball|balonmano|håndbold|håndball|handboll|handbal'),
  volleyball: list('Volley|Volley Ball|vóleibol'),
  football: list('Fußball|football|soccer|fodbold|fotball|fotboll|voetbal|futbol'),
  long_jump: list('Weitsprung'),
  sprint_athletics: list('Sprinten|sprinting|velocidad|sprint athlétisme'),
  rowing: list('Rudersport|Rowing Ergometer|Ruderergometer|rowing machine'),
  powerlifting: list('KDK|Power Lifting|Kraft-Dreikampf|levantamiento de potencia|force athlétique'),
  karate: list('Karateka'),
  judo: list('judoka'),
  kickboxing: list('kickboksning'),
}

/** Wörter für die Testkategorie (Oberbegriff der Tests). */
export const TEST_CATEGORY_SYNONYMS: Record<TestCategory, string[]> = {
  endurance: list('Ausdauer|endurance|udholdenhed|resistencia|utholdenhet|uithoudingsvermogen|uithouding|uthållighet'),
  max_strength: list('Maximalkraft|Maxkraft|max strength|maksimal styrke|fuerza máxima|force maximale|maks styrke|maximaalkracht|maxstyrka'),
  strength_endurance: list('Kraftausdauer|strength endurance|styrkeudholdenhed|fuerza resistencia|endurance de force|styrkeutholdenhet|krachtuithoudingsvermogen|styrkeuthållighet|MetCon'),
  power: list('Schnellkraft|power|potencia|puissance|explosieve kracht'),
  speed: list('Schnelligkeit|speed|hurtighed|velocidad|vitesse|hurtighet|snelheid|snabbhet'),
  agility: list('Agilität|Wendigkeit|agility|agilidad|agilité|wendbaarheid|smidighet'),
  conditioning: list('Kondition|conditioning|acondicionamiento|conditionnement|kondisjon'),
}

/** Zweitnamen einzelner Tests (Übungsnamen in den acht Sprachen). */
const SQUAT = list('Kniebeuge|squat|sentadilla|knæbøjning|knebøy|knäböj')
const DEADLIFT = list('Kreuzheben|deadlift|dødløft|peso muerto|soulevé de terre|markløft|marklyft')
const BENCH = list('Bankdrücken|bench press|bænkpres|press de banca|développé couché|benkpress|bankdrukken|bänkpress')
const PULL_UP = list('Klimmzug|Klimmzüge|pull-up|pullup|chin-up|dominadas|tractions|optrekken|chins')
const PUSH_UP = list('Liegestütz|Liegestütze|push-up|pushup|press-up|armbøjninger|flexiones|pompes|armhevinger|opdrukken|armhävningar')

export const TEST_SYNONYMS: Record<string, string[]> = {
  agility_505: list('505 test|505-Test|test 505'),
  back_squat_1rm: SQUAT,
  strength_10rm: SQUAT,
  strength_3rm: [...SQUAT, ...DEADLIFT, ...BENCH],
  strength_5rm: [...SQUAT, ...DEADLIFT, ...BENCH],
  pistol_squat_test: list('Pistol Squat|single leg squat'),
  deadlift_1rm: DEADLIFT,
  deadlift_3rm_aft: DEADLIFT,
  bench_press_1rm: BENCH,
  overhead_press_1rm: list('military press|shoulder press|press militar|développé militaire|skulderpres|skulderpress|axelpress'),
  pull_up_max_reps: PULL_UP,
  weighted_pull_up_1rm: PULL_UP,
  chin_up_max_reps: PULL_UP,
  hand_release_push_up: PUSH_UP,
  modified_push_up_test: PUSH_UP,
  plyo_push_up_10s: PUSH_UP,
  plank_hold: list('Plank|Planke|plancha|gainage|plankan'),
  beep_test_20m: list('Beeptest|Pendellauf|multistage fitness test|bleep test|Léger test|course navette'),
  cooper_12min: list('Coopertest|12 Minuten Lauf|12 minute run|test de Cooper'),
  countermovement_jump: list('CMJ|Sprungtest|jump test|salto|saut'),
  standing_broad_jump: list('standing long jump|salto horizontal|saut en longueur sans élan|stående længdespring|stående lengdehopp|stående längdhopp'),
  grip_strength: list('Handkraft|Händedruckkraft|handgrip|grip strength|fuerza de prensión|force de préhension|knijpkracht|greppstyrka|gripestyrke|gribestyrke'),
  rope_climb: list('Tauklettern'),
  rope_skipping_3min: list('Seilchenspringen|jump rope|skipping'),
  vo2max_ergospirometry: list('Spiroergometrie|CPET|ergospirometry|ergoespirometría|ergospirométrie'),
  ftp_20min: list('functional threshold power'),
  lactate_step_test: list('Laktattest|lactate test'),
}
