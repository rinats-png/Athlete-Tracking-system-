// Erster Vergleich bei Bankdrücken, Kniebeuge und Kreuzheben, wenn Last und Relativkraft vorliegen. Aufruf: node reihenfolge-kraft.mjs <Arbeitsbaum> > ausgabe.json; zwei Stände vergleichen.
const W=process.argv[2];const {ladeModule}=await import(W+'/scripts/passendeMessung.mjs');const [q,r]=await ladeModule(['domain/referenceSelection','data/references']);const out={}
const L=['bench_press_1rm','back_squat_1rm','deadlift_1rm']
const req={};for(const e of r.REFERENCES)if(L.includes(e.testSlug))(req[e.testSlug]??=new Set()).add(JSON.stringify({m:e.requires?.methods?.[0]??null,v:e.requires?.values??{},p:e.requires?.protocolVersions?.[0]??null,d:e.disciplineIds?.[0]??null}))
for(const slug of L)for(const s of req[slug]){const R=JSON.parse(s);for(const sex of['male','female'])for(const age of[16,20,25,35,45,55,65,75])for(const bw of[50,58,65,72,80,90,103,118,130])for(const rel of[.4,.8,1.2,1.7,2.3]){
 const v={...R.v,one_rm_kg:bw*rel,relative_strength_bw:rel}
 const c=q.selectReferences(slug,v,{sex,ageYears:age,disciplineIds:R.d?[R.d]:[],mainSport:{disciplineId:R.d,performanceLevel:null,position:'',weightClass:''},method:R.m,protocolVersion:R.p,bodyWeightKg:bw}).all
 if(c.length)out[[slug,s,sex,age,bw,rel].join('|')]=c.map(x=>({id:x.ruleId,m:x.metricKey,n:x.comparison.entry.persons??x.comparison.entry.source.n}))}}
console.log(JSON.stringify(out));process.exit(0)
