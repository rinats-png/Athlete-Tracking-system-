"""R7: Vorher/Nachher-Tafeln (R6-Stand gegen R7-Stand) je Modus.

Setzt die Aufnahmen aus design/redesign/r6/{g,t} und r7/{g,t} nebeneinander:
Wochenrückblick (Welle), Ernährung (Nährwertzeilen), Heute (Glaskonturen),
aktiver Satz und Pause (Übungsbild ohne Filter, 102,5 kg).
Aufruf: python3 design/redesign/r7/vergleich.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'r7' / 'vergleich'
OUT.mkdir(parents=True, exist_ok=True)
PAARE = [('g', 'woche', 'Woche'), ('g', 'ernaehrung', 'Ernährung'), ('g', 'heute', 'Heute'),
         ('t', 'satz-3von4', 'Aktiver Satz'), ('t', 'pause-teil', 'Satzpause')]
try:
    FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
except OSError:
    FONT = ImageFont.load_default()

for modus, name in (('light', 'hell'), ('dark', 'dunkel')):
    bg = (237, 236, 232) if modus == 'light' else (11, 12, 14)
    fg = (27, 30, 35) if modus == 'light' else (232, 230, 225)
    bilder = []
    for ordner, datei, titel in PAARE:
        a = Image.open(ROOT / 'r6' / ordner / f'{modus}-{datei}.png').convert('RGB')
        b = Image.open(ROOT / 'r7' / ordner / f'{modus}-{datei}.png').convert('RGB')
        bilder.append((titel, a, b))
    w = max(a.width for _, a, _ in bilder)
    h = max(a.height for _, a, _ in bilder)
    sp = 24
    tafel = Image.new('RGB', (len(bilder) * (2 * w + sp) + (len(bilder) + 1) * sp * 2, h + 110), bg)
    d = ImageDraw.Draw(tafel)
    x = sp * 2
    for titel, a, b in bilder:
        d.text((x, 18), titel, fill=fg, font=FONT)
        d.text((x, 52), 'R6 vorher', fill=fg, font=FONT)
        d.text((x + w + sp, 52), 'R7 nachher', fill=fg, font=FONT)
        tafel.paste(a, (x, 90))
        tafel.paste(b, (x + w + sp, 90))
        x += 2 * w + sp + sp * 2
    tafel.save(OUT / f'vorher-nachher-{name}.png', optimize=True)
    print(OUT / f'vorher-nachher-{name}.png', tafel.size)
