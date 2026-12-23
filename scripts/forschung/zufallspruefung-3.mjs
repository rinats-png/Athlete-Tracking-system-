// Dritter Teil der eigenen Zufallsprüfung (Stand f777d6a2): Vorhersageband, Kamerasätze, Hantel, Geräteangabe.
// Aufruf: node zufallspruefung-3.mjs <Arbeitsbaum> [N]
const wurzel=process.argv[2],N=+(process.argv[3]??4000)
const {ladeModule}=await import(wurzel+'/scripts/passendeMessung.mjs')
const [ch,an,fp,mr,hi,tt,sd,ie,cat,pa,fl]=await ladeModule(['domain/change','domain/analytics','domain/formProjection','domain/motionRecord','domain/feedback/history','domain/studentT','domain/sideDifference','domain/insightEngine','data/testCatalog','domain/performanceAssessment','domain/flags'])
let s=5150;const u=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const g=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
let id=0
const mess=(slug,tag,minute,score,geraet='',versuche=[])=>({id:'r'+id++,testSlug:slug,performedAt:new Date(Date.UTC(2026,0,1,9,minute)+tag*864e5).toISOString(),values:{},metrics:{},score,bodyWeightKg:80,ageYears:30,sex:'male',assessmentId:null,attempts:versuche,attemptSelection:null,protocol:{version:'1.0',method:null,tester:'',deviation:'',abortReason:'',invalidAttempts:[]},photo:null,context:{surface:'',temperatureC:null,timeOfDay:null,equipment:geraet,trainingStatus:''},createdAt:'2026-01-01T00:00:00.000Z'})
const pz=(a,b=N)=>b?(a/b*100).toFixed(1)+'%':'–',wert=z=>Math.round(50000+1000*z)
const tagIso=(d,m=0)=>new Date(Date.UTC(2026,0,1,9,m)+d*864e5).toISOString()
console.log('--- P: Vorhersageband: Anteil der wirklichen Messung am Stichtag im Band (Soll 95 %)')
for(const n of [4,5,8,15])for(const [name,mehr,abst] of [['1 je Tag, gleiche Abstände',1,()=>10],['3 je Tag',3,()=>10],['ungleiche Abstände',1,()=>2+Math.floor(u()*25)]])for(const slope of [0,.05]){let d=0,o=0
  for(let i=0;i<N;i++){let t=0;const r=[];for(let k=0;k<n;k++){const tag=g()*.8;for(let m=0;m<mehr;m++)r.push(mess('cooper_12min',t,m*10,wert(slope*t+tag+.6*g())));if(k<n-1)t+=abst()}
    const z=t+21,p=fp.projectForm(r,'cooper_12min',tagIso(z).slice(0,10),null,new Date(tagIso(t)));if(!p.band){o++;continue}
    const x=wert(slope*z+g());if(x>=p.band[0]&&x<=p.band[1])d++}
  console.log(`${String(n).padStart(2)} Tage, ${name.padEnd(27)} Steigung ${slope}: ${pz(d,N-o)} (ohne Band ${pz(o)})`)}
console.log('--- Q: Kamerasätze, nichts verändert')
const satz=(d,m,v)=>({motion:{at:tagIso(d,m),rule:'squat',unit:'deg',algo:'x',model:'m',qual:{view:'side'},rom:{mean:v,sd:2},n:8,nt:8,dur:null,vel:null,cv:{dur:null,rom:null}},workoutId:'w'+d,day:tagIso(d).slice(0,10),exerciseKey:'l:squat',name:'',weightKg:60,reps:8,kind:undefined})
for(const [n,je] of [[5,1],[8,1],[8,3],[15,3]]){let a=0,b=0,oa=0,ob=0,c=0,oc=0
  for(let i=0;i<N;i++){const pts=[],past=[];let cur;for(let k=0;k<n;k++){const tag=g()*1.6;for(let m=0;m<je;m++){const v=100+3*(tag+g()*1.2)/2;pts.push(satz(k*3,m*5,v));const reps=[...Array(4)].map(()=>({durationS:null,rom:v,speed:null}));if(k===n-1)cur=v;else past.push({date:tagIso(k*3,m*5),ruleId:'squat',unit:'deg',view:'side',reps})}}
    const t=mr.motionTrend(pts,mr.comparableKey(pts[0].motion),'rom');if(t.direction==='unknown_error')oa++;else if(t.direction!=='within_noise')a++
    const h=ch.judgeSeries([...ch.lastPerDay(past,x=>x.date.slice(0,10)).map(x=>x.reps[0].rom),cur]).verdict;if(h==='unknown_error')ob++;else if(h!=='within_noise')b++
    const mitte=Math.floor(n/2)*3,D=x=>tagIso(x).slice(0,10),ph=mr.comparePhases(pts,mr.comparableKey(pts[0].motion),'rom',{from:D(0),to:D(mitte-1)},{from:D(mitte),to:D(n*3)}).direction;if(ph==='unknown_error')oc++;else if(ph!=='within_noise')c++}
  console.log(`${n} Tage, ${je} je Tag: Verlauf ${pz(a,N-oa)} (ohne ${pz(oa)}) | Satz gegen früher ${pz(b,N-ob)} | zwei Zeiträume ${pz(c,N-oc)} (ohne ${pz(oc)})`)}
