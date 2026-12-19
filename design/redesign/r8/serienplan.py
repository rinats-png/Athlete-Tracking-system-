"""R8: Serienplan der Freisteller für die in Programmplänen verwendeten
Übungen (Prio A und B aus design/redesign/r7/bildtabelle.md). Schreibt
design/redesign/r8/serienplan.md. Keine Generierung — die Serie ist bis
zur visuellen Freigabe gesperrt.

Aufruf: python3 design/redesign/r7/bildtabelle.py && python3 design/redesign/r8/serienplan.py
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
tab = (ROOT / 'design/redesign/r7/bildtabelle.md').read_text(encoding='utf-8')
zeilen = re.findall(r"^\| \d+ \| `(EX_\w+)` \| ([^|]+) \| (\w+) \| (?:`(\w+)`|—) \| (ja|—) \| (ja|—) \| (\d+) \| ([FABC]) \|$", tab, re.M)

# Eine klar lesbare Bewegungsphase je Motiv (Pilotvorlage: dieselbe Person,
# dunkle neutrale Kleidung, freigestellt, vollständiges Gerät).
PHASE = {
    'EX_STR_BAR_002_FRONTKNIEBEUGE': 'Tiefste Position, Hantel in Frontablage auf den Schultern, Ellbogen hoch, Oberkörper aufrecht',
    'EX_STR_BAR_003_KREUZHEBEN': 'Startposition: Hantel über dem Mittelfuß, Griff schulterbreit, Rücken neutral, Hüfte über Kniehöhe',
    'EX_STR_BAR_005_BANKDRUCKEN': 'Hantel knapp über der Brust auf der Flachbank, Füße am Boden, Unterarme senkrecht',
    'EX_STR_BAR_006_VORGEBEUGTES_RUDERN': 'Oberkörper ca. 45° vorgeneigt, Hantel zum Bauch gezogen, Rücken neutral',
    'EX_STR_BAR_007_UBERKOPFDRUCKEN': 'Stehend, Hantel über Kopf ausgestreckt, Kopf durch die Arme, Rumpf gespannt',
    'EX_STR_BAR_009_SUMO_KREUZHEBEN': 'Startposition mit weitem Stand, Zehen nach außen, Griff innerhalb der Knie',
    'EX_STR_BAR_010_GOOD_MORNING': 'Hantel auf dem oberen Rücken, Hüfte gebeugt, Oberkörper nahezu waagerecht, Knie leicht gebeugt',
    'EX_STR_BAR_011_HIP_THRUST_BECKENHEBEN_MIT_L': 'Schultern auf der Bank, Hüfte gestreckt, Hantel mit Polster auf dem Becken',
    'EX_STR_BAR_014_PAUSEN_KNIEBEUGE': 'Wie Kniebeuge-Pilot (Haltepunkt unten); Bild des Piloten mitnutzen prüfen',
    'EX_STR_BAR_017_STEP_UP': 'Ein Fuß auf dem Kasten, Körper aufgerichtet, Kurzhanteln seitlich',
    'EX_STR_ACC_018_KURZHANTEL_BANKDRUCKEN': 'Flachbank, Kurzhanteln oben über der Brust, Arme gestreckt',
    'EX_STR_ACC_019_EINARMIGES_KURZHANTEL_RUDERN': 'Knie und Hand auf der Bank, Kurzhantel zur Hüfte gezogen',
    'EX_STR_ACC_020_SCHULTERDRUCKEN_MIT_KURZHANT': 'Sitzend, Kurzhanteln über Kopf ausgestreckt',
    'EX_STR_ACC_021_GOBLET_SQUAT': 'Tiefe Position, Kurzhantel senkrecht vor der Brust',
    'EX_STR_ACC_022_BEINPRESSE': '45°-Beinpresse vollständig, Knie gebeugt, Füße schulterbreit auf der Platte',
    'EX_STR_ACC_023_BEINBEUGER_LIEGEND': 'Gerät vollständig, bäuchlings, Fersen zum Gesäß gebeugt',
    'EX_STR_ACC_025_WADENHEBEN_STEHEND': 'Ballen auf Stufe/Gerät, Fersen maximal gehoben',
    'EX_STR_ACC_026_KABEL_RUDERN_SITZEND': 'Sitzend am Kabelzug, enger Griff zum Bauch gezogen, Oberkörper aufrecht',
    'EX_STR_ACC_027_LATZUG_ZUR_BRUST': 'Sitzend am Latzug, Stange zur oberen Brust gezogen',
    'EX_STR_ACC_028_FACE_PULL': 'Stehend, Seil auf Gesichtshöhe gezogen, Ellbogen hoch und außen',
    'EX_STR_ACC_029_BUTTERFLY_CABLE_FLY': 'Zwischen zwei Kabelsäulen, Hände vor der Brust zusammengeführt',
    'EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN': 'Stehend, Kurzhanteln auf Schulterhöhe gecurlt, Ellbogen am Körper',
    'EX_STR_ACC_031_TRIZEPSDRUCKEN_AM_KABEL': 'Stehend am Kabel, Arme gestreckt nach unten, Ellbogen am Körper',
    'EX_STR_ACC_032_SEITHEBEN_MIT_KURZHANTELN': 'Stehend, Arme seitlich auf Schulterhöhe, Ellbogen leicht gebeugt',
    'EX_BW_034_LIEGESTUTZ': 'Untere Position, Brust knapp über dem Boden, Körper gerade',
    'EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL': 'Unter einer Stange, Körper gerade, Brust zur Stange gezogen',
    'EX_BW_042_NORDIC_HAMSTRING_CURL': 'Kniend, Fersen fixiert, Körper gerade halb nach vorn abgesenkt',
    'EX_BW_043_BULGARISCHE_SPLIT_KNIEBEUGE': 'Hinterer Fuß auf der Bank, vorderes Knie gebeugt, tiefe Position',
    'EX_BW_044_BURPEE': 'Sprungphase mit gestreckten Armen über Kopf (eine Phase, keine Folge)',
    'EX_BW_046_EINBEINIGE_BECKENHEBUNG': 'Rückenlage, ein Bein gestreckt in Verlängerung, Hüfte gehoben',
    'EX_BW_048_HOLLOW_BODY_HOLD': 'Rückenlage, Schultern und Beine angehoben, Arme über Kopf',
    'EX_BW_049_SEITSTUTZ': 'Seitstütz auf dem Unterarm, Körper in einer Linie',
    'EX_COND_122_BATTLE_ROPES': 'Halbe Kniebeuge, beide Seile in Wellenbewegung (Arme oben)',
    'EX_COND_123_WALL_BALLS': 'Aus der Hocke gestreckt, Ball verlässt die Hände nach oben (Wand angedeutet weglassen)',
    'EX_COND_126_BOX_STEP_OVERS': 'Auf dem Kasten stehend, Kurzhanteln seitlich, Schritt über den Kasten',
    'EX_CORE_107_UNTERARMSTUTZ': 'Unterarmstütz, Körper in einer Linie',
    'EX_CORE_108_AB_WHEEL_ROLLOUT': 'Kniend, Bauchrad weit nach vorn gerollt, Rumpf gespannt',
    'EX_CORE_109_PALLOF_PRESS': 'Seitlich zum Kabel, Griff vor der Brust nach vorn gestreckt',
    'EX_CORE_110_DEAD_BUG': 'Rückenlage, gegengleicher Arm und gegengleiches Bein gestreckt',
    'EX_CORE_111_BIRD_DOG': 'Vierfüßlerstand, gegengleicher Arm und Bein waagerecht gestreckt',
    'EX_CORE_113_LANDMINE_ROTATION': 'Hantelende vor dem Körper, zur Seite rotiert, Arme gestreckt',
    'EX_CORE_115_SUITCASE_CARRY': 'Gehend, eine Kettlebell einseitig, Rumpf aufrecht',
    'EX_KB_078_KETTLEBELL_SWING': 'Kettlebell auf Brusthöhe, Hüfte gestreckt, Arme gestreckt',
    'EX_KB_081_TURKISH_GET_UP': 'Mittlere Phase: auf einer Hand abgestützt, Kettlebell senkrecht über Kopf',
    'EX_KB_082_GOBLET_SQUAT': 'Tiefe Position, Kettlebell am Griff vor der Brust (Motiv für beide Goblet-Einträge)',
    'EX_KB_085_FARMERS_WALK': 'Gehend, je eine Kettlebell seitlich, aufrecht',
    'EX_MOB_097_WORLD_S_GREATEST_STRETCH': 'Ausfallschritt, Hand innen am Boden, anderer Arm nach oben rotiert',
    'EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION': 'Tiefe Hocke, Fersen am Boden, Ellbogen innen an den Knien',
    'EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_': 'Halbkniestand, vorderes Knie Richtung Wand geschoben (Wand weglassen)',
    'EX_MOB_101_OPEN_BOOK': 'Seitlage, Knie gebeugt, oberer Arm zur Gegenseite geöffnet',
    'EX_MOB_102_COUCH_STRETCH': 'Hinteres Schienbein an erhöhter Fläche, vorderer Fuß aufgestellt, Oberkörper aufrecht',
    'EX_MOB_105_BAND_SHOULDER_DISLOCATE': 'Stehend, Band mit weitem Griff über Kopf, Arme gestreckt',
    'EX_MOB_106_AKTIVE_BEINSCHWINGEN': 'Stehend, ein Bein vorn hochgeschwungen (eine Phase)',
    'EX_OLY_070_HANG_POWER_CLEAN': 'Fangposition: Hantel in Frontablage, Knie leicht gebeugt',
    'EX_OLY_076_FRONT_SQUAT_THRUSTER': 'Streckphase: Hantel über Kopf, Körper gestreckt',
    'EX_PLYO_052_BOX_JUMP': 'Landung auf dem Kasten in halber Hocke',
    'EX_PLYO_061_PLYO_LIEGESTUTZ': 'Abdruckphase, Hände knapp über dem Boden',
    'EX_PLYO_062_MEDIZINBALL_UBERKOPF_WURF_NA': 'Ball über Kopf mit gestreckten Armen, kurz vor dem Abwurf',
    'EX_PLYO_063_MEDIZINBALL_ROTATIONSWURF_SE': 'Seitlich, Ball auf Hüfthöhe, Rumpf in Rotation',
    'EX_PLYO_064_SEILSPRINGEN': 'Schwebephase, Seil unter den Füßen',
    'EX_SPD_089_SLED_PUSH_PROWLER_PUSH': 'Schlitten vollständig, Arme gestreckt an den Stangen, starke Vorlage',
    'EX_SPD_090_5_10_5_SHUTTLE_RUN': 'Richtungswechsel: tiefe Seitposition, Hand Richtung Boden',
}

if __name__ == '__main__':  # R9 liest nur PHASE
    offen = [z for z in zeilen if z[7] in 'AB']
    offen.sort(key=lambda z: -int(z[6]))
    summe = sum(int(z[6]) for z in offen)
    fehlt = [z[0] for z in offen if z[0] not in PHASE]
    assert not fehlt, fehlt

    GROESSE = (20, 21, 21)
    lines = ['# Serienplan Übungsfreisteller (R8)', '',
             'Erzeugt von `design/redesign/r8/serienplan.py` aus `design/redesign/r7/bildtabelle.md`. **Gesperrt bis zur visuellen Freigabe der Piloten.**', '',
             f'- Offene Planübungen: **{len(offen)}** (A ohne Bild: {sum(1 for z in offen if z[7]=="A")}, B nur Sequenz: {sum(1 for z in offen if z[7]=="B")}); fertig: 3 Piloten',
             f'- Planverwendungen der offenen Übungen: **{summe}**', '']
    start = 0
    for b, n in enumerate(GROESSE, 1):
        teil = offen[start:start + n]
        anteil = sum(int(z[6]) for z in teil)
        lines += [f'## Los {b} ({len(teil)} Motive, {anteil} Planverwendungen = {round(100 * anteil / summe)} %)', '',
                  '| Nr | Kennung | Name | Bildschlüssel | Prio | Planverw. | Motiv / Phase |', '|---:|---|---|---|:-:|---:|---|']
        for i, z in enumerate(teil, start + 1):
            schluessel = z[3] or z[0]
            lines.append(f'| {i} | `{z[0]}` | {z[1].strip()} | `{schluessel}` | {z[7]} | {z[6]} | {PHASE[z[0]]} |')
        lines.append('')
        start += n
    (ROOT / 'design/redesign/r8/serienplan.md').write_text('\n'.join(lines), encoding='utf-8')
    print(len(offen), summe)
