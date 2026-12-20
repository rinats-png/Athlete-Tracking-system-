"""Freigestelltes Übungsfoto → Vorschaubilder für die App (R7).

Eingang: PNG oder WebP mit Alphakanal (transparenter Grund), ein Athlet, eine
Bewegungsphase. Ausgang: `public/uebungen/<key>-<breite>.webp` in den Breiten
aus `CUTOUT_WIDTHS` (src/data/exerciseImages.ts) — quadratisch, Motiv auf den
sichtbaren Teil beschnitten, gleicher Rand ringsum, Alphakanal erhalten.
Danach den Schlüssel in `EXERCISE_CUTOUT_KEYS` eintragen; der Prüffall
`tests/exerciseImages.spec.ts` hält beides gleich.

    python3 design/redesign/r7/freisteller.py <quelle.png> <key> [zielordner]

<key> ist der kanonische Bildschlüssel (`exerciseImageKey`): der alte Schlüssel
(`back_squat`) für Übungen mit alter Zuordnung, sonst die Datenbank-ID
(`EX_STR_ACC_021_GOBLET_SQUAT`). Zielordner ohne Angabe: public/uebungen.

Keine Farbänderung, kein Filter: das Foto bleibt, wie es geliefert wurde.
"""
import sys
from pathlib import Path

from PIL import Image

WIDTHS = (80, 128, 184, 276)
RAND = 0.06  # Anteil der Kantenlänge, frei um das Motiv

ROOT = Path(__file__).resolve().parents[3]


def main(src: str, key: str, ziel: str | None = None) -> None:
    im = Image.open(src).convert('RGBA')
    alpha = im.getchannel('A')
    if alpha.getextrema()[0] == 255:
        sys.exit('Bild hat keinen transparenten Grund — erst freistellen.')
    # Kaum sichtbare Reste (unter 10 % Deckung) zählen nicht zum Motiv: die
    # Generierung lässt am Bildrand einzelne Pixel mit 4–5 % Deckung stehen,
    # die sonst den Ausschnitt bis an den Rand ziehen (R8).
    box = alpha.point(lambda a: 255 if a > 24 else 0).getbbox()
    im = im.crop(box)
    side = round(max(im.size) * (1 + 2 * RAND))
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    canvas.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    out = Path(ziel) if ziel else ROOT / 'public' / 'uebungen'
    out.mkdir(parents=True, exist_ok=True)
    for w in WIDTHS:
        small = canvas.resize((w, w), Image.LANCZOS)
        small.save(out / f'{key}-{w}.webp', 'WEBP', quality=86, method=6, alpha_quality=90)
        print(f'{key}-{w}.webp', (out / f'{key}-{w}.webp').stat().st_size, 'Byte')


if __name__ == '__main__':
    if len(sys.argv) not in (3, 4):
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) == 4 else None)
