"""R10: Restserie der Übungsfreisteller — die 64 Datenbankübungen ohne Bild.

Gleiche Bildsprache wie R8/R9: Athlet, Kleidung, Licht und Freistellung aus
design/redesign/r9/serie.py (ATHLET, HAND, Kameras). Schreibt
  design/redesign/r10/prompts.json   (Prompt, Bildschlüssel, Los, request_id je Motiv)

Lose: Los 1 beginnt mit Aktivem Beinschwingen und A-/B-Skip (Auftrag R10.1),
dann Körpergewicht, Rumpf, Mobilität, Kabel/Maschine; Los 2 Langhantel,
Kettlebell, Kondition, Lauf; Los 3 Sprünge, Gewichtheben, Rest Lauf.
Ähnliche Übungen bekommen bewusst verschiedene Phasen (Unterscheidbarkeit
bei 40 px); wo die Bewegung dieselbe Endstellung hat, steht es in NOTIZ.

Aufruf: python3 design/redesign/r10/serie.py
"""
import json
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
R10 = ROOT / 'design/redesign/r10'
R9 = runpy.run_path(str(ROOT / 'design/redesign/r9/serie.py'), run_name='r10')
ATHLET, HAND, SEITE, DREI, MASCH = R9['ATHLET'], R9['HAND'], R9['SEITE'], R9['DREI'], R9['MASCH']
PROFIL = 'strict 90-degree side profile at hip height, full body and all equipment in frame with margin'
FRONT = 'front view at hip height, full body and all equipment in frame with margin'
BAR = 'Olympic barbell with one large black bumper plate on each side, fully visible, bar horizontal'
OLY_RACK = ('an Olympic weightlifting front rack: the bar sits on the front of the shoulders touching the throat, the '
            'elbows are pushed far forward in front of the bar and point straight ahead at shoulder height, the upper '
            'arms are horizontal, only the fingertips touch the bar')
KB = 'black cast-iron kettlebell'
ZWEI = ('Two adult male athletes of the same description, both in the same plain outfit. ')

