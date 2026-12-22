"""Schwimm-Perzentile Kurzbahn (Born u. a. 2022, 10.1038/s41598-022-13837-3, CC-BY-4.0).

Art «modelliert»: Die Werte stammen aus den Tabellen der Autoren. Eigene Rechnung
nur zur Nachprüfung aller 68 Tabellen aus L, M und S.
"""
from statistics import NormalDist

import gemeinsam as g

DATENSATZ = {
    'id': 'schwimmen-born',
    'zurueckgehalten': 'Artikel CC BY 4.0, Rechte an der Ausgangsdatenbank (Rangliste) offen; Entscheidung beim Betreiber',
    'dateien': [{
    'name': 'esm1.xlsx',
    'url': 'https://static-content.springer.com/esm/art%3A10.1038%2Fs41598-022-13837-3/'
           'MediaObjects/41598_2022_13837_MOESM1_ESM.xlsx',
    'sha256': 'd261d4270a907ce3c8bff5d797d682c8fa1fd3370912c34a4fcf04c8187183ca',
}]}

# Blattkürzel der Quelle (Lage, Strecke), Test-ID, Lage
STRECKEN = [
    ('FR', 50, 'swim_50m', 'freistil'), ('FR', 100, 'swim_100m', 'freistil'),
    ('FR', 400, 'swim_400m', 'freistil'), ('BA', 100, 'swim_100m_backstroke', 'ruecken'),
    ('BR', 100, 'swim_100m_breaststroke', 'brust'),
    ('BU', 100, 'swim_100m_butterfly', 'schmetterling'),
]
ANALYSE = {'cross': 'querschnitt', 'long': 'laengsschnitt'}
PERZENTILE = (5, 10, 25, 50, 75, 90, 95)
TOLERANZ = 1e-6  # Sekunden


def tabellen(blaetter):
    """Je Blatt: {Altersgruppe: {'L', 'M', 'S', 'C': {p: Sekunden}}}."""
    aus = {}
    for name, zeilen in blaetter.items():
        if not name.endswith(('_cross', '_long')):
            continue
        kopf = {t: i for i, t in zeilen[0].items()}
        alter = {}
        for z in zeilen[1:]:
            lms = [g.zahl(z.get(kopf[k])) for k in ('lambda', 'mu', 'sigma')]
            if None in lms:
                continue  # Altersgruppe ohne Tabelle
            alter[z[kopf['age_cat']]] = {
                'L': lms[0], 'M': lms[1], 'S': lms[2],
                'C': {p: g.zahl(z.get(kopf[f'C{p}'])) for p in range(1, 100)}}
        aus[name] = alter
    return aus


def nachpruefen(alle):
    """Rechnet C1…C99 aus LMS nach. «C p» = schneller als p %, also z = Φ⁻¹(1 − p/100).

    Die Autoren rechnen mit z auf drei Nachkommastellen (2,326; 1,645; …); nur so
    gehen die Tabellen auf.
    """
    z = {p: round(NormalDist().inv_cdf(1 - p / 100), 3) for p in range(1, 100)}
    zellen, abweichend, groesste, verkehrt = 0, [], (0.0, None), []
    for name, alter in alle.items():
        for stufe, t in alter.items():
            werte = [t['C'][p] for p in range(1, 100)]
            if None in werte:
                raise ValueError(f'{name} {stufe}: leere Perzentilzelle')
            if any(a <= b for a, b in zip(werte, werte[1:])):
                verkehrt.append((name, stufe))  # C99 muss die schnellste Zeit sein
            for p in range(1, 100):
                soll = t['M'] * (1 + t['L'] * t['S'] * z[p]) ** (1 / t['L'])
                d = abs(soll - t['C'][p])
                zellen += 1
                if d > groesste[0]:
                    groesste = (d, (name, stufe, p))
                if d > TOLERANZ:
                    abweichend.append((name, stufe, p, d))
    return {'tabellen': len(alle), 'zellen': zellen, 'abweichend': abweichend,
            'groesste': groesste, 'richtung_verletzt': verkehrt}


LAGE_TEXT = {'freistil': 'Freistil', 'ruecken': 'Rücken', 'brust': 'Brust', 'schmetterling': 'Schmetterling'}


def rechnen(ordner):
    alle = tabellen(g.xlsx(g.datei(ordner, DATENSATZ)))
    p = nachpruefen(alle)
    if p['tabellen'] != 68 or p['abweichend'] or p['richtung_verletzt']:
        raise ValueError(
            f"Nachprüfung der LMS-Tabellen: {p['tabellen']} Blätter, "
            f"{len(p['abweichend'])} Zellen über {TOLERANZ} s (grösste {p['groesste']}), "
            f"Richtung verletzt: {p['richtung_verletzt'][:5]}")
    gruppen = []
    for kuerzel, meter, test, lage in STRECKEN:
        for sex, geschlecht in (('M', 'm'), ('F', 'w')):
            for art, analyse in ANALYSE.items():
                for stufe, t in alle[f'{sex}_{kuerzel}_{meter}_{art}'].items():
                    von, _, bis = stufe.partition('-')
                    gruppen.append({
                        'test': test, 'passung': 'wettkampffeld',
                        'bedingungen': [f'Offizielle Wettkampfzeit über {meter} m {LAGE_TEXT[lage]} auf der 25-m-Bahn.',
                                        'Verglichen werden Jahresbestzeiten; eine Trainingszeit passt nicht.',
                                        'Alter ist Wettkampfjahr minus Geburtsjahr.', 'Ohne Neoprenanzug.'],
                        'kennzahl': 'zeit', 'einheit': 's', 'besser': 'niedrig',
                        'geschlecht': geschlecht, 'alter_von': int(von), 'alter_bis': int(bis or von),
                        'merkmale': {'lage': lage, 'strecke_m': meter, 'bahn_m': 25, 'analyse': analyse},
                        'n': None, 'n_art': 'messungen',
                        'perzentile': {str(k): g.runden(t['C'][k], 0.01) for k in PERZENTILE},
                        'perzentil_richtung': 'hoch_ist_besser',
                        'hausvorschlag': 'keine',
                        'zurueck_grund': 'Rechte an der Ausgangsdatenbank offen.' if analyse == 'querschnitt' else
                        'Rechte an der Ausgangsdatenbank offen; Längsschnitt laut Prüfung ohnehin nicht anzeigen.'})
    return g.ergebnis(
        DATENSATZ['id'], art='modelliert',
        zuschreibung='Born, D.-P., Rüeger, E., Beaven, C. M., Romann, M. (2022): Sci Rep 12, 10292, '
                     'doi 10.1038/s41598-022-13837-3, Zusatzdatei 1. Auswahl und Rundung durch KYDON. '
                     'Lizenz: https://creativecommons.org/licenses/by/4.0/',
        lizenz='CC-BY-4.0',
        auswahl='Verglichen wird mit Jahresbestzeiten aus europäischen Kurzbahn-Wettkämpfen 2003 bis '
                '2019, also mit Wettkampfschwimmern und nicht mit Freizeitschwimmern. '
                'Die Werte sind modelliert. Ab 21 Jahren ist die Altersgruppe breiter, der Rang springt dort ohne Leistungsänderung.',
        ausschluesse=[], gruppen=gruppen)
