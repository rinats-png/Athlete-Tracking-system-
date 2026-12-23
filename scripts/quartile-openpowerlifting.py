# Unabhängige Nachrechnung der Wettkampfgruppen ab 120 Personen (docs/forschung/QUARTILPRUEFUNG.md).
# Aufruf: python3 -I scripts/quartile-openpowerlifting.py <Rohdatei.csv> docs/forschung/referenzdb/werte/openpowerlifting.json <ausgabe.json>
# Regeln: docs/forschung/referenzdb/STATISTIKPLAN.md §4, §7, Nachträge 4 und 13. Namen dienen nur dem Zusammenführen und stehen nicht in der Ausgabe.
import csv,sys,json,math,random,re
from collections import defaultdict
F,WERTE,OUT=sys.argv[1:4]
WK={'M':[53,59,66,74,83,93,105,120],'F':[43,47,52,57,63,69,76,84]}
def klass(s,b):
    for k in WK[s]:
        if b<=k: return f'-{k}'
    return f'{WK[s][-1]}+'
def dec(a):
    a=float(a)
    if a==int(a): lo=hi=int(a)
    else: lo=int(math.floor(a)); hi=lo+1
    if lo<20 or hi>=80 or lo//10!=hi//10: return None
    return lo//10*10
T=[('back_squat_1rm','Best3SquatKg'),('bench_press_1rm','Best3BenchKg'),('deadlift_1rm','Best3DeadliftKg')]
P=defaultdict(list)  # (test,sex,name)-> rows
n=0
with open(F,encoding='utf-8',newline='') as f:
    for r in csv.DictReader(f):
        if r['Date']<'2020-01-01' or r['Date']>'2026-12-19' or r['Sanctioned']!='Yes': continue
        if not (r['Place']=='G' or r['Place'].isdigit()): continue
        s=r['Sex']
        if s not in WK or r['Event'] not in('SBD','B','D') or r['Equipment']!='Raw': continue
        art='dreikampf' if r['Event']=='SBD' else 'einzel'; dop='geprueft' if r['Tested']=='Yes' else 'nicht_vermerkt'
        if not r['Age'] or not r['BodyweightKg']: continue
        b=float(r['BodyweightKg']); d=dec(r['Age'])
        if b<=0 or d is None: continue
        for t,c in T:
            if r[c] and float(r[c])>0:
                P[(t,s,r['Name'],art,dop)].append((r['Date'],float(r[c]),b,d,float(r['Age']),r['Country'],r['Federation'],r['MeetCountry'],r['ParentFederation']))
        n+=1
print('Zeilen',n,file=sys.stderr)
# Gruppen: je Person juengster Start in der Gruppe
G=defaultdict(dict)
for (t,s,name,art,dop),rows in P.items():
    for q in rows:
        for kl in ('',klass(s,q[2])):
            g=(t,s,q[3],kl,art,dop); o=G[g].get(name)
            key=(q[0],q[1],-q[2])
            if o is None or key>(o[0],o[1],-o[2]): G[g][name]=q
def kan(nm): return tuple(sorted(re.sub(r'\s*#\d+$','',nm).lower().split()))
def merge(d):
    by=defaultdict(list)
    for nm,q in d.items():
        by[kan(nm)].append((nm,q))
    raus=set()
    for k,l in by.items():
        if len(l)<2: continue
        l.sort(key=lambda x:(x[1][0],x[1][1],x[1][1]/x[1][2]),reverse=True)
        beh=[]
        for nm,q in l:
            dup=False
            for nm2,q2 in beh:
                a=re.sub(r'\s*#\d+$','',nm).lower().split(); b=re.sub(r'\s*#\d+$','',nm2).lower().split()
                if a==b: continue
                if not q[5] or q[5]!=q2[5]: continue
                def yrs(z):
                    y=int(z[0][:4]); A=z[4]; al=[A] if A==int(A) else [A-.5,A+.5]
                    return {y-int(x)-e for x in al for e in(0,1)}
                if not yrs(q)&yrs(q2): continue
                if max(q[2],q2[2])/min(q[2],q2[2])>1.10: continue
                dup=True;break
            if dup: raus.add(nm)
            else: beh.append((nm,q))
    return [q for nm,q in d.items() if nm not in raus]
def q7(x,p):
    h=(len(x)-1)*p; i=int(h); return x[i]+(h-i)*(x[min(i+1,len(x)-1)]-x[i])
W=json.load(open(WERTE))['gruppen']
soll={(g['test'],{'m':'M','w':'F'}[g['geschlecht']],g['alter_von'],g['merkmale'].get('gewichtsklasse') or '',g['merkmale']['wettkampfart'],g['merkmale']['doping']):g for g in W
 if g['zurueck_grund'] is None and g['alter_von']>=20 and g['n']>=120
 and g['kennzahl']==('last' if g['merkmale'].get('gewichtsklasse') else 'last_je_koerpergewicht')}
random.seed(1)
out=[]
for k,g in soll.items():
    m=merge(G[k]); v=sorted((q[1] if k[3] else q[1]/q[2]) for q in m)
    e={'k':k,'n_soll':g['n'],'n':len(m),'n_ohne':len(G[k]),'q':[q7(v,p) for p in(.25,.5,.75)],'soll':[g['p25'],g['p50'],g['p75']],'ki':[g['ki95'].get(x) for x in('p25','p50','p75')]}
    N=len(v)
    e['auf_grenze']=[sum(1 for x in v if abs(x-z)<1e-9)/N for z in e['q']]
    # Anteil unter der gedruckten Grenze
    e['unter']=[sum(1 for x in v if x<z-1e-9)/N for z in e['soll']]
    e['bis']=[sum(1 for x in v if x<=z+1e-9)/N for z in e['soll']]
    land=defaultdict(int); fed=defaultdict(int)
    for q in m: land[q[7]]+=1; fed[q[6]]+=1
    e['land_max']=max(land.values())/N; e['laender']=len(land); e['fed']=len(fed); e['fed_max']=max(fed.values())/N
    # Klumpenziehung nach Verband
    if N<=600:
        cl=defaultdict(list)
        for q in m: cl[q[6]].append(q[1] if k[3] else q[1]/q[2])
        C=list(cl.values())
        def boot(f,B=1000):
            r=[[],[],[]]
            for _ in range(B):
                y=sorted(f())
                for i,p in enumerate((.25,.5,.75)): r[i].append(q7(y,p))
            return [(sorted(z)[int(.025*B)],sorted(z)[int(.975*B)-1]) for z in r]
        e['ki_ein']=boot(lambda:random.choices(v,k=N))
        e['ki_fed']=boot(lambda:[x for c in random.choices(C,k=len(C)) for x in c])
    out.append(e)
json.dump(out,open(OUT,'w'))
print(len(out),'Gruppen; n gleich',sum(e['n']==e['n_soll'] for e in out),'n gleich ohne Zusammenfuehrung',sum(e['n_ohne']==e['n_soll'] for e in out))
