// Eigene Zufallsprüfung, geschrieben vor dem Lesen von cloud/b-zufall. Aufruf: node zsim.mjs <Arbeitsbaum> [N]
const wurzel=process.argv[2],N=+(process.argv[3]??3000)
const {ladeModule}=await import(wurzel+'/scripts/passendeMessung.mjs')
const [ch,an,ck,cat,co,pr]=await ladeModule(['domain/change','domain/analytics','domain/cockpit','data/testCatalog','domain/coach','domain/coachProof'])
let s=20261223;const u=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const g=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
const schief=()=>(-Math.log(1-u())-1), schwer=()=>{const z=g(),c=(g()**2+g()**2+g()**2)/3;return z/Math.sqrt(c)/Math.sqrt(3)}
let id=0
const mess=(slug,tag,minute,wert,geraet='')=>({id:'r'+id++,testSlug:slug,performedAt:new Date(Date.UTC(2026,0,1,9,minute)+tag*864e5).toISOString(),values:{},metrics:{},score:wert,bodyWeightKg:80,ageYears:30,sex:'male',assessmentId:null,attempts:[],attemptSelection:null,protocol:{version:'1.0',method:null,tester:'',deviation:'',abortReason:'',invalidAttempts:[]},photo:null,context:{surface:'',temperatureC:null,timeOfDay:null,equipment:geraet,trainingStatus:''},createdAt:'2026-01-01T00:00:00.000Z'})
const T={cooper_12min:{mu:2600,sd:60,st:10},row_2000m:{mu:450,sd:6,st:1},countermovement_jump:{mu:38,sd:1.6,st:.5},grip_strength:{mu:50,sd:2,st:.5}}
/** tage: Tageszahlen; jeTag: Messungen je Tag; anteil: Anteil der Varianz zwischen Tagen; echt(i,n): Veränderung in SD; sdMal: Streuung relativ. */
function reihe({slug='cooper_12min',tage=8,jeTag=1,anteil=.6,echt=()=>0,sdMal=1,zufall=g,abstand=()=>7+Math.floor(u()*14),geraet=()=>'',versatz=()=>0,ar=0}){
  const t=T[slug],sd=t.sd*sdMal,out=[];let d=0,vor=null
  for(let i=0;i<tage;i++){ const k=typeof jeTag==='function'?jeTag(i,tage):jeTag
    let tagE=zufall(); if(ar){tagE=vor==null?tagE:ar*vor+Math.sqrt(1-ar*ar)*tagE;vor=tagE}
    for(let j=0;j<k;j++){const e=k===1&&jeTag===1?tagE:Math.sqrt(anteil)*tagE+Math.sqrt(1-anteil)*zufall()
      const roh=t.mu+sd*(e+echt(i,tage)+versatz(i,tage)); out.push(mess(slug,d,j*10,Math.round(roh/t.st)*t.st,geraet(i,tage)))}
    d+=abstand() }
  return out}
const KLASSEN={better:'b',worse:'w',within_noise:'n',improving:'b',declining:'w',stable:'n',above_noise_up:'b',above_noise_down:'w'}
function urteile(r,slug){const l=r.at(-1),o={}
  o.Ergebnis=ch.changeReport(r,l).verdict
  o.Trend=an.testTrend(r,slug).label
  o.ErsteLetzte=an.baselineComparisons(r).find(b=>b.testSlug===slug)?.judged.verdict
  const tage=[...new Set(r.map(x=>x.performedAt.slice(0,10)))],m=tage[Math.max(0,tage.length-2)]
  o.Entscheidung=ck.effectReport(r.filter(x=>x.performedAt.slice(0,10)<m).map(x=>x.score),r.filter(x=>x.performedAt.slice(0,10)>=m).map(x=>x.score)).verdict
  return o}
function lauf(name,cfg,n=N){const z={};for(let i=0;i<n;i++){const r=reihe(cfg);const o=urteile(r,cfg.slug??'cooper_12min');for(const k in o){z[k]??={b:0,w:0,n:0,x:0};z[k][KLASSEN[o[k]]??'x']++}}
  console.log(name.padEnd(46)+Object.entries(z).map(([k,v])=>{const j=v.b+v.w+v.n;return `${k} ${j?((v.b+v.w)/j*100).toFixed(1).padStart(5):'  –  '}% (b${(v.b/n*100).toFixed(0)} w${(v.w/n*100).toFixed(0)} o.U.${(v.x/n*100).toFixed(0)})`}).join(' | '))}
