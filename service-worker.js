'use strict';
const RELEASE = "v627-r1";
const AI_RUNTIME_CACHE = "deck-ai-runtime-v627";
const ARTWORK_CACHE = "deck-of-many-brews-v533";
const ROOT = self.registration.scope;
const PREFIX = 'deck-hosted:' + ROOT + ':';
const CACHE = PREFIX + RELEASE;
const CORE_CACHE = 'deck-core:' + ROOT;
const REFERENCE = new URL("./reference-b5b1dd5403655d8660fcf646197f641dc17b7ece939ae97823b1ad1d3d058c3e.json", ROOT).href;
const APP = new URL("./app-cb970f3aa1df0dfbd6f25014e8bfcfba91514d75b59f91b6053fc8c375e4aa00.html", ROOT).href;
const CORE = new Set(["./app-cb970f3aa1df0dfbd6f25014e8bfcfba91514d75b59f91b6053fc8c375e4aa00.html","./core-1d8c2454b5675f7e73b74cd169b548be55f7d86c9d4b1140fe73cf487eb1e9d7.js","./core-218819fac3ee3415fa8e723141f3ae140220f41a341d98ed6ab88049671a80d5.js","./core-24247e94dad8b876228acec7c2e0f2e869cd316306a763cdaf1cf89839b0a01a.js","./core-253c484dc236972909ae45e85cf9b853daaac5dafe4941b7bc86e9fab3dfe224.js","./core-2f3d00c4556708ad9a91481f494bc8fb56cbe04927981d9e3eabfe5557f03119.js","./core-4f8185e8e540e4a98928f5b8735126ecee3f917163312055d06c1337b309d5b9.js","./core-5ae0b213c19c21c0691713edc60c690d0e284c8262ecab733c3db3ceae4b2f97.js","./core-66b49478f5c18f727531cdae765383e7a87306d73e6f64b633c211f20a2ec120.js","./core-67c835482a3a95180d513e38311b4fa6d19b4c3a435c00911d4c782c173413bb.js","./core-6a32c535b21f69ac2ca5b7106b531bd8f26ac2224d5e63dc3145b8dcc3c3f344.js","./core-6eb3102ea23e080d9145198123c1b31b3442a725edac6a7b44fdcf187f05c48e.js","./core-752ab09a0261e838868a4bcd725cc80eb708fc099a56c0e21ab9ecea083caa7d.css","./core-78e1367c6dc5ba1ccde3a870a33590d64b833a96cd107b59c048ebc27a77e2fc.js","./core-9450185ba218a97679469b43b48eec637636fb14cad8d38657fe30cfec24e389.js","./core-cf88e446aaddb8c8d01d0d033bd7f8fbc7100c827f8854be53d2043bc1269904.js","./core-d0ddc08a005ca8d392faed58c19c48953808224e111f02f796cb2d6ef3b81b6e.js","./core-dc07e6b30073e45d69289a47109f7fe2c0e0b39206cbeffa81db3d37528062ac.js","./core-ea3f612483c3a9480ce21faa084a13f8b7887bdbca819785dac45c34afb6a7fa.js","./core-ee232840a3b88792fe7aadc834cc5464b4a7bd0acd3d23964e35ae984ba1e5c0.js","./core-f7db0ab932128dfbaf57a65f9aee0d9cba40bbae2b62e559786d0114b7e57fe6.js","./core-fb2df19b9d9626252cafd0ebeba4e9acb47c47d06088d1f43f26b5203ac470c7.js","./core-fccccdb711c5f15e0f792012c057571f6dd0840e416a500ad9faf427ba8d3a3f.js"].map(path => new URL(path, ROOT).href));
const INDEX = new URL('./index.html', ROOT).href;
const VERSION = new URL('./version.json', ROOT).href;
const ARTWORK_LIST = new URL('./artwork-list.json', ROOT).href;
const ARTWORK_SIZES = new URL('./artwork-sizes.json', ROOT).href;
const SUPPORT = new Set(['./manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/loading-1024.png', './fonts/playfair-display-title.woff']
  .map(path => new URL(path, ROOT).href));
const IMAGE = /^artwork\/art-([a-f0-9]{64})\.(webp|png)$/;
const HASH = /-([a-f0-9]{64})\.(css|js|html|webp|png|json)$/;

async function required(url, options) {
  const response = await fetch(new Request(url, options));
  if (!response.ok || response.type === 'opaque') throw Error('Offline file unavailable: ' + url);
  return response;
}

function immutableRequest(url) {
  const hex = new URL(url).pathname.match(HASH)?.[1];
  if (!hex) throw Error('Missing content hash: ' + url);
  const bytes = hex.match(/../g).map(pair => parseInt(pair, 16));
  return {cache:'force-cache', integrity:'sha256-' + btoa(String.fromCharCode(...bytes))};
}

async function saveImmutable(cache, url) {
  if (!(await cache.match(url))) await cache.put(url, await required(url, immutableRequest(url)));
}

