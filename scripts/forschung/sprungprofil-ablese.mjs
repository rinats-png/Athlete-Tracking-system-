// Beurteilt die 5,8-%-Regel des Sprungprofils: Was lässt sie durch, und wie stark streut Pmax dort bei realem Messfehler?
// Messfehler je Last 0/20/40 kg: 1,7 / 1,2 / 0,9 cm (typical error, Lindberg 2021, Flugzeit u. a., von Tag zu Tag). Aufruf: node … <Arbeitsbaum>
const {ladeModule}=await import(process.argv[2]+'/scripts/passendeMessung.mjs')
const [f]=await ladeModule(['domain/fieldPhysiology'])
let s=4711;const u=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const g=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
const te=l=>l===0?1.7:l<=20?1.2:.9, G=9.80665
// Wahres Profil aus F0 (N/kg) und v0 (m/s), Sprunghöhe je Last daraus
const hoehe=(F0,v0,m,L,hp)=>{let lo=0,hi=1;for(let i=0;i<60;i++){const h=(lo+hi)/2;const v=Math.sqrt(G*h/2);const F=(m+L)/m*G*(h/hp+1);F>F0*(1-v/v0)?hi=h:lo=h}return lo*100}
// Dieselbe Gerade ohne die Regel; ohne fallende Gerade kein Wert (NaN zählt als unendlich gross)
const ohneRegel=(m,hp,P)=>{const a=P.map(p=>({v:Math.sqrt(G*p.jumpHeightCm/200),f:(m+p.addedKg)*G*(p.jumpHeightCm/100/hp+1)})),n=a.length,mv=a.reduce((s,x)=>s+x.v,0)/n,mf=a.reduce((s,x)=>s+x.f,0)/n;const b=a.reduce((s,x)=>s+(x.v-mv)*(x.f-mf),0)/a.reduce((s,x)=>s+(x.v-mv)**2,0);const f0=mf-b*mv;return b<0?-f0*f0/b/4/m:Infinity}
const q=(a,p)=>a[Math.floor(p*(a.length-1))]
const N=20000,m=80,hp=.35,rund=x=>Math.round(x*2)/2
console.log('80 kg, Abdruckweg 35 cm; Ablesung auf 0,5 cm; je 20 000 Durchgänge')
for(const [F0,v0] of [[36,3],[28,4.5],[46,2.4]]){console.log(`\nwahres Profil F0 ${F0} N/kg, v0 ${v0} m/s, Pmax ${(F0*v0/4).toFixed(1)}`)
for(const lasten of [[0,5],[0,10],[0,20],[0,40],[0,20,40],[0,30,60]]){const w=F0*v0/4,h=lasten.map(L=>hoehe(F0,v0,m,L,hp))
 let kein=0,falle=0;const p=[],alle=[]
 for(let i=0;i<N;i++){const pts=lasten.map((L,k)=>({addedKg:L,jumpHeightCm:rund(h[k]+te(L)*g())}));if(!f.jumpProfilePoints(pts)){falle++;continue}alle.push(ohneRegel(m,hp,pts));const r=f.samozinoJumpProfile(m,hp,pts);if(!r){kein++;continue}p.push(r.pmaxWPerKg)}
 p.sort((a,b)=>a-b);if(!p.length){console.log(lasten.join("/").padEnd(9),`Reihenfolge falsch ${(100*falle/N).toFixed(0)} %, sonst sperrt die Regel immer`);continue}const ab=p.filter(x=>Math.abs(x/w-1)>.1).length/p.length
 console.log(lasten.join('/').padEnd(9),'Höhen',h.map(x=>x.toFixed(1)).join('/').padEnd(15),`Reihenfolge falsch ${(100*falle/N).toFixed(0)} %, Regel sperrt ${(100*kein/N).toFixed(0)} %, Wert ${(100*p.length/N).toFixed(0)} %; Pmax 5–95 %: ${q(p,.05).toFixed(1)}–${q(p,.95).toFixed(1)}; Median ${q(p,.5).toFixed(1)}, ohne Regel ${q(alle.sort((a,b)=>a-b),.5).toFixed(1)}; mehr als 10 % daneben: ${(100*ab).toFixed(0)} %`)}
}
process.exit(0)
