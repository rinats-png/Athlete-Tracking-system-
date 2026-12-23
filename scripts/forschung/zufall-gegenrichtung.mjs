// «… liegt für sich allein nicht ausserhalb deiner üblichen Schwankung»: Wie oft ist das falsch, weil die nächste Messung in Gegenrichtung darüber liegt?
// a) gegen Vergleichswert und Grenze der ersten Meldung, b) laut dem eigenen Urteil der nächsten Messung (steht auf derselben Seite). Aufruf: node … <Arbeitsbaum> [N]
const wurzel=process.argv[2],N=+(process.argv[3]??40000)
const {ladeModule}=await import(wurzel+'/scripts/passendeMessung.mjs')
const [ch]=await ladeModule(['domain/change'])
let s=31337;const u=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const g=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
let id=0
const mess=(tag,z)=>({id:'r'+id++,testSlug:'cooper_12min',performedAt:new Date(Date.UTC(2026,0,1,9)+tag*864e5).toISOString(),values:{},metrics:{},score:Math.round(50000+1000*z),bodyWeightKg:80,ageYears:30,sex:'male',assessmentId:null,attempts:[],attemptSelection:null,protocol:{version:'1.0',method:null,tester:'',deviation:'',abortReason:'',invalidAttempts:[]},photo:null,context:{surface:'',temperatureC:null,timeOfDay:null,equipment:'',trainingStatus:''},createdAt:'2026-01-01T00:00:00.000Z'})
for(const vor of [4,8])for(const [name,x,y] of [['nichts verändert',0,0],['Ausreisser 4 SD',4,0],['bleibend 2 SD',2,2],['+2 SD, dann −2 SD',2,-2]]){let m=0,a=0,b=0
  for(let i=0;i<N;i++){const r=[...Array(vor)].map((_,k)=>mess(k*10,g()));r.push(mess(vor*10,x+g()),mess((vor+1)*10,y+g()))
    const c=ch.changeReport(r,r[vor]);if(c.verdict!=='better'&&c.verdict!=='worse')continue;if(ch.confirmationOf(r,r[vor])!=='not_confirmed')continue
    m++;if(Math.abs(r[vor+1].score-c.base.value)>c.detectable)a++;const v=ch.changeReport(r,r[vor+1]).verdict;if(v==='better'||v==='worse')b++}
  console.log(`${vor} davor, ${name.padEnd(18)} Satz erscheint ${String(m).padStart(6)}-mal; falsch gegen dieselbe Grenze ${(100*a/m).toFixed(1)} %; daneben eigenes Urteil «besser/schlechter» ${(100*b/m).toFixed(1)} %`)}
process.exit(0)
