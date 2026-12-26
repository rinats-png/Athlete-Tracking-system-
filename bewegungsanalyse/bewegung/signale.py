"""Signalverarbeitung über echte Bildzeitpunkte.

Alle Funktionen nehmen die Zeitpunkte `t` (Sekunden, aus den PTS des Videos)
mit und setzen keine feste Bildrate voraus. Fensterbreiten werden vom Aufrufer
als Anteil der Schrittzeit übergeben (WICHTIG 6), nie als Bildzahl.
"""

from __future__ import annotations

import numpy as np


def lokal_polynom(t: np.ndarray, y: np.ndarray, halbbreite: float,
                  ordnung: int = 2, min_punkte: int | None = None) -> np.ndarray:
    """Savitzky-Golay für ungleichmäßige Zeitpunkte, ohne Phasenverschiebung.

    An jedem Zeitpunkt wird ein Polynom der Ordnung `ordnung` durch die
    Nachbarn im Fenster ±halbbreite gelegt (zweiseitig, symmetrisch in der
    Zeit) und an genau diesem Zeitpunkt ausgewertet. Reicht das Fenster nicht
    für `min_punkte`, werden die nächstgelegenen Punkte genommen.
    NaN in y werden übergangen; Ergebnis ist NaN, wo zu wenig Punkte da sind.
    """
    t = np.asarray(t, float)
    y = np.asarray(y, float)
    if min_punkte is None:
        min_punkte = ordnung + 2
    gut = np.isfinite(y)
    tg, yg = t[gut], y[gut]
    out = np.full_like(y, np.nan)
    if len(tg) < min_punkte:
        return out
    for i, ti in enumerate(t):
        lo = np.searchsorted(tg, ti - halbbreite, "left")
        hi = np.searchsorted(tg, ti + halbbreite, "right")
        if hi - lo < min_punkte:
            # symmetrisch auf die nächsten Punkte erweitern
            k = np.argsort(np.abs(tg - ti))[:min_punkte]
            lo, hi = k.min(), k.max() + 1
        dt = tg[lo:hi] - ti
        if len(dt) < ordnung + 1:
            continue
        a = np.vander(dt, ordnung + 1, increasing=True)
        koeff, *_ = np.linalg.lstsq(a, yg[lo:hi], rcond=None)
        out[i] = koeff[0]
    return out


def fuelle_luecken(t: np.ndarray, y: np.ndarray, max_luecke: float) -> np.ndarray:
    """Lineare Interpolation über NaN-Lücken, die kürzer als max_luecke (s) sind."""
    t = np.asarray(t, float)
    y = np.asarray(y, float).copy()
    gut = np.isfinite(y)
    if gut.sum() < 2:
        return y
    idx = np.where(~gut)[0]
    if len(idx) == 0:
        return y
    tg = t[gut]
    for i in idx:
        j = np.searchsorted(tg, t[i])
        if j == 0 or j == len(tg):
            continue
        if tg[j] - tg[j - 1] <= max_luecke:
            y[i] = np.interp(t[i], tg, y[gut])
    return y


def hampel(t: np.ndarray, y: np.ndarray, halbbreite: float, k: float = 4.0) -> np.ndarray:
    """Ausreißer -> NaN: Abweichung vom gleitenden Median > k * 1,4826 * MAD.

    Die Fensterbreite in Bildern ergibt sich aus der Zeit (mittlerer
    Bildabstand). Die Schwelle hat eine Untergrenze aus dem Rauschen des
    ganzen Signals (Median der Bild-zu-Bild-Sprünge), damit ruhige Stellen
    nicht jeden Punkt verlieren.
    """
    from numpy.lib.stride_tricks import sliding_window_view
    t = np.asarray(t, float)
    y = np.asarray(y, float).copy()
    gut = np.isfinite(y)
    if gut.sum() < 5:
        return y
    sprung = np.abs(np.diff(y[gut]))
    boden = 1.4826 * np.median(sprung) if len(sprung) else 0.0
    h = max(1, int(round(halbbreite / float(np.median(np.diff(t))))))
    pad = np.concatenate([np.full(h, np.nan), y, np.full(h, np.nan)])
    fen = sliding_window_view(pad, 2 * h + 1)
    import warnings
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)
        med = np.nanmedian(fen, axis=1)
        mad = 1.4826 * np.nanmedian(np.abs(fen - med[:, None]), axis=1)
    anzahl = np.sum(np.isfinite(fen), axis=1)
    raus = gut & (anzahl >= 3) & (np.abs(y - med) > k * np.maximum(mad, boden))
    y[raus] = np.nan
    return y


