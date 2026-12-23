# Dieselbe Regel ohne Code der App, aus der Beschreibung neu geschrieben (nur Standardbibliothek).
# Grenze: t(97,5 %, df) * s * sqrt(1 + 1/4), s aus Folgedifferenzen aller Werte davor, df = 2(n-1)^2/(3n-4).
import math, random, sys
N = int(sys.argv[1]) if len(sys.argv) > 1 else 200000
random.seed(20261223)
def tq(df):  # Quantil durch eigene Integration der Dichte
    c = math.exp(math.lgamma((df+1)/2)-math.lgamma(df/2))/math.sqrt(df*math.pi)
    f = lambda x: c*(1+x*x/df)**(-(df+1)/2)
    h, x, p = 1e-3, 0.0, 0.5
    while p < 0.975:
        p += h*f(x+h/2); x += h
    return x
for vor in (4, 8):
    grenze = tq(2*(vor-1)**2/(3*vor-4))*math.sqrt(1.25)
    for name, a, b in (("nichts verändert", 0, 0), ("Ausreisser 4 SD", 4, 0), ("bleibend 1 SD", 1, 1), ("bleibend 2 SD", 2, 2), ("bleibend 3 SD", 3, 3)):
        m = ok = 0
        for _ in range(N):
            v = [random.gauss(0, 1) for _ in range(vor)]
            s = math.sqrt(sum((v[i]-v[i-1])**2 for i in range(1, vor))/(2*(vor-1)))
            mitte = sum(v[-4:])/4; d = a+random.gauss(0, 1)-mitte
            if abs(d) <= grenze*s or (a and d < 0): continue
            m += 1; e = b+random.gauss(0, 1)-mitte
            ok += e*math.copysign(1, d) > grenze*s
        print(f"{vor} davor, {name:17} Meldungen {100*m/N:5.1f} % | gestützt {100*ok/m:5.1f} %")
