#!/usr/bin/env node
// Für den KYDON-Checkout. Liest TypeScript als Syntaxbaum, führt keine App-Dateien aus.
// Aus dem Checkout: node /.../werkzeuge/kydon-index.mjs [--out ORDNER | --find NAME]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const args = process.argv.slice(2)
const opt = flag => {const i=args.indexOf(flag);return i<0?undefined:args[i+1]}
const root = path.resolve(opt('--root') || '.')
const read = f=>fs.readFileSync(path.join(root,f),'utf8')
if (!fs.existsSync(path.join(root,'src/App.tsx')) || JSON.parse(read('package.json')).name!=='kydon') throw Error('Bitte aus dem KYDON-Projektordner ausführen.')
const ts = createRequire(path.join(root,'package.json'))('typescript')
const walk = d => fs.readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(f=>{
  const p=d+'/'+f.name
  return f.isDirectory()&&!['node_modules','dist','.git'].includes(f.name)?walk(p):f.isFile()&&/\.[jt]sx?$/.test(f.name)?[p]:[]
})
const files=walk('src').sort(), names=new Set(files)
const dirs=fs.readdirSync(path.join(root,'src/features'),{withFileTypes:true}).filter(f=>f.isDirectory()).map(f=>f.name).sort()
const modules=[], routes=[], reverse={}, warnings=[]
const visit=(n,fn)=>{fn(n); ts.forEachChild(n,c=>visit(c,fn))}
const target=(f,s)=>{
  if(!s.startsWith('@/')&&!s.startsWith('.'))return
  const p=(s.startsWith('@/')?'src/'+s.slice(2):path.posix.normalize(path.posix.join(path.posix.dirname(f),s))).replace(/\.js$/,'')
  return [p,p+'.ts',p+'.tsx',p+'/index.ts',p+'/index.tsx',p+'.js',p+'.jsx'].find(x=>names.has(x))
}
const getProp=(n,s)=>n.properties?.find(p=>ts.isPropertyAssignment(p)&&p.name.getText()===s)?.initializer
function routeData(ast){
 const staticNames={}
 for (const n of ast.statements) if(ts.isImportDeclaration(n)) {
   const named=n.importClause?.namedBindings
   if(named&&ts.isNamedImports(named))for(const e of named.elements)staticNames[e.name.text]=n.moduleSpecifier.text
 }
 visit(ast,n=>{
   if(!ts.isCallExpression(n)||n.expression.getText()!=='createBrowserRouter')return
   const walkNode=(arr,base)=>{
     if(!arr||!ts.isArrayLiteralExpression(arr)){warnings.push('Dynamisches Routing manuell prüfen');return}
     for(const el of arr.elements){
       if(!ts.isObjectLiteralExpression(el)){warnings.push('Zusammengesetzte Route manuell prüfen');continue}
       const idx=getProp(el,'index')?.getText()==='true', p=getProp(el,'path'), children=getProp(el,'children')
       if(p&&!ts.isStringLiteralLike(p)){warnings.push('Dynamischer Pfad '+p.getText());continue}
       const url=path.posix.resolve(base,p?.text||'')
       if(children)walkNode(children,url)
       if(!idx&&!p||children||url.endsWith('/*'))continue
       const view=getProp(el,'element')?.getText()||''
       const main=view.match(/import\(['"]([^'"]+)['"]\)/)?.[1]||staticNames[view.match(/<([A-Za-z0-9]+)/)?.[1]]
       const src=idx?'src/features/today/AthleteToday.tsx | src/features/coach/CoachToday.tsx':main&&target('src/App.tsx',main)
       const name=idx?'HomeRoute':view.match(/,\s*['"](\w+)['"]\s*\)/)?.[1]||view.match(/<(\w+)/)?.[1]||'?'
       const gate=view.match(/<Gate\s+feature=['"]([^'"]+)['"]/)?.[1]||''
       const area=idx?'today + coach':src?.split('/')[2]||'?'
       if(!src)warnings.push('Ziel manuell auflösen: '+url)
       routes.push({url,area,src:src||'prüfen',name,gate,line:ast.getLineAndCharacterOfPosition(el.getStart()).line+1})
     }
   }
   walkNode(n.arguments[0],'/')
 })
}
for (const file of files) {
 const code=read(file),ast=ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true)
 if (file==='src/App.tsx')routeData(ast)
 const deps=new Set(), symbols=[], styles=[], overlays=new Set()
 visit(ast,n=>{
   const spec=ts.isImportDeclaration(n)||ts.isExportDeclaration(n)?n.moduleSpecifier:
    ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword?n.arguments[0]:null
   if(spec&&ts.isStringLiteralLike(spec)){const to=target(file,spec.text);if(to)deps.add(to)}
   if((ts.isFunctionDeclaration(n)||ts.isClassDeclaration(n)||ts.isVariableStatement(n))&&n.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)){
     const list=ts.isVariableStatement(n)?n.declarationList.declarations.map(d=>d.name):[n.name]
     for(const s of list)if(s&&ts.isIdentifier(s))symbols.push([s.text,ast.getLineAndCharacterOfPosition(s.getStart()).line+1])
   }
   if(ts.isJsxSelfClosingElement(n)||ts.isJsxOpeningElement(n)){
     const tag=n.tagName.getText()
     if(/Sheet|Dialog|Modal|Drawer|Popover|Overlay|Notice|Banner|Toast|Gate|Consent|Stage|Orb/.test(tag))overlays.add(tag)
   }
   if(ts.isStringLiteralLike(n)||ts.isTemplateHead(n)||ts.isTemplateMiddle(n)||ts.isTemplateTail(n)||ts.isJsxText(n)){
     const v=n.text||'',flags=[]
     if(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(|\b(?:text|bg|ring|border|from|via|to)-(?:black|white|red|yellow|amber|green|emerald|teal|slate|zinc|gray|blue|orange)\b/i.test(v))flags.push('Farbe')
     if(/grid-cols-[234]\b|repeat\([234],/.test(v))flags.push('Raster')
     if(/font-(?:mono|display)|\buppercase\b/.test(v))flags.push('Typo')
     if(flags.length)styles.push([ast.getLineAndCharacterOfPosition(n.getStart()).line+1,flags.join('+')])
   }
 })
 for(const d of deps)(reverse[d]??=[]).push(file)
 modules.push({file,symbols,deps:[...deps],overlays:[...overlays],styles})
}
const ui=modules.filter(x=>x.file.endsWith('.tsx'))
const stats={routen:routes.length,direkteGates:routes.filter(x=>x.gate).length,dynamisch:routes.filter(x=>x.url.includes(':')).length,featureOrdner:dirs.length,tsx:ui.length,module:modules.length,importkanten:modules.reduce((a,m)=>a+m.deps.length,0),farbfundstellenTSX:ui.filter(m=>m.styles.some(s=>s[1].includes('Farbe'))).length,rasterTSX:ui.filter(m=>m.styles.some(s=>s[1].includes('Raster'))).length}
const find=opt('--find')?.toLowerCase()
if(find){
 const hits=modules.filter(x=>x.file.toLowerCase().includes(find)||x.symbols.some(([s])=>s.toLowerCase()===find))
 for(const m of hits.slice(0,8)){
   const inbound=reverse[m.file]||[]
   console.log(m.file,'|',m.symbols.slice(0,12).map(s=>s.join(':')).join(' '),'\n  genutzt von ('+inbound.length+'):',inbound.slice(0,12).join(', '),'\n  importiert:',m.deps.slice(0,14).join(', '),'\n  UI-Hinweise:',m.styles.slice(0,15).map(s=>s.join(':')).join(' '))
 }
 console.log(hits.length+' Treffer, maximal 8 gezeigt.')
 if(!hits.length)process.exitCode=2
}else console.log(JSON.stringify(stats))
for(const w of warnings)console.error(w)
if(!routes.length)throw Error('Keine statischen Pfade erkannt. Router prüfen.')
if(opt('--out')){
 const out=path.resolve(opt('--out'))
 fs.mkdirSync(out,{recursive:true})
 const write=(f,str)=>fs.writeFileSync(path.join(out,f),str,{flag:'wx'})
 const csv=rows=>'\ufeff'+rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(';')).join('\r\n')+'\r\n'
 write('routen.csv',csv([['Pfad','Bereich','Einstieg','Modul','App.tsx Zeile','Gate direkt am Pfad','Hell','Dunkel','Zustände und Rollen','Beleg oder Abweichung'],...routes.map(r=>[r.url,r.area,r.name,r.src,r.line,r.gate,'offen','offen','',''])]))
 write('bausteine.csv',csv([['Datei','Direkte Nutzer','Überlagerungen und Gates','Farbhinweise in Zeilen','Rasterhinweise in Zeilen','Typografie in Zeilen','Prüfstatus'],...ui.map(m=>[m.file,reverse[m.file]?.length||0,m.overlays.join(' '),...['Farbe','Raster','Typo'].map(f=>[...new Set(m.styles.filter(s=>s[1].includes(f)).map(s=>s[0]))].join(' ')),'offen'])]))
 write('index.json',JSON.stringify({stats,dirs,warnings,routes,modules,reverse}))
 write('bereiche.txt',dirs.map(d=>d+'  '+ui.filter(m=>m.file.startsWith('src/features/'+d+'/')).length+' TSX  '+routes.filter(r=>r.area.split(' + ').includes(d)).map(r=>r.url).join(' ')).join('\n')+'\n')
}