console.log('Anteil «besser/schlechter» an den Fällen mit Urteil. b/w/o.U. = Anteil an allen Fällen')
console.log('--- A: nichts verändert, eine Messung je Tag');for(const n of [3,4,5,6,8,12,20,40])lauf(`${n} Tage`,{tage:n})
console.log('--- B: nichts verändert, mehrere je Tag (60 % der Varianz zwischen Tagen)')
for(const [t,k] of [[2,3],[3,3],[4,3],[5,2],[5,3],[5,5],[8,3],[12,3]])lauf(`${t} Tage × ${k}`,{tage:t,jeTag:k})
for(const a of [.2,.9])lauf(`8 Tage × 3, Tagesanteil ${a}`,{tage:8,jeTag:3,anteil:a})
lauf('8 Tage, nur letzter Tag × 4',{tage:8,jeTag:(i,n)=>i===n-1?4:1});lauf('8 Tage, nur erster Tag × 6',{tage:8,jeTag:i=>i===0?6:1});lauf('6 Tage, ungleich 1–5',{tage:6,jeTag:()=>1+Math.floor(u()*5)})
console.log('--- C: grobe Ablesung, viele gleiche Werte');for(const m of [.02,.05,.1,.2,.4])for(const n of [5,10])lauf(`Streuung ${(T.cooper_12min.sd*m/10).toFixed(2)} Schritte, ${n} Tage`,{tage:n,sdMal:m})
console.log('--- D: Verteilung und Abhängigkeit');lauf('schief, 8',{zufall:schief});lauf('schwere Enden, 8',{zufall:schwer});lauf('benachbarte Tage ähnlich r=0,5; 8',{ar:.5});lauf('benachbarte Tage ähnlich r=0,5; 20',{tage:20,ar:.5});lauf('weniger ist besser, 8',{slug:'row_2000m'});lauf('ungleiche Abstände, 8',{abstand:()=>u()<.8?2:120})
console.log('--- E: Gerätewechsel, Versatz 3 SD, sonst nichts verändert')
for(const slug of ['countermovement_jump','grip_strength','cooper_12min'])for(const [nm,ge] of [['beide genannt',(i,n)=>i>=n/2?'B':'A'],['altes ungenannt',(i,n)=>i>=n/2?'B':''],['neues ungenannt',(i,n)=>i>=n/2?'':'A'],['nur letzte anders',(i,n)=>i===n-1?'B':'A'],['Wechsel vor 2',(i,n)=>i>=n-2?'B':'A'],['hin und her',i=>i%2?'B':'A']]){
  const wechsel=(i,n)=>{const e=nm==='nur letzte anders'?i===n-1:nm==='Wechsel vor 2'?i>=n-2:nm==='hin und her'?i%2===1:i>=n/2;return e?3:0};lauf(`${slug.slice(0,12)} ${nm}, 10`,{slug,tage:10,geraet:ge,versatz:wechsel},Math.min(N,1500))}
console.log('--- F: echte Veränderung (erkannt = Zahl)');for(const n of [5,6,8,12,20]){lauf(`Sprung 2 SD nur letzte, ${n}`,{tage:n,echt:(i,k)=>i===k-1?2:0})}
for(const n of [5,8,12,20])lauf(`gleichmässig +2 SD, ${n}`,{tage:n,echt:(i,k)=>2*i/(k-1)});for(const n of [8,12,20])lauf(`Stufe +2 SD ab Mitte, ${n}`,{tage:n,echt:(i,k)=>i>=k/2?2:0})
for(const n of [5,8,12])lauf(`Sprung 2 SD letzter Tag, ${n}×3`,{tage:n,jeTag:3,echt:(i,k)=>i===k-1?2:0}),lauf(`gleichmässig +2 SD, ${n}×3`,{tage:n,jeTag:3,echt:(i,k)=>2*i/(k-1)});lauf('Sprung 4 SD, 8',{echt:(i,k)=>i===k-1?4:0})
console.log('--- G: viele Tests zugleich, nichts verändert: Anteil Athleten mit mindestens einer Meldung')
// Ab cloud/b-zufall gibt es keine Gesamtrichtung mehr; gezählt wird dann die Mehrheit, an der «Braucht Aufmerksamkeit» hängt.
const S=cat.TEST_CATALOG.filter(t=>!t.deviceBound&&ch.readingStep(t.slug)).map(t=>t.slug)
for(const k of [1,5,10,20])for(const je of [1,3]){const n=Math.min(N,500);let a=0,b=0,c=0,sum={improving:0,declining:0,stable:0,unclear:0,insufficient:0},ge=0,verg=0
  for(let i=0;i<n;i++){const r=S.slice(0,k).flatMap(slug=>{const st=ch.readingStep(slug);return reihe({tage:8,jeTag:je}).map(x=>({...x,testSlug:slug,score:Math.round((x.score*st/2)/st)*st}))})
    const letzte=S.slice(0,k).map(sl=>r.filter(x=>x.testSlug===sl).at(-1))
    if(letzte.some(l=>['better','worse'].includes(ch.changeReport(r,l).verdict)))a++
    if(S.slice(0,k).some(sl=>['improving','declining'].includes(an.testTrend(r,sl).label)))b++
    const data={results:r,assessments:[],profile:{}};if(co.overallTrend)sum[co.overallTrend(data)]++;else{const c=co.trendCounts(data);sum[c.declining>c.improving?'declining':c.improving>c.declining?'improving':'stable']++}
    const bc=an.baselineComparisons(r);if(bc.some(x=>['better','worse'].includes(x.judged.verdict)))c++ }
  console.log(`${k} Tests, ${je}/Tag`.padEnd(22),`Ergebnis ${(a/n*100).toFixed(0)}% | Trend ${(b/n*100).toFixed(0)}% | erste/letzte ${(c/n*100).toFixed(0)}% | Gesamtrichtung steigt/fällt ${((sum.improving+sum.declining)/n*100).toFixed(0)}% | rechnerisch bei 5 %: ${((1-.95**k)*100).toFixed(0)}%`)}
console.log('--- H: ein Test über die Zeit, jede neue Messung beurteilt (20 Tage): Anteil Meldungen je Urteil')
{let m=0,j=0,mt=0,jt=0,mind=0;const n=Math.min(N,1000);for(let i=0;i<n;i++){const r=reihe({tage:20});let e=0;for(let q=5;q<=20;q++){const v=ch.changeReport(r.slice(0,q),r[q-1]).verdict;j++;if(v==='better'||v==='worse'){m++;e=1}const t=an.testTrend(r.slice(0,q),'cooper_12min').label;jt++;if(t==='improving'||t==='declining')mt++}mind+=e}console.log(`Ergebnis ${(m/j*100).toFixed(1)}% | Trend ${(mt/jt*100).toFixed(1)}% | mindestens eine Meldung am Ergebnis in 16 Urteilen ${(mind/n*100).toFixed(0)}%`)}
process.exit(0)
