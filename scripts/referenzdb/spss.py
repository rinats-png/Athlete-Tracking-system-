"""Liest SPSS-Dateien (.sav) nur mit der Standardbibliothek: Zahlen als float, fehlende als None."""
import struct


def lesen(b):
    """bytes → {Variablenname: [Wert, …]}; Textvariablen werden übergangen."""
    if b[:4] != b'$FL2':
        raise ValueError('keine SAV-Datei')
    art = next(a for a in '<>' if struct.unpack(a + 'i', b[64:68])[0] in (2, 3))
    kompakt, = struct.unpack(art + 'i', b[72:76])
    if kompakt not in (0, 1):
        raise ValueError('Kompression nicht unterstützt')
    bias, = struct.unpack(art + 'd', b[84:92])
    p, felder, lang = 176, [], {}

    def i32():
        nonlocal p
        p += 4
        return struct.unpack(art + 'i', b[p - 4:p])[0]
    while True:
        typ = i32()
        if typ == 2:
            breite, label, fehlend, _, _ = (i32() for _ in range(5))
            name = b[p:p + 8].decode('latin-1').strip()
            p += 8
            if label:
                n = i32()
                p += (n + 3) // 4 * 4
            grenzen = struct.unpack(f'{art}{abs(fehlend)}d', b[p:p + 8 * abs(fehlend)])
            p += 8 * abs(fehlend)
            felder.append((name, breite, fehlend, grenzen))
        elif typ == 3:
            n = i32()
            for _ in range(n):
                p += 8 + (b[p + 8] + 8) // 8 * 8
        elif typ == 4:
            n = i32()
            p += 4 * n
        elif typ == 6:
            n = i32()
            p += 80 * n
        elif typ == 7:
            unter, groesse, anzahl = i32(), i32(), i32()
            if unter == 13:
                for paar in b[p:p + groesse * anzahl].decode('utf-8', 'replace').split('\t'):
                    kurz, _, name = paar.partition('=')
                    lang[kurz] = name
            p += groesse * anzahl
        elif typ == 999:
            p += 4
            break
        else:
            raise ValueError(f'unbekannter Abschnitt {typ}')

    def elemente():
        nonlocal p
        if not kompakt:
            while p + 8 <= len(b):
                yield struct.unpack(art + 'd', b[p:p + 8])[0]
                p += 8
            return
        while p + 8 <= len(b):
            codes, p = b[p:p + 8], p + 8
            for c in codes:
                if c == 252:
                    return
                if c == 253:
                    yield struct.unpack(art + 'd', b[p:p + 8])[0]
                    p += 8
                elif c in (254, 255):
                    yield None
                elif c:
                    yield c - bias

    def gueltig(x, fehlend, grenzen):
        if x is None or x <= -1.7e308:
            return None
        if fehlend < 0 and grenzen[0] <= x <= grenzen[1] or x in (grenzen if fehlend > 0 else grenzen[2:]):
            return None
        return x
    spalten = {lang.get(n, n): [] for n, breite, _, _ in felder if breite == 0}
    for i, x in enumerate(elemente()):
        n, breite, fehlend, grenzen = felder[i % len(felder)]
        if breite == 0:
            spalten[lang.get(n, n)].append(gueltig(x, fehlend, grenzen))
    return spalten
