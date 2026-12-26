import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {basename,join} from 'node:path'

export function buildSite(dir,key=''){
 mkdirSync(dir,{recursive:true})
 for(const file of ['index.html','about.html','setup.html','safari.html','css','js','data','icons','sw.js','manifest.webmanifest','.nojekyll']){
  cpSync(file,join(dir,file),{recursive:true,filter:path=>basename(path)!=="photos"})
 }
 const worker=readFileSync('sw.js','utf8')
 const [,version]=worker.match(/^const version='([a-f0-9]{16})'$/m)
 const release='./releases/'+version+'/'
 const snapshot=join(dir,release)
 mkdirSync(snapshot,{recursive:true})
 for(const folder of ['css','js','data']){
  cpSync(folder,join(snapshot,folder),{recursive:true,filter:file=>!['google.json','photos'].includes(basename(file))})
 }
 for(const file of ['index.html','about.html','setup.html','safari.html']){
  const html=readFileSync(file,'utf8')
   .replace('<html lang="ja">','<html lang="ja" data-assets="'+release+'">')
   .replace(/(src="|href=")\.\/((?:css|js)\/(?!navitime\.user\.js)[^"]+)/g,'$1'+release+'$2')
  writeFileSync(join(dir,file),html)
  writeFileSync(join(snapshot,file),html)
 }
 writeFileSync(join(dir,'sw.js'),worker.replace("const release=''","const release='"+release+"'"))
 writeFileSync(join(dir,'data/google.json'),JSON.stringify({key}))
}
if(import.meta.main)buildSite('_site',process.env.GOOGLE_PLACES_KEY)
