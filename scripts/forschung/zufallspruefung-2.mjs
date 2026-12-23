// Zweiter Teil der eigenen Zufallsprüfung, geschrieben NACH dem Lesen von cloud/b-zufall: Bestätigung, Wiederholen
// am selben Tag, Zahl der Versuche, Wirkung einer Entscheidung auf dem Weg der App, Trainerübersicht.
// Aufruf: node zufallspruefung-2.mjs <Arbeitsbaum> [N]
const wurzel=process.argv[2],N=+(process.argv[3]??4000)
const {ladeModule}=await import(wurzel+'/scripts/passendeMessung.mjs')
const [ch,an,ck,cat,co,fl]=await ladeModule(['domain/change','domain/analytics','domain/cockpit','data/testCatalog','domain/coach','domain/flags'])
let s=5150;const u=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const g=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
let id=0
const mess=(slug,tag,minute,score,geraet='',versuche=[])=>({id:'r'+id++,testSlug:slug,performedAt:new Date(Date.UTC(2026,0,1,9,minute)+tag*864e5).toISOString(),values:{},metrics:{},score,bodyWeightKg:80,ageYears:30,sex:'male',assessmentId:null,attempts:versuche,attemptSelection:null,protocol:{version:'1.0',method:null,tester:'',deviation:'',abortReason:'',invalidAttempts:[]},photo:null,context:{surface:'',temperatureC:null,timeOfDay:null,equipment:geraet,trainingStatus:''},createdAt:'2026-01-01T00:00:00.000Z'})
const urteil=(r,l)=>ch.changeReport(r,l).verdict,gemeldet=v=>v==='better'||v==='worse',pz=(a,b=N)=>b?(a/b*100).toFixed(1)+'%':'–'
const wert=(z,mu=50000,sd=1000)=>Math.round(mu+sd*z)
console.log('--- I: Bestätigung durch die nächste Messung (8 Tage davor)')
if(ch.confirmationOf)for(const [name,a,b] of [['nichts verändert',0,0],['bleibend +1 SD',1,1],['bleibend +2 SD',2,2],['bleibend +3 SD',3,3],['einmalig +2 SD, dann zurück',2,0],['einmalig +4 SD, dann zurück',4,0]]){
  let m=0,best=0,nicht=0,falsch=0
  for(let i=0;i<N;i++){const r=[...Array(10)].map((_,k)=>mess('cooper_12min',k*10,0,wert(g()+(k===8?a:k===9?b:0)))),v=urteil(r.slice(0,9),r[8]);if(!gemeldet(v))continue;m++
    const c=ch.confirmationOf(r,r[8]);if(c==='confirmed'){best++;if(v==='worse')falsch++}else if(c==='not_confirmed')nicht++}
  console.log(`${name.padEnd(30)} gemeldet ${pz(m)} | davon bestätigt ${pz(best,m)}, nicht ${pz(nicht,m)} | bestätigt an allen ${pz(best)} (schlechter ${pz(falsch)})`)}
console.log('--- J: am selben Tag wiederholt, nichts verändert (8 Tage davor, Tagesanteil 60 %)')
for(const k of [1,2,3,5]){let ein=0,letzte=0,stopp=0
  for(let i=0;i<N;i++){const vor=[...Array(8)].map((_,j)=>mess('cooper_12min',j*10,0,wert(g()))),t=g(),heute=[...Array(k)].map((_,j)=>mess('cooper_12min',80,j*10,wert(Math.sqrt(.6)*t+Math.sqrt(.4)*g())))
    const vs=heute.map((h,j)=>urteil([...vor,...heute.slice(0,j+1)],h));if(vs.some(gemeldet))ein++;if(gemeldet(vs.at(-1)))letzte++;if(vs.includes('better'))stopp++}
  console.log(`${k}× heute: letzte ${pz(letzte)} | mindestens eine Meldung ${pz(ein)} | wiederholt bis «besser» ${pz(stopp)}`)}
