"""Setzt die Vergleichstafeln A–D: je Ansicht PNG, dazu eine HTML-Datei und eine PDF-Übersicht.

python3 -I vergleich.py --ref <referenzordner> --c <aufnahmen> --c-stand <Bezeichnung>
                        [--a <aufnahmen>] [--d <aufnahmen> --d-stand <Bezeichnung>] --aus <ordner>

A kommt ohne --a aus <referenzordner>/before, B aus <referenzordner>/after. Die Belastungsfälle
(Aufnahmen 098-130, 104-130, 104-320) zeigen nur C und D. Alle Ausgaben gehören ausserhalb des
Repositories (die Referenz ist privat); jede Datei bleibt unter 10 MB.
"""
import argparse, base64, glob, html, io, json, os, sys
from PIL import Image, ImageDraw, ImageFont

GRENZE = 9_800_000
ANSICHTEN = [
    ('001', 'Start Athlet', 'Athlet, Demobestand Judo'),
    ('002', 'Testauswahl', 'Athlet, Demobestand Judo'),
    ('007', 'Testergebnis Griffkraft', 'Athlet, letzte Griffkraftmessung'),
    ('013', 'Testvorbereitung Cooper', 'Athlet, Cooper-Test'),
    ('056', 'Leistungsprofil', 'Athlet, Demobestand Judo'),
    ('098', 'Trainerstart', 'Trainer, 5 Judoka, Testtag heute'),
    ('102', 'Laufender Rundentimer', 'Athlet, Runde 1, Arbeit'),
    ('104', 'Satzerfassung', 'Athlet, Kniebeuge, 80 kg × 8 eingetragen'),
]
BELASTUNG = [
    ('098-130', 'Trainerstart bei 130 % Grundschrift', '390×844'),
    ('104-130', 'Satzerfassung bei 130 % Grundschrift', '390×844'),
    ('104-320', 'Satzerfassung auf 320×640', '320×640'),
]
LAGE = '390×844 · Deutsch · hell · 23.12.2026, 19:00 (Browser-Emulation, kein echtes Gerät)'
INK, GRUEN, GRAU, ROT, GRUND = '#123528', '#17653F', '#5B655D', '#9B2C1F', '#E9EDE8'


def schrift(groesse, fett=True):
    name = 'DejaVuSans-Bold.ttf' if fett else 'DejaVuSans.ttf'
    treffer = glob.glob(f'/usr/share/fonts/**/{name}', recursive=True)
    return ImageFont.truetype(treffer[0], groesse) if treffer else ImageFont.load_default(groesse)


