import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs'
import {join,dirname,extname,resolve,relative} from 'node:path'
import {SourceTextModule} from 'node:vm'
import {strict as assert} from 'node:assert'
import {comms} from '../src/game/rules.js'

const scan=dir=>readdirSync(dir,{recursive:true,withFileTypes:true})
  .filter(f=>f.isFile()&&!f.parentPath.includes('.cache')&&!f.parentPath.includes('node_modules'))
  .map(f=>join(f.parentPath,f.name))
const list=['vite.config.js',...['src','server','api','qa','tests','tools'].flatMap(scan)]
  .filter(f=>/\.(js|mjs)$/.test(f))
for(const path of list){
  const mod=new SourceTextModule(readFileSync(path,'utf8'),{identifier:path})
  for(const {specifier} of mod.moduleRequests){
    if(!specifier.startsWith('.'))continue
    const target=resolve(dirname(path),specifier.split('?')[0])
    assert.ok(existsSync(target),'Missing '+target+' from '+path)
  }
}
console.log('Parsed',list.length,'ES modules and resolved relative imports.')
const dist=resolve('dist')
const files=scan(dist)
const html=readFileSync(join(dist,'index.html'),'utf8')
assert.match(html,/^<!doctype html>/i)
for(const [,path] of html.matchAll(/(?:href|src)="([^"#]+)"/g)){
  assert.ok(path.startsWith('./')&&existsSync(resolve(dist,path)),'Entry dependency '+path)
}
const secrets=/(?:sk-(?:proj-)?[A-Za-z0-9_-]{32,}|ghp_[A-Za-z0-9]{36}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:api[_-]?key|access[_-]?token|client[_-]?secret)\s*[:=]\s*['"][\w-]{24,}['"])/i
const monetization=/\b(?:stripe\.com|paypal\.com|googlesyndication\.com|doubleclick\.net|coinhive|walletconnect|metamask)\b/i
let bytes=0
for(const file of files){
  bytes+=statSync(file).size
  assert.doesNotMatch(relative(dist,file),/(?:^|[\\/])(?:\.env|\.git|node_modules)|\.(?:map|pem|key)$/)
  if(!['.js','.mjs','.html','.css','.webmanifest'].includes(extname(file)))continue
  const code=readFileSync(file,'utf8')
  assert.ok(!secrets.test(code),'Check credential pattern in '+file)
  assert.ok(!monetization.test(code),'Check payment, advertising or wallet integration in '+file)
  assert.ok(!code.includes('window.review='),'Debug hooks in '+file)
}
for(const id of Object.keys(comms)){
  const original=readFileSync('public/sound/'+id+'.ogg')
  const shipped=readFileSync('dist/sound/'+id+'.ogg')
  assert.ok(shipped.equals(original),'Radio asset changed '+id)
}
console.log('Static output',files.length,'files,',bytes,'bytes. Entry dependencies present. No credential or monetization pattern matched.')
