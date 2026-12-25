import fs from 'node:fs'
import {createHash} from 'node:crypto'
const sw=fs.readFileSync('sw.js','utf8').replace(/const version='[^']*'/,"const version='initial'")
const hash=createHash('sha256').update(sw)
hash.update(fs.readFileSync('tools/site.mjs'))
for(const [,file] of sw.matchAll(/'\.\/([^']+)'/g))hash.update(fs.readFileSync(file))
fs.writeFileSync('sw.js',sw.replace("'initial'","'"+hash.digest('hex').slice(0,16)+"'"))
