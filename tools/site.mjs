import {cpSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function buildSite(dir,key=''){
 mkdirSync(dir,{recursive:true})
 for(const file of ['index.html','about.html','setup.html','safari.html','css','js','data','icons','sw.js','manifest.webmanifest','.nojekyll']){
  cpSync(file,join(dir,file),{recursive:true})
 }
 writeFileSync(join(dir,'data/google.json'),JSON.stringify({key}))
}
if(import.meta.main)buildSite('_site',process.env.GOOGLE_PLACES_KEY)