async function serveImmutable(cacheName, url) {
  const cache = await caches.open(cacheName);
  const existing = await cache.match(url);
  if (existing) return existing;
  const response = await required(url, immutableRequest(url));
  try { await cache.put(url, response.clone()); }
  catch (error) {
    // Artwork is still usable online when the device has no cache space.
    if (cacheName !== ARTWORK_CACHE) throw error;
  }
  return response;
}

function notifyBootProgress(done, total) {
  return self.clients.matchAll({type:'window', includeUncontrolled:true}).then(clients => {
    for (const client of clients) {
      if (client.url.startsWith(ROOT)) client.postMessage({type:'BOOT_CACHE_PROGRESS', revision:RELEASE, done, total});
    }
  }).catch(() => {});
}

async function prepareRelease({full=false, boot=false}={}) {
  const metadata = await required(VERSION, {cache:'no-store'});
  const published = await metadata.clone().json();
  if (published.hostingRevision !== RELEASE || new URL(published.app, ROOT).href !== APP) {
    throw Error('Offline files are from a different release');
  }
  const updating=(await caches.keys()).some(key=>key.startsWith(PREFIX)&&key!==CACHE);
  const files = [...CORE];
  if (full || updating) files.push(REFERENCE);
  const total = SUPPORT.size + files.length + 2;
  let done = 1;
  const report = () => boot ? notifyBootProgress(done, total) : undefined;
  await report();
  const release = await caches.open(CACHE);
  for (const url of SUPPORT) {
    await release.put(url, await required(url, {cache:'reload'}));
    done++;
    await report();
  }
  const core = await caches.open(CORE_CACHE);
  // Consume every response as it arrives so an open stream cannot block other requests.
  for (let start = 0; start < files.length; start += 4) {
    await Promise.all(files.slice(start, start + 4).map(async url => {
      await saveImmutable(core, url);
      done++;
      await report();
    }));
  }
  await release.put(VERSION, metadata);
  done++;
  await report();
}

let artworkWork;
async function saveArtwork(port) {
  let saved = 0, total = 0;
  try {
    const entries = await (await required(ARTWORK_LIST, {cache:'no-store'})).json();
    const urls = entries.map(path => new URL(path, ROOT).href);
    if (urls.some(url => !url.startsWith(ROOT) || !IMAGE.test(url.slice(ROOT.length)))) {
      throw Error('Invalid artwork path');
    }
    total = urls.length;
    const cache = await caches.open(ARTWORK_CACHE);
    for (let start = 0; start < total; start += 4) {
      const results = await Promise.allSettled(urls.slice(start, start + 4).map(url => saveImmutable(cache, url)));
      saved += results.filter(result => result.status === 'fulfilled').length;
      port.postMessage({saved, total});
      if (results.some(result => result.status === 'rejected')) throw Error('Artwork download paused');
    }
    port.postMessage({ok:true, saved, total});
  } catch (_) {
    port.postMessage({ok:false, saved, total});
  }
}

