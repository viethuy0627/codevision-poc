import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
const files = [];
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (name !== "sw.js")
      files.push(p.replaceAll("\\", "/").replace(/^dist\//, ""));
  }
}
walk("dist");
const version = createHash("sha256")
  .update(
    files
      .map((f) => fs.readFileSync(path.join("dist", f)))
      .map((b) => b.toString("base64"))
      .join(""),
  )
  .digest("hex")
  .slice(0, 16);
fs.writeFileSync(
  "dist/sw.js",
  `const PREFIX='codevision:'+self.registration.scope+':';
const CACHE=PREFIX+'${version}';
const FILES=${JSON.stringify(files.filter((f) => !path.basename(f).startsWith("ai.worker-")).map((f) => "./" + f))};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES))));
self.addEventListener('message',event=>{if(event.data?.type==='CV_ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());});
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>{const previous=keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE);return Promise.all(previous.slice(0,-1).map(key=>caches.delete(key)));}).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  if(event.request.mode==='navigate'){event.respondWith(fetch(event.request).catch(()=>caches.match(new URL('./index.html',self.location).href)));return}
  // Static same-origin assets have identical bodies regardless of Origin request headers.
  event.respondWith(caches.open(CACHE).then(async cache=>{
    const cached=await cache.match(event.request,{ignoreVary:true});if(cached)return cached;
    if(new URL(event.request.url).pathname.includes('/assets/')){for(const name of await caches.keys()){if(name.startsWith(PREFIX)&&name!==CACHE){const previous=await (await caches.open(name)).match(event.request,{ignoreVary:true});if(previous)return previous;}}}
    const response=await fetch(event.request);
    if(response.ok&&new URL(event.request.url).pathname.includes('/assets/'))await cache.put(event.request,response.clone());
    return response;
  }));
});
`,
);
console.log(`Offline cache: ${files.length} resources (${version})`);
