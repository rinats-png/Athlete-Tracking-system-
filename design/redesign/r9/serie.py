"""R9: Serienproduktion der Übungsfreisteller — eine Quelle für Lose,
Prompts und Plan. Liest design/redesign/r7/bildtabelle.md (Planverwendung,
Bildschlüssel) und die deutschen Motivbeschreibungen aus
design/redesign/r8/serienplan.py; schreibt
  design/redesign/r9/serienplan.md   (Lose nach R9-Vorgabe)
  design/redesign/r9/prompts.json    (Prompt je Motiv, Vorlage: R8-Kniebeuge)

Aufruf: python3 design/redesign/r7/bildtabelle.py && python3 design/redesign/r9/serie.py
"""
import json
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
R9 = ROOT / 'design/redesign/r9'
PHASE_DE = runpy.run_path(str(ROOT / 'design/redesign/r8/serienplan.py'), run_name='r9')['PHASE']
tab = (ROOT / 'design/redesign/r7/bildtabelle.md').read_text(encoding='utf-8')
zeilen = re.findall(r"^\| \d+ \| `(EX_\w+)` \| ([^|]+) \| (\w+) \| (?:`(\w+)`|—) \| (ja|—) \| (ja|—) \| (\d+) \| ([FABC]) \|$", tab, re.M)

# --- Lose (R9-Vorgabe): nach Planverwendung; in Los 1 Pallof Press, Dead Bug
# und Burpee vorgezogen, dafür Butterfly, Bizepscurl und Liegestütz in Los 2.
VOR = ['EX_CORE_109_PALLOF_PRESS', 'EX_CORE_110_DEAD_BUG', 'EX_BW_044_BURPEE']
NACH = ['EX_STR_ACC_029_BUTTERFLY_CABLE_FLY', 'EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN', 'EX_BW_034_LIEGESTUTZ']
GROESSE = (20, 21, 21)

ATHLET = ('Athlete: late twenties, natural athletic build (not a bodybuilder), short dark hair, natural skin texture, '
          'calm focused expression. Clothing: plain fitted charcoal short-sleeve training t-shirt, plain black training '
          'shorts, black training shoes, no logos, no text, no visible brands. Lighting: soft, even professional studio '
          'light from the front left, gentle realistic shading on the body. Isolated subject on a fully transparent '
          'background, no floor, no ground shadow, no backdrop, no particles, no motion blur, no multiple exposure, '
          'no glow or neon outline, no decorative effects.')
HAND = 'hands anatomically correct with five fingers each, joints in natural alignment'
SEITE = 'clean side view at hip height, full body and all equipment in frame with margin'
DREI = 'three-quarter front view at hip height, full body and all equipment in frame with margin'
MASCH = ('The machine is a complete, simplified, clearly recognizable gym machine in matte black and brushed steel, '
         'no logos, readable as a clear silhouette even at small size')