def fehlbild(text, groesse):
    bild = Image.new('RGB', groesse, '#FFFFFF')
    d = ImageDraw.Draw(bild)
    d.rectangle([4, 4, groesse[0] - 5, groesse[1] - 5], outline='#8A948C', width=6)
    d.text((groesse[0] // 2, groesse[1] // 2), text, fill=GRAU, font=schrift(40), anchor='mm')
    return bild


def lade(pfad, fehlt, groesse=(780, 1688)):
    if not os.path.exists(pfad):
        return fehlbild(fehlt, groesse)
    bild = Image.open(pfad).convert('RGB')
    if bild.size != groesse:
        sys.exit(f'Falsche Grösse {bild.size}: {pfad} (erwartet {groesse})')
    return bild


def befund(ordner, name):
    """Kurzvermerk für den Spaltenkopf und die ausführlichen Sperren."""
    pfad = os.path.join(ordner or '', f'{name}.json')
    if not ordner or not os.path.exists(pfad):
        return '', []
    info = json.load(open(pfad))
    teile = []
    if info.get('zustandNichtErreicht'):
        teile.append('Zustand nicht erreicht')
    if info.get('sperren'):
        teile.append('Bedienungsfehler')
    if info.get('querscrollen'):
        teile.append('Querscrollen')
    if info.get('fehler'):
        teile.append('Skriptfehler')
    return ', '.join(teile), info.get('sperren', [])


def spalte(titel, bild, vermerk=('', [])):
    return {'titel': titel, 'bild': bild, 'vermerk': vermerk[0], 'sperren': vermerk[1]}


def umbruch(d, text, font, breite):
    zeilen, z = [], ''
    for wort in text.split():
        neu = f'{z} {wort}'.strip()
        if z and d.textlength(neu, font=font) > breite:
            zeilen.append(z)
            z = wort
        else:
            z = neu
    return zeilen + [z]


def tafel(name, titel, unterzeile, spalten):
    abstand, kopf = 40, 210
    b, h = spalten[0]['bild'].size
    breite = max(abstand + len(spalten) * (b + abstand), 1900)
    fuss = 260 if any(s['sperren'] for s in spalten) else abstand
    o = Image.new('RGB', (breite, kopf + h + fuss), GRUND)
    d = ImageDraw.Draw(o)
    d.text((abstand, 30), f'{name}  {titel}', fill=INK, font=schrift(54))
    d.text((abstand, 100), unterzeile, fill=GRAU, font=schrift(28, False))
    x = abstand
    for s in spalten:
        d.text((x, 156), s['titel'] + (f" — {s['vermerk']}" if s['vermerk'] else ''), fill=ROT if s['vermerk'] else GRUEN, font=schrift(28))
        o.paste(s['bild'], (x, kopf))
        y = kopf + h + 16
        for sperre in s['sperren']:
            for zeile in umbruch(d, sperre, schrift(22, False), b)[:6]:
                d.text((x, y), zeile, fill=ROT, font=schrift(22, False))
                y += 30
        x += b + abstand
    return o


def png_schreiben(bild, pfad):
    breite = bild.width
    while True:
        b = bild if breite == bild.width else bild.resize((breite, int(bild.height * breite / bild.width)), Image.LANCZOS)
        b.save(pfad, optimize=True)
        if os.path.getsize(pfad) < GRENZE:
            return
        breite = int(breite * 0.9)


def jpeg(bild, qualitaet):
    puffer = io.BytesIO()
    bild.save(puffer, 'JPEG', quality=qualitaet, optimize=True, progressive=True)
    return base64.b64encode(puffer.getvalue()).decode()


def seite(daten, qualitaet):
    teile = ['''<!doctype html><html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>KYDON – Vergleich der acht Referenzansichten</title><style>
body{margin:0;background:#E9EDE8;color:#123528;font:16px/1.4 system-ui,sans-serif}
header,section{padding:12px}h1{font-size:22px;margin:0}h2{font-size:19px;margin:8px 0 4px}p{margin:4px 0;color:#5B655D;font-size:14px}
nav{position:sticky;top:0;z-index:1;background:#E9EDE8;display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px}
a{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;padding:0 10px;border-radius:12px;background:#fff;color:#17653F;font-weight:700;text-decoration:none}
.reihe{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:8px;align-items:flex-start}
figure{margin:0;flex:0 0 min(86vw,390px);scroll-snap-align:start}figcaption{font-weight:700;color:#17653F;padding:6px 0}
figcaption.rot,.sperre{color:#9B2C1F}img{width:100%;height:auto;display:block;border:1px solid #c5ccc5}
</style></head><body>''']
    teile.append(f'<header><h1>Vergleich der acht Referenzansichten</h1><p>{html.escape(LAGE)}</p><p>Seitlich wischen: A → B → C → D. Keine Selbstfreigabe; Bewertung erfolgt unabhängig.</p></header><nav>')
    teile += [f'<a href="#a{name}">{name}</a>' for name, *_ in daten]
    teile.append('</nav>')
    for name, titel, unterzeile, spalten in daten:
        teile.append(f'<section id="a{name}"><h2>{name} {html.escape(titel)}</h2><p>{html.escape(unterzeile)}</p><div class="reihe">')
        for s in spalten:
            text = html.escape(s['titel'] + (f" — {s['vermerk']}" if s['vermerk'] else ''))
            b, h = s['bild'].size
            sperren = ''.join(f'<p class="sperre">{html.escape(x)}</p>' for x in s['sperren'])
            rot = ' class="rot"' if s['vermerk'] else ''
            teile.append(f'<figure><figcaption{rot}>{text}</figcaption><img loading="lazy" width="{b}" height="{h}" alt="{name} {text}" src="data:image/jpeg;base64,{jpeg(s["bild"], qualitaet)}">{sperren}</figure>')
        teile.append('</div></section>')
    teile.append('</body></html>')
    return ''.join(teile)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--ref', required=True)
    p.add_argument('--a')
    p.add_argument('--c', required=True)
    p.add_argument('--c-stand', required=True)
    p.add_argument('--d')
    p.add_argument('--d-stand', default='')
    p.add_argument('--aus', required=True)
    a = p.parse_args()
    os.makedirs(a.aus, exist_ok=True)

    def stand(buchstabe, name, groesse):
        teile = a.c_stand.split(' / ')  # «001–056 / 098–104»
        c_stand = teile[-1] if len(teile) == 2 and name >= '098' else teile[0]
        ordner, bez = (a.c, f'C  Bisher ({c_stand})') if buchstabe == 'C' else (a.d, f'D  Korrigiert ({a.d_stand})')
        return spalte(bez, lade(os.path.join(ordner, f'{name}.png'), 'Aufnahme fehlt', groesse), befund(ordner, name))

    daten = []
    for nr, titel, lage in ANSICHTEN:
        spalten = [
            spalte('A  Ursprüngliche App', lade(os.path.join(a.a, f'{nr}.png') if a.a else os.path.join(a.ref, 'before', f'{nr}.webp'), 'A fehlt')),
            spalte('B  Entwurf', lade(os.path.join(a.ref, 'after', f'{nr}.webp'), 'Entwurf fehlt')),
            stand('C', nr, (780, 1688)),
        ]
        if a.d:
            spalten.append(stand('D', nr, (780, 1688)))
        daten.append((nr, titel, f'{lage} · {LAGE}', spalten))
    for name, titel, groesse in BELASTUNG:
        px = tuple(2 * int(v) for v in groesse.split('×'))
        spalten = [stand(x, name, px) for x in ('C', 'D') if x == 'C' or a.d]
        daten.append((name, titel, f'Belastungsfall · {groesse} · ohne Entwurfsbild (Browser-Emulation)', spalten))

    tafeln = []
    for eintrag in daten:
        bild = tafel(*eintrag)
        png_schreiben(bild, os.path.join(a.aus, f'{eintrag[0]}.png'))
        tafeln.append(bild)

    for q in (84, 76, 68, 58, 46):
        inhalt = seite(daten, q).encode()
        if len(inhalt) < GRENZE:
            break
    else:
        sys.exit('HTML bleibt über 10 MB')
    open(os.path.join(a.aus, 'vergleich.html'), 'wb').write(inhalt)

    pdf = os.path.join(a.aus, 'uebersicht.pdf')
    for faktor, q in ((0.75, 85), (0.65, 80), (0.55, 75), (0.45, 70)):
        seiten = [t.resize((int(t.width * faktor), int(t.height * faktor)), Image.LANCZOS) for t in tafeln]
        seiten[0].save(pdf, 'PDF', save_all=True, append_images=seiten[1:], resolution=150, quality=q)
        if os.path.getsize(pdf) < GRENZE:
            break
    else:
        sys.exit('PDF bleibt über 10 MB')

    for f in sorted(os.listdir(a.aus)):
        if os.path.isfile(os.path.join(a.aus, f)):
            print(f'{os.path.getsize(os.path.join(a.aus, f)) / 1e6:6.2f} MB  {f}')


main()
