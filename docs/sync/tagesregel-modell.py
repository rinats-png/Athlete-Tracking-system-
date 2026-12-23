"""Kleines Modell der TAGESREGEL (b456e1d5): ein Tag, EIN Feld, zwei Kennungen, zwei Geräte.
Gerät: (v, dirty, old, known, frage, plan, seen)  known/server: Tupel je Kennung (wert|None, rev, lebt)|None
Jeder Abgleich zerfällt in Lesen, bleibende Zeile schreiben, andere Zeile löschen; dazwischen ist alles möglich.

Meine Lesart der Beschreibung, NICHT der Code der App. Findet das Modell nichts, beweist das wenig; findet es etwas, zeigt es den Weg.
  python3 docs/sync/tagesregel-modell.py start=gleich nurleer tiefe=16 tipp=1
  start=gleich|verschieden|eine  Ausgangslage; schutz = Bedingung 1; antwort rev = Bedingung 2; kreis = endet es ohne Menschen?"""
import sys
from collections import deque
SCHUTZ, ANTWORT, REV, NURLEER, KREIS = (x in sys.argv for x in ('schutz','antwort','rev','nurleer','kreis'))
START = next((x[6:] for x in sys.argv if x.startswith('start=')),'gleich')
TIEFE = int(next((x[6:] for x in sys.argv if x.startswith('tiefe=')),'9')); TIPP=int(next((x[5:] for x in sys.argv if x.startswith('tipp=')),'2'))
def live(S): return {i:r for i,r in enumerate(S) if r and r[2]}
def merge(d, S):
    """-> (v, frage, plan|None, dirty)"""
    v,dirty,old,K = d[0],d[1],d[2],d[3]
    L=live(S); vals=[r[0] for r in L.values() if r[0] is not None]
    kv=lambda i: K[i][0] if K[i] and K[i][2] else None
    kl=lambda i: bool(K[i] and K[i][2])
    if SCHUTZ:
        # Ein bekannter Wert wurde in einer Zeile wissentlich entfernt, eine andere trägt ihn noch: nicht «einig», sondern Frage
        for i,r in L.items():
            k=kv(i)
            if k is not None and r[0] is None and k in vals and (v==k and not dirty): return v,('leer',k),None,dirty
    other=lambda: next(x for x in vals if x!=v)
    if not dirty:
        if v is not None:
            if v in vals:
                if any(x!=v for x in vals): return v,(v,other()),None,dirty
            elif len(set(vals))>1: return v,(vals[0],vals[1]),None,dirty
            else: v=vals[0] if vals else None
        elif vals:
            if len(set(vals))>1: return vals[0],(vals[0],next(x for x in vals if x!=vals[0])),None,dirty
            v=vals[0]
    else:
        for i in range(2):
            s=S[i]; k=kv(i); n=s[0] if s and s[2] else None
            if s==K[i]: continue
            if n==v: continue
            if kl(i):
                if k==n: continue
                if n is None:
                    if v is not None and k is not None and not (v in vals): return v,((v,vals[0]) if vals else ('leer',v)),None,dirty
                else: return v,(v,n),None,dirty
            elif n is not None:
                if n==old:
                    if any(kv(j)==old and S[j] and S[j][2] and S[j][0]==old for j in range(2) if j!=i): return v,(v,n),None,dirty
                elif v is None: v=n
                else: return v,(v,n),None,dirty
    if not L: return v,None,(('neu',v) if v is not None else None),dirty
    keep=min(L); drop=[i for i in L if i!=keep]
    force=any(L[i][0] is not None and L[i][0]!=v for i in drop)
    if L[keep][0]==v and not force and not drop: return v,None,None,dirty
    return v,None,('halte',keep,v,L[keep][1],tuple((i,L[i][1]) for i in drop),L[keep][0]!=v or force),dirty
