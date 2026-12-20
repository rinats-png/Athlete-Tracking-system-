"""R8: Vorher/Nachher-Tafeln der Übungsbildplätze je Modus.

Vorher = R7-Stand ohne Freisteller (design/redesign/r8/vorher), nachher =
mit den drei Pilotmotiven (design/redesign/r8/nachher), beide aus
mockups/r8-bilder.spec.ts. Plätze: aktiver Satz, Satzpause, nächste Übung,
Übungsdatenbank (Kniebeuge und Klimmzug), Trainingsübersicht (Einheit und
/training). Zusätzlich eine Tafel der drei Originale in voller Auflösung.
Aufruf: python3 design/redesign/r8/vergleich.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

R8 = Path(__file__).resolve().parent
OUT = R8 / 'vergleich'
OUT.mkdir(parents=True, exist_ok=True)
PLAETZE = [('satz', 'Aktiver Satz'), ('pause', 'Satzpause'), ('naechste', 'Nächste Übung'),
           ('datenbank', 'Übungsdatenbank'), ('datenbank-klimmzug', 'Datenbank · Klimmzug'),
           ('einheit', 'Trainingsübersicht · Einheit'), ('uebersicht', 'Trainingsübersicht · /training')]
try:
    FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
    KLEIN = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 18)
except OSError:
    FONT = KLEIN = ImageFont.load_default()

for modus, name in (('light', 'hell'), ('dark', 'dunkel')):
    bg = (237, 236, 232) if modus == 'light' else (11, 12, 14)
    fg = (27, 30, 35) if modus == 'light' else (232, 230, 225)
    w, h, sp = 390, 844, 24
    spalten = 4  # je Zeile zwei Plätze (vorher | nachher)
    zeilen = (len(PLAETZE) + 1) // 2
    tafel = Image.new('RGB', (2 * (2 * w + sp) + 3 * sp * 2, zeilen * (h + 100) + sp), bg)
    d = ImageDraw.Draw(tafel)
    for i, (datei, titel) in enumerate(PLAETZE):
        x = sp * 2 + (i % 2) * (2 * w + sp + sp * 2)
        y = sp + (i // 2) * (h + 100)
        d.text((x, y), titel, fill=fg, font=FONT)
        d.text((x, y + 34), 'vorher (R7)', fill=fg, font=KLEIN)
        d.text((x + w + sp, y + 34), 'nachher (R8, Pilot)', fill=fg, font=KLEIN)
        tafel.paste(Image.open(R8 / 'vorher' / f'{modus}-{datei}.png').convert('RGB'), (x, y + 64))
        tafel.paste(Image.open(R8 / 'nachher' / f'{modus}-{datei}.png').convert('RGB'), (x + w + sp, y + 64))
    tafel.save(OUT / f'vorher-nachher-{name}.png', optimize=True)
    print(OUT / f'vorher-nachher-{name}.png', tafel.size)

# Originale in voller Auflösung (2048 px) auf hellem und dunklem Grund.
motive = [('kniebeuge', 'Kniebeuge mit Langhantel'), ('rdl', 'Rumänisches Kreuzheben'), ('klimmzug', 'Klimmzug im Obergriff')]
for modus, bg in (('hell', (244, 243, 239)), ('dunkel', (18, 20, 24))):
    fg = (27, 30, 35) if modus == 'hell' else (232, 230, 225)
    tafel = Image.new('RGB', (3 * 2048 + 4 * 64, 2048 + 160), bg)
    d = ImageDraw.Draw(tafel)
    big = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 56) if FONT is not KLEIN else FONT
    for i, (datei, titel) in enumerate(motive):
        im = Image.open(R8 / 'piloten' / f'{datei}-original-2048.webp').convert('RGBA')
        x = 64 + i * (2048 + 64)
        d.text((x, 40), titel, fill=fg, font=big)
        tafel.paste(im, (x, 128), im)
    tafel.save(OUT / f'piloten-original-{modus}.jpg', quality=90)
    print(OUT / f'piloten-original-{modus}.jpg', tafel.size)