# Bewegung, Phase, Gerät, Kamera — je Motiv (Englisch für das Modell).
M = {
 # --- Los 1: Vorrang laut Auftrag
 'EX_MOB_106_AKTIVE_BEINSCHWINGEN': ('a dynamic front-to-back leg swing (mobility drill)', 'the top of the forward swing: standing tall on one straight leg with the whole foot flat, the swinging leg fully straight with the knee locked, swung forward and up to about hip height, toes pointing up, torso upright and not leaning back, the hand nearer the post resting lightly on it at shoulder height, the other arm relaxed', f'one complete freestanding black vertical support post standing on its own flat base on the floor line, nothing floating, {HAND}', PROFIL),
 'EX_SPD_093_A_SKIP_B_SKIP': ('an A-skip running drill (running technique)', 'the high-knee moment of the A-skip: tall upright posture with the hips high, the stance leg straight on the ball of the foot directly under the hips, the other thigh driven up to horizontal with the knee bent at 90 degrees and the foot pulled up (toes up) directly below the knee, arms bent at 90 degrees swinging opposite to the legs', f'no equipment, {HAND}', PROFIL),
 # Körpergewicht
 'EX_BW_036_CHIN_UP': ('a chin-up with an underhand (supinated) grip', 'the top of the pull: chin just above the bar, hands shoulder-width apart with the palms clearly facing toward the athlete\'s face (underhand grip, thumbs pointing outward), elbows pointing down and forward close to the body, legs straight and slightly in front, shoulders down', f'a short black horizontal pull-up bar segment held at both ends by simple black wall brackets, complete and visible, {HAND}', 'front three-quarter view slightly below bar height so the underhand grip with palms facing the athlete is unmistakable, full body and bar in frame with margin'),
 'EX_BW_037_DIPS': ('a parallel bar dip', 'the bottom position: arms bent with the upper arms parallel to the bars, elbows pointing straight back, torso leaning slightly forward, knees bent with the feet crossed behind, shoulders above the elbows', f'a complete free-standing black parallel bar dip station with two horizontal bars and stable legs on the floor line, {HAND}', SEITE),
 'EX_BW_039_DIAMANT_LIEGESTUTZ': ('a diamond push-up', 'the bottom position: chest just above the hands, both hands together under the sternum with thumbs and index fingers touching to form a diamond shape, elbows close to the ribs pointing back, body in one straight line from head to heels', f'no equipment, {HAND}', 'front three-quarter view slightly above floor height so the diamond hand position is clearly visible, full body in frame with margin'),
 'EX_BW_040_PIKE_PUSH_UP_HANDSTAND_LIEGE': ('a pike push-up', 'the bottom position: hips high so the body forms an inverted V, legs straight, hands shoulder-width on the floor line, elbows bent so the top of the head is lowered just above the floor line between the hands', f'no equipment, {HAND}', SEITE),
 'EX_BW_041_PISTOL_SQUAT': ('a pistol squat (single-leg squat)', 'the bottom position: sitting deep on one leg with the heel flat and the knee over the toes, the other leg held straight out in front at about hip height, arms reaching forward for balance, torso leaning slightly forward', f'no equipment, {HAND}', SEITE),
 'EX_BW_045_MOUNTAIN_CLIMBERS': ('mountain climbers', 'one moment of the drill: high plank on straight arms with hands under the shoulders, one knee driven forward under the chest, the other leg extended back on the ball of the foot, back flat', f'no equipment, {HAND}', SEITE),
 'EX_BW_047_HANGENDES_BEINHEBEN': ('a hanging straight-leg raise', 'the top position: hanging from a bar with straight arms and an overhand grip, both legs held straight together and raised to horizontal so the body forms an L shape, toes pointed forward', f'a short black horizontal pull-up bar segment held at both ends by simple black wall brackets, complete and visible, {HAND}', SEITE),
 'EX_BW_050_BEAR_CRAWL': ('a bear crawl', 'moving forward on hands and feet: back flat and parallel to the floor line, knees bent at 90 degrees and hovering a hand width above the floor line, one hand and the opposite foot stepping forward', f'no equipment, {HAND}', SEITE),
 'EX_BW_051_SUPERMAN_RUCKENSTRECKEN_HALT': ('a prone superman back extension hold', 'the hold: lying face down on the floor line, both arms extended straight forward and both straight legs lifted a little off the floor line, chest lifted slightly, neck neutral with the gaze down', f'no equipment, {HAND}', SEITE),
 # Rumpf
 'EX_CORE_112_COPENHAGEN_ADDUKTION': ('a Copenhagen adduction side plank', 'the hold: side plank on the forearm with the elbow under the shoulder, the upper leg resting with the inner knee and lower leg on top of a flat bench, the lower leg hanging free under the bench without touching the floor line, hips lifted so the body forms one straight line', f'a complete flat bench in matte black, {HAND}', 'front view facing the athlete at bench height, full body and bench in frame with margin'),
 'EX_CORE_114_KABEL_WOODCHOP': ('a high-to-low cable woodchop', 'the end of the chop: both hands holding one handle, arms straight, pulled diagonally from high on one side down across the body to outside the opposite knee, hips and torso rotated toward the low side, knees softly bent', f'a complete cable tower with the cable starting from a high pulley and running diagonally to the hands. {MASCH}, {HAND}', 'front three-quarter view with the cable tower visible, everything in frame with margin'),
 'EX_CORE_116_STIR_THE_POT': ('a stir-the-pot plank on a stability ball', 'the hold: forearm plank with both forearms on top of a large stability ball, body in one straight line from head to heels, feet on the floor line, the forearms drawing a small circle', f'one large black stability ball resting on the floor line, {HAND}', SEITE),
 'EX_CORE_117_HANGING_KNEE_RAISE_TOES_TO_B': ('a hanging knee raise', 'the top position: hanging from a bar with straight arms, overhand grip, both knees pulled up to the chest with the pelvis tucked under, lower legs hanging down below the knees', f'a short black horizontal pull-up bar segment held at both ends by simple black wall brackets, complete and visible, {HAND}', SEITE),
 'EX_CORE_118_RUSSIAN_TWIST_MIT_MEDIZINBAL': ('a medicine ball Russian twist', 'the twist: seated in a V position leaning back about 45 degrees with a long straight back, knees bent, heels lightly on the floor line, torso rotated to one side holding the medicine ball beside the hip with both hands', f'one black medicine ball, {HAND}', DREI),
 # Mobilität
 'EX_MOB_099_90_90_HIP_SWITCH': ('a 90/90 hip position (mobility)', 'seated upright on the floor line: front leg bent 90 degrees at hip and knee and turned out with the outer shin on the floor line, rear leg bent 90 degrees at hip and knee and turned in with the inner shin on the floor line, torso tall, hands resting lightly on the floor line beside the hips', f'no equipment, {HAND}', 'front three-quarter view slightly above floor height, full body in frame with margin'),
 'EX_MOB_103_PIGEON_POSE_FIGURE_4': ('a pigeon stretch (glute stretch)', 'the stretch: front leg folded on the floor line with the shin angled across in front of the hips and the knee bent, the rear leg extended straight back with the knee and top of the foot on the floor line, hips square, torso upright with both hands on the floor line', f'no equipment, {HAND}', SEITE),
 'EX_MOB_104_KATZE_KUH_SEGMENTALE_WIRBELS': ('a cat-cow spine mobilisation, cat phase', 'on hands and knees: hands under the shoulders, knees under the hips, the whole spine rounded up toward the ceiling like a cat, chin tucked toward the chest, tailbone tucked under', f'no equipment, {HAND}', SEITE),
 # Kabel, Maschine
 'EX_STR_ACC_024_BEINSTRECKER': ('a seated leg extension', 'the top position: sitting upright in the machine, back against the backrest, both legs extended straight in front with the ankle pad on the front of the lower shins, hands holding the side handles', f'a complete leg extension machine with seat, backrest, ankle roller pad and weight stack. {MASCH}, {HAND}', 'strict side view of the whole machine with the athlete, everything in frame with margin'),
 'EX_STR_ACC_033_HIP_THRUST_MASCHINE_SISSY_SQ': ('a standing cable leg curl', 'the top of the curl: standing upright facing a low cable pulley, both hands holding the tower, an ankle strap around one ankle, that knee bent to 90 degrees with the heel pulled toward the glutes, thigh vertical, the other leg straight', f'a complete cable tower with the cable running from the low pulley to the ankle strap. {MASCH}, {HAND}', 'strict side view of the whole cable tower with the athlete, everything in frame with margin'),
 # --- Los 2: Langhantel
 'EX_STR_BAR_012_ZERCHER_KNIEBEUGE': ('a barbell Zercher squat', 'the bottom position: barbell cradled in the crooks of both elbows in front of the body, forearms pointing up, hands clasped in front of the chest, deep squat with an upright torso, elbows between the knees, heels flat', f'{BAR}, no squat rack and no stands, {HAND}', SEITE),
 'EX_STR_BAR_013_PENDLAY_RUDERN': ('a barbell Pendlay row', 'the top of the pull: torso parallel to the floor line with a flat back, knees bent, the bar pulled explosively to the lower chest, elbows behind the torso, overhand grip', f'{BAR}, {HAND}', PROFIL),
 'EX_STR_BAR_015_SNATCH_GRIP_DEADLIFT': ('a snatch-grip deadlift', 'the lockout: standing tall with hips and knees fully extended, arms straight, a very wide snatch grip with the hands far outside the shoulders, the bar resting in the hip crease', f'{BAR}, {HAND}', FRONT),
 'EX_STR_BAR_016_AUSFALLSCHRITT_MIT_LANGHANTE': ('a barbell forward lunge', 'the bottom position: long step forward, front shin nearly vertical, front thigh parallel to the floor line, rear knee just above the floor line, torso upright, barbell high on the upper back', f'{BAR}, no squat rack and no stands, closed grip, {HAND}', SEITE),
 # Kettlebell
 'EX_KB_079_KETTLEBELL_SNATCH': ('a one-arm kettlebell snatch', 'the overhead lockout: standing tall, one arm locked straight overhead with the kettlebell resting on the back of the forearm, biceps by the ear, the other arm relaxed at the side', f'one {KB}, {HAND}', SEITE),
 'EX_KB_080_KETTLEBELL_CLEAN_AND_PRESS': ('a one-arm kettlebell clean, rack position', 'the rack position after the clean: standing tall, the kettlebell resting on the outside of the forearm against the chest, forearm vertical, elbow tucked against the ribs, wrist straight, the other arm relaxed', f'one {KB}, {HAND}', DREI),
 'EX_KB_083_KETTLEBELL_FRONT_RACK_SQUAT': ('a double kettlebell front rack squat', 'the bottom position: deep squat with an upright torso and heels flat, two kettlebells held in the rack position on the outside of both forearms against the chest, forearms vertical, elbows tucked', f'two {KB}s, {HAND}', DREI),
 'EX_KB_084_KETTLEBELL_WINDMILL': ('a kettlebell windmill', 'the bottom position: one arm locked straight overhead holding the kettlebell, gaze up at the kettlebell, hips pushed out to the side and hinged so the torso is tilted sideways, the free hand sliding down the inside of the front leg toward the foot, legs nearly straight', f'one {KB}, {HAND}', FRONT),
 'EX_KB_086_EINBEINIGE_RUMANISCHE_KETTLE': ('a single-leg kettlebell Romanian deadlift', 'the bottom of the hinge: balancing on one softly bent leg, the free leg extended straight back in line with the torso, torso and rear leg forming a T nearly parallel to the floor line, flat back, the kettlebell hanging from the straight arm opposite the standing leg', f'one {KB}, {HAND}', PROFIL),
 # Kondition
 'EX_COND_119_RUDERERGOMETER': ('rowing on a rowing ergometer', 'the finish of the stroke: legs extended, torso leaning back slightly, the handle pulled to the lower ribs with elbows behind the body', f'a complete indoor rowing machine with rail, sliding seat, foot stretchers, flywheel housing and chain handle. {MASCH}, {HAND}', 'strict side view of the whole machine with the athlete, everything in frame with margin'),
 'EX_COND_120_SKIERG': ('pulling on a ski ergometer', 'the bottom of the pull: hips hinged, knees softly bent, both arms driven down and straight with the handles beside the thighs', f'a complete tall vertical ski ergometer machine standing on its floor base, with two handles on cords. {MASCH}, {HAND}', 'side three-quarter view of the whole machine with the athlete, everything in frame with margin'),
 'EX_COND_121_ASSAULT_BIKE_AIR_BIKE': ('riding a fan air bike', 'seated pedaling hard: one leg extended and one bent, both hands on the moving arm handles, one arm pushing and one pulling, torso upright', f'a complete air bike with a large front fan, moving arm handles, seat and pedals. {MASCH}, {HAND}', 'strict side view of the whole bike with the athlete, everything in frame with margin'),
 'EX_COND_124_SANDBAG_CARRY_SANDBAG_TO_SHO': ('a sandbag bear-hug carry', 'walking mid-stride: a heavy sandbag hugged with both arms tight in front of the chest, torso upright and braced', f'one black cylindrical sandbag without logos, {HAND}', DREI),
 'EX_COND_125_SLED_DRAG_RUCKWARTS_SCHLITTE': ('a backward sled drag', 'walking backward: low quarter-squat posture, arms straight in front holding two straps that run to a weighted sled on the floor line in front of the athlete, short powerful steps on the balls of the feet', f'a complete low black steel drag sled with weight plates and two straps, {HAND}', SEITE),
 'EX_COND_127_MEDIZINBALL_BRUSTWURF_AUS_DE': ('a kneeling medicine ball chest pass', 'the release: tall kneeling with both knees on the floor line, hips extended, both arms fully extended straight forward at chest height, the medicine ball just leaving the hands in front', f'one black medicine ball, {HAND}', SEITE),
 'EX_COND_128_ISOMETRISCHER_MID_THIGH_PULL': ('an isometric mid-thigh pull', 'the maximal pull: standing in a power rack with an upright torso, knees and hips slightly bent, shoulders above the bar, arms straight, overhand grip, the bar fixed at mid-thigh height under the safety pins', f'a complete black power rack with safety pins and an Olympic barbell fixed inside it, {HAND}', 'side three-quarter view of the whole rack with the athlete, everything in frame with margin'),
 # Lauf
 'EX_SPD_087_MAXIMAL_SPRINTS': ('maximal-speed sprinting', 'mid-stride at top speed: upright tall posture, front thigh driven high, rear leg extended behind after push-off, opposite arm driven forward, airborne between steps', f'no equipment, {HAND}', PROFIL),
 'EX_SPD_088_BERGSPRINTS': ('a hill sprint', 'accelerating uphill: strong forward lean into the slope, one knee driven forward, the stance foot pushing off on the ball of the foot, arms pumping', f'a simple dark grey sloped surface wedge rising toward the running direction at about 10 degrees, visible under the feet, {HAND}', PROFIL),
 'EX_SPD_094_ABBREMS_DRILL': ('a deceleration stop drill', 'the final stopping position: wide and low athletic stance, feet staggered, hips back and low, knees over the toes, torso slightly forward and stable, arms out for balance', f'no equipment, {HAND}', SEITE),
 'EX_SPD_095_SEITWARTS_SHUFFLE_CROSSOVER_': ('a lateral defensive shuffle', 'the push-off: low athletic stance, feet wider than the shoulders, pushing sideways off the trailing foot, torso upright, arms bent in front', f'no equipment, {HAND}', FRONT),
 # --- Los 3: Lauf (Mehrpersonen erlaubt)
 'EX_SPD_091_REAKTIVE_AGILITAT': ('a partner mirror reaction drill', 'two athletes facing each other about two metres apart, both in a low athletic stance shuffling sideways in the same direction, the leader slightly ahead, the follower reacting', f'no equipment, {HAND}', 'side view at hip height showing both athletes completely, everything in frame with margin'),
 'EX_SPD_092_LEITERDRILLS': ('an agility ladder drill', 'quick feet: one foot inside a ladder square, the other foot stepping into the next square, light on the balls of the feet, knees slightly bent, arms pumping', f'a flat black agility ladder lying flat on the floor line under the feet, {HAND}', 'side three-quarter view slightly from above so the ladder on the floor line is readable, full body and ladder in frame with margin'),
 'EX_SPD_096_REAKTIVE_BALL_PARTNER_RICHTU': ('a one-on-one change-of-direction game', 'two athletes: the attacker carries a black ball under one arm and cuts sharply sideways off the outside foot, the defender in a low athletic stance mirrors him with arms out', f'one black ball, {HAND}', 'side three-quarter view showing both athletes completely, everything in frame with margin'),
 # Sprünge
 'EX_PLYO_053_DEPTH_JUMP': ('a depth jump', 'the rebound: just after dropping off a plyo box behind him, the athlete jumps straight up, body fully extended in the air, arms swung up overhead, the box clearly behind', f'a black plyo box on the floor line behind the athlete, {HAND}', SEITE),
 'EX_PLYO_054_COUNTERMOVEMENT_JUMP': ('a countermovement jump', 'the bottom of the quick countermovement: hips and knees bent to a quarter squat, torso leaning forward, both arms swung far back behind the hips, about to jump straight up', f'no equipment, {HAND}', PROFIL),
 'EX_PLYO_055_WEITSPRUNG_AUS_DEM_STAND': ('a standing broad jump', 'mid-flight: travelling forward horizontally, both legs together tucked forward reaching for the landing, arms swung forward, body clearly airborne', f'no equipment, {HAND}', PROFIL),
 'EX_PLYO_056_HOCKSTRECKSPRUNG': ('a tuck jump', 'the peak of the jump: airborne, both knees pulled high up to the chest, hands touching the knees, torso upright', f'no equipment, {HAND}', SEITE),
 'EX_PLYO_057_HURDEN_HOPS': ('two-footed hurdle hops', 'airborne over a small hurdle: both feet together just above the top of a low black mini hurdle, knees slightly bent, ankles stiff, arms swinging forward', f'one low black mini hurdle on the floor line under the athlete, {HAND}', PROFIL),
 'EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE': ('a single-leg hop', 'airborne on one leg: the hopping leg slightly bent below the body, the free knee bent and held forward, arms balanced, pelvis level', f'no equipment, {HAND}', PROFIL),
 'EX_PLYO_059_BOUNDING': ('bounding (exaggerated running strides)', 'mid-flight of a long bound: front thigh high and knee bent forward, the rear leg fully extended behind, opposite arm driven forward, long airborne stride', f'no equipment, {HAND}', PROFIL),
 'EX_PLYO_060_SEITLICHE_BOUNDS': ('a lateral bound (skater jump)', 'the landing: landed sideways on one leg in a quarter squat, the other leg swung behind and across the standing leg, torso leaning slightly forward, arms swinging across', f'no equipment, {HAND}', FRONT),
 'EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ': ('a drop landing (landing stick)', 'the stuck landing in front of a plyo box: both feet flat on the floor line, hips and knees bent in a half squat, knees over the toes, torso slightly forward, arms forward, frozen still, the box behind', f'a black plyo box on the floor line behind the athlete, {HAND}', SEITE),
 'EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_': ('a resisted sled sprint', 'the acceleration: strong forward lean, one knee driven forward, full hip extension of the push-off leg, a waist harness connected by a long strap to a weighted sled on the floor line behind the athlete', f'a complete low black steel sled with weight plates, a black waist harness and strap, {HAND}', PROFIL),
 'EX_PLYO_067_ZWEIBEINIGER_SPRUNG_AUF_TIEF': ('a squat jump without countermovement', 'the take-off from a held half squat: both hands kept on the hips, legs extending, feet just leaving the floor line, torso upright', f'no equipment, {HAND}', PROFIL),
 # Gewichtheben
 'EX_STR_BAR_008_POWER_CLEAN': ('a barbell power clean', f'the catch in {OLY_RACK}, hips and knees bent in a shallow quarter squat, torso upright, feet flat', f'{BAR}, {HAND}', 'strict 90-degree side profile view, the athlete facing left, full body and barbell in frame with margin'),
 'EX_OLY_068_REIEN': ('an Olympic snatch', 'the catch: deep overhead squat with the thighs below parallel, the barbell locked overhead on straight arms with a very wide snatch grip, the bar over the mid-foot, torso upright, heels flat', f'{BAR}, {HAND}', 'front three-quarter view at hip height, full body and full barbell in frame with margin'),
 'EX_OLY_069_UMSETZEN_UND_STOEN': ('the clean of an Olympic clean and jerk', f'the catch at the bottom of a full squat in {OLY_RACK}, thighs below parallel, torso upright, heels flat', f'{BAR}, {HAND}', 'strict 90-degree side profile view, the athlete facing left, full body and barbell in frame with margin'),
 'EX_OLY_071_POWER_SNATCH': ('a power snatch', 'the catch: barbell locked overhead on straight arms with a very wide snatch grip, hips and knees bent only in a shallow quarter squat, torso upright, feet flat', f'{BAR}, {HAND}', FRONT),
 'EX_OLY_072_CLEAN_PULL_SNATCH_PULL': ('a barbell clean pull', 'the full extension: standing on the toes with ankles, knees and hips fully extended, shoulders shrugged up, arms straight, clean grip just outside the thighs, the bar at hip height touching the body, no catch', f'{BAR}, {HAND}', PROFIL),
 'EX_OLY_073_PUSH_PRESS': ('a barbell push press', 'the drive: legs extending explosively from a short dip, rising onto the balls of the feet, the bar leaving the shoulders at chin height, elbows forward, torso upright', f'{BAR}, {HAND}', PROFIL),
 'EX_OLY_074_SPLIT_JERK': ('a barbell split jerk', 'the receiving position: feet split front and back, front shin vertical, rear knee slightly bent on the ball of the foot, torso upright, the bar locked overhead on straight arms directly over the head', f'{BAR}, {HAND}', PROFIL),
 'EX_OLY_075_OVERHEAD_SQUAT': ('a barbell overhead squat', 'the bottom position: deep squat with the thighs below parallel, heels flat, torso upright, the barbell held overhead on locked arms with a wide grip, the bar over the mid-foot', f'{BAR}, {HAND}', PROFIL),
 'EX_OLY_077_MUSCLE_SNATCH': ('a barbell muscle snatch', 'the turnover: standing with straight legs and flat feet, very wide snatch grip, the bar passing the forehead, elbows high and out to the sides, wrists turning under the bar, no squat', f'{BAR}, {HAND}', FRONT),
}

