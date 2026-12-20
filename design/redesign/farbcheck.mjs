#!/usr/bin/env node
// Vorprüfung des beiliegenden CSS. Ein Test der echten Komposition in der PWA bleibt nötig.
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
const css=readFileSync(new URL('../startcode/kydon.css',import.meta.url),'utf8')
function values(str){return Object.fromEntries([...str.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(m=>[m[1],m[2].trim()]))}
const light=values(css.split('@media')[0]),auto=values(css.split(':root:not([data-theme]) {')[1].split('}')[0]),dark=values(css.split(':root[data-theme="dark"] {')[1].split('}')[0])
assert.deepEqual(auto,dark,'Die beiden dunklen Definitionen weichen ab.')
const linear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4
const Y=([r,g,b])=>.2126*r+.7152*g+.0722*b
function lab([r,g,b]){
 const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116
 const x=f((.4124*r+.3576*g+.1805*b)/.95047), y=f(Y([r,g,b])),z=f((.0193*r+.1192*g+.9505*b)/1.08883)
 return [116*y-16,500*(x-y),200*(y-z)]
}
const errors=[]
for(const [mode,vars] of Object.entries({light,dark})){
 const rgb=(key,n=0)=>{
   const val=vars[key]||key
   if(n<4&&val.startsWith('var('))return rgb(val.slice(6,-1),n+1)
   if(!/^#[a-fA-F0-9]{6}$/.test(val))throw Error(key+' → '+val)
   return val.slice(1).match(/../g).map(x=>linear(parseInt(x,16)/255))
 }
 const ratios=[]
 function check(a,b,t){
   const [lo,hi]=[Y(rgb(a)),Y(rgb(b))].sort((a,b)=>a-b)
   const v=(hi+.05)/(lo+.05)
   if(v<t)errors.push([mode,a,b,v.toFixed(3),t])
   ratios.push({a,b,v,t})
 }
 for(const bg of ['plane','surface','surface-raised','surface-sunken','k-solid']){
   for(const fg of ['ink','ink-secondary','ink-muted','accent-text','good','warning','critical','delta-up','delta-down'])check(fg,bg,4.5)
   for(const line of ['series-1','series-2','series-3','reference','focus'])check(line,bg,3)
 }
 check('accent','accent-ink',4.5)
 for(const hex of vars['k-action'].match(/#[a-fA-F0-9]{6}/g))check('k-action-ink',hex,4.5)
 for(const fg of ['good','warning','critical'])check(fg,'accent',1.250001)
 for(const [a,b] of [[1,2],[1,3],[2,3]]){
   const u=lab(rgb('series-'+a)),v=lab(rgb('series-'+b))
   const d=Math.hypot(...u.map((x,i)=>x-v[i]))
   if(d<=25)errors.push([mode,'Reihen',a,b,d])
 }
 const min=ratios.filter(r=>r.t===4.5).sort((a,b)=>a.v-b.v)[0]
 console.log(mode+': '+ratios.length+' Kontrastpaare, 3 Reihenabstände. Kleinster Textkontrast '+min.v.toFixed(2)+' zu 1 ('+min.a+' / '+min.b+').')
}
if(errors.length){console.error(errors);process.exitCode=1}