# Bewegung, Phase, Gerät, Kamera — je Motiv (Englisch für das Modell).
M = {
 'EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN': ('a barbell Romanian deadlift (hip hinge)', 'the bottom of the hip hinge: hips pushed far back behind the heels, shins almost vertical, knees only softly bent (about 15 to 20 degrees), torso hinged forward so the flat back is only about 30 to 40 degrees above horizontal, long neutral spine from tailbone to head, arms straight and vertical below the shoulders, the bar a hand width below the kneecaps in light contact with the shins. Clearly a hip hinge and not a conventional deadlift: the bar is far above the floor and the hips are high', f'Olympic barbell with one large black bumper plate on each side, fully visible, bar horizontal, pronated overhand grip just outside the thighs, {HAND}', 'strict 90-degree side profile at hip height so the hip angle, flat back and bar path are unmistakable, full body and full barbell in frame with margin'),
 'EX_CORE_107_UNTERARMSTUTZ': ('a forearm plank', 'a steady hold: elbows under the shoulders, forearms parallel on the ground, body in one straight line from head to heels, glutes and core braced, neck neutral', f'no equipment, {HAND}', SEITE),
 'EX_STR_BAR_005_BANKDRUCKEN': ('a barbell bench press', 'the bottom position: bar lightly touching the lower chest, forearms vertical, elbows about 45 to 70 degrees from the torso, shoulder blades retracted, feet flat on the floor, head, upper back and glutes on the bench', f'complete flat bench in matte black with steel frame and an Olympic barbell with one large black bumper plate on each side, fully visible, closed grip, {HAND}', 'side view slightly above bench height, full body, bench and barbell in frame with margin'),
 'EX_STR_ACC_018_KURZHANTEL_BANKDRUCKEN': ('a dumbbell bench press', 'the top position: dumbbells pressed above the chest with straight arms, dumbbells close together, feet flat on the floor, back on the bench', f'complete flat bench in matte black and two hexagonal black dumbbells, {HAND}', 'side view slightly above bench height, full body, bench and dumbbells in frame with margin'),
 'EX_STR_BAR_007_UBERKOPFDRUCKEN': ('a standing barbell overhead press', 'the lockout: bar directly over the mid-foot with arms fully extended, head slightly through the arms, ribs down, glutes and legs tight, feet hip-width', f'Olympic barbell with one black bumper plate on each side, fully visible, closed grip, {HAND}', SEITE),
 'EX_STR_ACC_025_WADENHEBEN_STEHEND': ('a standing calf raise on a step', 'the top position: balls of the feet on the edge of a low step, heels raised as high as possible, knees straight, body upright', f'a dumbbell in one hand at the side and a plain black low step platform, the other hand lightly holding nothing, {HAND}', SEITE),
 'EX_STR_BAR_006_VORGEBEUGTES_RUDERN': ('a barbell bent-over row', 'the top of the pull: torso hinged forward to about 45 degrees with a neutral flat back, knees softly bent, barbell pulled to the lower ribs, elbows behind the torso', f'Olympic barbell with one black bumper plate on each side, fully visible, pronated grip, {HAND}', SEITE),
 'EX_STR_ACC_028_FACE_PULL': ('a cable face pull', 'the end position: rope handle pulled toward the face at eye level, elbows high and wide, hands beside the ears, standing tall in a staggered stance', f'a complete cable tower with a rope attachment at upper chest height. {MASCH}, {HAND}', DREI),
 'EX_STR_ACC_022_BEINPRESSE': ('a 45-degree leg press', 'the bottom position: knees bent to about 90 degrees, feet flat and shoulder-width on the platform, lower back and hips in contact with the seat, hands holding the side handles', f'a complete 45-degree leg press machine with sled, platform, rails and weight plates. {MASCH}, {HAND}', 'strict side view of the whole machine with the athlete, everything in frame with margin'),
 'EX_STR_ACC_027_LATZUG_ZUR_BRUST': ('a lat pulldown', 'the bottom of the pull: bar pulled to the upper chest, elbows pointing down and slightly back, chest lifted, thighs under the knee pads, seated upright with a slight lean back', f'a complete lat pulldown machine with seat, knee pads, cable, weight stack and wide bar, pronated grip. {MASCH}, {HAND}', 'side view of the whole machine with the athlete, everything in frame with margin'),
 'EX_STR_BAR_003_KREUZHEBEN': ('a conventional barbell deadlift', 'the start position just before the pull: barbell on the floor over the mid-foot, shins angled slightly forward touching the bar, hips lower than shoulders but above the knees, neutral flat back, arms straight just outside the knees', f'Olympic barbell with one large black bumper plate on each side resting on an invisible floor line, fully visible, pronated grip, {HAND}', SEITE),
 'EX_STR_ACC_023_BEINBEUGER_LIEGEND': ('a lying leg curl', 'the top of the curl: lying face down on the machine, hips pressed into the pad, knees bent to about 90 degrees with the ankle pad behind the heels, hands holding the front handles', f'a complete lying leg curl machine with bench, leg roller pad and weight stack. {MASCH}, {HAND}', 'strict side view of the whole machine with the athlete, everything in frame with margin'),
 'EX_STR_ACC_031_TRIZEPSDRUCKEN_AM_KABEL': ('a cable triceps pushdown', 'the bottom position: elbows pinned to the sides, forearms pushed down to full elbow extension, upright torso with slight forward lean', f'a complete cable tower with a straight bar attachment at high position. {MASCH}, {HAND}', SEITE),
 'EX_STR_ACC_032_SEITHEBEN_MIT_KURZHANTELN': ('a dumbbell lateral raise', 'the top position: both arms raised out to the sides to shoulder height, elbows slightly bent, palms facing down, standing tall', f'two hexagonal black dumbbells, {HAND}', 'front view at chest height, full body and both dumbbells in frame with margin'),
 'EX_CORE_109_PALLOF_PRESS': ('a cable Pallof press (anti-rotation)', 'the press-out: standing side-on to the cable in an athletic stance, both hands holding the handle pressed straight out in front of the chest, arms extended, torso square and not rotating', f'a complete cable tower with a single handle at chest height, the cable running sideways to the hands. {MASCH}, {HAND}', 'front view of the athlete with the cable tower at the side, everything in frame with margin'),
 'EX_STR_ACC_029_BUTTERFLY_CABLE_FLY': ('a standing cable fly', 'the end position: hands brought together in front of the chest with slightly bent elbows, standing between two cable towers in a staggered stance', f'two complete cable towers, one at each side; each hand holds a single handle that is connected by a cable to the tower on its side. {MASCH}, {HAND}', 'front three-quarter view with both cable towers visible, everything in frame with margin'),
 'EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN': ('a standing dumbbell biceps curl', 'the top of the curl: both dumbbells curled to shoulder height, elbows close to the torso, upright posture, palms facing up', f'two hexagonal black dumbbells, {HAND}', DREI),
 'EX_BW_034_LIEGESTUTZ': ('a push-up', 'the bottom position: chest just above the floor line, elbows at about 45 degrees from the torso, hands under the shoulders, body in one straight line from head to heels', f'no equipment, {HAND}', SEITE),
 'EX_CORE_110_DEAD_BUG': ('a dead bug core exercise', 'lying on the back: lower back flat, one arm reaching straight overhead and the opposite leg extended just above the floor line, the other arm pointing to the ceiling and the other knee bent at 90 degrees above the hip', f'no equipment, {HAND}', 'side view slightly from above, full body in frame with margin'),
 'EX_STR_BAR_002_FRONTKNIEBEUGE': ('a barbell front squat', 'the bottom position: thighs at or slightly below parallel, torso upright, barbell resting on the front of the shoulders in a clean front rack, elbows high and pointing forward, heels flat', f'Olympic barbell with one large black bumper plate on each side, fully visible, bar horizontal, no squat rack and no stands, {HAND}', SEITE),
 'EX_STR_BAR_011_HIP_THRUST_BECKENHEBEN_MIT_L': ('a barbell hip thrust', 'the top position: upper back resting on the edge of a bench, hips fully extended so the body is straight from shoulders to knees, shins vertical, feet flat, chin tucked, hands holding the bar over the hips', f'a complete low flat bench in matte black and an Olympic barbell with black bumper plates and a black bar pad over the hips, {HAND}', SEITE),
 'EX_STR_ACC_020_SCHULTERDRUCKEN_MIT_KURZHANT': ('a seated dumbbell shoulder press', 'the top position: sitting upright on an upright bench, both dumbbells pressed overhead with straight arms', f'a plain upright bench in matte black without any rack or uprights and two hexagonal black dumbbells, {HAND}', DREI),
 'EX_KB_082_GOBLET_SQUAT': ('a kettlebell goblet squat', 'the bottom position: deep squat with thighs below parallel, torso upright, heels flat, elbows inside the knees, kettlebell held by the horns close to the chest', f'one black cast-iron kettlebell, {HAND}', DREI),
 'EX_BW_042_NORDIC_HAMSTRING_CURL': ('a Nordic hamstring curl', 'the middle of the lowering: kneeling on a black pad with the heels anchored under a padded bar, body straight from knees to head and leaning forward about 45 degrees, hands ready in front of the chest', f'a black kneeling pad and a low padded ankle anchor bar, {HAND}', SEITE),
 'EX_STR_BAR_017_STEP_UP': ('a dumbbell step-up', 'the top of the step: one foot on a plyo box with that leg nearly straight, the other foot just leaving the floor line, torso upright, dumbbells hanging at the sides', f'a black plyo box and two hexagonal black dumbbells, {HAND}', SEITE),
 'EX_KB_078_KETTLEBELL_SWING': ('a two-handed kettlebell swing', 'the top of the swing: hips fully extended, standing tall, arms straight holding the kettlebell at chest height, glutes tight', f'one black cast-iron kettlebell, {HAND}', SEITE),
 'EX_STR_ACC_019_EINARMIGES_KURZHANTEL_RUDERN': ('a one-arm dumbbell row', 'the top of the row: one knee and one hand on a flat bench, back flat and parallel to the floor, the dumbbell pulled to the hip with the elbow behind the torso', f'a complete flat bench in matte black and one hexagonal black dumbbell, {HAND}', SEITE),
 'EX_BW_044_BURPEE': ('a burpee', 'the jump at the top: body fully extended in the air just above the floor line, arms reaching straight overhead, a single clear moment', f'no equipment, {HAND}', DREI),
 'EX_BW_046_EINBEINIGE_BECKENHEBUNG': ('a single-leg glute bridge', 'the top position: lying on the back, one foot flat with the knee bent, the other leg extended straight in line with the thigh, hips lifted so shoulders, hips and knee form a straight line, arms on the floor line', f'no equipment, {HAND}', SEITE),
 'EX_STR_ACC_026_KABEL_RUDERN_SITZEND': ('a seated cable row', 'the end of the pull: seated upright with feet on the foot plate, close-grip handle pulled to the belly, elbows behind the torso, chest up', f'a complete seated cable row machine with seat, foot plate, cable and close-grip handle held in both hands and connected to the cable. {MASCH}, {HAND}', 'strict side view of the whole machine with the athlete, everything in frame with margin'),
 'EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL': ('an inverted row (Australian pull-up)', 'the top of the pull: hanging under a horizontal bar at hip height, body straight from heels to head, heels on the floor line, chest pulled to the bar, overhand grip', f'a black steel bar on a simple black rack, complete and visible, {HAND}', SEITE),
 'EX_SPD_089_SLED_PUSH_PROWLER_PUSH': ('a sled push (prowler push)', 'a driving step: strong forward lean, arms extended holding the upright poles, one knee driving forward', f'a complete black steel push sled with two upright poles and weight plates, no logos, {HAND}', SEITE),
 'EX_CORE_111_BIRD_DOG': ('a bird dog', 'on hands and knees: one arm reaching straight forward and the opposite leg extended straight back, both level with the torso, back flat', f'no equipment, {HAND}', SEITE),
 'EX_STR_BAR_009_SUMO_KREUZHEBEN': ('a sumo deadlift', 'the start position: very wide stance with toes turned out, hands gripping the bar inside the knees, hips low, torso upright, arms straight, barbell on the floor line', f'Olympic barbell with one large black bumper plate on each side, fully visible, {HAND}', 'front three-quarter view at hip height, full body and full barbell in frame with margin'),
 'EX_MOB_106_AKTIVE_BEINSCHWINGEN': ('a dynamic front leg swing', 'the top of the swing: standing on one leg, the other leg swung forward to about hip height with a straight knee, one hand lightly on a black wall-mounted support rail for balance', f'a short black support rail, {HAND}', SEITE),
 'EX_STR_BAR_014_PAUSEN_KNIEBEUGE': ('a barbell pause squat', 'the paused bottom position: thighs parallel to the floor line, torso inclined about 40 degrees with a neutral back, knees over the toes, heels flat, barbell high on the upper back', f'Olympic barbell with one large black bumper plate on each side, fully visible, bar horizontal, closed grip, no squat rack and no stands, {HAND}', SEITE),
 'EX_BW_043_BULGARISCHE_SPLIT_KNIEBEUGE': ('a dumbbell Bulgarian split squat', 'the bottom position: rear foot laces-down on a flat bench, front shin nearly vertical, front thigh parallel to the floor line, torso upright, dumbbells hanging at the sides', f'a complete flat bench in matte black and two hexagonal black dumbbells, {HAND}', SEITE),
 'EX_CORE_108_AB_WHEEL_ROLLOUT': ('an ab wheel rollout', 'the extended position: kneeling, arms straight overhead in line with the body, the wheel rolled far forward, hips extended, core braced, back neutral', f'a black ab wheel with two handles, {HAND}', SEITE),
 'EX_KB_085_FARMERS_WALK': ('a farmer\'s walk', 'walking tall mid-stride: one heavy kettlebell in each hand at the sides, shoulders level, torso upright', f'two black cast-iron kettlebells, {HAND}', DREI),
 'EX_PLYO_052_BOX_JUMP': ('a box jump', 'the landing: both feet on top of a plyo box in a quarter squat, knees over toes, arms forward for balance', f'a black plyo box, {HAND}', SEITE),
 'EX_BW_048_HOLLOW_BODY_HOLD': ('a hollow body hold', 'lying on the back: lower back pressed down, shoulders and straight legs lifted slightly above the floor line, arms extended overhead, body forming a shallow banana shape', f'no equipment, {HAND}', SEITE),
 'EX_STR_BAR_010_GOOD_MORNING': ('a barbell good morning', 'the bottom of the hinge: barbell on the upper back, hips pushed back, knees softly bent, torso nearly parallel to the floor line with a neutral flat back', f'Olympic barbell with one black bumper plate on each side, fully visible, {HAND}', SEITE),
 'EX_MOB_097_WORLD_S_GREATEST_STRETCH': ("the world's greatest stretch", 'a deep forward lunge with the back knee off the floor line, the inside hand on the floor beside the front foot, the other arm rotated and reaching straight up to the ceiling, chest opened to the side', f'no equipment, {HAND}', DREI),
 'EX_COND_122_BATTLE_ROPES': ('battle rope waves', 'an athletic half squat, both arms lifted at the top of a double wave, the ropes forming a clear wave in front of the athlete', f'two thick black battle ropes, the near ends in the hands, the ropes trailing out of frame, {HAND}', SEITE),
 'EX_COND_123_WALL_BALLS': ('a wall ball throw', 'the release: standing fully extended on the toes, arms reaching up, the ball just leaving the hands above the head', f'one black medicine ball, no wall, no target, {HAND}', SEITE),
 'EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION': ('a deep squat hold', 'a relaxed deep squat: hips low between the heels, heels flat, torso upright, elbows inside the knees with hands together in front of the chest', f'no equipment, {HAND}', DREI),
 'EX_OLY_070_HANG_POWER_CLEAN': ('a hang power clean', 'the catch: barbell received in the front rack on the shoulders, elbows high and forward, knees and hips slightly bent in a quarter squat', f'Olympic barbell with one large black bumper plate on each side, fully visible, {HAND}', SEITE),
 'EX_OLY_076_FRONT_SQUAT_THRUSTER': ('a barbell thruster', 'the top of the drive: standing fully extended, barbell pressed overhead with straight arms, bar over the mid-foot', f'Olympic barbell with one black bumper plate on each side, fully visible, no squat rack and no stands, {HAND}', SEITE),
 'EX_PLYO_063_MEDIZINBALL_ROTATIONSWURF_SE': ('a rotational medicine ball scoop toss', 'the loading phase: athletic stance side-on, hips and torso rotated away, medicine ball held at hip height on the back side, arms almost straight', f'one black medicine ball, {HAND}', DREI),
 'EX_SPD_090_5_10_5_SHUTTLE_RUN': ('a 5-10-5 pro agility shuttle', 'the change of direction: low athletic side shuffle position, outside foot planted wide, hips low, one hand reaching down toward the floor line', f'no equipment, {HAND}', 'front view at hip height, full body in frame with margin'),
 'EX_COND_126_BOX_STEP_OVERS': ('a dumbbell box step-over', 'standing tall on top of a plyo box with both feet, dumbbells hanging at the sides, about to step down the far side', f'a black plyo box and two hexagonal black dumbbells, {HAND}', SEITE),
 'EX_MOB_102_COUCH_STRETCH': ('a couch stretch (hip flexor stretch)', 'the back knee on a black pad close to a bench, the rear shin resting up against the bench, the front foot flat ahead with the knee at 90 degrees, torso upright, hands on the front knee', f'a black flat bench and a black kneeling pad, {HAND}', SEITE),
 'EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_': ('a knee-to-wall ankle dorsiflexion mobilization', 'half-kneeling: front foot flat, the front knee pushed forward well past the toes with the heel down, hands on the front knee', f'a black kneeling pad, no wall, {HAND}', SEITE),
 'EX_MOB_105_BAND_SHOULDER_DISLOCATE': ('a resistance band shoulder pass-through', 'standing tall with a wide grip on a band held straight overhead, arms fully extended', f'one plain black resistance band, {HAND}', 'front view at chest height, full body in frame with margin'),
 'EX_BW_049_SEITSTUTZ': ('a side plank', 'on one forearm with the elbow under the shoulder, feet stacked, body in one straight line, the top arm resting on the hip', f'no equipment, {HAND}', 'front view of the athlete in side plank, full body in frame with margin'),
 'EX_KB_081_TURKISH_GET_UP': ('a Turkish get-up', 'the tall sit phase: seated on the floor line, supported on one straight arm, the other arm holding the kettlebell straight up overhead with eyes on the bell, one knee bent', f'one black cast-iron kettlebell, {HAND}', DREI),
 'EX_STR_ACC_021_GOBLET_SQUAT': ('a dumbbell goblet squat', 'the bottom position: deep squat with thighs below parallel, torso upright, heels flat, one dumbbell held vertically by one end close to the chest', f'one hexagonal black dumbbell, {HAND}', DREI),
 'EX_PLYO_064_SEILSPRINGEN': ('jumping rope', 'the flight phase: feet just above the floor line, knees softly bent, the rope passing under the feet, elbows close to the sides', f'a plain black jump rope with black handles, {HAND}', DREI),
 'EX_PLYO_061_PLYO_LIEGESTUTZ': ('a plyometric push-up', 'the flight phase: body straight and pushed up into the air with the hands just off the floor line, palms open', f'no equipment, {HAND}', SEITE),
 'EX_PLYO_062_MEDIZINBALL_UBERKOPF_WURF_NA': ('an overhead medicine ball throw', 'the wind-up: standing in a staggered stance, medicine ball held overhead with both hands behind the head, body slightly arched like a bow', f'one black medicine ball, {HAND}', SEITE),
 'EX_MOB_101_OPEN_BOOK': ('an open book thoracic rotation', 'lying on the side with knees bent and stacked, the bottom arm straight forward on the floor line, the top arm opened across to the other side with the chest rotated toward the ceiling', f'no equipment, {HAND}', 'view from slightly above, full body in frame with margin'),
 'EX_CORE_113_LANDMINE_ROTATION': ('a landmine rotation', 'the end of the rotation: athletic stance, arms straight, holding the free end of a barbell anchored in a landmine at one side of the hips, torso rotated', f'an Olympic barbell with one black plate on the free end and a black landmine base at the other end, fully visible, {HAND}', DREI),
 'EX_CORE_115_SUITCASE_CARRY': ('a suitcase carry', 'walking tall mid-stride with one heavy kettlebell in one hand only, shoulders level, torso upright and not leaning', f'one black cast-iron kettlebell, {HAND}', DREI),
}

