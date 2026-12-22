"""nr 39: Fehlalarm beim Vergleich letzte gegen schnellste Wiederholung.
Annahmen: alle n Wiederholungen gleich schnell und gleich lang, unabhaengige
Fehler der Dauer/Lage; Band wie compare(): z*hypot(r_best,r_last)*v_last/v_best,
r = echte relative Standardabweichung (keine Ueberdeckung aus der Sockelzahl).
Ausgabe: Anteil (%) Saetze mit gemeldetem Verlust. Zwei Fehlerformen:
gauss; 'uniform' = Beginn und Ende je gleichverteilt +-0,5 Bild (Dauer d Bilder),
Band aber mit der Formel des Codes (0,5/d als Standardabweichung)."""
import numpy as np
from statistics import NormalDist
rng=np.random.default_rng(39); N=400_000; nd=NormalDist()
z=lambda m: nd.inv_cdf(1-0.025/m)
def rate(v,r,n,zz,sock=0.0):
    b=v.max(1); l=v[:,-1]; loss=1-l/b
    band=(zz*np.sqrt(2)*r+sock)*(l/b)
    return 100*np.mean((loss>band)&(loss>0))
def anyrate(v,r,zz):
    b=v.max(1); lo=v.min(1); return 100*np.mean(1-lo/b>zz*np.sqrt(2)*r*lo/b)
print('form r n | 1.96 | 1.96+2% | Bonf | irgendeine Wdh.: 1.96 Bonf(m=n-1) Bonf(alle Paare)')
for form,r in (('gauss',.01),('gauss',.03),('gauss',.06),('uniform',.5/18),('uniform',.5/36)):
    for n in (2,3,5,8,10,15,20,30):
        if form=='gauss': e=rng.normal(0,r,(N,n)); v=1+e
        else:
            d=.5/r; e=(rng.uniform(-.5,.5,(N,n))+rng.uniform(-.5,.5,(N,n)))/d; v=1/(1+e)
        print(form,round(r,4),n,'|',*[f'{x:5.2f}' for x in (rate(v,r,n,1.96),rate(v,r,n,1.96,.02),rate(v,r,n,z(max(1,n-1))),anyrate(v,r,1.96),anyrate(v,r,z(max(1,n-1))),anyrate(v,r,z(n*(n-1)/2)))])
# Trefferquote: letzte Wdh. wirklich langsamer
print('Treffer (r=0.03, letzte um x langsamer, davor gleichmaessiger Abfall)')
for n in (5,10):
  for x in (.05,.1,.15,.2,.3):
    v=1-np.linspace(0,x,n)+rng.normal(0,.03,(N,n))
    print(n,x,'1.96:',round(rate(v,.03,n,1.96),1),'Bonf:',round(rate(v,.03,n,z(n-1)),1))
print('z',{m:round(z(m),3) for m in range(1,31)})
