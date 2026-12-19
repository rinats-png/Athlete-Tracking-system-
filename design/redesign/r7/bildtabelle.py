"""Zuordnungstabelle Übung → Bild (R7). Liest nur den Quellstand, schreibt
`design/redesign/r7/bildtabelle.md`. Aufruf aus dem Projektordner:

    python3 design/redesign/r7/bildtabelle.py
"""
import collections
import glob
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
src = lambda p: (ROOT / p).read_text(encoding='utf-8')

reg = json.loads(src('src/data/library/exerciseRegistry.json'))
legacy = dict(re.findall(r"\n  (\w+): '(EX_[A-Z0-9_]+)'", src('src/data/library/legacyExerciseMap.ts')))
r2l = {v: k for k, v in legacy.items()}
# Je Liste nur ihren eigenen Block lesen (R8: Freisteller-Schlüssel stehen
# auch in der Sequenzliste, dürfen dort aber nicht abgezogen werden).
block = lambda name: src('src/data/exerciseImages.ts').split(name, 1)[-1].split('])', 1)[0]
keys = set(re.findall(r"^  '(\w+)',", block('EXERCISE_IMAGE_KEYS'), re.M))
cutouts = set(re.findall(r"^  '(\w+)',", block('EXERCISE_CUTOUT_KEYS'), re.M))
catalog = re.findall(r"^  E\('(\w+)', '([^']+)'", src('src/data/exercises.ts'), re.M)

# Verwendung in den Programmplänen (volle Kennung oder Kurzform EX_MOB_097).
use = collections.Counter()
short = {re.match(r'(EX_[A-Z]+(?:_[A-Z]+)?_\d{3})', e['id']).group(1): e['id'] for e in reg}
for f in glob.glob(str(ROOT / 'src/data/library/plans/*.json')):
    for m in re.findall(r'EX_[A-Z0-9_]+', Path(f).read_text(encoding='utf-8')):
        use[m if m in {e['id'] for e in reg} else short.get(m, m)] += 1


def prio(has_img: bool, n: int, cut: bool = False) -> str:
    if cut:
        return 'F'
    if n and not has_img:
        return 'A'
    if n:
        return 'B'
    return 'C'


rows = []
for e in reg:
    l = r2l.get(e['id'], '')
    seq = l if l in keys else ''
    # Kanonischer Bildschlüssel (src/data/exerciseImages.ts exerciseImageKey):
    # alter Schlüssel, sonst die Datenbankkennung.
    rows.append((e['id'], e['name'], e['category'], l, seq, use.get(e['id'], 0), (l or e['id']) in cutouts))

mapped = set(legacy)
extra = [(k, n) for k, n in catalog if k not in mapped]

lines = [
    '# Zuordnung Übung → Bild (R7, Stand R8)',
    '',
    'Erzeugt von `design/redesign/r7/bildtabelle.py` aus dem Quellstand. Nicht von Hand ändern.',
    '',
    f'- Übungsdatenbank (`exerciseRegistry.json`): **{len(reg)}** Übungen',
    f'- Bewegungssequenzen `public/testbilder/U_<key>.jpg`: **{len(keys)}** Schlüssel (alter Katalog `data/exercises.ts`, {len(catalog)} Übungen)',
    f'- Direkte Zuordnung Datenbank ↔ alter Katalog (`legacyExerciseMap.ts`): **{len(legacy)}**',
    f'- Datenbankübungen mit Sequenzbild: **{sum(1 for r in rows if r[4])}**, ohne: **{sum(1 for r in rows if not r[4])}**',
    f'- In Programmplänen verwendet: **{sum(1 for r in rows if r[5])}** Datenbankübungen, davon ohne Bild **{sum(1 for r in rows if r[5] and not r[4])}**',
    f'- Sequenzbilder ohne Datenbank-Gegenstück (nur alter Katalog, Logs, Import, Suche): **{len(extra)}**',
    f'- Freigestellte Vorschaubilder (`public/uebungen/<schlüssel>-<80|128|184|276>.webp`): **{len(cutouts)}** ({", ".join(sorted(cutouts)) or "—"})',
    '',
    'Priorität: **F** = Freisteller vorhanden · **A** = in Plänen verwendet, ohne Bild · **B** = in Plänen, Sequenz vorhanden (Vorschaubild fehlt) · **C** = in keinem Plan.',
    '',
    '## Übungsdatenbank (128)',
    '',
    '| Nr | Kennung | Name | Kat. | Alter Schlüssel | Sequenz | Freisteller | Planverw. | Prio |',
    '|---:|---|---|---|---|---|---|---:|:-:|',
]
for i, (id_, name, cat, l, seq, n, cut) in enumerate(rows, 1):
    lines.append(f'| {i} | `{id_}` | {name} | {cat} | {f"`{l}`" if l else "—"} | {"ja" if seq else "—"} | {"ja" if cut else "—"} | {n} | {prio(bool(seq), n, cut)} |')
lines += ['', f'## Nur im alten Katalog ({len(extra)}, alle mit Sequenzbild)', '',
          'Diese Übungen erscheinen in Trainingslogs, im Import (Strong/Hevy), in der Suche und als Zusatz im Katalog. Varianten (z. B. Latzug eng) sind bewusst keiner Datenbankübung zugeordnet.', '',
          '| Schlüssel | Name | Sequenz |', '|---|---|---|']
for k, n in extra:
    lines.append(f'| `{k}` | {n} | {"ja" if k in keys else "—"} |')
lines += ['', '## Bedarf nach Priorität', '']
for p in 'FABC':
    sel = [r for r in rows if prio(bool(r[4]), r[5], r[6]) == p]
    lines.append(f'- **{p}**: {len(sel)} Übungen' + (f' — häufigste: ' + ', '.join(f'{r[1].split(" (")[0]} ({r[5]})' for r in sorted(sel, key=lambda r: -r[5])[:12]) if p in 'AB' else ''))
lines.append(f'- Alter Katalog ohne Gegenstück: {len(extra)} (Sequenz vorhanden; Vorschaubild nach A und B)')
(ROOT / 'design/redesign/r7/bildtabelle.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
print('\n'.join(lines[4:12]))