# Nachbesserung nach der Sichtprüfung von Los 1 (KI-Sichtprüfung, keine
# sportfachliche Freigabe). Ersetzt Phase, Gerät oder Kamera der ersten Fassung.
KORREKTUR = {
 'EX_STR_BAR_005_BANKDRUCKEN': ('the bottom position: the bar resting lightly on the lower chest at the nipple line (not over the neck or face), forearms vertical directly under the bar, elbows below the bar and about 60 degrees from the torso, shoulder blades retracted, feet flat on the floor', None, 'strict 90-degree side view at bench height so the bar touching the lower chest is unmistakable, full body, bench and barbell in frame with margin'),
 'EX_STR_BAR_006_VORGEBEUGTES_RUDERN': ('the top of the pull: torso hinged forward to about 40 degrees above horizontal with a flat back, knees softly bent, the barbell pulled all the way up so it touches the lower ribs, elbows bent to about 90 degrees and driven up behind the back, the bar clearly far above the knees and close to the body', None, None),
 'EX_STR_ACC_023_BEINBEUGER_LIEGEND': ('the top of the curl: lying face down on the machine, hips pressed into the pad, knees bent to 90 degrees so the lower legs point straight up to the ceiling, the padded roller resting on the back of the lower legs just above the heels, hands holding the front handles', None, None),
 'EX_STR_ACC_031_TRIZEPSDRUCKEN_AM_KABEL': ('the bottom position: standing close in front of the cable tower facing it, both hands holding the straight bar attachment at thigh level, the cable running straight up from the bar to the high pulley, elbows pinned to the sides, arms fully extended, upright torso with slight forward lean', 'a complete cable tower with a high pulley; the straight bar attachment is held in both hands and connected to the cable. ' + MASCH + ', ' + HAND, None),
 'EX_STR_ACC_032_SEITHEBEN_MIT_KURZHANTELN': ('the top position: both arms raised out to the sides to exactly shoulder height, arms nearly straight and horizontal with only a slight bend in the elbows, the dumbbells level with the shoulders and not above the head, palms facing the floor, standing tall', None, None),
}