# Kennung → Bildschlüssel (alte Zuordnung wie exerciseImageKey in src/data/exerciseImages.ts)
LEGACY = {v: k for k, v in re.findall(r"^\s+(\w+): '(EX_\w+)'", (ROOT / 'src/data/library/legacyExerciseMap.ts').read_text(encoding='utf-8'), re.M)}

# Gleiche Endstellung, verschiedene Übung (bewusst): in der Doku genannt.
NOTIZ = {
 'EX_STR_BAR_008_POWER_CLEAN': 'Auffangen wie Hang Power Clean (EX_OLY_070) — gleiche Endstellung, Unterschied im Start (Boden statt Hang).',
 'EX_OLY_069_UMSETZEN_UND_STOEN': 'zeigt das Umsetzen (Teil 1); Stoßen ist eigenes Motiv (Split Jerk).',
 'EX_OLY_068_REIEN': 'Auffangen in der tiefen Hocke wie Overhead Squat — Dreiviertelansicht statt Profil.',
 'EX_CORE_117_HANGING_KNEE_RAISE_TOES_TO_B': 'erste Stufe der Progression (Knie zur Brust); gestreckte Beine = Hängendes Beinheben.',
 'EX_STR_ACC_033_HIP_THRUST_MASCHINE_SISSY_SQ': 'Name der Datenbank uneinheitlich; Motiv nach Ausführungstext: Beinbeugen stehend am Kabel.',
}


