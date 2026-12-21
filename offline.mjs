import { readdirSync, writeFileSync } from 'node:fs'
const assets = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => './' + (f.parentPath + '/' + f.name).slice(5))
writeFileSync(
  'dist/sw.js',
  `
const name='human-track-'+${Date.now()}, urls=${JSON.stringify(assets)}
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(urls)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('human-track-')&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 const u=new URL(e.request.url)
 if(e.request.method==='GET'&&u.origin===location.origin&&u.href.startsWith(self.registration.scope)){
 e.respondWith(caches.open(name).then(async c=>await c.match(e.request.mode==='navigate'?'./index.html':e.request,{ignoreVary:true})||fetch(e.request)))
 }}
`,
)
