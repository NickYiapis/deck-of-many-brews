'use strict';
const RELEASE = "v545-r1";
const AI_RUNTIME_CACHE = "deck-ai-runtime-v545";
const ARTWORK_CACHE = "deck-of-many-brews-v533";
const ROOT = self.registration.scope;
const PREFIX = 'deck-hosted:' + ROOT + ':';
const CACHE = PREFIX + RELEASE;
const CORE_CACHE = 'deck-core:' + ROOT;
const REFERENCE = new URL("./reference-b5b1dd5403655d8660fcf646197f641dc17b7ece939ae97823b1ad1d3d058c3e.json", ROOT).href;
const APP = new URL("./app-c16c8105e100f4b1ac7ce531c5f7c7c5af489fb12cad71eb4ad599fcd4663c79.html", ROOT).href;
const CORE = new Set(["./app-c16c8105e100f4b1ac7ce531c5f7c7c5af489fb12cad71eb4ad599fcd4663c79.html","./core-0308d2e10fcaa30f15399160fe48b6e34f3b4143fc2afae2be22b081adf39dad.js","./core-1fcae95fa80510eefe1fb08023424a066f94e7ad9884410988c8da2678c8b4e5.js","./core-2f3d00c4556708ad9a91481f494bc8fb56cbe04927981d9e3eabfe5557f03119.js","./core-4fcb6f2457b4ab0f8404171e9528713e56694cf0c44063e904a97f1037c0ffdf.js","./core-56bef88e5d085608869786ad0e7ef037d472b7ebfacd6ad64951af54e749afe9.js","./core-69f169fd12f691b5a535b7a05c0b0877e85b9731ad2fd526e5311425ae373f9b.js","./core-6d2e8afc9f8a38ddb42f0df5eaab5ccb7c21b91ef6380722e6ff19e26b2260a3.js","./core-793b08dab1e908c82a4eac860f7f0e523890ba15ab8eaf3d044fa75e42d2c529.js","./core-79f80335e91b890067de8e37e3cbf1c7efafe124baf3aec9481edffa190fad6e.js","./core-8610c45e566c88c2cda257f2e596726e43b7026d2209036834cad6b8b4521365.js","./core-876a326cedec7e86b2244026fc3b08b894d538385ed1321b8e162ffbb808ebc1.js","./core-93e08f4c75dfb4146d760e4eee620de1a78fb4756361f30ab8f102783a4a402f.js","./core-9450185ba218a97679469b43b48eec637636fb14cad8d38657fe30cfec24e389.js","./core-b8f84599de462d959866cbb9f6e32468b6828ee2467e2dcb2db838559d6e489e.js","./core-c42222ab0d94e3d1fc2c3b2e128b80199ecc789c0d2b37185bce54fa2357d6c1.js","./core-c6a37a553777e6c0fd7ea3d7825a5b95f11c4f1d81f70721be0bd19fe7d7c59c.js","./core-d6f63de5d8811c50c08335c976275033f663514be3aa19707f6c7d03e3c58edd.js","./core-d86589c7def66051a0b33c18145074895cffd911cfde2969b087de0e4b7c230b.css","./core-fb2df19b9d9626252cafd0ebeba4e9acb47c47d06088d1f43f26b5203ac470c7.js"].map(path => new URL(path, ROOT).href));
const INDEX = new URL('./index.html', ROOT).href;
const VERSION = new URL('./version.json', ROOT).href;
const ARTWORK_LIST = new URL('./artwork-list.json', ROOT).href;
const ARTWORK_SIZES = new URL('./artwork-sizes.json', ROOT).href;
const SUPPORT = new Set(['./manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png']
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

async function prepareRelease({full=false}={}) {
  const metadata = await required(VERSION, {cache:'no-store'});
  const published = await metadata.clone().json();
  if (published.hostingRevision !== RELEASE || new URL(published.app, ROOT).href !== APP) {
    throw Error('Offline files are from a different release');
  }
  const release = await caches.open(CACHE);
  for (const url of SUPPORT) await release.put(url, await required(url, {cache:'force-cache'}));
  const core = await caches.open(CORE_CACHE);
  // Consume every response as it arrives so an open stream cannot block other requests.
  const files = [...CORE];
  for (let start = 0; start < files.length; start += 4) {
    await Promise.all(files.slice(start, start + 4).map(url => saveImmutable(core, url)));
  }
  const updating=(await caches.keys()).some(key=>key.startsWith(PREFIX)&&key!==CACHE);
  if(full||updating)await saveImmutable(core,REFERENCE);
  await release.put(VERSION, metadata);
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
  const saved=artKeys.filter(request=>IMAGE.test(request.url.slice(ROOT.length)));
  let aiBytes=0,gemmaReady=false;
  const cacheNames=await caches.keys();
  const gemmaCache="deck-gemma-v533"+':'+ROOT;
  const runtimeName=AI_RUNTIME_CACHE+':'+ROOT;
  const gemmaCached=cacheNames.includes(gemmaCache);
  if(gemmaCached){
    const files=[{"url": "https://huggingface.co/onnx-community/embeddinggemma-2-ONNX/resolve/daa72c51243991dfcaf9f9137d2c573d8f7790c0/onnx/model_q4.onnx", "bytes": 490742}, {"url": "https://huggingface.co/onnx-community/embeddinggemma-2-ONNX/resolve/daa72c51243991dfcaf9f9137d2c573d8f7790c0/onnx/model_q4.onnx_data", "bytes": 174028800}, {"url": "https://huggingface.co/onnx-community/embeddinggemma-2-ONNX/resolve/daa72c51243991dfcaf9f9137d2c573d8f7790c0/tokenizer.json", "bytes": 32170510}, {"url": "https://huggingface.co/onnx-community/embeddinggemma-2-ONNX/resolve/daa72c51243991dfcaf9f9137d2c573d8f7790c0/tokenizer_config.json", "bytes": 1599}, {"url": "./index.json", "bytes": 241630}, {"url": "./vectors.bin", "bytes": 10328064}];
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
self.addEventListener('install', event => event.waitUntil(prepareRelease()));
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