# Los 1, nach Sichtprüfung verworfen: Schuh fehlte und Fuß gestreckt (A-Skip),
# Knie am Boden (Bärengang), Hüfte auf der Bank statt Seitstütz (Copenhagen).
KORREKTUR_LOS1 = {
 'EX_SPD_093_A_SKIP_B_SKIP': 'the high-knee moment of the A-skip: tall upright posture, the stance leg straight with the heel slightly lifted, the other thigh driven up to horizontal with the knee bent at 90 degrees, that foot strongly dorsiflexed with the toes pulled up toward the shin and the sole of the shoe parallel to the floor line, both feet wearing the same black training shoes, arms bent at 90 degrees swinging opposite to the legs',
 'EX_BW_050_BEAR_CRAWL': 'moving forward on hands and feet: only the two hands and the balls of both feet touch the floor line, both knees clearly lifted off the floor line with a visible gap of about a hand width under each knee, knees bent at 90 degrees under the hips, back flat and parallel to the floor line, hips at shoulder height',
 'EX_CORE_112_COPENHAGEN_ADDUKTION': 'the hold of a Copenhagen side plank: the body is held in the air in one straight line, supported only by the bottom forearm on the floor line (elbow under the shoulder) and by the inner side of the top knee and lower leg resting on the bench; hips and torso are lifted between bench and forearm and do not touch the bench; the bottom leg hangs free under the bench without touching the floor line; the top arm rests on the hip',
}