console.log('--- K: bester aus wechselnder Zahl der Versuche, nichts verändert (Versuch streut wie der Tag)')
for(const [name,f] of [['immer 3',()=>3],['zuletzt 5 statt 2',i=>i===8?5:2],['halb 2, halb 5',i=>i>=4?5:2],['zufällig 1–5',()=>1+Math.floor(u()*5)]]){let e=0,o=0,t=0,to=0
  for(let i=0;i<N;i++){const r=[...Array(9)].map((_,k)=>{const tag=g()*.7,v=[...Array(f(k))].map(()=>wert(tag+.7*g()));return mess('cooper_12min',k*10,0,Math.max(...v),'',v)})
    const v=urteil(r,r[8]);if(gemeldet(v))e++;if(v==='unknown_error')o++;const l=an.testTrend(r,'cooper_12min').label;if(l==='improving'||l==='declining')t++;if(l==='unclear'||l==='insufficient')to++}
  console.log(`${name.padEnd(20)} Ergebnis ${pz(e,N-o)} der Urteile (ohne Urteil ${pz(o)}) | Trend ${pz(t,N-to)} (ohne ${pz(to)})`)}
console.log('--- L: Wirkung einer Entscheidung auf dem Weg der App, nichts verändert')
for(const [name,slug,w] of [['kein Wechsel','grip_strength',0],['Gerät neu ab Entscheidung, +3 SD','grip_strength',3],['Gerät neu ab Entscheidung, +3 SD','countermovement_jump',3],['ungebunden, +3 SD','cooper_12min',3]]){let e=0,o=0
  for(let i=0;i<N;i++){const r=[...Array(10)].map((_,k)=>mess(slug,k*3,0,wert(g()+(k>=6?w:0)),w&&k>=6?'B':'A')),d={metric:{kind:'test',key:slug},decidedOn:r[6].performedAt.slice(0,10),reviewOn:null}
    const v=ck.decisionEffect(d,[],[],r,'2026-03-01').verdict;if(v.startsWith('above'))e++;if(v==='insufficient'||v==='observed')o++}
  console.log(`${name.padEnd(34)} ${slug.padEnd(22)} gemeldet ${pz(e)} (ohne Urteil ${pz(o)})`)}
for(const st of [.12,.3,.6])for(const n of [4,8,20]){let e=0;for(let i=0;i<N;i++){const x=()=>Math.round(50+st*g());if(ck.effectReport([...Array(n)].map(x),[x(),x()]).verdict.startsWith('above'))e++}console.log(`grobe Skala, Streuung ${st} Schritte, ${n} davor, 2 danach`.padEnd(57),`gemeldet ${pz(e)}`)}
console.log('--- M: viele Tests, nichts verändert (8 Tage je Test): Hinweise für Trainer und Athlet')
const T=cat.TEST_CATALOG.filter(t=>!t.deviceBound&&t.direction!=='lower_is_better').map(t=>t.slug)
for(const k of [1,5,10,20]){const n=Math.min(N,600);let a=0,b=0;for(let i=0;i<n;i++){const r=T.slice(0,k).flatMap(sl=>[...Array(8)].map((_,j)=>mess(sl,j*10,0,wert(g()))))
    const l=T.slice(0,k).map(sl=>an.testTrend(r,sl).label),z=x=>l.filter(y=>y===x).length;if(z('declining')>z('improving'))a++;if(fl.largestRegression(r))b++}
  console.log(`${String(k).padStart(2)} Tests: «Braucht Aufmerksamkeit» wegen fallendem Verlauf ${pz(a,n)} | «Grösste Verschlechterung» ${pz(b,n)}`)}
console.log('--- N: bleibende Stufe +2 SD, jede neue Messung beurteilt (8 davor): erkannt spätestens bei Messung 1, 2, 4, 6, 10')
{const z=[1,2,4,6,10],e=z.map(()=>0),t=z.map(()=>0);const n=Math.min(N,2000);for(let i=0;i<n;i++){const r=[...Array(18)].map((_,k)=>mess('cooper_12min',k*10,0,wert(g()+(k>=8?2:0))));let fe=99,ft=99;for(let k=8;k<18;k++){const q=r.slice(0,k+1);if(fe>90&&urteil(q,r[k])==='better')fe=k-7;if(ft>90&&an.testTrend(q,'cooper_12min').label==='improving')ft=k-7}z.forEach((x,j)=>{if(fe<=x)e[j]++;if(ft<=x)t[j]++})}
 console.log('Ergebnis',e.map(x=>pz(x,n)).join(' / '),'| Trend',t.map(x=>pz(x,n)).join(' / '))}
process.exit(0)