# Zweite Nachbesserung: Die Ablageständer ziehen die Stange über den Hals —
# daher eine freie Flachbank ohne Ständer.
KORREKTUR2 = {
 'EX_STR_BAR_005_BANKDRUCKEN': ('the bottom position: the bar touching the middle of the chest at the nipple line, clearly below the shoulders and far from the neck and face, forearms vertical directly under the bar, elbows below the bench line and about 60 degrees from the torso, shoulder blades retracted, feet flat on the floor', f'a plain flat bench in matte black without any rack, uprights or J-hooks, and an Olympic barbell with one large black bumper plate on each side, fully visible, closed grip, {HAND}', 'strict 90-degree side view at bench height, full body, bench and barbell in frame with margin'),
}

# Los 2, nach Sichtprüfung verworfen (Kontaktbogen los2): Phase, Gerät oder
# Technikbild passten nicht. Aktive Beinschwingen (Knie gebeugt statt
# gestreckt) wird ohne Nachschuss aussortiert, um Budget für Los 3 zu halten.
KORREKTUR_LOS2 = {
    'EX_KB_078_KETTLEBELL_SWING': ('the top of the swing: hips and knees fully extended, standing tall, both arms straight and roughly horizontal, the kettlebell floating in front of the body at chest height, clearly far away from the hips', None, 'clean side view at hip height, full body and kettlebell in frame with margin'),
    'EX_CORE_108_AB_WHEEL_ROLLOUT': ('the extended position: kneeling on the floor line, the ab wheel resting on the floor line far in front of the knees, arms straight and reaching forward, the torso long and low, close to parallel to the floor line, back neutral', 'a black ab wheel with two handles, the wheel touching the floor line, hands on the handles, ' + HAND, None),
    'EX_STR_BAR_002_FRONTKNIEBEUGE': ('the bottom position: thighs at or slightly below parallel, torso upright, barbell resting on the front deltoids in a front rack, fingertips under the bar, elbows lifted high so the upper arms point straight forward and are parallel to the floor line, heels flat', None, None),
    'EX_BW_049_SEITSTUTZ': ('the hold: lying on one side supported on the forearm, elbow directly under the shoulder, forearm flat on the floor line, feet stacked, hips lifted so the body forms one straight line, the top arm reaching straight up to the ceiling', None, 'clean side view facing the camera at floor height, full body in frame with margin'),
}

