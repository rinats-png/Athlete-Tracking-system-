import {readFileSync,readdirSync} from 'node:fs'; import {gzipSync,brotliCompressSync} from 'node:zlib'
const d=process.argv[2]; const html=readFileSync(d+'/index.html','utf8')
const start=[...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map(m=>m[1])
const seen=new Set(); const add=f=>{ if(seen.has(f))return; seen.add(f); const c=readFileSync(d+'/'+f,'utf8')
 for(const m of c.matchAll(/(?:^|[;}\n])\s*(?:import|export)\s*(?:[\w*${}\s,]+?\s*from\s*)?"\.\/([\w.-]+\.js)"/g)) add('assets/'+m[1]) }
start.forEach(add)
let r=0,g=0,b=0; for(const f of seen){const x=readFileSync(d+'/'+f); r+=x.length; g+=gzipSync(x,{level:9}).length; b+=brotliCompressSync(x).length}
const sw=readFileSync(d+'/sw.js','utf8'); const all=readdirSync(d+'/assets').filter(f=>f.endsWith('.js'))
console.log(d.split('-').pop(), 'Start: Teile',seen.size,'roh',r,'gzip',g,'br',b,'| Teile ausser Vorab-Speicher:',all.filter(f=>!sw.includes(f)).length,'von',all.length, '| Archivteile:', all.filter(f=>/referenc|History|Archive/i.test(f)).map(f=>f+(sw.includes(f)?'(sw)':'(FEHLT)')+':'+readFileSync(d+'/assets/'+f).length).join(' '))