def gleichmaessig(t: np.ndarray, y: np.ndarray, dt: float | None = None):
    """Auf ein gleichmäßiges Zeitgitter umrechnen (lineare Interpolation)."""
    t = np.asarray(t, float)
    y = np.asarray(y, float)
    gut = np.isfinite(y)
    if dt is None:
        dt = float(np.median(np.diff(t)))
    tu = np.arange(t[gut][0], t[gut][-1], dt)
    return tu, np.interp(tu, t[gut], y[gut])


def hauptfrequenz(t: np.ndarray, y: np.ndarray, fmin: float = 0.5,
                  fmax: float = 6.0) -> float:
    """Stärkste Frequenz im Band [fmin, fmax] in Hz (Hann-Fenster, Zero-Padding,
    Parabel-Verfeinerung des Maximums). NaN, wenn das Signal nicht reicht."""
    gut = np.isfinite(np.asarray(y, float))
    if gut.sum() < 16:
        return float("nan")
    tu, yu = gleichmaessig(t, y)
    if len(yu) < 16:
        return float("nan")
    dt = tu[1] - tu[0]
    yu = yu - np.polyval(np.polyfit(tu - tu[0], yu, 1), tu - tu[0])
    n = 1 << int(np.ceil(np.log2(len(yu) * 16)))
    spek = np.abs(np.fft.rfft(yu * np.hanning(len(yu)), n))
    f = np.fft.rfftfreq(n, dt)
    band = (f >= fmin) & (f <= fmax)
    if not band.any():
        return float("nan")
    i = np.where(band)[0][np.argmax(spek[band])]
    if 0 < i < len(spek) - 1:
        a, b, c = spek[i - 1], spek[i], spek[i + 1]
        d = 0.5 * (a - c) / (a - 2 * b + c + 1e-12)
        return float(f[i] + d * (f[1] - f[0]))
    return float(f[i])


def parabel_scheitel(t3: np.ndarray, y3: np.ndarray) -> tuple[float, float]:
    """Scheitel einer Parabel durch drei Punkte mit beliebigen Zeitpunkten."""
    t3 = np.asarray(t3, float)
    y3 = np.asarray(y3, float)
    t0 = t3[1]
    a, b, c = np.polyfit(t3 - t0, y3, 2)
    if abs(a) < 1e-12:
        return float(t3[1]), float(y3[1])
    ts = -b / (2 * a)
    ts = float(np.clip(ts, t3[0] - t0, t3[2] - t0))
    return t0 + ts, float(np.polyval([a, b, c], ts))


def lokale_maxima(t: np.ndarray, y: np.ndarray, min_abstand: float) -> list[int]:
    """Indizes lokaler Maxima, mindestens min_abstand Sekunden auseinander
    (größere Maxima haben Vorrang)."""
    y = np.asarray(y, float)
    kand = [i for i in range(1, len(y) - 1)
            if np.isfinite(y[i]) and np.isfinite(y[i - 1]) and np.isfinite(y[i + 1])
            and y[i] >= y[i - 1] and y[i] > y[i + 1]]
    kand.sort(key=lambda i: -y[i])
    gewaehlt: list[int] = []
    for i in kand:
        if all(abs(t[i] - t[j]) >= min_abstand for j in gewaehlt):
            gewaehlt.append(i)
    return sorted(gewaehlt)


def interp_bei(t: np.ndarray, y: np.ndarray, tq: float) -> float:
    """Linearer Wert von y zum Zeitpunkt tq (zwischen zwei Bildern)."""
    t = np.asarray(t, float)
    y = np.asarray(y, float)
    j = np.searchsorted(t, tq)
    if j <= 0 or j >= len(t):
        return float("nan")
    a, b = y[j - 1], y[j]
    if not (np.isfinite(a) and np.isfinite(b)):
        return float("nan")
    w = (tq - t[j - 1]) / (t[j] - t[j - 1])
    return float(a + w * (b - a))
