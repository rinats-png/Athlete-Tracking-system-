// Ab welchem Anteil der grössten Zusatzlast an der Körpermasse ist Pmax aus dem Sprungprofil brauchbar?
// Ohne die 5,8-%-Regel. Gerade wie in der App (Samozino), Ablesung auf 0,5 cm, Versuche ohne fallende Höhen zählen nicht.
// Fehler je Sprunghöhe bei 0/20/40/60/80 kg: 1,7/1,2/0,9/1,0/1,0 cm (typischer Fehler, Lindberg 2021, Tab. 3), dazwischen linear.
// Aufruf: node scripts/forschung/sprungprofil-mindestlast.mjs
const G=9.80665,N=20000,TE=[1.7,1.2,.9,1,1]
let s=4711;const u=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const g=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
const te=L=>{const i=Math.min(3,Math.floor(L/20)),r=Math.min(1,L/20-i);return TE[i]+(TE[i+1]-TE[i])*r}
const kraft=(h,m,L,hp)=>(m+L)/m*G*(h/hp+1), tempo=h=>Math.sqrt(G*h/2)
const hoehe=(F0,v0,m,L,hp)=>{let lo=0,hi=1;for(let i=0;i<50;i++){const h=(lo+hi)/2;kraft(h,m,L,hp)>F0*(1-tempo(h)/v0)?hi=h:lo=h}return lo}
const pmax=(P,m,hp)=>{const a=P.map(([L,h])=>[tempo(h/100),kraft(h/100,m,L,hp)]),n=a.length,x=a.reduce((t,p)=>t+p[0],0)/n,y=a.reduce((t,p)=>t+p[1],0)/n
 const b=a.reduce((t,p)=>t+(p[0]-x)*(p[1]-y),0)/a.reduce((t,p)=>t+(p[0]-x)**2,0),F0=y-b*x;return b<0?-F0*F0/b/4:Infinity}
const lauf=(h0,v0,m,hp,anteil,drei)=>{const F0=kraft(h0,m,0,hp)/(1-tempo(h0)/v0),wahr=F0*v0/4,Lm=Math.round(anteil*m*2)/2,Ls=drei?[0,Math.round(Lm)/2,Lm]:[0,Lm],h=Ls.map(L=>hoehe(F0,v0,m,L,hp)*100)
 const w=[];let sperre=0
 for(let i=0;i<N;i++){const P=Ls.map((L,k)=>[L,Math.round((h[k]+te(L)*g())*2)/2]);if(P.some((p,k)=>p[1]<1||(k&&p[1]>=P[k-1][1]))){sperre++;continue}w.push(pmax(P,m,hp)/wahr-1)}
 w.sort((a,b)=>a-b);const q=p=>w[Math.floor(p*(w.length-1))]
 return {hoch:h.at(-1),median:100*q(.5),p5:100*q(.05),p95:100*q(.95),ueber10:100*w.filter(x=>Math.abs(x)>.1).length/w.length,ohne:100*w.filter(x=>x===Infinity).length/w.length,sperre:100*sperre/N}}
const z=(x,n=0)=>Number.isFinite(x)?x.toFixed(n):'∞'
const anteile=[.125,.2,.25,.3,.4,.5,.6,.75,1]
const profile=[];for(const h0 of [.25,.35,.45])for(const v0 of [2.4,3,3.7,4.5])profile.push([h0,v0])
console.log('Prozent Abweichung vom wahren Pmax. Median (5–95 %) | mehr als 10 % daneben | keine fallende Gerade | Höhen nicht fallend | Höhe bei grösster Last')
for(const drei of [false,true]){
 console.log(`\n=== ${drei?'drei Lasten (0, Hälfte, grösste)':'zwei Lasten (0, grösste)'}; 80 kg, Abdruckweg 35 cm: schlechtestes und mittleres von ${profile.length} Profilen (25/35/45 cm ohne Last, v0 2,4/3,0/3,7/4,5 m/s)`)
 for(const a of anteile){const r=profile.map(([h,v])=>lauf(h,v,80,.35,a,drei)),mx=k=>Math.max(...r.map(x=>x[k])),mi=k=>r.map(x=>x[k]).sort((x,y)=>x-y)[6]
  console.log(`${String(a*100).padStart(5)} %  Median schlechtester ${z(r.map(x=>x.median).sort((x,y)=>Math.abs(y)-Math.abs(x))[0],1)}; >10 % daneben ${z(mi('ueber10'))}, schlechtester ${z(mx('ueber10'))}; keine Gerade schlechtester ${z(mx('ohne'),1)}; Höhen nicht fallend ${z(mx('sperre'),1)}; kleinste Höhe ${z(Math.min(...r.map(x=>x.hoch)),1)} cm`)}}