def prompt_korrektur(key: str, phase: str) -> str:
    was, _, geraet, kamera = M[key]
    return f'Photorealistic studio photograph of a single adult male athlete performing {was}, shown at {phase}. Equipment: {geraet}. Camera: {kamera}. {ATHLET}'


# Nachschuss nach der Sichtprüfung von Los 2 (mit Los 3 abgesandt):
# Schlüssel -> (Phase, Gerät oder None, Kamera oder None, Fassung).
KORREKTUR_LOS2 = {
 'EX_STR_BAR_013_PENDLAY_RUDERN': ('the top of the pull with the torso exactly horizontal like a table top: back flat and parallel to the floor line, hips at the same height as the shoulders, knees slightly bent, shins nearly vertical, the barbell touching the lower chest, elbows pointing up behind the torso, overhand grip, the plates hanging well below the torso', None, None, 2),
 'EX_COND_119_RUDERERGOMETER': ('the finish of the stroke: the athlete sits on the sliding seat facing the flywheel, legs extended toward the flywheel with both feet strapped into the foot stretchers right next to the flywheel housing, torso leaning back slightly, one single chain running straight from the flywheel housing to the handle at the lower ribs, elbows behind the body', 'a complete indoor rowing machine: flywheel housing at the front end, foot stretchers directly behind it, then a long rail with the sliding seat; one chain from the flywheel to the handle. The machine is a complete, simplified, clearly recognizable gym machine in matte black and brushed steel, no logos, readable as a clear silhouette even at small size, hands anatomically correct with five fingers each, joints in natural alignment', None, 2),
 'EX_COND_128_ISOMETRISCHER_MID_THIGH_PULL': ('the maximal isometric pull, not standing upright: knees clearly bent at about 130 degrees, hips bent at about 145 degrees, torso inclined slightly forward, shoulders over the bar, arms straight, overhand grip; the barbell touches the mid-thigh and is blocked from above by the two horizontal safety pins of the rack lying directly on top of the bar', 'a complete black power rack; the barbell sits inside the rack between the uprights, directly under two horizontal safety pins set at mid-thigh height, hands anatomically correct with five fingers each, joints in natural alignment', None, 2),
 'EX_CORE_112_COPENHAGEN_ADDUKTION': ('the hold of a Copenhagen side plank: the bottom forearm rests flat on a black exercise mat lying on the ground next to the bench, elbow directly under the shoulder; the top leg is straight and its inner knee and lower leg rest on the bench seat; only the forearm and the top leg touch anything; the hips are lifted high in one straight line with the shoulders and the top leg, with clear empty space under the hips; the bottom leg hangs free below the bench', 'a complete flat bench in matte black and a thin black exercise mat on the ground beside it at the level of the bench feet, hands anatomically correct with five fingers each, joints in natural alignment', None, 3),
}

