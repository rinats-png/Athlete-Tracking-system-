// «Braucht Aufmerksamkeit: Verlauf fallend» (decliningTests) und studentTTwoSided, unabhängig nachgerechnet. Aufruf: node zufall-aufmerksamkeit.mjs <Arbeitsbaum> [N]
const wurzel=process.argv[2],N=+(process.argv[3]??1500)
const {ladeModule}=await import(wurzel+'/scripts/passendeMessung.mjs')
const [co,tt,cat,an]=await ladeModule(['domain/coach','domain/studentT','data/testCatalog','domain/analytics'])
let s=4242;const u=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const g=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
let id=0
const mess=(slug,tag,minute,score,geraet='',versuche=[])=>({id:'r'+id++,testSlug:slug,performedAt:new Date(Date.UTC(2026,0,1,9,minute)+tag*864e5).toISOString(),values:{},metrics:{},score,bodyWeightKg:80,ageYears:30,sex:'male',assessmentId:null,attempts:versuche,attemptSelection:null,protocol:{version:'1.0',method:null,tester:'',deviation:'',abortReason:'',invalidAttempts:[]},photo:null,context:{surface:'',temperatureC:null,timeOfDay:null,equipment:geraet,trainingStatus:''},createdAt:'2026-01-01T00:00:00.000Z'})
const pz=a=>(a/N*100).toFixed(1)+' %'
// Dichte der t-Verteilung numerisch integriert, Normierung ebenfalls numerisch.
const p2=(t,df)=>{const f=x=>(1+x*x/df)**(-(df+1)/2),h=1e-4;let innen=0,ganz=0;for(let y=h/2;y<1;y+=h){const x=y/(1-y),w=f(x)/(1-y)**2*h;ganz+=w;if(x<t)innen+=w}return 1-innen/ganz}
let max=0;for(const df of[1,2,3,4,5,6,9,12,20,38])for(const t of[.3,1,2,3,5,8])max=Math.max(max,Math.abs(p2(t,df)-tt.studentTTwoSided(t,df)))
console.log('studentTTwoSided gegen eigene Integration, grösste Abweichung',max.toExponential(1))
const T=cat.TEST_CATALOG.filter(t=>(t.deviceBound??'none')==='none'&&t.direction!=='lower_is_better').map(t=>t.slug)
for(const n of[4,8])for(const k of[1,5,10,20])for(const [name,fall,wieviele] of[['nichts verändert',0,0],['ein Test, stetig −3 SD',3,1],['ein Test, stetig −5 SD',5,1],['alle Tests stetig −3 SD',3,99]]){let h=0,x=0
 for(let i=0;i<N;i++){const res=T.slice(0,k).flatMap((sl,j)=>[...Array(n)].map((_,m)=>mess(sl,m*10,0,Math.round(50000+1000*(g()-(j<wieviele?fall*m/(n-1):0))))))
  if(co.decliningTests({results:res,profile:{},biometrics:[],assessments:[]}).length)h++
  if(T.slice(0,k).some(sl=>an.testTrend(res.filter(r=>r.testSlug===sl),sl).label==='declining'))x++}
 console.log(`${n} Messungen, ${String(k).padStart(2)} Tests, ${name.padEnd(24)} Hinweis ${pz(h).padStart(7)} | mindestens ein Verlauf fällt ${pz(x).padStart(7)}`)}
process.exit(0)
