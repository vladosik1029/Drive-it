import {build} from 'vite'
import {writeFile,readFile} from 'node:fs/promises'
const result=await build({logLevel:'error',build:{assetsInlineLimit:Infinity,write:false,modulePreload:false}})
const files=result.output
const html=files.find(f=>f.fileName==='index.html').source
const js=files.find(f=>f.type==='chunk').code
const css=files.find(f=>f.fileName.endsWith('.css')).source
const output=html.replace(/<script type="module"[^>]+><\/script>/,'')
  .replace(/<link rel="stylesheet"[^>]+>/,()=>'<style>'+css+'</style>')
  .replace('</body>',()=>'<script type="module">'+js.replaceAll('</script','<\\/script')+'</script></body>')
if(/(src|href)="\/assets\/|url\(\/assets\//.test(output))throw Error('Missing inline resource')
const packages=['three','lucide','@fontsource/russo-one','@fontsource/barlow-condensed','@fontsource-variable/manrope']
const licenses=await Promise.all(packages.map(async name=>name+'\n'+await readFile('node_modules/'+name+'/LICENSE','utf8')))
await writeFile('Browse Drift.html',output+'\n<!--\n'+licenses.join('\n\n').replaceAll('-->','-- >')+'\n-->')
console.log('Browse Drift.html ready')