def prompt_korrektur2(key: str) -> str:
    was, _, geraet, kamera = M[key]
    phase, g, k, _ = KORREKTUR_LOS2[key]
    return f'Photorealistic studio photograph of a single adult male athlete performing {was}, shown at {phase}. Equipment: {g or geraet}. Camera: {k or kamera}. {ATHLET}'

# Letzter Nachschuss nach der Sichtprüfung von Los 3 (Fassung 2).
KORREKTUR_LOS3 = {
 'EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE': ('airborne on one leg only: the hopping leg is bent below the body with its foot just off the floor line, the other leg is clearly lifted with the thigh forward, the knee bent at 90 degrees and that foot held high behind, far away from the hopping foot; the two feet are clearly apart at different heights; arms balanced', None, None, 2),
 'EX_PLYO_059_BOUNDING': ('mid-flight of a long horizontal bound, both feet clearly off the floor line: an exaggerated stride far longer than running, the front thigh driven up to horizontal with the knee bent, the rear leg fully stretched back and straight from hip to toe, a wide split between the legs in the air, opposite arm driven forward high', None, None, 2),
 'EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ': ('the stuck landing on the floor line a full step in front of a plyo box: the box stands behind the athlete with a clear empty gap between body and box, nothing touches the box; both feet flat on the floor line, hips and knees bent in a half squat, knees over the toes, torso slightly forward, arms forward for balance', None, None, 2),
 'EX_PLYO_067_ZWEIBEINIGER_SPRUNG_AUF_TIEF': ('the held start of the squat jump, paused before jumping straight up: a clear half squat with the knees bent to about 90 degrees and the thighs at about 45 degrees to the floor line, torso upright, both hands on the hips, feet flat on the floor line', None, None, 2),
 'EX_OLY_072_CLEAN_PULL_SNATCH_PULL': ('the top of the explosive pull: rising high onto the toes with both heels clearly lifted off the floor line, ankles, knees and hips fully extended, shoulders shrugged up to the ears, torso slightly behind the bar, arms still straight, the bar at upper-thigh height touching the body', None, None, 2),
}