for(const drei of [false,true]){console.log(`\n=== je Profil, ${drei?'drei':'zwei'} Lasten`)
 for(const [h,v] of profile)console.log(`${h*100} cm, v0 ${v}: `+[.25,.4,.5,.6,.75,1].map(a=>{const r=lauf(h,v,80,.35,a,drei);return `${a*100} %: ${z(r.median,1)} (${z(r.p5)} bis ${z(r.p95)}) ${z(r.ueber10)}`}).join(' | '))}
console.log('\n=== Empfindlichkeit, 35 cm ohne Last, v0 3,7 m/s, zwei Lasten: Körpermasse/Abdruckweg')
for(const [m,hp] of [[55,.3],[80,.3],[80,.35],[80,.42],[110,.42]])console.log(`${m} kg/${hp*100} cm: `+[.25,.4,.5,.6,.75].map(a=>{const r=lauf(.35,3.7,m,hp,a,false);return `${a*100} %: ${z(r.median,1)}, ${z(r.ueber10)} >10`}).join(' | '))

// Eichung: dieselben fünf Lasten wie Lindberg (dort VK von Pmax 4,4 bis 5,8 %). «gemeinsam»: Anteil des Fehlers, der alle Sprünge eines Tages gleich trifft.
console.log('\n=== Eichung an Lindberg: 0/20/40/60/80 kg, 80 kg, 35 cm; VK von Pmax in % (robust aus 16–84 %), Fehleranteil gemeinsam 0/50/80 %')
const eich=(v0,Ls,teil)=>{const m=80,hp=.35,F0=kraft(.35,m,0,hp)/(1-tempo(.35)/v0),wahr=F0*v0/4,h=Ls.map(L=>hoehe(F0,v0,m,L,hp)*100),w=[]
 for(let i=0;i<N;i++){const t=g(),P=Ls.map((L,k)=>[L,Math.round((h[k]+te(L)*(Math.sqrt(teil)*t+Math.sqrt(1-teil)*g()))*2)/2]);if(P.some((p,k)=>p[1]<1||(k&&p[1]>=P[k-1][1])))continue;w.push(pmax(P,m,hp)/wahr-1)}
 w.sort((a,b)=>a-b);const q=p=>100*w[Math.floor(p*(w.length-1))];return [(q(.84)-q(.16))/2,q(.5)]}
for(const v0 of [2.4,3,3.7,4.5])console.log(`v0 ${v0}: fünf Lasten ${[0,.5,.8].map(t=>z(eich(v0,[0,20,40,60,80],t)[0],1)).join(' / ')}; zwei Lasten 0/20 kg (25 %) Streuung ${[0,.5,.8].map(t=>z(eich(v0,[0,20],t)[0],1)).join(' / ')}, Median ${[0,.5,.8].map(t=>z(eich(v0,[0,20],t)[1],1)).join(' / ')}; 0/40 kg (50 %) Streuung ${[0,.5,.8].map(t=>z(eich(v0,[0,40],t)[0],1)).join(' / ')}, Median ${[0,.5,.8].map(t=>z(eich(v0,[0,40],t)[1],1)).join(' / ')}`)