console.log('--- R: Hantel: Tempoverlust gegen die schnellste Wiederholung (Faktor selbst gelost: 97,5 % von (max − Wert)/√2)')
for(const n of [2,3,5,8,12]){const z=[];for(let i=0;i<60000;i++){const v=[...Array(n)].map(g);z.push((Math.max(...v)-v[n-1])/Math.SQRT2)}z.sort((a,b)=>a-b)
  const f=tt.bestOfZ975(n),rate=(verl,fehler)=>{let e=0,irg=0;for(let i=0;i<N*4;i++){const err=[...Array(n)].map((_,k)=>.03*(fehler?(k===n-1?.5:k%2?1.6:1):1)),v=err.map((q,k)=>(1-verl*k/(n-1))*(1+q*g())),b=v.indexOf(Math.max(...v));const uber=k=>k!==b&&1-v[k]/v[b]>f*Math.hypot(err[b],err[k])*v[k]/v[b];if(uber(n-1))e++;if(v.some((_,k)=>uber(k)))irg++}return [pz(e,N*4),pz(irg,N*4)]}
  const a=rate(0,false),b=rate(0,true),c=rate(.1,false),d=rate(.2,false);console.log(`${String(n).padStart(2)} Wdh.: Faktor App ${f.toFixed(3)}, gelost ${z[Math.floor(z.length*.975)].toFixed(3)} | gleiches Tempo: letzte ${a[0]}, irgendeine ${a[1]} | ungleich genau: letzte ${b[0]}, irgendeine ${b[1]} | echter Verlust 10 %: ${c[0]}, 20 %: ${d[0]}`)}
console.log('--- T: Geräteangabe: Urteil bei neuem Gerät, +10 % ab der letzten Messung (8 davor)')
const stufen={none:'cooper_12min',high:'countermovement_jump',critical:cat.TEST_CATALOG.find(t=>t.deviceBound==='critical')?.slug,seiten:'agility_505'}
for(const [art,slug] of Object.entries(stufen))for(const [name,vor,neu] of [['A → A','A','A'],['A → B','A','B'],['A → leer','A',''],['leer → B','','B'],['leer → leer','','']]){
  const lower=cat.TEST_CATALOG.find(t=>t.slug===slug).direction==='lower_is_better'
  const r=[...Array(9)].map((_,k)=>{const base=slug==='agility_505'?2.5:300,v=base*(1+.004*(k%2?1:-1)+(k===8?.1:0));const x=mess(slug,k*10,0,v,k===8?neu:vor);if(slug==='agility_505')x.values={turnLeftS:v+(k===8?.3:0),turnRightS:v};return x})
  const p=fp.projectForm(r,slug,tagIso(90).slice(0,10),null,new Date(tagIso(80))),c=ch.changeReport(r,r[8])
  console.log(`${art.padEnd(9)} ${slug.padEnd(24)} ${name.padEnd(12)} Ergebnis ${String(c.verdict+(c.reason?'/'+c.reason:'')).padEnd(26)} Verlauf ${an.testTrend(r,slug).label.padEnd(13)} Vorhersage ${p.verdict.padEnd(10)} Verschlechterung ${fl.largestRegression(r)?'ja':'nein'} Seiten ${sd.sideDifference(r,r[8])?.verdict??'–'}`)}
process.exit(0)
