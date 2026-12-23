// Wie oft erkennt KYDON eine bleibende Veränderung? Einzelurteil gegen Verlauf, «spätestens bei» gegen «genau bei» der k-ten neuen Messung.
// SD = Streuung EINER Messung von Tag zu Tag bei derselben Person. Aufruf: node zufall-erkennung.mjs <Arbeitsbaum> [N]
const wurzel=process.argv[2],N=+(process.argv[3]??3000)
const {ladeModule}=await import(wurzel+'/scripts/passendeMessung.mjs')
const [ch,an]=await ladeModule(['domain/change','domain/analytics'])
let s=9091;const u=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const g=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
let id=0
const mess=(slug,tag,minute,score,geraet='',versuche=[])=>({id:'r'+id++,testSlug:slug,performedAt:new Date(Date.UTC(2026,0,1,9,minute)+tag*864e5).toISOString(),values:{},metrics:{},score,bodyWeightKg:80,ageYears:30,sex:'male',assessmentId:null,attempts:versuche,attemptSelection:null,protocol:{version:'1.0',method:null,tester:'',deviation:'',abortReason:'',invalidAttempts:[]},photo:null,context:{surface:'',temperatureC:null,timeOfDay:null,equipment:geraet,trainingStatus:''},createdAt:'2026-01-01T00:00:00.000Z'})
const K=[1,2,4,6,10],pz=a=>(a/N*100).toFixed(0).padStart(3)+' %'
console.log('Spalten: bei der 1., 2., 4., 6., 10. neuen Messung. Richtig = in Richtung der Veränderung; bei 0 SD jede Meldung.')
for(const vor of [4,8,12])for(const stufe of [0,1,2,3]){const z={};const add=(n,i)=>((z[n]??=K.map(()=>0))[i]++)
  for(let i=0;i<N;i++){const r=[...Array(vor+10)].map((_,k)=>mess('cooper_12min',k*10,0,Math.round(50000+1000*(g()+(k>=vor?stufe:0)))));let fe=false,ft=false
    for(let k=1;k<=10;k++){const t=r.slice(0,vor+k),v=ch.changeReport(t,t.at(-1)).verdict,l=an.testTrend(t,'cooper_12min').label
      const e=stufe?v==='better':v==='better'||v==='worse',tr=stufe?l==='improving':l==='improving'||l==='declining';fe||=e;ft||=tr
      const i2=K.indexOf(k);if(i2<0)continue;if(e)add('Einzelurteil genau',i2);if(fe)add('Einzelurteil spätestens',i2);if(tr)add('Verlauf genau',i2);if(ft)add('Verlauf spätestens',i2)}}
  for(const n of ['Einzelurteil genau','Einzelurteil spätestens','Verlauf genau','Verlauf spätestens'])console.log(`${String(vor).padStart(2)} davor, ${stufe} SD, ${n.padEnd(24)} ${(z[n]??K.map(()=>0)).map(pz).join(' ')}`)}
process.exit(0)