# Los 3 / 2. Nachschuss: Frontablage kam zweimal mit hängenden Ellbogen
# (Dreiviertelansicht trotz Vorgabe). Letzter Versuch in strenger
# Seitenansicht; scheitert er, bleiben beide ohne Freisteller.
KORREKTUR_FRONTABLAGE = {
    'EX_STR_BAR_002_FRONTKNIEBEUGE': ('the bottom of a deep front squat in an Olympic weightlifting front rack: the bar sits on the front of the shoulders touching the throat, the elbows are pushed far forward in front of the bar and point straight ahead at shoulder height, the upper arms are horizontal, only the fingertips touch the bar, torso upright, thighs below parallel, heels flat', None, 'strict 90-degree side profile view, the athlete facing left, full body and barbell in frame with margin'),
    'EX_OLY_070_HANG_POWER_CLEAN': ('the catch of a power clean in an Olympic weightlifting front rack: the bar sits on the front of the shoulders touching the throat, the elbows are pushed far forward in front of the bar and point straight ahead at shoulder height, the upper arms are horizontal, only the fingertips touch the bar, hips and knees bent in a shallow quarter squat, torso upright', None, 'strict 90-degree side profile view, the athlete facing left, full body and barbell in frame with margin'),
}

def prompt_korrektur(key: str, k: dict | None = None) -> str:
    was, phase, geraet, kamera = M[key]
    p2, g2, k2 = (k or KORREKTUR)[key]
    return (f'Photorealistic studio photograph of a single adult male athlete performing {was}, shown at {p2 or phase}. '
            f'Equipment: {g2 or geraet}. Camera: {k2 or kamera}. {ATHLET}')