async function storageStatus(){
  const artwork=await caches.open(ARTWORK_CACHE), artKeys=await artwork.keys();
  const release=await caches.open(CACHE);
  let manifest=await release.match(ARTWORK_SIZES);
  if(!manifest)try{
    manifest=await required(ARTWORK_SIZES,{cache:'force-cache'});
    await release.put(ARTWORK_SIZES,manifest.clone());
  }catch(_){}
  const sizes=manifest?await manifest.json():{};
  const saved=artKeys.filter(request=>{
    const path=request.url.slice(ROOT.length);
    return manifest?Object.hasOwn(sizes,'./'+path):IMAGE.test(path);
  });
  let aiBytes=0,gemmaReady=false;
  const cacheNames=await caches.keys();
  const gemmaCache="deck-gemma-v533"+':'+ROOT;
  const runtimeName=AI_RUNTIME_CACHE+':'+ROOT;
  const gemmaCached=cacheNames.includes(gemmaCache);
  if(gemmaCached){
    const files=[{"url": "https://huggingface.co/onnx-community/embeddinggemma-2-ONNX/resolve/daa72c51243991dfcaf9f9137d2c573d8f7790c0/onnx/model_q4.onnx", "bytes": 490742}, {"url": "https://huggingface.co/onnx-community/embeddinggemma-2-ONNX/resolve/daa72c51243991dfcaf9f9137d2c573d8f7790c0/onnx/model_q4.onnx_data", "bytes": 174028800}, {"url": "https://huggingface.co/onnx-community/embeddinggemma-2-ONNX/resolve/daa72c51243991dfcaf9f9137d2c573d8f7790c0/tokenizer.json", "bytes": 32170510}, {"url": "https://huggingface.co/onnx-community/embeddinggemma-2-ONNX/resolve/daa72c51243991dfcaf9f9137d2c573d8f7790c0/tokenizer_config.json", "bytes": 1599}, {"url": "./index.json?v=63cb721433658800", "bytes": 241801}, {"url": "./vectors.bin?v=d53da10d478f2b91", "bytes": 10337280}];
    const cache=await caches.open(gemmaCache),saved=new Set((await cache.keys()).map(entry=>entry.url));
    const workerURL=new URL('./ai/worker.js',ROOT);
    const installed=files.filter(file=>saved.has(new URL(file.url,workerURL).href));
    aiBytes=installed.reduce((total,file)=>total+file.bytes,0);
    gemmaReady=installed.length===files.length;
  }
  if(cacheNames.includes(runtimeName)){
    const runtime=await caches.open(runtimeName);
    for(const entry of await runtime.keys()){
      const response=await runtime.match(entry);
      aiBytes+=Number(response?.headers.get('content-length'))||0;
    }
  }
  return {textReady:Boolean(await (await caches.open(CORE_CACHE)).match(REFERENCE)),artSaved:saved.length,
    artTotal:Object.keys(sizes).length,artBytes:saved.reduce((total,request)=>total+(sizes['./'+request.url.slice(ROOT.length)]||0),0),aiBytes,gemmaCached,gemmaReady};
}
async function cleanCore(source){
  const activeClients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const owner=source&&new URL(source.url);
  if(source&&(!owner.href.startsWith(ROOT)||!activeClients.some(client=>client.id===source.id)||
    activeClients.some(client=>client.id!==source.id)))return {ok:false,kept:true};
  const core=await caches.open(CORE_CACHE);
  for(const request of await core.keys())if(request.url!==REFERENCE&&!CORE.has(request.url))await core.delete(request);
  return {ok:true};
}
async function activate(){
  const keys=await caches.keys(),previous=keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE);
  const activeClients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  // Open windows may still need a previous release's files after activation.
  // With no windows, retain only the current catalogue and validated core.
  if(!activeClients.length)await cleanCore();
  for(const key of previous)await caches.delete(key);
  await self.clients.claim();
}
self.addEventListener('install', event => event.waitUntil(prepareRelease({boot:true})));
// The app's existing update confirmation controls activation.
self.addEventListener('activate', event => event.waitUntil(activate()));

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
  else if (event.data?.type === 'CACHE_LATEST') {
    event.waitUntil(prepareRelease({full:true}).then(() => event.ports[0]?.postMessage({ok:true}),
      () => event.ports[0]?.postMessage({ok:false})));
  } else if (event.data?.type === 'CACHE_REFERENCE' && event.ports[0]) {
    event.waitUntil(caches.open(CORE_CACHE).then(cache=>saveImmutable(cache,REFERENCE))
      .then(()=>event.ports[0].postMessage({ok:true}),()=>event.ports[0].postMessage({ok:false})));
  } else if (event.data?.type === 'OFFLINE_STATUS' && event.ports[0]) {
    event.waitUntil(storageStatus().then(value=>event.ports[0].postMessage({ok:true,...value}),
      ()=>event.ports[0].postMessage({ok:false})));
  } else if (event.data?.type === 'CLEAN_CORE' && event.ports[0] && event.source) {
    event.waitUntil((event.data.release===RELEASE?cleanCore(event.source):Promise.resolve({ok:false})).then(value=>event.ports[0].postMessage(value),
      ()=>event.ports[0].postMessage({ok:false})));
  } else if (event.data?.type === 'CLEAR_ARTWORK' && event.ports[0]) {
    event.waitUntil(Promise.resolve(artworkWork).then(()=>caches.delete(ARTWORK_CACHE)).then(()=>event.ports[0].postMessage({ok:true}),
      ()=>event.ports[0].postMessage({ok:false})));
  } else if (event.data?.type === 'CACHE_ARTWORK' && event.ports[0]) {
    if(artworkWork){event.ports[0].postMessage({ok:false});return;}
    artworkWork=saveArtwork(event.ports[0]).finally(()=>{artworkWork=null;});
    event.waitUntil(artworkWork);
  }
});

self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(ROOT)) return;
  const clean = url.origin + url.pathname;
  if (clean === VERSION) {
    event.respondWith(fetch(request).catch(async () => (await (await caches.open(CACHE)).match(VERSION)) || Response.error()));
  } else if (clean === ROOT || clean === INDEX) {
    event.respondWith(serveImmutable(CORE_CACHE, APP));
  } else if (clean===REFERENCE || CORE.has(clean) || /^core-[a-f0-9]{64}\.(css|js)$/.test(clean.slice(ROOT.length))) {
    event.respondWith(serveImmutable(CORE_CACHE, clean));
  } else if (IMAGE.test(clean.slice(ROOT.length))) {
    event.respondWith(serveImmutable(ARTWORK_CACHE, clean));
  } else if (clean.startsWith(new URL('./ai/', ROOT).href)) {
    event.respondWith((async () => {
      const cache = await caches.open(AI_RUNTIME_CACHE + ':' + ROOT);
      const hit = await cache.match(clean);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok) await cache.put(clean, response.clone());
      return response;
    })());
  } else if (SUPPORT.has(clean)) {
    event.respondWith((async () => (await (await caches.open(CACHE)).match(clean)) || fetch(request))());
  }
});