def put(T,i,x): return T[:i]+(x,)+T[i+1:]
kanten={}
def suche():
    a='a'; Z=lambda v,r:(v,r,True)
    S={'gleich':(Z('a',1),Z('a',2)),'verschieden':(Z('a',1),Z('b',2)),'eine':(Z('a',1),None)}[START]
    dev=lambda: ('a',False,None,S,(('a','b',S) if START=='verschieden' else None),None)
    # Buch: (gerät, wert, kannte) ; kannte = Menge früherer Einträge; g[i] = was Gerät i gesehen hat
    s0=(S,(dev(),dev()),(),(frozenset(),frozenset()),3,0)
    q=deque([(s0,())]); seen={s0}; n=0
    def sieht(buch,g,i,v): return put(g,i,g[i]|{k for k,e in enumerate(buch) if e[1]==v})
    while q:
        (S,D,B,G,rev,t),weg=q.popleft(); n+=1
        ruhe=all(d[5] is None and d[4] is None and not d[1] and d[3]==S for d in D)
        if ruhe and B:
            konto={r[0] for r in live(S).values()} or {None}
            if konto!={None}: konto.discard(None)
            for k,e in enumerate(B):
                if e[1] in konto and len(konto)==1: continue
                if e[3]=='dort' or any(k in f[2] for f in B[k+1:]): continue
                if e[1] is None and not (konto & {B[x][1] for x in e[2]} | (konto&{'a','b'} if True else set())): continue
                return n,weg,e,konto,S
        if len(weg)>=TIEFE: continue
        nxt=[]
        for i in (0,1):
            v,dirty,old,K,fr,plan=D[i]; o='AB'[i]
            def geh(txt,S2=S,d=None,B2=B,G2=G,r2=rev,t2=t): nxt.append(((S2,put(D,i,d) if d else D,B2,G2,r2,t2),weg+(f'{o}: {txt}',)))
            if fr:
                if t<TIPP+2:
                    for w,art in ((fr[0],'hier'),(fr[1],'dort')) if fr[0]!='leer' else ((None,'dort'),(fr[1],'hier')):
                        B2=B+((i,w,G[i],art),); geh(f'antwortet {w or "leer"}',S,(w,ANTWORT,None,fr[2],None,('antw',w)),B2,sieht(B2,G,i,w),rev,t+1)
                # Frage kann auch verschwinden: neu lesen
                nv,nf,np,nd=merge((v,dirty,old,K,None,None),S)
                if fr[2]!=S:
                    G2=sieht(B,G,i,nv)
                    if nf: G2=put(G2,i,G2[i]|{k for k,e in enumerate(B) if e[1] in nf})
                    geh('gleicht ab'+(', Frage bleibt' if nf else ', Frage weg'),S,(nv,dirty if np or nf else False,old,K if nf else S,(nf[0],nf[1],S) if nf else None,np),B,G2)
                continue
            if plan is None:
                if t<TIPP:
                    for w in ((None,) if NURLEER else ('c',None)):
                        if w!=v and not(w=='c' and any(e[1]=='c' for e in B)):
                            B2=B+((i,w,G[i],''),); geh(f'tippt {w or "leer"}',S,(w,True,v if not dirty else old,K,None,None),B2,sieht(B2,G,i,w),rev,t+1)
                nv,nf,np,nd=merge(D[i],S)
                if K!=S or dirty:
                    G2=sieht(B,G,i,nv)
                    if nf: G2=put(G2,i,G2[i]|{k for k,e in enumerate(B) if e[1] in nf or (nf[0]=='leer' and e[1] is None)})
                    geh('liest'+(' und fragt' if nf else ''),S,(nv,dirty if np or nf else False,old,K if nf else S,(nf[0],nf[1],S) if nf else None,np),B,G2)
            elif plan[0]=='antw':
                L=live(S)
                if K!=S: 
                    # abgelehnt oder überholt: neu lesen und vergleichen
                    nv,nf,np,nd=merge((v,dirty,old,K,None,None),S); G2=sieht(B,G,i,nv)
                    if REV and not nf:
                        rest=[r[0] for r in live(S).values() if r[0]!=v]
                        if rest: nv,nf,np=v,((v,rest[0]) if rest[0] is not None and v is not None else ('leer',v if v is not None else rest[0])),None
                    if nf: G2=put(G2,i,G2[i]|{k for k,e in enumerate(B) if e[1] in nf or (nf[0]=='leer' and e[1] is None)})
                    geh('Antwort überholt, liest'+(' und fragt' if nf else f', hier steht nun {nv or "leer"}'),S,(nv,dirty if np or nf else False,old,K if nf else S,(nf[0],nf[1],S) if nf else None,np),B,G2)
                else:
                    keep=min(L); geh('schickt Antwort',S,(v,True,old,K,None,('halte',keep,v,L[keep][1],tuple((j,L[j][1]) for j in L if j!=keep),True)))
            elif plan[0]=='neu':
                if any(live(S)) or live(S): geh('neu lesen',S,(v,dirty,old,K,None,None))
                else:
                    S2=put(S,0,(v,rev,True)); geh('schreibt neu',S2,(v,False,None,S2,None,None),B,G,rev+1)
            else:
                _,k,w,r,drop,muss=plan
                if muss:
                    if S[k] and S[k][2] and S[k][1]==r:
                        S2=put(S,k,(w,rev,True)); K2=put(K,k,(w,rev,True)); geh(f'schreibt Zeile{k+1}={w or "leer"}',S2,(v,False,None,K2,None,('halte',k,w,rev,drop,False) if drop else None),B,G,rev+1)
                    else: geh('abgelehnt',S,(v,dirty,old,K,None,None))
                elif drop:
                    j,rj=drop[0]
                    if S[j][1]==rj: S2=put(S,j,(None,rev,False)); geh(f'löscht Zeile{j+1}',S2,(v,dirty,old,put(K,j,(None,rev,False)),None,None),B,G,rev+1)
                    else: geh('löschen abgelehnt',S,(v,dirty,old,K,None,None))
                    geh('Seite geschlossen',S,(v,dirty,old,K,None,None))
                else: geh('fertig',S,(v,False,None,K,None,None))
        if KREIS:
            m=[x for x in nxt if not any(y in x[1][-1] for y in ('tippt','antwortet','geschlossen'))]
            kanten[(S,D,B,G,rev,t)]=[(x[0],x[1][-1]) for x in m]
        for s,w in nxt:
            if s not in seen: seen.add(s); q.append((s,w))
    return n,None,None,None,None
r=suche(); print(' '.join(sys.argv[1:]),'| Zustände',r[0],'|', 'kein Verlust gefunden' if not r[1] else f'VERLUST: Eingabe {r[2][:2]} im Konto {r[3]}')
for x in r[1] or (): print('   ',x)

if KREIS:
    # Längster reiner Maschinenweg
    sys.setrecursionlimit(100000); memo={}; auf=set(); zyk=False
    def lang(s):
        global zyk
        if s in memo: return memo[s]
        if s in auf: zyk=True; return 0
        auf.add(s); r=max([1+lang(x) for x,_ in kanten.get(s,())],default=0); auf.discard(s); memo[s]=r; return r
    print('    Maschinenschritte ohne Mensch höchstens',max(map(lang,list(kanten)),default=0),'| Kreis:',zyk)
