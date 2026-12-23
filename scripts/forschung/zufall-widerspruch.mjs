// Wie oft steht «Diese Messung stützt den Unterschied nicht» neben einem Trendwort in derselben Richtung? 8 davor, bleibende Veränderung nach oben.
// Aufruf: node zufall-widerspruch.mjs <Arbeitsbaum> [N]
const wurzel=process.argv[2],N=+(process.argv[3]??6000)
const {ladeModule}=await import(wurzel+'/scripts/passendeMessung.mjs')
const [ch,an]=await ladeModule(['domain/change','domain/analytics'])
let s=777;const u=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const g=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
let id=0
const mess=(tag,z)=>({id:'r'+id++,testSlug:'cooper_12min',performedAt:new Date(Date.UTC(2026,0,1,9)+tag*864e5).toISOString(),values:{},metrics:{},score:Math.round(50000+1000*z),bodyWeightKg:80,ageYears:30,sex:'male',assessmentId:null,attempts:[],attemptSelection:null,protocol:{version:'1.0',method:null,tester:'',deviation:'',abortReason:'',invalidAttempts:[]},photo:null,context:{surface:'',temperatureC:null,timeOfDay:null,equipment:'',trainingStatus:''},createdAt:'2026-01-01T00:00:00.000Z'})
const pz=(a,b)=>b?(100*a/b).toFixed(0)+' %':'–'
for(const st of [2,3]){let a=0,b=0,p=0,irg=0
  for(let i=0;i<N;i++){const r=[...Array(14)].map((_,k)=>mess(k*10,g()+(k>=8?st:0)));let t1=false
    for(let k=9;k<14;k++){const t=r.slice(0,k+1);if(ch.changeReport(t,r[k-1]).verdict!=='better')continue;const c=ch.confirmationOf(t,r[k-1]);p++
      if(c==='not_confirmed'){a++;if(an.testTrend(t,'cooper_12min').label==='improving'){b++;t1=true}}}
    if(t1)irg++}
  console.log(`bleibend ${st} SD: Meldungen ${p}, davon «nicht gestützt» ${pz(a,p)}; davon mit Trendwort «besser» daneben ${pz(b,a)}; Reihen mit mindestens einem solchen Fall bis zur 6. Messung ${pz(irg,N)}`)}
process.exit(0)
