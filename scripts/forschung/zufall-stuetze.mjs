// Wie oft gilt eine erste Meldung nach der nächsten Messung als gestützt? Regel der App, Stand 0b993952.
// Dazu: Widerspricht die Einordnung der nächsten Messung («besser») dem Satz «stützt den Unterschied nicht»?
// Aufruf: node zufall-stuetze.mjs <Arbeitsbaum> [N]
const wurzel=process.argv[2],N=+(process.argv[3]??20000)
const {ladeModule}=await import(wurzel+'/scripts/passendeMessung.mjs')
const [ch]=await ladeModule(['domain/change'])
let s=424243;const u=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const g=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
let id=0
const mess=(tag,z)=>({id:'r'+id++,testSlug:'cooper_12min',performedAt:new Date(Date.UTC(2026,0,1,9)+tag*864e5).toISOString(),values:{},metrics:{},score:Math.round(50000+1000*z),bodyWeightKg:80,ageYears:30,sex:'male',assessmentId:null,attempts:[],attemptSelection:null,protocol:{version:'1.0',method:null,tester:'',deviation:'',abortReason:'',invalidAttempts:[]},photo:null,context:{surface:'',temperatureC:null,timeOfDay:null,equipment:'',trainingStatus:''},createdAt:'2026-01-01T00:00:00.000Z'})
const pz=(a,b)=>b?(100*a/b).toFixed(1)+' %':'–'
console.log('Erste Meldung = Urteil an der ersten Messung nach den davor. Bei echter Veränderung zählen nur Meldungen in die richtige Richtung.')
for(const vor of [4,8])for(const [name,x,y] of [['nichts verändert',0,0],['Ausreisser 4 SD',4,0],['bleibend 1 SD',1,1],['bleibend 2 SD',2,2],['bleibend 3 SD',3,3]]){
  let m=0,ok=0,wid=0,offen=0;const L=x?N:N*3
  for(let i=0;i<L;i++){const r=[...Array(vor)].map((_,k)=>mess(k*10,g()));r.push(mess(vor*10,x+g()))
    const v=ch.changeReport(r,r[vor]).verdict;if(x?v!=='better':v!=='better'&&v!=='worse')continue
    m++;if(ch.confirmationOf(r,r[vor])!=='pending')offen++
    r.push(mess((vor+1)*10,y+g()));const c=ch.confirmationOf(r,r[vor]);if(c==='confirmed')ok++;else if(ch.changeReport(r,r[vor+1]).verdict===v)wid++}
  console.log(`${vor} davor, ${name.padEnd(17)} Meldungen ${String(m).padStart(6)} (${pz(m,L)}) | gestützt ${pz(ok,m)} | nicht gestützt, aber selbst gleiches Urteil ${pz(wid,m)} | vor der nächsten nicht «offen» ${offen}`)}
console.log('Spätestens bei der 2. / 6. neuen Messung, 8 davor, nur nach oben: erste Meldung | gestützt')
for(const st of [0,.5,1,2]){const a=[0,0],b=[0,0];for(let i=0;i<N/2;i++){const r=[...Array(14)].map((_,k)=>mess(k*10,g()+(k>=8?st:0)));let fa=99,fb=99
  for(let k=8;k<14;k++){const t=r.slice(0,k+1);if(ch.changeReport(t,r[k]).verdict!=='better')continue;fa=Math.min(fa,k-7);if(k<13&&ch.confirmationOf(r,r[k])==='confirmed')fb=Math.min(fb,k-6)}
  ;[2,6].forEach((q,j)=>{if(fa<=q)a[j]++;if(fb<=q)b[j]++})}
  console.log(`${st} SD: ${a.map(x=>pz(x,N/2)).join(' / ')} | ${b.map(x=>pz(x,N/2)).join(' / ')}`)}
process.exit(0)