def prompt(key: str) -> str:
    was, phase, geraet, kamera = M[key]
    return (f'Photorealistic studio photograph of a single adult male athlete performing {was}, shown at {phase}. '
            f'Equipment: {geraet}. Camera: {kamera}. {ATHLET}')

if __name__ == '__main__':
    offen = [z for z in zeilen if z[7] in 'AB']
    offen.sort(key=lambda z: -int(z[6]))
    ids = [z[0] for z in offen]
    los1 = [i for i in ids if i not in NACH][:GROESSE[0] - len(VOR)]
    los1 = [i for i in ids if i in los1 or i in VOR]
    rest = [i for i in ids if i not in los1]
    lose = [los1, rest[:GROESSE[1]], rest[GROESSE[1]:]]
    alle = [i for l in lose for i in l]
    assert sorted(alle) == sorted(ids) and len(alle) == 62, 'jede offene Übung genau einmal'
    assert all(v in los1 for v in VOR) and not any(n in los1 for n in NACH)
    info = {z[0]: z for z in offen}
    summe = sum(int(z[6]) for z in offen)
    prompts = {}
    md = ['# Serienplan Übungsfreisteller (R9)', '',
          'Erzeugt von `design/redesign/r9/serie.py`. R9-Vorgabe: Pallof Press, Dead Bug und Burpee in Los 1 vorgezogen;',
          'Butterfly, Bizepscurl und Liegestütz nach Los 2. Sonst nach Planverwendung. Jede der 62 offenen Übungen genau einmal.', '',
          f'- Planverwendungen der offenen Übungen: **{summe}**',
          '- Zusätzlich: Rumänisches Kreuzheben, verbesserte Fassung (R9, Pilot ersetzt).', '']
    for b, los in enumerate(lose, 1):
        anteil = sum(int(info[i][6]) for i in los)
        md += [f'## Los {b} ({len(los)} Motive, {anteil} Planverwendungen = {round(100 * anteil / summe)} %)', '',
               '| Nr | Kennung | Name | Bildschlüssel | Prio | Planverw. | Motiv / Phase |', '|---:|---|---|---|:-:|---:|---|']
        for i in los:
            z = info[i]
            schluessel = z[3] or z[0]
            nr = alle.index(i) + 1
            md.append(f'| {nr} | `{i}` | {z[1].strip()} | `{schluessel}` | {z[7]} | {z[6]} | {PHASE_DE[i]} |')
            prompts[i] = {'los': b, 'nr': nr, 'schluessel': schluessel, 'name': z[1].strip(), 'request_id': f'kydon-r9-{nr:02d}-{schluessel[:40].lower()}-01', 'prompt': prompt(i)}
        md.append('')
    prompts['EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN'] = {'los': 1, 'nr': 0, 'schluessel': 'romanian_deadlift', 'name': 'Rumänisches Kreuzheben (RDL), R9-Fassung', 'request_id': 'kydon-r9-00-romanian_deadlift-02', 'prompt': prompt('EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN')}
    for i in KORREKTUR:
        prompts[i + '#2'] = {**prompts[i], 'request_id': prompts[i]['request_id'][:-3] + '-02', 'prompt': prompt_korrektur(i), 'korrektur': True}
    for i in KORREKTUR2:
        prompts[i + '#3'] = {**prompts[i], 'request_id': prompts[i]['request_id'][:-3] + '-03', 'prompt': prompt_korrektur(i, KORREKTUR2), 'korrektur': True}
    for i in KORREKTUR_LOS2:
        prompts[i + '#2'] = {**prompts[i], 'request_id': prompts[i]['request_id'][:-3] + '-02', 'prompt': prompt_korrektur(i, KORREKTUR_LOS2), 'korrektur': True}
    for i in KORREKTUR_FRONTABLAGE:
        n = '#3' if i in KORREKTUR_LOS2 else '#2'
        prompts[i + n] = {**prompts[i], 'request_id': prompts[i]['request_id'][:-3] + '-0' + n[1], 'prompt': prompt_korrektur(i, KORREKTUR_FRONTABLAGE), 'korrektur': True}
    fehlt = [i for i in ids if i not in M]
    assert not fehlt, fehlt
    (R9 / 'serienplan.md').write_text('\n'.join(md), encoding='utf-8')
    (R9 / 'prompts.json').write_text(json.dumps(prompts, ensure_ascii=False, indent=2), encoding='utf-8')
    print([len(l) for l in lose], summe, len(prompts))
