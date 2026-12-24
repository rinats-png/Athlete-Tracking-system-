"""python3 -I vergleich.py <nr> <titel> <vorher-ordner> <ist-ordner> <referenz-ordner> <aufnahme> <ziel-ordner>"""
import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
nr, titel, vor, ist, ref, name, ziel = sys.argv[1:8]
f = (glob.glob('/usr/share/fonts/**/DejaVuSans-Bold.ttf', recursive=True) + glob.glob('/usr/share/fonts/**/*Bold*.ttf', recursive=True))[0]
F = lambda n: ImageFont.truetype(f, n)
H = 1400
c = [('A  Vorher', f'{vor}/phone-hell/{name}.png'), ('B  Referenz', f'{ref}/after/{nr}.webp'),
     ('C  Ist, hell', f'{ist}/phone-hell/{name}.png'), ('C  Ist, dunkel', f'{ist}/phone-dunkel/{name}.png')]
c = [(t, Image.open(p).convert('RGB')) for t, p in c]
c = [(t, i.resize((int(i.width * H / i.height), H), Image.LANCZOS)) for t, i in c]
o = Image.new('RGB', (sum(i.width + 40 for _, i in c) + 40, H + 190), '#E9EDE8')
d = ImageDraw.Draw(o)
d.text((40, 28), f'{nr}  {titel}', fill='#123528', font=F(42))
x = 40
for t, i in c:
    d.text((x, 106), t, fill='#17653F', font=F(30)); o.paste(i, (x, 156)); x += i.width + 40
os.makedirs(ziel, exist_ok=True)
o.save(f'{ziel}/{nr}.png')