def prompt_korrektur3(key: str) -> str:
    was, _, geraet, kamera = M[key]
    phase, g, k, _ = KORREKTUR_LOS3[key]
    return f'Photorealistic studio photograph of a single adult male athlete performing {was}, shown at {phase}. Equipment: {g or geraet}. Camera: {k or kamera}. {ATHLET}'

def prompt(key: str) -> str:
    was, phase, geraet, kamera = M[key]
    wer = ZWEI + 'They perform' if phase.startswith('two athletes') else 'Photorealistic studio photograph of a single adult male athlete performing'
    if wer.startswith(ZWEI):
        wer = 'Photorealistic studio photograph. ' + wer
    return f'{wer} {was}, shown at {phase}. Equipment: {geraet}. Camera: {kamera}. {ATHLET}'


if __name__ == '__main__':
    ids = list(M)
    lose = [ids[:21], ids[21:42], ids[42:]]
    reg = [e['id'] for e in json.loads((ROOT / 'src/data/library/exerciseRegistry.json').read_text(encoding='utf-8'))]
    assert len(ids) == 64 and len(set(ids)) == 64 and all(i in reg for i in ids), 'jede Restübung genau einmal'
    prompts = {}
    for b, los in enumerate(lose, 1):
        for i in los:
            nr = ids.index(i) + 1
            s = LEGACY.get(i, i)
            prompts[i] = {'los': b, 'nr': nr, 'schluessel': s, 'request_id': f'kydon-r10-{nr:02d}-{s[:40].lower()}-01',
                          'prompt': prompt(i), **({'notiz': NOTIZ[i]} if i in NOTIZ else {})}
    for i, phase in KORREKTUR_LOS1.items():
        prompts[i + '#2'] = {**prompts[i], 'los': 2, 'request_id': prompts[i]['request_id'][:-3] + '-02', 'prompt': prompt_korrektur(i, phase), 'korrektur': True}
    for i, (_, _, _, f) in KORREKTUR_LOS2.items():
        prompts[f'{i}#{f}'] = {**prompts[i], 'los': 3, 'request_id': prompts[i]['request_id'][:-3] + f'-0{f}', 'prompt': prompt_korrektur2(i), 'korrektur': True}
    for i, (_, _, _, f) in KORREKTUR_LOS3.items():
        prompts[f'{i}#{f}'] = {**prompts[i], 'los': 4, 'request_id': prompts[i]['request_id'][:-3] + f'-0{f}', 'prompt': prompt_korrektur3(i), 'korrektur': True}
    (R10 / 'prompts.json').write_text(json.dumps(prompts, ensure_ascii=False, indent=2), encoding='utf-8')
    print([len(l) for l in lose], len(prompts))
