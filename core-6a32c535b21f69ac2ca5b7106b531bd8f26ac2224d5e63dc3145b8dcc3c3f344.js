(()=>{
  'use strict';
  if(window.DeckApp)return;
  const VERSION=window.DeckRelease.version;
  const listeners=new Map(),stateOwners=new Map(),commands=new Map(),features=new Map(),services=new Map();
  const keyOwners=new Map(),databaseOwners=new Map(),pendingWrites=new Map(),migrations=new Map();
  const metrics={attempted:0,written:0,skipped:0,failed:0};
  const storageProto=window.Storage?.prototype;
  const native={
    get:storageProto?.getItem,
    set:storageProto?.setItem,
    remove:storageProto?.removeItem,
    clear:storageProto?.clear
  };
  const localCache=new Map(),writeTransactions=new Set();
  let writeGuard=null;
  function setWriteGuard(guard){if(writeGuard)throw new Error('A write guard is already installed.');writeGuard=guard;}
  function assertWritable(change={key:null,operation:'database'}){
    if(service('backup')?.requiresReload())throw new Error('Reload to continue with the restored data.');
    writeGuard?.assert(change);
    return true;
  }
  function wrote(change){writeGuard?.changed(change);}
  function cancelWrites(){
    for(const [key,item] of pendingWrites){clearTimeout(item.timer);pendingWrites.delete(key);for(const settle of item.waiters)settle(false);}
    for(const tx of [...writeTransactions])try{tx.abort()}catch(_){}
  }
  function guardTransaction(tx){
    try{assertWritable({database:tx.db?.name})}catch(error){try{tx.abort()}catch(_){}throw error}writeTransactions.add(tx);
    const done=()=>writeTransactions.delete(tx);
    if(tx.addEventListener)for(const name of ['complete','abort','error'])tx.addEventListener(name,done,{once:true});else writeTransactions.delete(tx);
    return tx;
  }
  const clone=value=>value==null?value:typeof structuredClone==='function'?structuredClone(value):JSON.parse(JSON.stringify(value));
  function emit(type,detail){
    const event=Object.freeze({type,detail:Object.freeze({...detail}),version:VERSION});
    for(const handler of [...(listeners.get(type)||[]),...(listeners.get('*')||[])]){
      try{handler(event)}catch(error){console.error(`[DeckApp] ${type} subscriber failed`,error)}
    }
    return event;
  }
  function subscribe(type,handler){
    if(typeof handler!=='function')throw new TypeError('Subscriber must be a function');
    const bucket=listeners.get(type)||new Set();bucket.add(handler);listeners.set(type,bucket);
    return()=>{bucket.delete(handler);if(!bucket.size)listeners.delete(type)};
  }
  function provide(name,service){
    const key=String(name);if(!key)throw new TypeError('Service name is required');
    if(services.has(key)&&services.get(key)!==service)throw new Error(`Service already provided: ${key}`);
    services.set(key,service);return service;
  }
  function service(name){return services.get(String(name))||null;}
  const isLocal=storage=>{try{return storage===window.localStorage}catch(_){return false}};
  function readText(key,{storage=window.localStorage}={}){
    try{return native.get.call(storage,String(key))}catch(error){emit('persistence:error',{operation:'read',key:String(key),error});return null}
  }
  function durableSet(storage,key,value,{source='compatibility',throwOnError=false}={}){
    const normalizedKey=String(key),normalizedValue=String(value);metrics.attempted+=1;
    try{
      if(isLocal(storage))assertWritable({key:normalizedKey,value:normalizedValue,operation:'set'});
      const previous=isLocal(storage)?(localCache.has(normalizedKey)?localCache.get(normalizedKey):native.get.call(storage,normalizedKey)):native.get.call(storage,normalizedKey);
      if(previous===normalizedValue){if(isLocal(storage))localCache.set(normalizedKey,normalizedValue);metrics.skipped+=1;return true}
      native.set.call(storage,normalizedKey,normalizedValue);
      if(isLocal(storage))wrote({key:normalizedKey,value:normalizedValue});
      if(isLocal(storage))localCache.set(normalizedKey,normalizedValue);
      metrics.written+=1;emit('persistence:changed',{key:normalizedKey,owner:keyOwners.get(normalizedKey)?.owner||'unregistered',source});return true;
    }catch(error){metrics.failed+=1;emit('persistence:error',{operation:'write',key:normalizedKey,error,source});if(throwOnError)throw error;return false}
  }
  function writeText(key,value,options={}){return durableSet(options.storage||window.localStorage,key,value,{source:options.source||'command'})}
  function remove(key,{storage=window.localStorage,source='command',throwOnError=false}={}){
    const normalizedKey=String(key);
    try{if(isLocal(storage))assertWritable({key:normalizedKey,operation:'remove'});native.remove.call(storage,normalizedKey);if(isLocal(storage))wrote({key:normalizedKey,value:null});if(isLocal(storage))localCache.delete(normalizedKey);emit('persistence:changed',{key:normalizedKey,owner:keyOwners.get(normalizedKey)?.owner||'unregistered',source,removed:true});return true}
    catch(error){metrics.failed+=1;emit('persistence:error',{operation:'remove',key:normalizedKey,error,source});if(throwOnError)throw error;return false}
  }
  function readJson(key,fallback=null,options={}){
    const raw=readText(key,options);if(raw==null)return clone(fallback);
    try{const value=JSON.parse(raw);return options.validate&&!options.validate(value)?clone(fallback):value}
    catch(error){emit('persistence:error',{operation:'parse',key:String(key),error});return clone(fallback)}
  }
  function writeJson(key,value,options={}){
    try{if(options.validate&&!options.validate(value))throw new TypeError(`Invalid value for ${key}`);return writeText(key,JSON.stringify(value),options)}
    catch(error){metrics.failed+=1;emit('persistence:error',{operation:'serialize',key:String(key),error});return false}
  }
  function scheduleJson(key,value,{delay=120,...options}={}){
    const normalizedKey=String(key),previous=pendingWrites.get(normalizedKey),waiters=previous?.waiters||[];if(previous)clearTimeout(previous.timer);
    return new Promise(resolve=>{waiters.push(resolve);const timer=setTimeout(()=>{const item=pendingWrites.get(normalizedKey);if(!item||item.timer!==timer)return;pendingWrites.delete(normalizedKey);const ok=writeJson(normalizedKey,item.value,item.options);for(const settle of item.waiters)settle(ok)},Math.max(0,delay));pendingWrites.set(normalizedKey,{timer,value,options,waiters})});
  }
  function flush(){
    const results=[];for(const [key,item] of pendingWrites){clearTimeout(item.timer);pendingWrites.delete(key);const ok=writeJson(key,item.value,item.options);for(const settle of item.waiters)settle(ok);results.push(ok)}return results.every(Boolean);
  }
  function entries({storage=window.localStorage,filter=()=>true}={}){
    const result={};
    try{for(let index=0;index<storage.length;index+=1){const key=storage.key(index),value=key==null?null:readText(key,{storage});if(key!=null&&value!=null&&filter(key,value))result[key]=value}}
    catch(error){emit('persistence:error',{operation:'enumerate',error})}
    return result;
  }
  function openDatabase(name,version,{upgrade}={}){
    return new Promise((resolve,reject)=>{
      if(!window.indexedDB){reject(new Error('IndexedDB is unavailable.'));return}
      const request=window.indexedDB.open(String(name),Number(version));
      request.onupgradeneeded=event=>{try{assertWritable({database:name});upgrade?.(request.result,event.oldVersion,event.newVersion,request.transaction)}catch(error){request.transaction?.abort();reject(error)}};
      request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error(`Could not open ${name}.`));request.onblocked=()=>emit('persistence:blocked',{database:String(name)});
    });
  }
  function requestValue(request,message='Storage operation failed.'){return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error(message))})}
  function registerKey(key,definition){keyOwners.set(String(key),Object.freeze({key:String(key),...definition}));return keyOwners.get(String(key))}
  function registerDatabase(name,definition){databaseOwners.set(String(name),Object.freeze({name:String(name),...definition}));return databaseOwners.get(String(name))}
  function registerMigration(id,migration){if(migrations.has(id))throw new Error(`Migration already registered: ${id}`);migrations.set(id,Object.freeze({...migration}));}
  function runMigration(id){
    const migration=migrations.get(id);if(!migration)throw new Error(`Unknown migration: ${id}`);
    try{const result=migration.run({persistence});if(result&&typeof result.then==='function')return result.then(value=>{emit('migration:completed',{id});return value},error=>{emit('migration:failed',{id,error});throw error});emit('migration:completed',{id});return result}
    catch(error){emit('migration:failed',{id,error});throw error}
  }
  if(storageProto&&native.set&&!storageProto.setItem.__deckPersistence){
    const compatibleSet=function(key,value){if(!isLocal(this))return native.set.call(this,key,value);durableSet(this,key,value,{source:'legacy-localStorage',throwOnError:true});};
    compatibleSet.__deckPersistence=true;
    storageProto.setItem=compatibleSet;
    storageProto.removeItem=function(key){if(!isLocal(this))return native.remove.call(this,key);remove(key,{storage:this,source:'legacy-localStorage',throwOnError:true});};
    storageProto.clear=function(){if(!isLocal(this))return native.clear.call(this);try{assertWritable({key:null,operation:'clear'});native.clear.call(this);wrote({key:null,value:null});localCache.clear();emit('persistence:changed',{key:null,owner:'all',source:'legacy-localStorage',cleared:true})}catch(error){metrics.failed+=1;emit('persistence:error',{operation:'clear',error});throw error}};
    window.addEventListener('storage',event=>{if(!isLocal(event.storageArea))return;if(event.key===null)localCache.clear();else if(event.newValue===null)localCache.delete(String(event.key));else localCache.set(String(event.key),String(event.newValue));emit('persistence:external',{key:event.key,newValue:event.newValue})},{passive:true});
  }
  const persistence=Object.freeze({setWriteGuard,assertWritable,guardTransaction,cancelWrites,readText,writeText,readJson,writeJson,remove,scheduleJson,flush,entries,openDatabase,requestValue,registerKey,registerDatabase,registerMigration,runMigration,metrics,getKeyOwners:()=>[...keyOwners.values()],getDatabaseOwners:()=>[...databaseOwners.values()]});
  function registerState(name,definition){if(stateOwners.has(name))throw new Error(`State owner already registered: ${name}`);stateOwners.set(name,Object.freeze({...definition}));return stateOwners.get(name)}
  function getState(name){const owner=stateOwners.get(name);if(!owner)throw new Error(`Unknown state owner: ${name}`);return clone(owner.read())}
  function registerCommand(name,handler){if(commands.has(name))throw new Error(`Command already registered: ${name}`);commands.set(name,handler)}
  function dispatch(name,payload){
    const command=commands.get(name);if(!command)throw new Error(`Unknown command: ${name}`);
    const result=command(clone(payload));if(result&&typeof result.then==='function')return result.then(value=>{emit('state:changed',{command:name});return value});
    emit('state:changed',{command:name});return result;
  }
  const state=Object.freeze({register:registerState,get:getState,registerCommand,dispatch,subscribe,getOwners:()=>[...stateOwners.entries()].map(([name,value])=>({name,...value,read:undefined,write:undefined}))});
  let lifecycleStarted=false,lifecycleStarting=false;
  async function initializeFeature(record){
    if(record.status==='ready'||record.status==='starting')return record.value;
    record.status='starting';
    try{record.value=await record.init(Object.freeze({version:VERSION,state,persistence,events:Object.freeze({emit,subscribe})}));record.status='ready';record.error=null;emit('lifecycle:ready',{feature:record.name});return record.value}
    catch(error){record.status='failed';record.error=error;emit('lifecycle:failed',{feature:record.name,error});console.error(`[DeckApp] ${record.name} initialization failed`,error);return null}
  }
  function registerFeature(name,definition){
    if(features.has(name))return features.get(name).public;
    const record={name,init:definition.init||(()=>{}),destroy:definition.destroy,status:'registered',value:null,error:null};
    record.public=Object.freeze({getStatus:()=>record.status,retry:()=>initializeFeature(record)});features.set(name,record);
    if(lifecycleStarted&&!lifecycleStarting)queueMicrotask(()=>initializeFeature(record));return record.public;
  }
  async function start(){const tabs=service('tabs');if(tabs){if(tabs.getStatus().phase==='pending'&&!await tabs.ready)return;if(!tabs.getStatus().writable)return;}if(lifecycleStarted)return;lifecycleStarted=true;lifecycleStarting=true;for(const record of features.values())await initializeFeature(record);lifecycleStarting=false;emit('lifecycle:started',{features:features.size})}
  async function destroy(){flush();for(const record of [...features.values()].reverse()){if(record.status!=='ready')continue;try{await record.destroy?.(record.value);record.status='stopped'}catch(error){console.error(`[DeckApp] ${record.name} cleanup failed`,error)}}lifecycleStarted=false;emit('lifecycle:stopped',{})}
  const lifecycle=Object.freeze({register:registerFeature,start,destroy,retry:name=>{const record=features.get(name);if(!record)throw new Error(`Unknown feature: ${name}`);return initializeFeature(record)},getStatus:()=>[...features.values()].map(({name,status,error})=>({name,status,error:error?.message||null}))});
  window.DeckApp=Object.freeze({version:VERSION,state,persistence,lifecycle,events:Object.freeze({emit,subscribe}),provide,service,getServices:()=>[...services.keys()]});
  window.DeckState=state;window.DeckPersistence=persistence;window.DeckLifecycle=lifecycle;
  window.DeckStorageV284=Object.freeze({metrics,readJson,writeJson,flush});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else queueMicrotask(start);
  window.addEventListener('pagehide',flush,{passive:true});
})();
(()=>{
  'use strict';
  const app=window.DeckApp,persistence=app.persistence,LOCK='deck-of-many-brews.editing.v1';
  const expected=new Map();let phase='pending',reason='',settleReady;
  const ready=new Promise(resolve=>{settleReady=resolve});
  const owned=key=>key===null||/^(homebrewCompendium|warTactics|deckOfManyBrews|deck-v|hb-v|homebrewDice)/.test(String(key))||persistence.getKeyOwners().some(row=>row.key===key);
  const getStatus=()=>Object.freeze({phase,reason,writable:phase==='active'});
  function change(next,why=''){
    if(phase===next&&reason===why)return;
    phase=next;reason=why;
    if(next!=='active')persistence.cancelWrites();
    app.events.emit('tabs:state',getStatus());
  }
  function snapshot(){
    const values=new Map(),storage=window.localStorage;
    for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key!==null&&owned(key))values.set(key,storage.getItem(key));}
    return values;
  }
  function matches(){
    const actual=snapshot();return actual.size===expected.size&&[...expected].every(([key,value])=>actual.get(key)===value);
  }
  function conflict(){change('conflict','Saved data changed in another page.');}
  let protecting=false;
  function assert({key=null,database}={}){
    if(phase==='pending'&&protecting&&database==='deck-of-many-brews-safety'&&matches())return;
    if(!owned(key))return;
    if(phase==='active'){
      try{if(key===null?!matches():window.localStorage.getItem(key)!==(expected.get(key)??null))conflict();}
      catch(_){change('unavailable','Saved data could not be checked.');}
    }
    if(phase!=='active')throw new Error(phase==='conflict'?'Saved data changed in another page. This page has not overwritten it. Copy unsaved work, then reload.':phase==='standby'?'Another tab is editing. Close that tab, then reload this page to edit.':'Saving is paused until safe tab access is available.');
  }
  persistence.setWriteGuard({assert,changed({key,value}){if(key===null)expected.clear();else if(owned(key)){if(value===null)expected.delete(key);else expected.set(key,value);}}});
  app.provide('tabs',Object.freeze({ready,getStatus}));
  // There is no lease timeout or forced takeover: a sleeping editor must not
  // lose ownership while it has an in-flight cross-store command.
  try{
    for(const [key,value] of snapshot())expected.set(key,value);
    if(!window.navigator?.locks?.request)throw new Error('This browser cannot coordinate editing tabs.');
    Promise.resolve(window.navigator.locks.request(LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock){change('standby','Another tab is editing.');settleReady(false);return;}
      if(!matches()){conflict();settleReady(false);}
      else{
        const marker='deckOfManyBrews.lastProtectedRelease.v1';
        const upgrade=expected.get(marker)!==app.version;
        try{
          if(upgrade&&expected.size){
            if(document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
            protecting=true;
            await app.service('backup').protectUpgrade(expected.get(marker));
            protecting=false;
          }
          if(!matches()){conflict();settleReady(false);return;}
          change('active');
          if(upgrade)persistence.writeText(marker,app.version,{source:'upgrade'});
          settleReady(true);
        }catch(error){
          protecting=false;
          change('recovery',error.message);settleReady(false);return;
        }
      }
      // Retained until the document is destroyed, including pending saves on
      // pagehide. Standby pages never promote their stale in-memory state.
      return new Promise(()=>{});
    })).catch(()=>{change('unavailable','This browser could not coordinate editing tabs.');settleReady(false);});
  }catch(error){change('unavailable',error.message||'Safe tab access is unavailable.');settleReady(false);}
  window.addEventListener('storage',event=>{
    if(event.storageArea!==window.localStorage||!owned(event.key)||phase!=='active')return;
    // Compare current bytes, not delayed event.newValue, which may be stale.
    try{if(!matches())conflict();}catch(_){change('unavailable','Saved data could not be checked.');}
  },{passive:true});
  const recheck=()=>{if(phase==='active')try{if(!matches())conflict();}catch(_){change('unavailable','Saved data could not be checked.');}};
  window.addEventListener('focus',recheck,{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')recheck();},{passive:true});
  window.addEventListener('pageshow',event=>{if(event.persisted)change('conflict','Reload after returning to this saved page.');},{passive:true});
  // Preserve the page's drafts and selection. No automatic reload, merge, or
  // replay of queued writes is allowed after a conflict or ownership failure.
  for(const type of ['click','beforeinput','input','change','submit','keydown'])document.addEventListener(type,event=>{
    if(phase==='active'||event.target?.closest?.('#deckTabAccessNotice'))return;
    if(type==='keydown'&&(event.key==='Tab'||((event.ctrlKey||event.metaKey)&&['a','c'].includes(event.key?.toLowerCase()))))return;
    event.preventDefault();event.stopImmediatePropagation();
  },true);
})();
(()=>{
  'use strict';
  const app=window.DeckApp;if(!app)return;
  const {state,persistence}=app;
  const keys={
    characterLibrary:'homebrewCompendiumCharacterLibrary.v1',characterValues:'homebrewCompendiumCharacterCreator.v1',characterSections:'hb-v109-mobile-sections',
    browseFilters:'homebrewCompendiumBrowseFilters.v1',filterPresets:'homebrewCompendiumFilterPresets.v1',favorites:'homebrewCompendiumFavorites.v1',navigation:'deckOfManyBrews.navigationStack.v233',
    preferences:'homebrewCompendiumUiPreferences.v1',authoringContent:'deckOfManyBrews.authoringContent.v1',homebrewRich:'homebrewCompendiumDmRichEdits.v1',homebrewSpells:'homebrewCompendiumSpellEdits.v1',homebrewGear:'homebrewCompendiumGearEdits.v1',homebrewWeapons:'homebrewCompendiumWeaponEdits.v1',homebrewConditions:'homebrewCompendiumConditionEdits.v1',homebrewTactics:'warTacticsDmEdits.v1',
    initiativeRecovery:'deckOfManyBrews.initiativeRecovery.v1',encounterTemplates:'deckOfManyBrews.encounterTemplates.v1',sessionView:'deck-v327-session-view',dataVersion:'homebrewCompendium.appDataVersion',lastMigration:'homebrewCompendium.lastDataMigrationAt',lastBackup:'deck-v327-last-automatic-backup-at'
  };
  const definitions={
    characterLibrary:{owner:'DeckCharacter',format:'json',stage:5},characterValues:{owner:'DeckCharacter.compatibilityProjection',format:'json',stage:5},characterSections:{owner:'DeckCharacter.workspace',format:'json',stage:5},
    browseFilters:{owner:'DeckLibrary.filters',format:'json',stage:4},filterPresets:{owner:'DeckLibrary.filters',format:'json',stage:4},favorites:{owner:'DeckLibrary.favorites',format:'json',stage:4},navigation:{owner:'navigation',format:'json',stage:3},
    preferences:{owner:'preferences',format:'json',stage:3},authoringContent:{owner:'DeckLibrary.authoring',format:'json',stage:3},homebrewRich:{owner:'DeckLibrary.authoring.legacy-recovery',format:'json',stage:1},homebrewSpells:{owner:'DeckLibrary.authoring.legacy-recovery',format:'json',stage:1},homebrewGear:{owner:'DeckLibrary.authoring.legacy-recovery',format:'json',stage:1},homebrewWeapons:{owner:'DeckLibrary.authoring.legacy-recovery',format:'json',stage:1},homebrewConditions:{owner:'DeckLibrary.authoring.legacy-recovery',format:'json',stage:1},homebrewTactics:{owner:'DeckLibrary.authoring.legacy-recovery',format:'json',stage:1},
    initiativeRecovery:{owner:'DeckSession',format:'json',stage:6},encounterTemplates:{owner:'DeckSession',format:'json',stage:6},sessionView:{owner:'DeckSession',format:'text',stage:6},dataVersion:{owner:'migrations',format:'text',stage:2},lastMigration:{owner:'migrations',format:'text',stage:2},lastBackup:{owner:'backup',format:'text',stage:2}
  };
  for(const [name,key] of Object.entries(keys))persistence.registerKey(key,{name,...definitions[name]});
  const additionalKeys={
    'deckOfManyBrews.warFilters.v145':{owner:'DeckLibrary.filters',stage:4},'deck-v316-war-tier-selection':{owner:'DeckLibrary.filters',stage:4},'deck-v316-implicit-all-migrated':{owner:'DeckLibrary.filters',stage:4},
    'warTacticsSkillTreeBuild.v2':{owner:'war-paths',stage:4},'warTacticsSkillTreeBuildSlots.v1':{owner:'war-paths',stage:4},
    'deck-v307-gear-section':{owner:'library-navigation',stage:4},'deck-v307-gear-tiers-initialized':{owner:'library-navigation',stage:4},'deck-v306-gear-section':{owner:'library-navigation-compatibility',stage:4},'deck-v306-gear-tiers-initialized':{owner:'library-navigation-compatibility',stage:4},'deck-v154-gear-view':{owner:'library-navigation',stage:4},'deck-v316-spell-view':{owner:'library-navigation',stage:4},
    'homebrewCompendiumSmartSearch.v1':{owner:'DeckLibrary.search',stage:4},
    'deckOfManyBrews.contentBrowseViews.v1':{owner:'library-navigation',stage:4},'deck-v189-weapon-view':{owner:'library-navigation',stage:4},
    'homebrewCompendiumLastCompendiumPage.v1':{owner:'navigation',stage:3},'deckOfManyBrews.v286.lastCompendiumPage':{owner:'navigation-compatibility',stage:3},
    'hb-v112-density-mode':{owner:'preferences',stage:3},'deck-v314-perf-enabled':{owner:'diagnostics',stage:8}
  };
  for(const [key,definition] of Object.entries(additionalKeys))persistence.registerKey(key,{format:'json-or-text',...definition});
  persistence.registerDatabase('deck-of-many-brews-initiative',{owner:'DeckSession',stores:['encounters'],stage:6,adapter:'DeckSession'});
  persistence.registerDatabase('deck-of-many-brews-safety',{owner:'backup',stores:['snapshots'],stage:2,adapter:'DeckBackupV327'});
  const json=key=>()=>persistence.readJson(key,{});
  state.register('characters',{owner:'DeckCharacter',authoritative:'DeckCharacter library; active value is a compatibility projection',keys:[keys.characterLibrary,keys.characterValues],read:()=>window.DeckCharacter?{library:window.DeckCharacter.getLibrary(),active:window.DeckCharacter.getActive(),activeId:window.DeckCharacter.getActiveId()}:{library:persistence.readJson(keys.characterLibrary,{}),active:persistence.readJson(keys.characterValues,{})},stage:5});
  state.register('library',{owner:'DeckLibrary',authoritative:'content catalog + localStorage',keys:[keys.browseFilters,keys.filterPresets,'homebrewCompendiumSmartSearch.v1'],read:()=>({filters:persistence.readJson(keys.browseFilters,{}),presets:persistence.readJson(keys.filterPresets,{}),search:persistence.readJson('homebrewCompendiumSmartSearch.v1',{})}),stage:4});
  state.register('favorites',{owner:'DeckLibrary.favorites',authoritative:'localStorage',keys:[keys.favorites],read:json(keys.favorites),stage:4});
  state.register('preferences',{owner:'preferences',authoritative:'localStorage',keys:[keys.preferences],read:json(keys.preferences),stage:3});
  state.register('homebrew',{owner:'DeckLibrary.authoring',authoritative:'versioned canonical authoring envelope; legacy records are recovery/import evidence',keys:[keys.authoringContent,keys.homebrewRich,keys.homebrewSpells,keys.homebrewGear,keys.homebrewWeapons,keys.homebrewConditions,keys.homebrewTactics],read:()=>({authoring:persistence.readJson(keys.authoringContent,{}),legacy:Object.fromEntries(['homebrewRich','homebrewSpells','homebrewGear','homebrewWeapons','homebrewConditions','homebrewTactics'].map(name=>[name,persistence.readJson(keys[name],{})]))}),stage:2});
  state.register('encounters',{owner:'DeckSession',authoritative:'IndexedDB; recovery and templates are durable mirrors',database:'deck-of-many-brews-initiative',keys:[keys.initiativeRecovery,keys.encounterTemplates,keys.sessionView],read:()=>window.DeckSession?.getState?.()||{recovery:persistence.readJson(keys.initiativeRecovery,{}),templates:persistence.readJson(keys.encounterTemplates,{}),view:persistence.readText(keys.sessionView)},stage:6});
  state.register('navigation',{owner:'navigation',authoritative:'localStorage + runtime',keys:[keys.navigation],read:()=>({stack:persistence.readJson(keys.navigation,[]),page:document.body?.dataset?.v204Page||'home'}),stage:3});
  state.register('editorDrafts',{owner:'DeckLibrary.authoring',authoritative:'versioned canonical authoring envelope drafts and per-entry revision snapshots',keys:[keys.authoringContent],read:()=>{const authoring=persistence.readJson(keys.authoringContent,{});return {durable:true,drafts:authoring.drafts||{},revisions:authoring.revisions||{}};},stage:3});
  state.register('backupRecovery',{owner:'backup',authoritative:'localStorage + export payload',keys:[keys.dataVersion,keys.lastMigration,keys.lastBackup],read:()=>({dataVersion:persistence.readText(keys.dataVersion),lastMigration:persistence.readText(keys.lastMigration),lastBackup:persistence.readText(keys.lastBackup)}),stage:2});
  const replace=(domain,key)=>state.registerCommand(`${domain}.replace`,value=>{if(!value||typeof value!=='object')throw new TypeError(`${domain}.replace requires an object`);return persistence.writeJson(key,value,{source:`${domain}.replace`})});
  replace('favorites',keys.favorites);replace('preferences',keys.preferences);replace('library.filters',keys.browseFilters);replace('library.presets',keys.filterPresets);
  state.registerCommand('persistence.flush',()=>persistence.flush());
  window.DeckStateOwners=Object.freeze({keys:Object.freeze({...keys}),getVersion:()=>app.version});
})();
/* Pure rules derivation. Character records and writes remain with DeckCharacter. */
(()=>{
  'use strict';
  let data=null,catalogue=null;
  const normal=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
  const clamp=value=>Math.max(1,Math.min(20,Math.trunc(Number(value)||1)));
  const dataset=()=>data||(data=JSON.parse(document.getElementById('deckCharacterProgressionData').textContent));
  const spells=()=>{if(catalogue)return catalogue;const node=document.getElementById('deckDndSpellData');return node?(catalogue=JSON.parse(node.textContent).spells):[]};
  function referenceNotes(sectionId,{area='feature',featureId='',choiceId=''}={}){
    return (dataset().validation?.notes||[]).filter(note=>note.sectionId===sectionId&&note.area===area&&(area==='choice'?note.choiceId===choiceId:area==='feature'?note.featureId===featureId||!featureId&&!note.featureId:true));
  }
  const abilities={artificer:'int',bard:'cha',cleric:'wis',druid:'wis',paladin:'cha',ranger:'wis',sorcerer:'cha',warlock:'cha',wizard:'int'};
  const full=new Set(['bard','cleric','druid','sorcerer','wizard']);
  function subclassKey(value,classKey){
    const key=normal(value);
    return classKey==='warlock'?key.replace(/^the/,'').replace(/patron$/,''):key;
  }
  function entries(record){
    const used=new Set();return [{...record,primary:true},...(record.multiclasses||[])].filter(row=>row.className).map(row=>{
      const key=normal(row.className),section=dataset().sections.find(s=>s.kind==='class'&&normal(s.class)===key);
      const subclass=dataset().sections.find(s=>s.kind==='subclass'&&s.class===key&&subclassKey(s.name,key)===subclassKey(row.subclass,key));
      const duplicate=used.has(key);used.add(key);
      const third=key==='fighter'&&normal(row.subclass)==='eldritchknight'||key==='rogue'&&normal(row.subclass)==='arcanetrickster'||key==='monk'&&normal(row.subclass)==='warriorofthemysticarts';
      return {key,className:row.className,subclassName:row.subclass||'',level:clamp(row.level),primary:!!row.primary,section,subclass,duplicate,ability:abilities[key]||(third?(key==='monk'?'wis':'int'):null),caster:full.has(key)?'full':['artificer','paladin','ranger'].includes(key)?'half':third?'third':key==='warlock'?'pact':'none'};
    });
  }
  function pactMagic(record,rows=entries(record)){
    const warlock=rows.find(entry=>entry.caster==='pact'&&!entry.duplicate);
    if(!warlock)return null;
    const {level}=warlock;
    const table=record.rulesVersion==='2014'?null:tableRow(warlock.section,level,'Spell Slots');
    const value=header=>table?numericCell(table.row[table.headers.findIndex(cell=>normal(cell)===header)]):0;
    return {classKey:warlock.key,count:value('spellslots')||(level>=17?4:level>=11?3:level>=2?2:1),
      level:value('slotlevel')||Math.min(5,Math.ceil(level/2))};
  }
  function numericCell(value){const n=Number(String(value).replace(/[^\d]+/g,''));return Number.isFinite(n)?n:0}
  function tableRow(section,level,header){
    const table=section?.factTables.find(table=>table[0].some(cell=>normal(cell)===normal(header))&&table[0][0]==='Level');
    return table?{headers:table[0],row:table.find((row,i)=>i&&Number(row[0])===level)||[]}:null;
  }
  function capacity(entry){
    const table=tableRow(entry.section,entry.level,'Prepared Spells');
    if(!table)return {prepared:null,cantrips:null};
    const get=label=>{const i=table.headers.findIndex(h=>normal(h)===normal(label));return i<0?null:numericCell(table.row[i])};
    return {prepared:get('Prepared Spells'),cantrips:get('Cantrips')??get('Cantrips Known')};
  }
  function maxSpellLevel(entry){
    const n=entry.level;
    if(entry.caster==='full')return Math.min(9,Math.ceil(n/2));
    if(entry.caster==='half')return Math.min(5,Math.ceil(n/4));
    if(entry.caster==='pact')return Math.min(5,Math.ceil(n/2));
    if(entry.caster==='third')return n<3?0:n>=19?4:n>=13?3:n>=7?2:1;
    return 0;
  }
  function selected(record,id){const value=record.progressionChoices?.[id];return Array.isArray(value)?value:typeof value==='string'?[value]:[]}
  function conditionApplies(record,condition){return !condition||selected(record,condition.choice).length===1&&selected(record,condition.choice).includes(condition.value)}
  function spellVersion(spell,edition='2024'){return spell?.versions?.[edition]||spell?.versions?.['2014']||null}
  function eligible(record,entry,spell,rule=null){
    const version=spellVersion(spell,record.rulesVersion==='2014'?'2014':'2024');if(!version)return false;
    if(rule?.level!=='eligible'&&rule?.level!=null&&version.level!==Number(rule.level))return false;
    if(rule?.level==='eligible'&&version.level>maxSpellLevel(entry))return false;
    if(!rule&&version.level>maxSpellLevel(entry))return false;
    let lists=rule?.classes||[entry.key];
    if(!rule&&entry.caster==='third')lists=[entry.key==='monk'?'Sorcerer':'Wizard'];
    if(!rule&&entry.key==='bard'&&entry.level>=10)lists=['Bard','Cleric','Druid','Wizard'];
    if(rule?.school&&normal(version.school)!==normal(rule.school))return false;
    if(rule?.minLevel!=null&&version.level<rule.minLevel)return false;
    if(rule?.maxLevel!=null&&version.level>rule.maxLevel)return false;
    if(rule?.actionOnly&&!/^1\s+action$/i.test(String(version.casting)))return false;
    if(rule?.book&&!String(record.selectedSpellsByLevel?.[version.level]||'').split(/\n+/).some(name=>normal(name)===normal(spell.name))&&!dataset().choices.some(c=>c.spell?.kind==='spellbook'&&c.sectionId===entry.section?.id&&entry.level>=c.unlock&&conditionApplies(record,c.condition)&&selected(record,c.id).length<=c.count&&selected(record,c.id).includes(spell.id)&&eligible(record,entry,spell,c.spell)))return false;
    return (version.classes||[]).some(name=>lists.some(list=>normal(list)===normal(name)));
  }
  function choiceOptions(record,choice){
    const entry=entries(record).find(e=>!e.duplicate&&(e.section?.id===choice.sectionId||e.subclass?.id===choice.sectionId));
    if(!entry)return [];
    if(choice.spell)return spells().filter(spell=>eligible(record,entry,spell,choice.spell)).map(spell=>{const reference=spellVersion(spell,record.rulesVersion==='2014'?'2014':'2024'),edition=reference?.edition;return {value:spell.id,label:spell.name,edition,level:reference?.level,legacy:edition!==(record.rulesVersion==='2014'?'2014':'2024')}});
    return (choice.options||[]).filter(value=>!choice.skill?.requireProficient||record.skills?.[value]?.proficient||skillData(record,value).proficient).map(value=>({value,label:value}));
  }
  function derive(record={}, {includeOptions=false}={}){
    const rows=entries(record).filter(e=>!e.duplicate),is2024=record.rulesVersion!=='2014';
    const result={edition:is2024?'2024':'2014',entries:rows,totalLevel:rows.reduce((n,e)=>n+e.level,0),features:[],grants:[],choices:[],diagnostics:[],slots:[],pact:[],capacities:[]};
    const pact=pactMagic(record,rows);if(pact)result.pact.push(pact);
    if(!is2024){result.diagnostics.push('The supplied progression references cover the 2024 rules family. Existing 2014 character rules remain separate.');return result}
    if(result.totalLevel>20)result.diagnostics.push('Combined class levels exceed 20. Resolve the class levels before using progression.');
    for(const entry of rows){
      if(!entry.section){result.diagnostics.push(`${entry.className}: no supplied class reference; custom content remains available.`);continue}
      if(entry.subclassName&&!entry.subclass)result.diagnostics.push(`${entry.subclassName}: no supplied subclass reference. Its rules are not invented.`);
      const sections=[entry.section,entry.subclass].filter(Boolean);
      for(const section of sections)for(const feature of section.features)for(const level of [feature.level,...(feature.repeatAt||[])])result.features.push({...feature,unlock:level,instanceId:feature.id+':'+level,sectionId:section.id,sectionName:section.name,className:entry.className,kind:section.kind,active:entry.level>=level});
      const cap=capacity(entry);result.capacities.push({...cap,classKey:entry.key,className:entry.className,ability:entry.ability,maxSpellLevel:maxSpellLevel(entry)});
      if(entry.caster!=='none'&&cap.prepared===null)result.diagnostics.push(`${entry.className}: a preparation limit is unavailable in the supplied reference.`);
      for(const choice of dataset().choices.filter(c=>sections.some(s=>s.id===c.sectionId))){
        const active=entry.level>=choice.unlock&&conditionApplies(record,choice.condition),values=selected(record,choice.id),options=includeOptions||choice.skill?choiceOptions(record,choice):(choice.options||[]).map(value=>({value,label:value}));
        const valid=values.length>choice.count?[]:values.filter(value=>choice.spell?eligible(record,entry,spells().find(s=>s.id===value),choice.spell):!options.length||options.some(option=>option.value===value));
        const count=choice.count;
        result.choices.push({...choice,active,values,valid,complete:valid.length===count,options,className:entry.className});
        if(active&&choice.spell)for(const spellId of valid){const spell=spells().find(s=>s.id===spellId),version=spellVersion(spell);if(spell&&version)result.grants.push({id:choice.id+'/'+spellId,sectionId:choice.sectionId,feature:choice.feature,unlock:choice.unlock,kind:choice.spell.kind,capacityExempt:true,spell:spell.name,spellId,variantId:version.id,spellEdition:version.edition,level:version.level,className:entry.className,ability:entry.ability,source:choice.feature,usage:choice.spell.usage||''})}
      }
      for(const grant of dataset().grants.filter(g=>sections.some(s=>s.id===g.sectionId)&&entry.level>=g.unlock&&conditionApplies(record,g.condition)))result.grants.push({...grant,className:entry.className,ability:grant.ability||entry.ability,source:sections.find(s=>s.id===grant.sectionId).name+' · '+grant.feature});

    }
    for(const entry of entries(record).filter(e=>e.duplicate))result.diagnostics.push(`${entry.className} is listed more than once. Duplicate class rows are excluded; increase that class's own level instead.`);
    const normalCasters=rows.filter(e=>['full','half','third'].includes(e.caster));
    const slotLevel=Math.min(20,normalCasters.reduce((sum,e)=>sum+(e.caster==='full'?e.level:e.caster==='half'?Math.ceil(e.level/2):Math.floor(e.level/3)),0));
    const table=dataset().sections.find(s=>s.id==='bard:main').factTables.find(t=>t[0].includes('1st'));
    let slotRow=table.find(r=>Number(r[0])===slotLevel),slotStart=table[0].indexOf('1st');
    if(normalCasters.length===1){
      const e=normalCasters[0],own=e.section?.factTables.find(t=>t[0].includes('1st'));
      if(own){slotRow=own.find(r=>Number(r[0])===e.level);slotStart=own[0].indexOf('1st')}
      else if(e.caster==='third'||e.key==='artificer'){
        // The linked table is absent; keep the existing slot owner for this single class.
        slotRow=null;result.slotsUnavailable=true;
      }
    }
    result.casterLevel=slotLevel;result.slots=slotRow?slotRow.slice(slotStart,slotStart+9).map(numericCell):[];
    const merged=new Map();for(const g of result.grants){const key=g.spellId||'missing:'+g.spell;let row=merged.get(key);if(!row){row={...g,sources:[],known:false,alwaysPrepared:false,spellbook:false,featureCast:false};merged.set(key,row)}row.sources.push(g);row.known||=g.kind==='known';row.alwaysPrepared||=g.kind==='alwaysPrepared';row.spellbook||=g.kind==='spellbook';row.featureCast||=g.kind==='featureCast'}
    result.spells=[...merged.values()];for(const [level,text] of Object.entries(record.selectedSpellsByLevel||{}))for(const name of String(text||'').split(/\n+/).filter(Boolean)){const spell=spells().find(s=>normal(s.name)===normal(name)),valid=rows.filter(e=>eligible(record,e,spell)),assigned=record.manualSpellClassByKey?.[legacyKey(name,level)];if(!valid.length)result.diagnostics.push(`${name}: saved manual selection is outside current class eligibility; retained for compatibility.`);else if(assigned&&!valid.some(e=>e.key===assigned))result.diagnostics.push(`${name}: its saved class source is currently ineligible.`);else if(valid.length>1&&!assigned)result.diagnostics.push(`${name}: choose a class source on Spellcasting to resolve multiclass preparation attribution.`);}
    for(const g of result.spells.filter(g=>g.missing))result.diagnostics.push(`${g.spell}: missing catalogue record; supplied grant remains visible with its source.`);
    return result;
  }
  function spellCardReference(record,name,level){
    return record.spellCardReferences?.[legacyKey(name,level)]||{};
  }
  const corrected2014Levels={
    'official-ddb-2322-thunderous-smite':[0,1],
    'official-ddb-2376-dust-devil':[6,2],
    'official-ddb-2317-hex':[3,1],
    'official-ddb-2394-mold-earth':[5,0]
  };
  function correctSavedSpellLevels(record,references){
    const selected=record.selectedSpellsByLevel;
    if(!selected)return;
    for(const [oldKey,row] of Object.entries(references)){
      const correction=Object.hasOwn(corrected2014Levels,row?.variantId)&&corrected2014Levels[row.variantId];
      if(!correction||row.spellEdition!=='2014')continue;
      const [from,to]=correction;
      const names=String(selected[from]||'').split('\n').filter(Boolean);
      const name=names.find(name=>legacyKey(name,from)===oldKey);
      if(!name)continue;
      const newKey=legacyKey(name,to),destination=String(selected[to]||'').split('\n').filter(Boolean);
      if(!destination.some(name=>legacyKey(name,to)===newKey))destination.push(name);
      selected[to]=destination.join('\n');
      selected[from]=names.filter(name=>legacyKey(name,from)!==oldKey).join('\n');
      references[newKey]??=row;
      delete references[oldKey];
      for(const state of [record.preparedSpellChecks,record.manualSpellClassByKey]){
        if(!state||!Object.hasOwn(state,oldKey))continue;
        state[newKey]??=state[oldKey];
        delete state[oldKey];
      }
    }
  }
  function normalizeRecord(record){
    const saved=record.spellCardReferences;
    if(saved&&typeof saved==='object'){
      correctSavedSpellLevels(record,saved);
      const references={};
      for(const [level,names] of Object.entries(record.selectedSpellsByLevel||{})){
        if(!/^[0-9]$/.test(level))continue;
        for(const name of String(names||'').split(/\n+/)){
          const key=legacyKey(name,level),row=saved[key];
          if(!row||!/^[\w-]{1,130}$/.test(row.variantId))continue;
          if(row.kind==='spell')references[key]={kind:'spell',variantId:row.variantId};
          else if(['2014','2024'].includes(row.spellEdition))references[key]={variantId:row.variantId,spellEdition:row.spellEdition};
        }
      }
      record.spellCardReferences=references;
    }
    const choices=record.progressionChoices&&typeof record.progressionChoices==='object'&&!Array.isArray(record.progressionChoices)?record.progressionChoices:{};
    record.progressionChoices=Object.fromEntries(Object.entries(choices).slice(0,300).map(([id,value])=>[id,Array.isArray(value)?[...new Set(value.map(v=>String(v).slice(0,2000)))].slice(0,50):String(value||'').slice(0,4000)]));
    if(record.rulesVersion==='2014')return record;
    record.classResourcesV88=record.classResourcesV88&&typeof record.classResourcesV88==='object'?record.classResourcesV88:{};
    for(const resource of resources(record)){const old=record.classResourcesV88[resource.key]??(resource.key==='pactSlots'?record.classFeatureResourcesV96?.pactSlots:null)??[];record.classResourcesV88[resource.key]=Array.from({length:resource.max},(_,i)=>old[i]!==false)}
    return record;
  }
  function resources(record){
    const rows=entries(record).filter(e=>!e.duplicate),result=[];
    const add=(key,label,max,shortRecovery=0)=>{if(max)result.push({key,label,max,shortRecovery,recovery:shortRecovery?'Short Rest':'Long Rest'})};
    const pact=pactMagic(record,rows);
    if(pact)add('pactSlots','Pact Magic slots',pact.count,Infinity);
    for(const e of rows){
      if(record.rulesVersion==='2014')continue;
      const value=header=>{const t=tableRow(e.section,e.level,header),i=t?.headers.findIndex(h=>normal(h)===normal(header));return i>=0?numericCell(t.row[i]):0};
      if(e.key==='barbarian')add('rage','Rage',value('Maximum Rage Uses'),1);
      if(e.key==='fighter'){add('secondWind','Second Wind',value('Second Wind'),1);add('indomitable','Indomitable',e.level>=17?3:e.level>=13?2:e.level>=9?1:0);if(normal(e.subclassName)==='battlemaster'&&e.level>=3)add('superiorityDice','Superiority Dice',e.level>=15?6:e.level>=7?5:4,Infinity)}
      if(e.key==='cleric')add('channelDivinityCleric','Cleric Channel Divinity',value('Channel Divinity'),1);
      if(e.key==='paladin')add('channelDivinityPaladin','Paladin Channel Divinity',value('Channel Divinity'),1);
      if(e.key==='druid')add('wildShape','Wild Shape',value('Wild Shape'),1);
      if(e.key==='sorcerer')add('sorceryPoints','Sorcery Points',value('Sorcery Points'));
    }
    return result;
  }
  function legacySubclassSpells(record){
    return entries(record).filter(entry=>!entry.duplicate).flatMap(entry=>{
      const name=normalizeSearchText(entry.subclassName);
      const key=entry.key==='warlock'?name.replace(/^the /,'').replace(/ patron$/,'')+' patron':name;
      return (CHARACTER_SUBCLASS_GRANTED_SPELLS_2014_COMPAT[key]||[])
        .filter(grant=>entry.level>=grant.unlock)
        .map(grant=>({...grant,subclass:true,spellEdition:'2014',source:entry.subclassName,className:entry.className,
          alwaysPrepared:entry.key!=='warlock'&&!grant.known}));
    });
  }
  function automatic(record,view){
    if(record.rulesVersion==='2014')return legacySubclassSpells(record).filter(grant=>grant.alwaysPrepared||grant.known);
    return (view||derive(record)).spells.filter(g=>g.known||g.alwaysPrepared||g.spellbook).map(g=>({
      ...g,source:g.sources.map(s=>`${s.source} (${s.className} ${s.unlock})`).join(' · ')
    }));
  }
  function distinctSpellReference(grant,saved){
    return (saved.kind&&saved.kind!=='normal'&&saved.kind!==grant.kind)||
      (saved.spellEdition&&grant.spellEdition&&saved.spellEdition!==grant.spellEdition)||
      (saved.variantId&&grant.variantId&&saved.variantId!==grant.variantId);
  }
  function listed(record,view){
    const by=new Map();
    for(const grant of automatic(record,view)){
      const key=legacyKey(grant.spell,grant.level),prior=by.get(key);
      const sources=[...(prior?.sources||[]),...(grant.sources||[grant])];
      by.set(key,{...prior,...grant,sources,name:grant.spell,manual:false,displayKey:key});
    }
    for(const [level,text] of Object.entries(record.selectedSpellsByLevel||{})){
      if(!/^[0-9]$/.test(level))continue;
      for(const name of String(text||'').split(/\n+/).map(s=>s.trim()).filter(Boolean)){
        const key=legacyKey(name,level),prior=by.get(key),saved=spellCardReference(record,name,level);
        if(prior&&!prior.manual&&distinctSpellReference(prior,saved)){
          by.set(key+'|grant',{...prior,displayKey:key+'|grant'});
          by.delete(key);
        }
        const grant=by.get(key);
        by.set(key,{...grant,...saved,name,level:Number(level),manual:true,displayKey:key,source:grant?.source||'Manual',sources:grant?.sources||[]});
      }
    }
    return [...by.values()];
  }
  function counts(record,list=listed(record)){const prepared=list.filter(s=>s.level>0&&!s.alwaysPrepared&&record.preparedSpellChecks?.[legacyKey(s.name,s.level)]).length;return {known:list.filter(s=>s.level>0&&(s.manual||s.spellbook)).length,prepared,alwaysPrepared:list.filter(s=>s.alwaysPrepared&&s.level>0).length,total:list.length}}
  function legacyKey(name,level){return String(name||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()+'|'+level}
  function allows(record,spell){return entries(record).filter(e=>!e.duplicate).some(e=>eligible(record,e,spell))||automatic(record).some(g=>g.spellId===spell.id)}
  function preparationSource(record,view,name,level){
    const key=legacyKey(name,level),assigned=record.manualSpellClassByKey?.[key];
    const saved=spellCardReference(record,name,level),edition=view.edition;
    const spell=spells().find(s=>normal(s.name)===normal(name));
    let version=saved.spellEdition?spell?.versions?.[saved.spellEdition]:spellVersion(spell,edition);
    if(saved.variantId){
      const found=window.DeckLibrary?.service('dnd-spells')?.resolveReference({
        id:saved.variantId,name,kind:saved.kind,edition:saved.spellEdition,rulesVersion:edition
      });
      if(found?.kind==='buffed')version={...found.value,classes:found.value.classLists||[]};
      else if(found?.kind==='normal')version=found.value;
    }
    const reference=version?{versions:{[edition]:version}}:null;
    const candidates=version?.level===Number(level)?view.entries.filter(entry=>
      entry.caster!=='none'&&!(entry.caster==='third'&&entry.level<3)&&
      !(edition==='2014'&&entry.caster==='half'&&entry.key!=='artificer'&&entry.level<2)&&
      eligible(record,entry,reference)):[];
    const entry=assigned?candidates.find(e=>e.key===assigned):candidates.length===1?candidates[0]:null;
    return {candidates,key,assigned:assigned||'',entry};
  }
  function preparationCheck(record,name,level){
    if(record.rulesVersion==='2014')return {ok:true};
    const view=derive(record);
    const saved=spellCardReference(record,name,level);
    if(view.spells.some(g=>g.alwaysPrepared&&g.level===Number(level)&&normal(g.spell)===normal(name)&&!distinctSpellReference(g,saved)))return {ok:true};
    const {candidates,entry}=preparationSource(record,view,name,level);
    if(!entry)return {ok:false,message:candidates.length?'Choose this spell’s class source before preparing it.':'This spell is not currently eligible for a selected class.'};
    return {ok:true,classKey:entry.key};
  }
  // Read-only explanation of the same source, count and limit policy used above.
  function castingStatus(record){
    const view=derive(record),list=listed(record,view);
    const rows=list.map(row=>{
      const source=preparationSource(record,view,row.name,row.level),prepared=!!record.preparedSpellChecks?.[source.key];
      const status=row.alwaysPrepared?'exempt':!row.level?'cantrip':source.entry?'resolved':!source.candidates.length?'ineligible':source.assigned?'invalid-source':'unassigned';
      return {row,key:source.key,prepared,assigned:source.assigned,candidates:source.candidates.map(e=>({key:e.key,className:e.className})),classKey:source.entry?.key||'',className:source.entry?.className||'',status};
    });
    const classes=view.edition==='2024'?view.entries.filter(entry=>entry.caster!=='none').map(entry=>({
      classKey:entry.key,className:entry.className,level:entry.level,limit:capacity(entry).prepared,
      used:rows.filter(spell=>spell.classKey===entry.key&&spell.row.level>0&&!spell.row.alwaysPrepared&&spell.prepared).length
    })):[];
    return {edition:view.edition,classes,spells:rows,counts:counts(record,list)};
  }
  function jackOfAllTrades(record,kind='skill',proficient=false){
    if(!record||proficient||!['skill','ability','initiative'].includes(kind))return 0;
    if(kind!=='skill'&&record.rulesVersion!=='2014')return 0;
    if(kind==='initiative'&&(record.initiativeIncludesProficiency||normal(record.species).includes('harengon')))return 0;
    const rows=[record,...(record.multiclasses||[])];
    if(!rows.some(row=>normal(row.className)==='bard'&&Number(row.level)>=2))return 0;
    const level=Number(record.level||1)+rows.slice(1).filter(row=>row.className).reduce((sum,row)=>sum+Number(row.level||1),0);
    return Math.floor(getCharacterProficiencyBonus(level)/2);
  }
  function initiativeModifier(record){
    return getAbilityModifier(record?.abilities?.dex)+(Number(record?.initiativeBonus)||0)+jackOfAllTrades(record,'initiative');
  }
  function skillData(record,name){
    const base={...(record.skills?.[name]||{proficient:false,expertise:false,bonus:0})},sources=[];
    if(record.rulesVersion==='2014')return base;
    let rows;
    const matches=record.progressionChoices?dataset().choices.filter(c=>{
      if(!c.skill||!c.options.includes(name))return false;
      const picks=selected(record,c.id);
      if(!picks.includes(name)||picks.length>c.count)return false;
      rows??=entries(record).filter(e=>!e.duplicate);
      return rows.some(e=>e.level>=c.unlock&&(e.section?.id===c.sectionId||e.subclass?.id===c.sectionId));
    }):[];
    const autoProficiency=matches.some(c=>!c.skill.requireProficient);
    for(const c of matches)if(!c.skill.requireProficient||base.proficient||autoProficiency){base.proficient=true;if(c.skill.role==='expertise')base.expertise=true;sources.push(c.feature+' · '+c.sectionId+' '+c.unlock)}
    return {...base,automatic:sources.length>0,sources};
  }
  const api=Object.freeze({referenceNotes,resources,pactMagic,skillData,jackOfAllTrades,initiativeModifier,preparationCheck,castingStatus,dataset,entries,derive,normalizeRecord,automatic,legacySubclassSpells,listed,counts,choiceOptions,eligible,allows,maxSpellLevel,legacyKey,spellCardReference,spells});
  window.DeckApp?.provide?.('characterProgression',api);
})();
(()=>{
  'use strict';
  const VERSION=window.DeckRelease.version;
  const app=window.DeckApp;
  const persistence=app?.persistence;
  const KEYS=Object.freeze({library:'homebrewCompendiumCharacterLibrary.v1',active:'homebrewCompendiumCharacterCreator.v1',sections:'hb-v109-mobile-sections'});
  const MODES=new Set(['build','sheet','session']);
  const CURRENCY_DENOMINATIONS=Object.freeze(['cp','sp','ep','gp','pp']);
  const LEGACY_FEATURES=[
    ['features','Features & Traits'],['senses','Senses'],['languages','Languages'],
    ['armorTraining','Armor Training'],['weaponTraining','Weapon Training'],['toolTraining','Tool Training'],
    ['attacks','Attacks'],['equipment','Equipment','item'],['treasure','Treasure','item']
  ];
  const listeners=new Set(),histories=new Map(),renderPipelines=new Map();
  let adapter=null,library=null,initialized=false;
  // The Character owner is the only save-status owner. No queue, timer or
  // durable draft store: writes remain the existing synchronous paired commit.
  let saveRevision=0,saveSequence=0,saveState=Object.freeze({phase:'unsaved',id:'',revision:0,source:'',retryable:true});
  function setSaveStatus(phase,source,extra={}){saveState=Object.freeze({phase,id:activeEntry()?.id||'',revision:saveRevision,source,retryable:true,...extra});notify('save-status',saveState);return saveState}
  function markUnsaved(source='character.edit'){saveRevision++;return setSaveStatus('unsaved',source)}
  function getSaveStatus(){return saveState}
  const tryWrite=operation=>{try{return operation()===true}catch(_){return false}};
  const clone=value=>value==null?value:typeof structuredClone==='function'?structuredClone(value):JSON.parse(JSON.stringify(value));
  const now=()=>new Date().toISOString();
  const clamp=(value,min,max,fallback=min)=>Math.max(min,Math.min(max,Number.isFinite(Number(value))?Number(value):fallback));
  const optionalRounds=value=>value===null||value===undefined||value===''?null:Number.isFinite(Number(value))?Math.max(0,Number(value)):null;
  const slug=value=>String(value||'resource').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'resource';
  const makeId=()=>{try{return`char-${crypto.randomUUID()}`}catch(_){return`char-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`}};
  function notify(type,detail={}){const event=Object.freeze({type,detail:Object.freeze({...detail}),version:VERSION});for(const handler of listeners)try{handler(event)}catch(error){console.error('[DeckCharacter] subscriber failed',error)}try{app?.events?.emit?.(`character:${type}`,detail)}catch(_){}return event}
  function recoveryFor(item){return String(item?.recoveryOverride||item?.recovery||item?.reset||'Manual')}
  function normalizeResources(record){
    const used=new Set();
    record.limitedUsesV114=(Array.isArray(record.limitedUsesV114)?record.limitedUsesV114:[]).slice(0,250).map((raw,index)=>{const item=raw&&typeof raw==='object'?raw:{},base=String(item.id||`limited:${slug(item.name)}:${index}`);let id=base;for(let n=2;used.has(id);n+=1)id=`${base}:${n}`;used.add(id);return{...item,id,name:String(item.name||'Resource').slice(0,200),current:Math.max(0,Number(item.current)||0),max:Math.max(0,Number(item.max)||0),reset:String(item.reset||'Manual'),rulesVersion:String(item.rulesVersion||record.rulesVersion||'2024'),homebrew:Boolean(item.homebrew||item.recoveryOverride)}});
    record.activeConditions=(Array.isArray(record.activeConditions)?record.activeConditions:[]).slice(0,100).map(value=>typeof value==='string'?{id:value,duration:''}:{...value,id:String(value?.id||value?.name||'condition'),duration:String(value?.duration||value?.durationLabel||'')});
    const turn=record.sessionTurnStateV246&&typeof record.sessionTurnStateV246==='object'?record.sessionTurnStateV246:{};
    const concentration=turn.concentration&&typeof turn.concentration==='object'?turn.concentration:{};
    const rounds=optionalRounds(concentration.roundsRemaining);
    turn.concentration={...concentration,name:String(concentration.name||''),spellId:String(concentration.spellId||''),durationLabel:String(concentration.durationLabel||''),roundsRemaining:rounds,duration:{kind:rounds===null?'manual':'rounds',remaining:rounds,label:String(concentration.durationLabel||'')}};
    record.sessionTurnStateV246=turn;
    return record;
  }
  function recoverLegacyFeatures(record,fields){
    const sources=new Set(fields.map(field=>field.legacySource));
    const ids=new Set(fields.map(field=>field.id));
    function recover(source,field){
      if(sources.has(source))return;
      let id=`legacy-feature:${source}`;
      while(ids.has(id))id+=':recovered';
      ids.add(id);
      fields.push({id,text:'',...field,legacySource:source});
    }
    for(const [key,name,type='feature'] of LEGACY_FEATURES){
      const text=String(record[key]??'');
      if(text.trim())recover(key,{name,text,type});
    }
    for(const [currency,amount] of Object.entries(record.currencyCoins||{})){
      if(Number(amount)>0)recover(`currencyCoins.${currency}`,{name:currency.toUpperCase(),type:'currency',currency,amount:String(amount)});
    }
  }
  function normalizeCustomFeatures(record,recoverLegacy){
    const fields=Array.isArray(record.customGearNotesV264)
      ?record.customGearNotesV264.filter(field=>field&&typeof field==='object'&&!Array.isArray(field)):[];
    if(recoverLegacy&&!record.featuresCardsMigratedV417)recoverLegacyFeatures(record,fields);
    for(const field of fields){
      if(field.type!=='currency'||field.currencyAmounts&&typeof field.currencyAmounts==='object'&&!Array.isArray(field.currencyAmounts))continue;
      const denomination=CURRENCY_DENOMINATIONS.includes(field.currency)?field.currency:'pp';
      field.currencyAmounts=Object.fromEntries(CURRENCY_DENOMINATIONS.map(key=>[key,key===denomination?String(field.amount??''):'']));
    }
    record.customGearNotesV264=fields;
    return record;
  }
  function normalizeCharacter(raw={},recoverLegacy=false){let value;try{value=adapter?.normalize?adapter.normalize(raw||{}):clone(raw||{})}catch(_){value=clone(raw||{})}if(!value||typeof value!=='object')value={};value.schemaVersion=Math.max(2,Number(value.schemaVersion)||2);value.rulesVersion=value.rulesVersion==='2014'?'2014':'2024';value.maxHp=clamp(value.maxHp,0,99999,0);value.currentHp=clamp(value.currentHp,-99999,99999,0);value.tempHp=clamp(value.tempHp,0,99999,0);value.deathSaveSuccesses=clamp(value.deathSaveSuccesses,0,3,0);value.deathSaveFailures=clamp(value.deathSaveFailures,0,3,0);value.spellSlotUses=value.spellSlotUses&&typeof value.spellSlotUses==='object'?value.spellSlotUses:{};normalizeCustomFeatures(value,recoverLegacy);normalizePactSlots(value);return normalizeResources(app?.service?.("characterProgression")?.normalizeRecord(value)||value)}
  function defaultCharacter(){try{return normalizeCharacter(adapter?.createDefault?.()||{})}catch(_){return normalizeCharacter({name:'',level:1,rulesVersion:'2024'})}}
  function normalizeEntry(raw,ids){const source=raw&&typeof raw==='object'?raw:{},created=String(source.createdAt||now());let id=String(source.id||makeId());while(ids.has(id))id=makeId();ids.add(id);return{id,character:normalizeCharacter(source.character||{},true),createdAt:created,updatedAt:String(source.updatedAt||created),lastPlayedAt:String(source.lastPlayedAt||source.updatedAt||created),archivedAt:source.archivedAt?String(source.archivedAt):null}}
  function normalizeLibrary(raw){const source=raw&&typeof raw==='object'?raw:{},ids=new Set(),characters=(Array.isArray(source.characters)?source.characters:[]).map(item=>normalizeEntry(item,ids));let activeCharacterId=String(source.activeCharacterId||'');if(!characters.some(item=>item.id===activeCharacterId&&!item.archivedAt))activeCharacterId=characters.find(item=>!item.archivedAt)?.id||'';return{schemaVersion:2,activeCharacterId,mode:MODES.has(source.mode)?source.mode:'build',lastSheetSection:String(source.lastSheetSection||'identity'),characters}}
  const activeEntry=()=>library?.characters?.find(item=>item.id===library.activeCharacterId)||null;
  const entryById=id=>library?.characters?.find(item=>item.id===String(id))||null;
  function renderPipeline(name){const key=String(name);if(!renderPipelines.has(key)){const record={name:key,base:null,before:new Map(),after:new Map()};record.dispatcher=function(){const context={name:key,args:arguments,target:this,result:undefined};for(const [id,hook] of record.before)try{hook(context)}catch(error){console.error(`[DeckCharacter] before-render hook failed: ${id}`,error)}let thrown;try{if(typeof record.base==='function')context.result=record.base.apply(this,arguments)}catch(error){thrown=error}finally{for(const [id,hook] of record.after)try{hook(context)}catch(error){console.error(`[DeckCharacter] after-render hook failed: ${id}`,error)}}if(thrown)throw thrown;return context.result};Object.defineProperty(record.dispatcher,'deckCharacterPipeline',{value:key});renderPipelines.set(key,record)}return renderPipelines.get(key)}
  function adoptRenderer(name,base){const record=renderPipeline(name);if(typeof base==='function'&&base!==record.dispatcher&&!base.deckCharacterPipeline&&!record.base)record.base=base;return record.dispatcher}
  function replaceRenderer(name,base){if(typeof base!=='function')throw new TypeError(`Character renderer ${name} must be a function`);const record=renderPipeline(name);record.base=base;return record.dispatcher}
  function renderHook(phase,name,id,handler){if(typeof handler!=='function')throw new TypeError('Character renderer hook must be a function');const hooks=renderPipeline(name)[phase];hooks.set(String(id),handler);return()=>hooks.delete(String(id))}
  const renderers=Object.freeze({adopt:adoptRenderer,replace:replaceRenderer,get:name=>renderPipeline(name).dispatcher,base:name=>renderPipeline(name).base,before:(name,id,handler)=>renderHook('before',name,id,handler),after:(name,id,handler)=>renderHook('after',name,id,handler),describe:()=>[...renderPipelines.values()].map(record=>({name:record.name,hasBase:Boolean(record.base),before:[...record.before.keys()],after:[...record.after.keys()]}))});
  function bindActive(){const entry=activeEntry();if(entry)adapter?.setActiveRef?.(entry.character);return entry}
  function persistAll(source='character'){
    if(!library)return false;const entry=activeEntry();if(!entry)return false;
    try{persistence.assertWritable?.()}catch(_){setSaveStatus('failed',source,{reason:'tab-access'});notify('save-error',{source,id:entry.id,reason:'tab-access'});return false;}
    const id=entry.id,revision=saveRevision,sequence=++saveSequence,current=()=>sequence===saveSequence&&activeEntry()?.id===id;
    // Freeze the write's inputs before notifications can cause a newer edit.
    let nextLibrary,nextActive,priorLibrary,priorActive;
    try{
      nextLibrary=clone(library);
      // Store the migration flag with the recovered data. The live record is
      // marked only after both existing character writes have succeeded.
      for(const item of nextLibrary.characters)item.character.featuresCardsMigratedV417=true;
      nextActive=nextLibrary.characters.find(item=>item.id===id).character;
      priorLibrary=persistence?.readJson?.(KEYS.library,null);
      priorActive=persistence?.readJson?.(KEYS.active,null);
    }catch(_){setSaveStatus('failed',source,{reason:'storage'});notify('save-error',{source,id});return false}
    setSaveStatus('saving',source);
    if(!current())return false;
    const libraryOk=tryWrite(()=>persistence?.writeJson?.(KEYS.library,nextLibrary,{source:`${source}.library`,validate:value=>Boolean(value&&value.schemaVersion===2&&Array.isArray(value.characters))}));
    if(!current())return false;
    const activeOk=tryWrite(()=>persistence?.writeJson?.(KEYS.active,nextActive,{source:`${source}.active`,validate:value=>Boolean(value&&typeof value==='object')}));
    if(!current())return false;
    if(!libraryOk||!activeOk){
      const libraryRestored=tryWrite(()=>priorLibrary===null?persistence?.remove?.(KEYS.library,{source:`${source}.rollback`}):persistence?.writeJson?.(KEYS.library,priorLibrary,{source:`${source}.rollback`}));
      if(!current())return false;
      const activeRestored=tryWrite(()=>priorActive===null?persistence?.remove?.(KEYS.active,{source:`${source}.rollback`}):persistence?.writeJson?.(KEYS.active,priorActive,{source:`${source}.rollback`}));
      if(current()){setSaveStatus('failed',source,{reason:'storage',libraryRestored,activeRestored});notify('save-error',{source,id,libraryOk,activeOk,libraryRestored,activeRestored})}return false;
    }
    for(const item of library.characters)item.character.featuresCardsMigratedV417=true;
    if(revision===saveRevision){setSaveStatus('saved',source);notify('saved',{source,id,revision})}
    else setSaveStatus('unsaved',source);
    return true;
  }
  function initialize(){
    if(initialized)return true;if(!adapter)throw new Error('DeckCharacter requires a legacy Character adapter before initialization');
    library=normalizeLibrary(persistence.readJson(KEYS.library,{}));const legacyRaw=persistence.readJson(KEYS.active,null),migratingLegacy=!library.characters.length;let entry=activeEntry();
    if(!library.characters.length){entry=normalizeEntry({character:legacyRaw||defaultCharacter()},new Set());library.characters.push(entry);library.activeCharacterId=entry.id;library.mode=legacyRaw?'sheet':'build'}
    else if(!entry){entry=library.characters.find(item=>!item.archivedAt)||normalizeEntry({character:defaultCharacter()},new Set(library.characters.map(item=>item.id)));if(!library.characters.includes(entry))library.characters.push(entry);library.activeCharacterId=entry.id}
    bindActive();initialized=true;const saved=persistAll(migratingLegacy?'character.migration-v360':'character.initialize-v360');notify('initialized',{id:entry.id,count:library.characters.length,saved});return saved;
  }
  function configure(next){if(adapter&&adapter!==next)return api;adapter=next;return api}
  function snapshotLibrary(){return clone(library||normalizeLibrary({}))}
  function flushCurrent({collect=true,source='character.flush'}={}){
    if(!initialized)initialize();
    if(collect)try{adapter.collect?.()}catch(_){setSaveStatus('failed',source,{reason:'collect'});notify('save-error',{source,id:activeEntry()?.id,reason:'collect'});return false}
    const entry=activeEntry();if(!entry)return false;
    entry.character=normalizeCharacter(adapter.getActiveRef?.()||entry.character);entry.updatedAt=now();bindActive();return persistAll(source);
  }
  function remember(id,command,before,details={}){
    const rows=histories.get(id)||[];
    rows.push({command,before,at:now(),...details});
    if(rows.length>30)rows.shift();
    histories.set(id,rows);
  }
  function transact(command,change,{recordHistory=true,source=command,retainOnFailure=false,recoverLegacy=false}={}){
    if(!initialized)initialize();const entry=activeEntry();if(!entry)return false;
    const before=clone(entry.character),working=clone(entry.character),result=change(working,entry);
    if(result===false)return false;
    entry.character=normalizeCharacter(working,recoverLegacy);const candidate=entry.character;entry.updatedAt=now();bindActive();markUnsaved(source);
    const sequence=saveSequence+1;
    if(!persistAll(source)){
      // A newer commit owns the record/status if a subscriber reentered saving.
      if(sequence===saveSequence&&entry.character===candidate&&!retainOnFailure){entry.character=before;bindActive();setSaveStatus('failed',source,{reason:'action',retryable:false})}
      return false;
    }
    if(recordHistory)remember(entry.id,command,before,command==='cast-spell'?{cast:result.cast,castAfter:castResources(entry.character,result.cast)}:{});
    notify('changed',{command,id:entry.id});return result===undefined?true:result;
  }
  function replaceActive(value,{source='character.edit',recordHistory=false,retainOnFailure=false}={}){return transact(source,working=>{for(const key of Object.keys(working))delete working[key];Object.assign(working,clone(value||{}))},{source,recordHistory,retainOnFailure,recoverLegacy:value!==activeEntry()?.character})}
  function select(id,{mode='sheet'}={}){if(!initialized)initialize();const entry=entryById(id);if(!entry||entry.archivedAt)return false;if(!flushCurrent({source:'character.switch.flush'}))return false;const previous={id:library.activeCharacterId,mode:library.mode,lastPlayedAt:entry.lastPlayedAt};library.activeCharacterId=entry.id;library.mode=MODES.has(mode)?mode:'sheet';entry.lastPlayedAt=now();bindActive();const ok=persistAll('character.switch');if(!ok){library.activeCharacterId=previous.id;library.mode=previous.mode;entry.lastPlayedAt=previous.lastPlayedAt;bindActive();setSaveStatus('failed','character.switch',{reason:'switch',retryable:false});notify('switch-rollback',{from:previous.id,to:entry.id});return false}notify('selected',{id:entry.id});try{adapter.render?.()}catch(_){}return true}
  function setWorkspace(patch={}){if(!initialized)initialize();if(MODES.has(patch.mode))library.mode=patch.mode;if(patch.lastSheetSection)library.lastSheetSection=String(patch.lastSheetSection);return persistAll('character.workspace')}
  function create({character,activate=true,mode='build'}={}){if(!initialized)initialize();if(!flushCurrent({source:'character.create.flush'}))return null;const before=clone(library),entry=normalizeEntry({character:character||defaultCharacter()},new Set(library.characters.map(item=>item.id)));library.characters.push(entry);if(activate){library.activeCharacterId=entry.id;library.mode=MODES.has(mode)?mode:'build';bindActive()}if(!persistAll('character.create')){library=before;bindActive();setSaveStatus('failed','character.create',{reason:'action',retryable:false});return null}notify('created',{id:entry.id});return entry.id}
  function duplicate(id){const source=entryById(id);if(!source)return null;const copy=clone(source.character);copy.name=`Copy of ${String(copy.name||'Unnamed Character')}`;return create({character:copy,activate:true,mode:'build'})}
  function archive(id){const entry=entryById(id);if(!entry||entry.archivedAt)return false;if(!flushCurrent({source:'character.archive.flush'}))return false;const before=clone(library);entry.archivedAt=now();entry.updatedAt=entry.archivedAt;if(library.activeCharacterId===entry.id){let next=library.characters.find(item=>!item.archivedAt&&item.id!==id);if(!next){next=normalizeEntry({character:defaultCharacter()},new Set(library.characters.map(item=>item.id)));library.characters.push(next)}library.activeCharacterId=next.id;library.mode='sheet';bindActive()}const ok=persistAll('character.archive');if(!ok){library=before;bindActive();setSaveStatus('failed','character.library-action',{reason:'action',retryable:false});return false}notify('archived',{id:String(id)});return true}
  function restore(id){const entry=entryById(id);if(!entry)return false;const prior=entry.archivedAt;entry.archivedAt=null;entry.updatedAt=now();const ok=persistAll('character.restore');if(!ok){entry.archivedAt=prior;setSaveStatus('failed','character.restore',{reason:'action',retryable:false});return false}notify('restored',{id:String(id)});return true}
  function remove(id){const entry=entryById(id);if(!entry)return false;if(!flushCurrent({source:'character.delete.flush'}))return false;const before=clone(library),active=entry.id===library.activeCharacterId;library.characters=library.characters.filter(item=>item.id!==entry.id);if(active){let next=library.characters.find(item=>!item.archivedAt);if(!next){next=normalizeEntry({character:defaultCharacter()},new Set());library.characters.push(next)}library.activeCharacterId=next.id;library.mode='sheet';bindActive()}const ok=persistAll('character.delete');if(!ok){library=before;bindActive();setSaveStatus('failed','character.library-action',{reason:'action',retryable:false});return false}histories.delete(entry.id);notify('deleted',{id:String(id)});return true}
  function updateRecord(id,change,source='character.record',expected=null){const entry=entryById(id);if(!entry)return false;if(expected&&Object.entries(expected).some(([field,value])=>entry.character[field]!==value))return false;const before=clone(entry.character),working=clone(entry.character);change(working);entry.character=normalizeCharacter(working);entry.updatedAt=now();if(entry.id===library.activeCharacterId)bindActive();if(!persistAll(source)){entry.character=before;if(entry.id===library.activeCharacterId)bindActive();setSaveStatus('failed',source,{reason:'action',retryable:false});return false}return true}
  function previewImport(raw){const source=raw?.character||raw?.entry?.character||raw,requestedId=String(raw?.entry?.id||raw?.id||'');const errors=[];if(!source||typeof source!=='object'||Array.isArray(source))errors.push('Character data must be an object.');const conflict=requestedId&&entryById(requestedId)?{id:requestedId,name:String(entryById(requestedId).character?.name||'Unnamed Character')}:null;return Object.freeze({valid:errors.length===0,errors:Object.freeze(errors),conflict,character:errors.length?null:normalizeCharacter(source)})}
  function importCharacter(raw,{activate=true}={}){const preview=previewImport(raw);if(!preview.valid)return{ok:false,preview};const id=create({character:preview.character,activate,mode:'build'});return{ok:Boolean(id),id,preview}}
  function levelRequest({level,index=null}={},record=activeEntry()?.character){
    level=Number(level);
    if(!record||!Number.isInteger(level)||level<1||level>20||index!==null&&(!Number.isInteger(index)||index<0||!record.multiclasses?.[index]))return null;
    return {level,index};
  }
  function prepareLevel(record,request){
    if(request.index===null)record.level=request.level;else record.multiclasses[request.index].level=request.level;
    adapter?.prepareLevelChange?.(record);
    return record;
  }
  function previewLevelChange(request={}){
    if(!initialized)return null;
    const entry=activeEntry(),clean=levelRequest(request,entry?.character);if(!entry||!clean)return null;
    const current=clean.index===null?entry.character.level:entry.character.multiclasses[clean.index].level;
    if(Number(current)===clean.level)return null;
    const before=clone(entry.character),after=normalizeCharacter(prepareLevel(clone(before),clean));
    return Object.freeze({...clean,characterId:entry.id,expected:JSON.stringify(entry.character),before,after});
  }
  function levelChange(request={}){
    const entry=activeEntry(),clean=levelRequest(request,entry?.character);
    if(!clean||entry?.id!==request.characterId||typeof request.expected!=='string'||JSON.stringify(entry.character)!==request.expected)return false;
    return transact('level-change',record=>{prepareLevel(record,clean)});
  }
  function resourceDefinitions(record=activeEntry()?.character){if(!record)return[];const rows=(record.limitedUsesV114||[]).map(item=>({id:item.id,label:item.name,current:Number(item.current)||0,max:Number(item.max)||0,recovery:recoveryFor(item),rulesVersion:item.rulesVersion||record.rulesVersion,homebrew:Boolean(item.homebrew)}));Object.entries(record.spellSlotUses||{}).forEach(([level,slots])=>rows.push({id:`spell-slot:${level}`,label:`Level ${level} spell slots`,current:(slots||[]).filter(Boolean).length,max:(slots||[]).length,recovery:'Long Rest',rulesVersion:record.rulesVersion,homebrew:false}));for(const resource of app?.service?.('characterProgression')?.resources(record)||[]){const slots=record.classResourcesV88?.[resource.key]||[];rows.push({id:'class-resource:'+resource.key,label:resource.label,current:slots.filter(Boolean).length,max:resource.max,recovery:resource.recovery,shortRecovery:resource.shortRecovery,rulesVersion:record.rulesVersion,homebrew:false})}return rows}
  function damage({amount,absorbTemp=false}={}){amount=Math.max(0,Number(amount)||0);return transact('damage',record=>{let remaining=amount;if(absorbTemp){const absorbed=Math.min(record.tempHp,remaining);record.tempHp-=absorbed;remaining-=absorbed}record.currentHp=Math.max(0,record.currentHp-remaining)})}
  function heal({amount}={}){amount=Math.max(0,Number(amount)||0);return transact('heal',record=>{record.currentHp=Math.min(record.maxHp||Infinity,record.currentHp+amount)})}
  function temporaryHp({value,mode='higher'}={}){value=Math.max(0,Number(value)||0);return transact('temporary-hp',record=>{record.tempHp=mode==='set'?value:mode==='add'?record.tempHp+value:Math.max(record.tempHp,value)})}
  function deathSaves({successes,failures}={}){return transact('death-saves',record=>{if(successes!==undefined)record.deathSaveSuccesses=clamp(successes,0,3,0);if(failures!==undefined)record.deathSaveFailures=clamp(failures,0,3,0)})}
  function setSpellSlots(record,level,slots){
    record.spellSlotUses[level]=slots;
    record.spellSlots=record.spellSlots||{};
    record.spellSlots[level]=slots.length?`${slots.filter(Boolean).length} / ${slots.length}`:'';
  }
  function spellSlot({level,index,available}={}){
    return transact('spell-slot',record=>{
      const key=String(level),slots=spellPools(record).find(pool=>pool.kind==='normal'&&pool.level===Number(level))?.slots;
      if(!slots||!Number.isInteger(index)||index<0||index>=slots.length)return false;
      slots[index]=Boolean(available);
      setSpellSlots(record,key,slots);
    });
  }
  function normalizePactSlots(record){
    const legacy=record.pactSlotUsesV288, magic=app.service('characterProgression').pactMagic(record);
    if(!magic)return;
    record.classResourcesV88=record.classResourcesV88||{};
    const slots=record.classResourcesV88.pactSlots??record.classFeatureResourcesV96?.pactSlots??[];
    record.classResourcesV88.pactSlots=Array.from({length:magic.count},(_,index)=>slots[index]!==false&&legacy?.[index]!==false);
    delete record.pactSlotUsesV288;
    delete record.pactSlotLevelV288;
  }
  function spellPools(record=activeEntry()?.character){
    if(!record)return [];
    const {slots}=getCharacterCasterDataV573(record);
    const pools=slots.flatMap((count,index)=>{
      const level=index+1;
      return count?[{kind:'normal',level,slots:Array.from({length:count},(_,i)=>record.spellSlotUses?.[level]?.[i]!==false)}]:[];
    });
    const pact=app.service('characterProgression').pactMagic(record);
    if(pact)pools.push({kind:'pact',level:pact.level,slots:Array.from({length:pact.count},(_,index)=>record.classResourcesV88?.pactSlots?.[index]!==false)});
    return pools;
  }
  function preparedSpells(){
    const record=activeEntry()?.character;
    if(!record)return [];
    const progression=app.service('characterProgression'),catalogue=window.DeckLibrary?.service('dnd-spells');
    return progression.listed(record).filter(row=>
      row.alwaysPrepared||row.level===0&&(row.manual||row.known)||
      (row.manual||!row.displayKey.endsWith('|grant'))&&record.preparedSpellChecks?.[progression.legacyKey(row.name,row.level)]
    ).map(row=>{
      const entry={key:row.displayKey,name:row.name,level:row.level,edition:row.spellEdition||record.rulesVersion,
        id:row.variantId||row.spellId||'',kind:row.kind==='spell'?'spell':undefined,alwaysPrepared:Boolean(row.alwaysPrepared)};
      const reference=catalogue?.resolveReference(entry),spell=reference?.value;
      return {...entry,concentration:spell?.concentration,duration:spell?.duration||'',spellId:reference?.catalogueId||''};
    }).sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name));
  }
  function castSpell({characterId,key,kind,level,expectedConcentration,concentration:manualConcentration}={}){
    const entry=activeEntry();
    if(!entry||entry.id!==characterId)return false;
    const spell=preparedSpells().find(item=>item.key===key);
    if(!spell||spell.concentration===undefined&&typeof manualConcentration!=='boolean')return false;
    const concentrating=spell.concentration??manualConcentration;
    const current=entry.character.sessionTurnStateV246?.concentration;
    if(concentrating&&String(current?.name||'')!==expectedConcentration)return false;
    return transact('cast-spell',record=>{
      const cast={kind,level:spell.level===0?0:level,index:-1,concentration:concentrating,characterClass:record.className,rulesVersion:record.rulesVersion};
      if(spell.level>0){
        const pool=spellPools(record).find(item=>item.kind===kind&&item.level===level&&item.level>=spell.level);
        const index=pool?.slots.indexOf(true)??-1;
        if(index<0)return false;
        cast.index=index;
        pool.slots[index]=false;
        if(kind==='pact')record.classResourcesV88.pactSlots=pool.slots;
        else setSpellSlots(record,level,pool.slots);
      }
      if(concentrating){
        const match=spell.duration.match(/(\d+)\s*(round|minute|hour)/i);
        const scale={round:1,minute:10,hour:600};
        const rounds=match?Number(match[1])*scale[match[2].toLowerCase()]:null;
        record.sessionTurnStateV246.concentration=concentrationState(spell.name,spell.spellId,spell.duration,rounds);
        record.sessionTurnStateV246.lastConcentrationSave='';
      }
      return {name:spell.name,level:cast.level,concentrating,cast};
    });
  }
  function resource({id,current,delta=0}={}){return transact('resource',record=>{const item=(record.limitedUsesV114||[]).find(row=>row.id===String(id));if(!item)return;item.current=clamp(current===undefined?item.current+Number(delta||0):current,0,item.max||99999,0)})}
  function condition({action='add',id,duration='',effect=null}={}){return transact('condition',record=>{if(action==='remove')record.activeConditions=(record.activeConditions||[]).filter(item=>item.id!==String(id));else if(id&&!record.activeConditions.some(item=>item.id===String(id)))record.activeConditions.push({id:String(id),duration:String(duration||''),effect:effect&&typeof effect==='object'?clone(effect):null})})}
  function concentrationState(name='',spellId='',durationLabel='',roundsRemaining=null){
    const rounds=optionalRounds(roundsRemaining),label=String(durationLabel);
    return {name:String(name),spellId:String(spellId),durationLabel:label,roundsRemaining:rounds,duration:{kind:rounds===null?'manual':'rounds',remaining:rounds,label}};
  }
  function concentration({action='start',name='',spellId='',durationLabel='',roundsRemaining=null}={}){return transact('concentration',record=>{const turn=record.sessionTurnStateV246||(record.sessionTurnStateV246={}),current=turn.concentration||(turn.concentration={});if(action==='end'){Object.assign(current,concentrationState());return}const currentRounds=optionalRounds(current.roundsRemaining);if(action==='advance'&&currentRounds!==null){current.roundsRemaining=Math.max(0,currentRounds-1);current.duration={kind:'rounds',remaining:current.roundsRemaining,label:current.durationLabel||''};if(current.roundsRemaining===0)Object.assign(current,{name:'',spellId:'',durationLabel:'',roundsRemaining:null});return}Object.assign(current,concentrationState(name,spellId,durationLabel,roundsRemaining))})}
  function equipment({text,references}={}){return transact('equipment',record=>{if(text!==undefined)record.equipment=String(text);if(Array.isArray(references))record.equipmentReferences=[...new Set(references.map(String).filter(Boolean))]})}
  function restPreview(type,{hitDiceRecovery=[],exhaustionMode='one'}={}){const record=activeEntry()?.character;if(!record)return null;const trigger=type==='short'?'Short Rest':'Long Rest',resources=resourceDefinitions(record).filter(item=>item.recovery===trigger||(type==='long'&&item.recovery==='Short Rest'));return Object.freeze({type,rulesVersion:record.rulesVersion,resources:Object.freeze(resources),hp:type==='long'?{from:record.currentHp,to:record.maxHp}:null,tempHp:type==='long'?{from:record.tempHp,to:0}:null,deathSaves:type==='long'?{successes:record.deathSaveSuccesses,failures:record.deathSaveFailures,to:0}:null,hitDiceRecovery:Object.freeze(clone(hitDiceRecovery)),exhaustionMode})}
  function rest({type='short',hitDiceSpend=[],hitDiceRecovery=[],hitDicePoolTotal=0,hitDiceRollLog='',exhaustionMode='one'}={}){const preview=restPreview(type,{hitDiceRecovery,exhaustionMode});return transact(`${type}-rest`,record=>{const resets=item=>{const recovery=recoveryFor(item);return recovery===(type==='short'?'Short Rest':'Long Rest')||(type==='long'&&recovery==='Short Rest')};for(const item of record.limitedUsesV114||[])if(resets(item))item.current=0;if(Array.isArray(record.classResourcesV88?.pactSlots))record.classResourcesV88.pactSlots.fill(true);if(type==='short')for(const resource of app?.service?.('characterProgression')?.resources(record)||[]){const slots=record.classResourcesV88?.[resource.key]||[];let remaining=resource.shortRecovery;for(let i=0;i<slots.length&&remaining>0;i++)if(slots[i]===false){slots[i]=true;remaining--}}if(type==='short'){for(const item of hitDiceSpend){const die=String(item.die),count=Math.max(0,Number(item.count)||0);record.hitDiceSpentV246=record.hitDiceSpentV246||{};record.hitDiceSpentV246[die]=(Number(record.hitDiceSpentV246[die])||0)+count;record.currentHp=Math.min(record.maxHp||Infinity,record.currentHp+Math.max(0,Number(item.healing)||0))}if(hitDiceRollLog)record.hitDiceRollLog=String(hitDiceRollLog)}else{record.currentHp=record.maxHp;record.tempHp=0;record.deathSaveSuccesses=0;record.deathSaveFailures=0;for(const rows of Object.values(record.classResourcesV88||{}))if(Array.isArray(rows))rows.fill(true);for(const slots of Object.values(record.spellSlotUses||{}))if(Array.isArray(slots))slots.fill(true);record.spellSlots=record.spellSlots&&typeof record.spellSlots==='object'?record.spellSlots:{};for(const [level,slots] of Object.entries(record.spellSlotUses||{}))if(Array.isArray(slots))record.spellSlots[level]=`${slots.length}/${slots.length}`;record.hitDiceSpentV246=record.hitDiceSpentV246||{};let allowance=record.rulesVersion==='2014'?Math.max(1,Math.floor(Math.max(0,Number(hitDicePoolTotal)||0)/2)):Infinity;for(const item of hitDiceRecovery){const die=String(item.die),spent=Math.max(0,Number(record.hitDiceSpentV246[die])||0),requested=Math.max(0,Number(item.count)||0),count=Math.min(spent,requested,allowance);record.hitDiceSpentV246[die]=spent-count;allowance-=count}record.exhaustionLevel=exhaustionMode==='clear'?0:exhaustionMode==='one'?Math.max(0,(Number(record.exhaustionLevel)||0)-1):Number(record.exhaustionLevel)||0;record.restPreferencesV246={...(record.restPreferencesV246||{}),exhaustionMode:['one','none','clear'].includes(exhaustionMode)?exhaustionMode:'one'};const turn=record.sessionTurnStateV246||{};turn.reactionAvailable=true;(turn.trackers||[]).forEach(item=>item.used=false);turn.concentration={name:'',spellId:'',durationLabel:'',roundsRemaining:null,duration:{kind:'manual',remaining:null,label:''}};turn.lastConcentrationSave='';record.sessionTurnStateV246=turn}}, {source:`character.${type}-rest`})&&preview}
  function latestAction(){
    const entry=activeEntry(),last=histories.get(entry?.id)?.at(-1);
    if(last?.cast&&(last.cast.characterClass!==entry.character.className||last.cast.rulesVersion!==entry.character.rulesVersion||last.castAfter!==castResources(entry.character,last.cast)))return '';
    return last?.command||'';
  }
  function castResources(record,before){
    const slots=before.kind==='pact'?record.classResourcesV88?.pactSlots:record.spellSlotUses?.[before.level];
    const turn=record.sessionTurnStateV246;
    const current=turn?.concentration;
    return JSON.stringify([before.level?slots?.[before.index]:null,before.concentration
      ?[current?.name,current?.spellId,current?.durationLabel,optionalRounds(current?.roundsRemaining),turn?.lastConcentrationSave??'']:null]);
  }
  function undo(expected){
    if(!initialized)initialize();
    const entry=activeEntry(),rows=histories.get(entry?.id)||[],last=rows.at(-1);
    if(!entry||!last)return false;
    const action=latestAction();
    if((expected&&action!==expected)||(last.cast&&action!=='cast-spell'))return false;
    const current=entry.character,working=last.cast?clone(current):last.before;
    if(last.cast){
      const {kind,level,index,concentration}=last.cast;
      if(kind==='pact'){
        const slots=working.classResourcesV88?.pactSlots;
        if(!slots||index>=slots.length)return false;
        slots[index]=true;
      }
      else if(level){
        const slots=spellPools(working).find(pool=>pool.kind==='normal'&&pool.level===level)?.slots;
        if(!slots||index>=slots.length)return false;
        slots[index]=true;
        setSpellSlots(working,level,slots);
      }
      if(concentration){
        working.sessionTurnStateV246.concentration=last.before.sessionTurnStateV246.concentration;
        working.sessionTurnStateV246.lastConcentrationSave=last.before.sessionTurnStateV246.lastConcentrationSave||'';
      }
    }
    entry.character=normalizeCharacter(working);entry.updatedAt=now();bindActive();
    if(!persistAll('character.undo')){
      entry.character=current;bindActive();
      setSaveStatus('failed','character.undo',{reason:'action',retryable:false});return false;
    }
    rows.pop();
    notify('changed',{command:'undo',undid:last.command,id:entry.id});return true;
  }
  function progressionChoice({id,values}={}){const rules=app.service("characterProgression"),choice=rules?.dataset().choices.find(c=>c.id===String(id));if(!choice)return false;const view=rules.derive(activeEntry()?.character||{},{includeOptions:true}),current=view.choices.find(c=>c.id===choice.id);if(!current?.active)return false;const clean=[...new Set((Array.isArray(values)?values:[values]).filter(Boolean).map(String))];if((current.options.length||choice.skill)&&clean.some(v=>!current.options.some(o=>o.value===v))||(choice.spell||current.options.length)&&clean.length>choice.count)return false;return transact("progression-choice",record=>{record.progressionChoices=record.progressionChoices||{};record.progressionChoices[id]=clean})}
  function classResource({key,index,available}={}){
    const record=activeEntry()?.character,slots=record?.classResourcesV88?.[key];
    const keys=new Set(['rage','secondWind','indomitable','superiorityDice','channelDivinityCleric','channelDivinityPaladin','wildShape','sorceryPoints','pactSlots']);
    if(!keys.has(key)||!Array.isArray(slots)||!Number.isInteger(index)||index<0||index>=slots.length)return false;
    if(key==='pactSlots'&&index>=(app.service('characterProgression').pactMagic(record)?.count||0))return false;
    if(key!=='pactSlots'&&record.rulesVersion!=='2014'&&!app.service('characterProgression')?.resources(record).some(resource=>resource.key===key&&index<resource.max))return false;
    return transact('class-resource',working=>{working.classResourcesV88[key][index]=Boolean(available)});
  }
  function pactSlot({classKey,index,available}={}){return classKey==='warlock'&&classResource({key:'pactSlots',index,available})}
  function spellSource({key,classKey=''}={}){
    const record=activeEntry()?.character;
    if(!record)return false;
    const source=app.service('characterProgression').castingStatus(record).spells.find(item=>item.key===key&&item.row.manual);
    if(!source||classKey&&!source.candidates.some(entry=>entry.key===classKey))return false;
    return transact('spell-source',working=>{
      working.manualSpellClassByKey??={};
      if(classKey)working.manualSpellClassByKey[key]=classKey;
      else delete working.manualSpellClassByKey[key];
    });
  }
  function addCatalogueSpell(id,value,type){
    const entry=entryById(id),level=String(value?.level),name=String(value?.name||'').trim();
    if(!entry||entry.archivedAt||!name||!/^[0-9]$/.test(level)||!['official','compendium'].includes(type))return false;
    const catalogue=window.DeckLibrary.service('dnd-spells'),rules=app.service('characterProgression');
    const recommendations=app.service('recommendations'),context=recommendations.profile(entry.character,rules);
    const official=type==='official'?catalogue.findVariant(value.id):catalogue.counterpart(value);
    const spell=official?catalogue.itemForVariant(official.id):null;
    const reference=type==='official'?{variantId:value.id,spellEdition:value.edition}:{kind:'spell',variantId:value.id};
    const assigned=spell?.versions[context.edition];
    const lists=type==='compendium'&&value.classLists?.length?value.classLists:assigned?.classes;
    const allowedLevel=type==='official'?assigned?.level===Number(level):Boolean(lists?.length);
    const eligibleSpell=allowedLevel&&{id:spell?.id||value.id,versions:{[context.edition]:{...assigned,level:Number(level),classes:lists||[]}}};
    const eligible=Boolean((eligibleSpell&&recommendations.spellSources(eligibleSpell,context).length)||
      spell&&context.view.grants.some(grant=>grant.spellId===spell.id&&Number(grant.level)===Number(level)));
    const key=rules.legacyKey(name,level),old=rules.spellCardReference(entry.character,name,level);
    const lines=String(entry.character.selectedSpellsByLevel?.[level]||'').split(/\n+/).map(line=>line.trim()).filter(Boolean);
    const duplicate=lines.some(line=>rules.legacyKey(line,level)===key);
    const already=duplicate&&old.variantId===reference.variantId&&old.kind===reference.kind&&old.spellEdition===reference.spellEdition;
    if(!already){
      const saved=updateRecord(id,record=>{
        if(!duplicate)lines.push(name);
        record.selectedSpellsByLevel={...(record.selectedSpellsByLevel||{}),[level]:lines.join('\n')};
        record.spellCardReferences={...(record.spellCardReferences||{}),[key]:reference};
      },'character.catalogue-spell');
      if(!saved)return false;
      notify('changed',{command:'add-catalogue-spell',id});
    }
    return {name:entry.character.name||'Unnamed Character',eligible,already};
  }
  const commands=Object.freeze({addCatalogueSpell,levelChange,progressionChoice,classResource,pactSlot,spellSource,replaceActive,damage,heal,temporaryHp,deathSaves,spellSlot,castSpell,resource,condition,concentration,equipment,rest,undo});
  const api=Object.freeze({version:VERSION,keys:KEYS,renderers,progression:app.service("characterProgression"),currencyDenominations:CURRENCY_DENOMINATIONS,configure,initialize,isInitialized:()=>initialized,getLibrary:snapshotLibrary,getLastSheetSection:()=>library?.lastSheetSection||'identity',getActive:()=>clone(activeEntry()?.character||null),getActiveId:()=>library?.activeCharacterId||'',getRecord:id=>clone(entryById(id)||null),getSaveStatus,markUnsaved,flushCurrent,select,setWorkspace,create,duplicate,archive,restore,delete:remove,updateRecord,previewLevelChange,previewImport,importCharacter,resources:()=>clone(resourceDefinitions()),preparedSpells,spellPools,latestAction,previewRest:restPreview,commands,subscribe:handler=>{listeners.add(handler);return()=>listeners.delete(handler)},getVersion:()=>VERSION});
  for(const [name,handler] of Object.entries(commands))try{app?.state?.registerCommand?.(`character.${name}`,handler)}catch(_){}
  window.DeckCharacter=api;window.DeckCharacterV356=api;app?.provide?.('character',api);
})();
(()=>{
  'use strict';
  const VERSION=window.DeckRelease.version,SCHEMA=3,DB_NAME='deck-of-many-brews-initiative',STORE='encounters';
  const RECOVERY_KEY='deckOfManyBrews.initiativeRecovery.v1',TEMPLATE_KEY='deckOfManyBrews.encounterTemplates.v1',VIEW_KEY='deck-v327-session-view';
  const persistence=window.DeckApp?.persistence||window.DeckPersistence;
  const clone=value=>{try{return structuredClone(value)}catch(_){return JSON.parse(JSON.stringify(value))}};
  const uid=prefix=>{try{return `${prefix}-${crypto.randomUUID()}`}catch(_){return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`}};
  const now=()=>new Date().toISOString(),finite=value=>value!==''&&value!==null&&value!==undefined&&Number.isFinite(Number(value));
  const cleanText=(value,fallback='',limit=160)=>String(value??fallback).trim().slice(0,limit)||fallback;
  let encounters=[],activeId='',templates=[],initialized=false,loading=null,storageOverride=null;
  let recoveryStatus={revision:0,degraded:false};

  function duration(raw={}){
    if(typeof raw==='number')raw={remaining:raw};
    const remaining=finite(raw?.remaining)?Math.max(0,Number(raw.remaining)):null;
    const event=['start-turn','end-turn','round'].includes(raw?.event)?raw.event:'manual';
    return {mode:event==='manual'||remaining===null?'manual':'timed',remaining,event};
  }
  function effect(raw,index=0,prefix='effect'){
    const source=raw&&typeof raw==='object'?raw:{name:String(raw||'')};
    return {id:String(source.id||uid(prefix)),name:cleanText(source.name,`${prefix} ${index+1}`,80),duration:duration(source.duration||source),notes:cleanText(source.notes,'',240),createdAt:String(source.createdAt||now())};
  }
  function combatant(raw,index=0,used=new Set()){
    const source=raw&&typeof raw==='object'?raw:{},max=Math.max(0,Number(source.maxHp)||0);let id=String(source.id||uid('combatant'));
    if(used.has(id))id=uid('combatant');used.add(id);
    const sourceCharacterId=String(source.sourceCharacterId||source.link?.characterId||'');
    return {id,sourceCharacterId,linkStatus:sourceCharacterId?(source.linkStatus==='missing'?'missing':'linked'):'snapshot',name:cleanText(source.name,`Combatant ${index+1}`,80),initiative:finite(source.initiative)?Number(source.initiative):null,initiativeBonus:Number(source.initiativeBonus)||0,currentHp:Math.max(0,finite(source.currentHp)?Number(source.currentHp):max),maxHp:max,tempHp:Math.max(0,Number(source.tempHp)||0),armorClass:Math.max(0,Number(source.armorClass)||0),conditions:(Array.isArray(source.conditions)?source.conditions:[]).map((row,i)=>effect(row,i,'condition')).slice(0,40),concentration:source.concentration&&source.concentration.name?effect(source.concentration,0,'concentration'):null,notes:cleanText(source.notes,'',500),metadata:source.metadata&&typeof source.metadata==='object'?clone(source.metadata):{}};
  }
  function encounter(raw={}){
    const source=raw&&typeof raw==='object'?raw:{},used=new Set(),rows=(Array.isArray(source.combatants)?source.combatants:[]).slice(0,500).map((row,i)=>combatant(row,i,used));
    const legacyIndex=Math.min(Math.max(0,Number(source.turnIndex)||0),Math.max(0,rows.length-1));
    const requested=String(source.activeCombatantId||rows[legacyIndex]?.id||'');
    const activeCombatantId=rows.some(row=>row.id===requested)?requested:(rows[0]?.id||'');
    return {schemaVersion:SCHEMA,id:String(source.id||uid('encounter')),name:cleanText(source.name,'Initiative Tracker',80),status:'active',createdAt:String(source.createdAt||now()),updatedAt:String(source.updatedAt||now()),round:Math.max(1,Number(source.round)||1),activeCombatantId,turnIndex:Math.max(0,rows.findIndex(row=>row.id===activeCombatantId)),combatants:rows,notes:cleanText(source.notes,'',1000),metadata:source.metadata&&typeof source.metadata==='object'?clone(source.metadata):{},history:Array.isArray(source.history)?source.history.slice(-25).map(row=>clone(row)):[],log:Array.isArray(source.log)?source.log.slice(-120).map(row=>clone(row)):[]};
  }
  function template(raw={},options={}){const base=encounter(raw);return {schemaVersion:1,id:String(raw.id||uid('template')),name:cleanText(raw.name||base.name,'Encounter Template',80),createdAt:String(raw.createdAt||now()),updatedAt:String(raw.updatedAt||now()),combatants:base.combatants.map(row=>({...row,id:options.resetIds?uid('combatant'):row.id,initiative:null,conditions:[],concentration:null})),notes:base.notes,metadata:base.metadata};}
  function active(){return encounters.find(row=>row.id===activeId)||encounters[0]||null}
  function state(){return {schemaVersion:SCHEMA,initialized,activeId,encounters:clone(encounters),templates:clone(templates),view:persistence.readText(VIEW_KEY)||'character'}}
  function recovery(){return {schemaVersion:SCHEMA,updatedAt:now(),activeId,encounters:clone(encounters)}}
  function activeIndex(row=active()){return row?Math.max(0,row.combatants.findIndex(item=>item.id===row.activeCombatantId)):0}
  function syncIndex(row){row.turnIndex=activeIndex(row);if(!row.combatants.length){row.activeCombatantId='';row.turnIndex=0}}
  function snapshot(row){const value=clone(row);value.history=[];return value}
  function audit(row,type,detail={}){row.log=[...(row.log||[]),{id:uid('event'),at:now(),type,detail:clone(detail)}].slice(-120)}

  function defaultStorage(){
    const open=()=>persistence.openDatabase(DB_NAME,1,{upgrade:db=>{if(!db.objectStoreNames.contains(STORE)){const store=db.createObjectStore(STORE,{keyPath:'id'});store.createIndex('updatedAt','updatedAt');store.createIndex('status','status')}}});
    const transact=(db,mode,operation)=>new Promise((resolve,reject)=>{if(mode==='readwrite')persistence.assertWritable();const tx=db.transaction(STORE,mode);if(mode==='readwrite')persistence.guardTransaction(tx);const store=tx.objectStore(STORE);let result,settled=false;const fail=()=>{if(settled)return;settled=true;reject(tx.error||new Error('Encounter storage transaction failed.'))};tx.oncomplete=()=>{if(settled)return;settled=true;resolve(result)};tx.onerror=fail;tx.onabort=fail;try{const request=operation(store);if(request){request.onsuccess=()=>{result=request.result};request.onerror=()=>{}}}catch(error){try{tx.abort()}catch(_){}if(!settled){settled=true;reject(error)}}});
    return {async all(){const db=await open();try{return await transact(db,'readonly',store=>store.getAll())||[]}finally{db.close()}},async put(value){const db=await open();try{await transact(db,'readwrite',store=>store.put(clone(value)))}finally{db.close()}},async remove(id){const db=await open();try{await transact(db,'readwrite',store=>store.delete(id))}finally{db.close()}},async replace(values){const db=await open();try{await transact(db,'readwrite',store=>{store.clear();values.forEach(value=>store.put(clone(value)))})}finally{db.close()}}};
  }
  const storage=()=>storageOverride||defaultStorage();
  function writeRecovery(){if(!persistence.writeJson(RECOVERY_KEY,recovery(),{source:'session.recovery'}))throw new Error('Could not save encounter recovery data.')}
  function writeTemplates(value=templates){if(!persistence.writeJson(TEMPLATE_KEY,{schemaVersion:1,templates:clone(value)},{source:'session.templates'}))throw new Error('Could not save encounter templates.')}
  function emit(type='change'){window.dispatchEvent?.(new CustomEvent(`deck:session-${type}`,{detail:{activeId}}));}
  // The encounter transaction has already committed when its recovery mirror is
  // written. A mirror failure is degraded protection, never a failed action.
  function publishSaved(change){
    let degraded=false;
    try{writeRecovery()}catch(error){degraded=true;console.warn('[Deck] Encounter saved; recovery copy could not be updated.',error)}
    recoveryStatus={revision:recoveryStatus.revision+1,degraded};
    if(change)window.dispatchEvent(new CustomEvent('deck:session-change',{detail:{activeId,...change}}));
    else emit();
  }
  // Share the same mirror selection for cold upgrades and Session startup.
  async function storedSession(){
    const stored=await storage().all(),mirror=persistence.readJson(RECOVERY_KEY,null),mirrorRows=Array.isArray(mirror?.encounters)?mirror.encounters:[],latest=stored.reduce((value,row)=>String(row.updatedAt||'')>value?String(row.updatedAt):value,''),useMirror=mirrorRows.length&&(!stored.length||String(mirror.updatedAt||'')>latest);
    return {mirror,source:useMirror?mirrorRows:stored};
  }
  async function exportSaved(){
    if(initialized)return recovery();
    // Never open a missing encounter database for writing while protection is pending.
    if(!indexedDB.databases||!(await indexedDB.databases()).some(db=>db.name===DB_NAME))return null;
    const {mirror,source}=await storedSession();
    if(!source.length||source===mirror?.encounters)return null;
    return {schemaVersion:SCHEMA,activeId:source.some(row=>row.id===mirror?.activeId)?mirror.activeId:source[0].id,encounters:source};
  }
  async function initialize(){
    if(initialized)return state();if(loading)return loading;
    loading=(async()=>{persistence.assertWritable();const {mirror,source}=await storedSession();
      if(source.some(row=>Number(row?.schemaVersion)<SCHEMA)){await window.DeckApp.service('backup').createSnapshot('pre-migration',{force:true})}
      encounters=source.map(encounter);if(!encounters.length)encounters=[encounter({name:'Initiative Tracker 1'})];encounters.sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));activeId=String(mirror?.activeId||'');if(!encounters.some(row=>row.id===activeId))activeId=encounters[0].id;
      const templatePayload=persistence.readJson(TEMPLATE_KEY,{templates:[]});templates=(Array.isArray(templatePayload?.templates)?templatePayload.templates:[]).map(template);
      if(useMirror||source.some(row=>Number(row?.schemaVersion)<SCHEMA))await storage().replace(encounters);writeRecovery();writeTemplates();initialized=true;emit('ready');return state();})();
    try{return await loading}finally{loading=null}
  }
  async function commit(mutator,type,detail={},options={}){
    await initialize();persistence.assertWritable();const index=encounters.findIndex(row=>row.id===activeId),before=clone(encounters[index]),working=clone(before);
    if(options.history!==false)working.history=[...(working.history||[]),snapshot(before)].slice(-25);
    const result=mutator(working);syncIndex(working);working.updatedAt=now();audit(working,type,detail);
    if(options.syncIds?.length){
      const linkedSync=options.syncIds.flatMap(id=>{
        const from=before.combatants.find(item=>item.id===id),to=working.combatants.find(item=>item.id===id);
        if(!from?.sourceCharacterId||from.sourceCharacterId!==to?.sourceCharacterId)return [];
        const fields=Object.fromEntries(['currentHp','tempHp','armorClass'].filter(key=>from[key]!==to[key]).map(key=>[key,{from:from[key],to:to[key]}]));
        return Object.keys(fields).length?[{id,characterId:to.sourceCharacterId,fields}]:[];
      });
      if(linkedSync.length)working.history.at(-1).linkedSync=linkedSync;
    }
    await storage().put(working);if(options.syncIds)for(const id of options.syncIds){const status=syncCharacter(working.combatants.find(row=>row.id===id));if(status==='missing')await storage().put(working);else if(status===false){await storage().put(before);throw new Error('The linked Character record could not be saved.')}}encounters[index]=working;publishSaved({action:type,...detail});return result===undefined?clone(working):result;
  }
  function characterRecord(id){try{return window.DeckCharacter?.getRecord?.(id)||null}catch(_){return null}}
  function syncCharacter(item){if(!item?.sourceCharacterId)return true;const record=characterRecord(item.sourceCharacterId);if(!record){item.linkStatus='missing';return'missing'}item.linkStatus='linked';return window.DeckCharacter.updateRecord(item.sourceCharacterId,character=>{character.currentHp=item.currentHp;character.tempHp=item.tempHp;character.armorClass=item.armorClass},'session.encounter-link')}
  function fromCharacter(record){const character=record.character||{};return combatant({sourceCharacterId:record.id,linkStatus:'linked',name:character.name||'Unnamed Character',initiativeBonus:window.DeckCharacter.progression.initiativeModifier(character),currentHp:finite(character.currentHp)?character.currentHp:character.maxHp,maxHp:character.maxHp,tempHp:character.tempHp,armorClass:character.armorClass||10})}
  function find(row,id){const item=row.combatants.find(value=>value.id===String(id));if(!item)throw new Error('Combatant is unavailable.');return item}
  function sortRows(row){const current=row.activeCombatantId;row.combatants.sort((a,b)=>(finite(b.initiative)?Number(b.initiative):-Infinity)-(finite(a.initiative)?Number(a.initiative):-Infinity)||a.name.localeCompare(b.name));row.activeCombatantId=row.combatants.some(item=>item.id===current)?current:(row.combatants[0]?.id||'')}
  function tick(item,event){
    for(const list of [item.conditions,item.concentration?[item.concentration]:[]])for(const value of list){if(value.duration.mode!=='timed'||value.duration.event!==event)continue;value.duration.remaining=Math.max(0,value.duration.remaining-1)}
    const expired=item.conditions.filter(value=>value.duration.mode==='timed'&&value.duration.remaining===0);item.conditions=item.conditions.filter(value=>!expired.includes(value));if(item.concentration?.duration.mode==='timed'&&item.concentration.duration.remaining===0)item.concentration=null;return expired.map(value=>value.name);
  }
  async function create(data={}){await initialize();persistence.assertWritable();const row=encounter({name:data.name||`Initiative Tracker ${encounters.length+1}`,combatants:data.combatants||[]});await storage().put(row);encounters.unshift(row);activeId=row.id;publishSaved();return clone(row)}
  async function removeEncounter(id=activeId){
    await initialize();persistence.assertWritable();if(encounters.length===1)throw new Error('Keep one tracker available; clear it instead.');
    id=String(id);if(!encounters.some(row=>row.id===id))throw new Error('Encounter is unavailable.');
    try{
      const safety=await window.DeckBackupV327?.createSnapshot?.('pre-encounter-delete',{force:true,includeSession:true});
      if(!safety?.id)throw new Error('Recovery service did not confirm a snapshot.');
    }catch(error){throw new Error('Recovery snapshot could not be created. Encounter was not deleted. Retry when recovery storage is available.',{cause:error})}
    await storage().remove(id);encounters=encounters.filter(row=>row.id!==id);activeId=encounters[0].id;publishSaved();return true;
  }
  async function select(id){await initialize();persistence.assertWritable();if(!encounters.some(row=>row.id===String(id)))return false;activeId=String(id);publishSaved();return true}
  async function clear(){return commit(row=>{row.combatants=[];row.activeCombatantId='';row.round=1},'encounter.clear')}
  async function add(payload={}){let added;await commit(row=>{added=payload.sourceCharacterId?fromCharacter(characterRecord(payload.sourceCharacterId)||(()=>{throw new Error('Character is unavailable.')})()):combatant(payload,row.combatants.length);row.combatants.push(added);if(!row.activeCombatantId)row.activeCombatantId=added.id;sortRows(row)},'combatant.add',{name:payload.name||''});return clone(added)}
  async function removeCombatant(id){return commit(row=>{const index=row.combatants.findIndex(item=>item.id===String(id));if(index<0)return false;const wasActive=row.activeCombatantId===String(id);row.combatants.splice(index,1);if(wasActive)row.activeCombatantId=row.combatants[Math.min(index,row.combatants.length-1)]?.id||'';return true},'combatant.remove',{id})}
  async function update(id,changes={}){const syncFields=['currentHp','tempHp','armorClass'];return commit(row=>{const item=find(row,id);for(const key of ['name','initiative','initiativeBonus','currentHp','maxHp','tempHp','armorClass','notes'])if(Object.hasOwn(changes,key)){item[key]=key==='name'||key==='notes'?cleanText(changes[key],key==='name'?'Unnamed':'',key==='name'?80:500):(key==='initiative'&&!finite(changes[key])?null:Math.max(key==='initiative'||key==='initiativeBonus'?-999:0,Number(changes[key])||0))}return clone(item)},'combatant.update',{id,fields:Object.keys(changes)},{syncIds:Object.keys(changes).some(key=>syncFields.includes(key))?[String(id)]:[]})}
  async function hp(id,kind,amount){amount=Math.max(0,Number(amount)||0);return commit(row=>{const item=find(row,id);if(kind==='damage'){const absorbed=Math.min(item.tempHp,amount);item.tempHp-=absorbed;item.currentHp=Math.max(0,item.currentHp-(amount-absorbed))}else if(kind==='heal')item.currentHp=Math.min(item.maxHp||Infinity,item.currentHp+amount);else if(kind==='temp')item.tempHp=Math.max(item.tempHp,amount);return clone(item)},`combatant.${kind}`,{id,amount},{syncIds:[String(id)]})}
  async function link(id,action){return commit(row=>{const item=find(row,id);if(action==='unlink'){item.sourceCharacterId='';item.linkStatus='snapshot';return clone(item)}const record=characterRecord(item.sourceCharacterId);if(!record){item.linkStatus='missing';return clone(item)}const fresh=fromCharacter(record),keep={id:item.id,conditions:item.conditions,concentration:item.concentration,notes:item.notes,metadata:item.metadata,initiative:item.initiative};Object.assign(item,fresh,keep);return clone(item)},`combatant.${action}`,{id})}
  async function condition(id,payload={}){return commit(row=>{const item=find(row,id);if(payload.action==='remove')item.conditions=item.conditions.filter(value=>value.id!==String(payload.effectId));else if(payload.action==='advance'){const target=item.conditions.find(value=>value.id===String(payload.effectId));if(target?.duration.remaining!==null)target.duration.remaining=Math.max(0,target.duration.remaining-1);item.conditions=item.conditions.filter(value=>value.duration.remaining!==0)}else item.conditions.push(effect({name:payload.name,duration:{remaining:payload.remaining,event:payload.event},notes:payload.notes},item.conditions.length,'condition'));return clone(item.conditions)},'combatant.condition',{id,action:payload.action||'add'})}
  async function concentration(id,payload={}){return commit(row=>{const item=find(row,id);item.concentration=payload.action==='end'?null:effect({name:payload.name,duration:{remaining:payload.remaining,event:payload.event},notes:payload.notes},0,'concentration');return clone(item.concentration)},'combatant.concentration',{id,action:payload.action||'start'})}
  async function order(action){return commit(row=>{if(action==='sort')sortRows(row);else {row.combatants.forEach(item=>{if(action==='reroll'||!finite(item.initiative))item.initiative=1+Math.floor(Math.random()*20)+item.initiativeBonus});sortRows(row)}},`order.${action}`)}
  async function move(direction=1){const detail={direction};return commit(row=>{if(!row.combatants.length)return;const old=activeIndex(row),current=row.combatants[old];detail.from=current.id;detail.roundBefore=row.round;if(direction>0){detail.expired=tick(current,'end-turn');const next=(old+1)%row.combatants.length;if(next===0){row.round++;row.combatants.forEach(item=>detail.expired.push(...tick(item,'round')))}row.activeCombatantId=row.combatants[next].id;detail.expired.push(...tick(row.combatants[next],'start-turn'))}else{const previous=(old-1+row.combatants.length)%row.combatants.length;if(previous>old)row.round=Math.max(1,row.round-1);row.activeCombatantId=row.combatants[previous].id}detail.to=row.activeCombatantId;detail.roundAfter=row.round},direction>0?'turn.next':'turn.previous',detail)}
  function legacyUndoSync(row,previous){
    const last=row.log.at(-1),id=String(last?.detail?.id||'');
    if(!id||!(['combatant.damage','combatant.heal','combatant.temp'].includes(last.type)||last.type==='combatant.update'&&last.detail.fields?.some(key=>['currentHp','tempHp','armorClass'].includes(key))))return [];
    const from=previous.combatants.find(item=>item.id===id),to=row.combatants.find(item=>item.id===id);
    if(!from?.sourceCharacterId||from.sourceCharacterId!==to?.sourceCharacterId)return [];
    const fields=Object.fromEntries(['currentHp','tempHp','armorClass'].filter(key=>from[key]!==to[key]).map(key=>[key,{from:from[key],to:to[key]}]));
    return Object.keys(fields).length?[{id,characterId:to.sourceCharacterId,fields}]:[];
  }
  async function undo(){
    await initialize();persistence.assertWritable();const row=active(),previous=row?.history?.at(-1);if(!previous)return false;
    const linkedSync=previous.linkedSync||legacyUndoSync(row,previous),character=window.DeckCharacter;
    for(const sync of linkedSync){
      const current=characterRecord(sync.characterId)?.character;
      if(current&&Object.entries(sync.fields).some(([key,value])=>current[key]!==value.to))throw new Error('Linked Character changed since this encounter action. Undo was not applied.');
    }
    const remaining=row.history.slice(0,-1),restored=encounter({...previous,history:remaining,log:row.log});restored.updatedAt=now();audit(restored,'undo');
    await storage().put(restored);
    try{
      for(const sync of linkedSync){
        if(!characterRecord(sync.characterId))continue; // Deleted Character: only the encounter can be restored.
        const expected=Object.fromEntries(Object.entries(sync.fields).map(([key,value])=>[key,value.to]));
        const values=Object.fromEntries(Object.entries(sync.fields).map(([key,value])=>[key,value.from]));
        if(!character?.updateRecord?.(sync.characterId,working=>Object.assign(working,values),'session.encounter-undo',expected))throw new Error('Linked Character could not be saved or changed during Undo. Undo was not applied.');
      }
    }catch(error){
      try{await storage().put(row)}catch(_){throw new Error('Linked Character Undo failed and the encounter could not be restored. Reopen Session before another action.',{cause:error})}
      throw error;
    }
    encounters[encounters.findIndex(value=>value.id===row.id)]=restored;publishSaved();return true;
  }
  async function saveTemplate(name){await initialize();const created=template({...active(),id:uid('template'),name:name||`${active().name} Template`},{resetIds:true}),next=[created,...templates];writeTemplates(next);templates=next;emit();return clone(created)}
  async function useTemplate(id){const source=templates.find(row=>row.id===String(id));if(!source)throw new Error('Template is unavailable.');return create({name:source.name.replace(/ Template$/,''),combatants:source.combatants})}
  async function removeTemplate(id){const next=templates.filter(row=>row.id!==String(id));writeTemplates(next);templates=next;emit();return true}
  function prepareImport(payload){
    if(!payload||(payload.schemaVersion!==undefined&&![1,2,3].includes(Number(payload.schemaVersion)))||!Array.isArray(payload.encounters)||!payload.encounters.length)throw new Error('Invalid encounter backup.');
    const unique=(rows,label)=>{const ids=new Set();for(const row of rows){if(!row||typeof row!=='object'||Array.isArray(row))throw new Error(`Invalid ${label} record.`);if(row.id){if(ids.has(String(row.id)))throw new Error(`Duplicate ${label} ID: ${row.id}`);ids.add(String(row.id));}}};
    unique(payload.encounters,'encounter');
    if(payload.activeId&&!payload.encounters.some(row=>String(row.id)===String(payload.activeId)))throw new Error('Encounter active ID has no matching record.');
    for(const row of payload.encounters){if(row.combatants!==undefined&&!Array.isArray(row.combatants)||row.combatants?.length>500)throw new Error('Invalid combatant list.');unique(row.combatants||[],'combatant');if(row.activeCombatantId&&!(row.combatants||[]).some(item=>String(item.id)===String(row.activeCombatantId)))throw new Error('Active combatant ID has no matching record.');}
    if(payload.templates!==undefined){if(!Array.isArray(payload.templates))throw new Error('Invalid template list.');unique(payload.templates,'template');for(const row of payload.templates){if(row.combatants!==undefined&&!Array.isArray(row.combatants)||row.combatants?.length>500)throw new Error('Invalid template combatants.');unique(row.combatants||[],'template combatant');}}
    return {next:payload.encounters.map(encounter),templateRows:payload.templates?.map(row=>template(row))};
  }
  async function importState(payload){persistence.assertWritable();const {next,templateRows}=prepareImport(payload);await storage().replace(next);encounters=next;activeId=next.some(row=>row.id===payload.activeId)?payload.activeId:next[0].id;if(templateRows){writeTemplates(templateRows);templates=templateRows}writeRecovery();initialized=true;emit();return state()}

  function getView(){return (document.body.dataset.v327SessionView||persistence.readText(VIEW_KEY))==='initiative'?'initiative':'character';}
  function setView(view){view=view==='initiative'?'initiative':'character';if(!persistence.writeText(VIEW_KEY,view,{source:'session.view'}))return false;document.body.dataset.v327SessionView=view;emit('view');return true}
  const commands=Object.freeze({create,removeEncounter,select,clear,add,removeCombatant,update,hp,link,condition,concentration,order,move,undo,saveTemplate,useTemplate,removeTemplate,rename:name=>commit(row=>{row.name=cleanText(name,'Initiative Tracker',80)},'encounter.rename'),notes:value=>commit(row=>{row.notes=cleanText(value,'',1000)},'encounter.notes')});
  const api={getVersion:()=>VERSION,getSchemaVersion:()=>SCHEMA,getRecoveryStatus:()=>({...recoveryStatus}),initialize,getState:state,getActive:()=>clone(active()),getEncounters:()=>clone(encounters),getTemplates:()=>clone(templates),exportState:state,exportSaved,validateImport:payload=>{prepareImport(payload);return true;},importState,getView,setView,commands,configure(options={}){if(initialized)throw new Error('Configure DeckSession before initialization.');storageOverride=options.storage||null;return api},normalizers:Object.freeze({encounter,combatant,effect,template})};
  window.DeckSession=Object.freeze(api);window.DeckSessionV357=window.DeckSession;
})();
(()=>{
  'use strict';
  if(window.DeckLibrary)return;
  const VERSION=window.DeckRelease.version;
  const app=window.DeckApp,persistence=app?.persistence;
  const FILTER_KEY='homebrewCompendiumBrowseFilters.v1';
  const PRESET_KEY='homebrewCompendiumFilterPresets.v1';
  const FAVORITES_KEY='homebrewCompendiumFavorites.v1';
  const SEARCH_KEY='homebrewCompendiumSmartSearch.v1';
  const contentTypes=new Map(),services=new Map(),renderPipelines=new Map(),cardPipelines=new Map(),filterAdapters=new Map();
  const FILTER_SCHEMAS=Object.freeze({
    'dnd-spells':Object.freeze({query:'string',powerSort:'boolean',powerTiers:'set',favorites:'boolean',character:'boolean',recommendation:'string',levels:'set',schools:'set',classes:'set',features:'set',editions:'set',sourceBooks:'set',components:'set',actions:'set',damageTypes:'set',saveAbilities:'set'}),
    'dnd-feats':Object.freeze({query:'string',favorites:'boolean',character:'boolean',recommendation:'string',editions:'set',roles:'set',categories:'set',sources:'set',actions:'set',damageTypes:'set',saveAbilities:'set',abilityIncreases:'set',featTiers:'set'}),
    spells:Object.freeze({query:'string',powerSort:'boolean',powerTiers:'set',favorites:'boolean',character:'boolean',recommendation:'string',levels:'set',schools:'set',classes:'set',features:'set',actions:'set',damageTypes:'set',saveAbilities:'set',components:'set',editions:'set',sourceBooks:'set'}),
    conditions:Object.freeze({query:'string',favorites:'boolean',roles:'set',elements:'set',mechanics:'set'}),
    weapons:Object.freeze({query:'string',favorites:'boolean',categories:'set',traits:'set',damage:'set',modes:'set'}),
    gear:Object.freeze({query:'string',favorites:'boolean',types:'set',tiers:'set'}),
    war:Object.freeze({query:'string',favorites:'boolean',selected:'boolean',mode:'string',tiers:'set',types:'set'})
  });
  const FILTER_DEFAULTS=Object.freeze({
    'dnd-spells':Object.freeze({query:'',powerSort:false,powerTiers:[],favorites:false,character:false,recommendation:'',levels:[],schools:[],classes:[],features:[],editions:[],sourceBooks:[],components:[],actions:[],damageTypes:[],saveAbilities:[]}),
    'dnd-feats':Object.freeze({query:'',favorites:false,character:false,recommendation:'',editions:[],roles:[],categories:[],sources:[],actions:[],damageTypes:[],saveAbilities:[],abilityIncreases:[],featTiers:[]}),
    spells:Object.freeze({query:'',powerSort:false,powerTiers:[],favorites:false,character:false,recommendation:'',levels:[],schools:[],classes:[],features:[],actions:[],damageTypes:[],saveAbilities:[],components:[],editions:[],sourceBooks:[]}),
    conditions:Object.freeze({query:'',favorites:false,roles:[],elements:[],mechanics:[]}),
    weapons:Object.freeze({query:'',favorites:false,categories:[],traits:[],damage:[],modes:[]}),
    gear:Object.freeze({query:'',favorites:false,types:[],tiers:[]}),
    war:Object.freeze({query:'',favorites:false,selected:false,mode:'all',tiers:[],types:[]})
  });
  const clone=value=>value==null?value:typeof structuredClone==='function'?structuredClone(value):JSON.parse(JSON.stringify(value));
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const readJson=(key,fallback)=>persistence?.readJson?.(key,fallback)??(()=>{try{return JSON.parse(localStorage.getItem(key)||'')||clone(fallback)}catch(_){return clone(fallback)}})();
  const writeJson=(key,value,source)=>persistence?.writeJson?.(key,value,{source})??(()=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch(_){return false}})();

  function publish(name,service){const key=String(name);if(!key)throw new TypeError('Library service name is required');if(services.has(key)&&services.get(key)!==service)throw new Error(`Library service already published: ${key}`);services.set(key,service);return service;}
  function service(name){return services.get(String(name))||null;}
  function registerContent(type,definition){
    const key=String(type);if(!key||typeof definition?.list!=='function')throw new TypeError('Content registration requires a type and list function');
    if(contentTypes.has(key))throw new Error(`Content type already registered: ${key}`);
    const entry=Object.freeze({type:key,page:String(definition.page||key),list:definition.list,id:definition.id||((item)=>String(item?.id??'')),homebrew:definition.homebrew||(()=>false),metadata:definition.metadata||(()=>null)});contentTypes.set(key,entry);return entry;
  }
  function contentList(type){const entry=contentTypes.get(String(type));return entry?Array.from(entry.list()||[]).filter(Boolean):[];}
  function contentGet(type,id){const entry=contentTypes.get(String(type));if(!entry)return null;const wanted=String(id);return contentList(type).find(item=>entry.id(item)===wanted)||null;}
  function contentRecord(type,id){const entry=contentTypes.get(String(type)),item=contentGet(type,id);return entry&&item?Object.freeze({type:entry.type,id:entry.id(item),page:entry.page,homebrew:Boolean(entry.homebrew(item)),metadata:entry.metadata(item),data:item}):null;}
  const content=Object.freeze({register:registerContent,list:contentList,get:contentGet,record:contentRecord,types:()=>[...contentTypes.values()].map(({type,page})=>({type,page}))});

  function pipelineFor(map,name){const key=String(name);if(!map.has(key)){const record={name:key,base:null,before:new Map(),hooks:new Map()};record.dispatcher=function(){for(const hook of record.before.values())hook.call(this,{name:key,args:arguments});if(typeof record.base!=='function')return;const result=record.base.apply(this,arguments);for(const hook of record.hooks.values())hook.call(this,{name:key,args:arguments,result});if(map===renderPipelines)window.DeckNavigation?.feedback?.(key);return result};Object.defineProperty(record.dispatcher,'deckLibraryPipeline',{value:key});map.set(key,record);}return map.get(key);}
  function adopt(map,name,base){const record=pipelineFor(map,name);if(typeof base==='function'&&base!==record.dispatcher&&!base.deckLibraryPipeline&&!record.base)record.base=base;return record.dispatcher;}
  function replace(map,name,base){if(typeof base!=='function')throw new TypeError(`Renderer ${name} must be a function`);const record=pipelineFor(map,name);record.base=base;return record.dispatcher;}
  function after(map,name,id,handler){if(typeof handler!=='function')throw new TypeError('Renderer hook must be a function');pipelineFor(map,name).hooks.set(String(id),handler);return()=>pipelineFor(map,name).hooks.delete(String(id));}
  function before(map,name,id,handler){if(typeof handler!=='function')throw new TypeError('Renderer hook must be a function');pipelineFor(map,name).before.set(String(id),handler);return()=>pipelineFor(map,name).before.delete(String(id));}
  const renderers=Object.freeze({
    adopt:(name,base)=>adopt(renderPipelines,name,base),replace:(name,base)=>replace(renderPipelines,name,base),before:(name,id,handler)=>before(renderPipelines,name,id,handler),after:(name,id,handler)=>after(renderPipelines,name,id,handler),get:name=>pipelineFor(renderPipelines,name).dispatcher,base:name=>pipelineFor(renderPipelines,name).base,
    adoptCard:(name,base)=>adopt(cardPipelines,name,base),replaceCard:(name,base)=>replace(cardPipelines,name,base),beforeCard:(name,id,handler)=>before(cardPipelines,name,id,handler),afterCard:(name,id,handler)=>after(cardPipelines,name,id,handler),getCard:name=>pipelineFor(cardPipelines,name).dispatcher,baseCard:name=>pipelineFor(cardPipelines,name).base,
    describe:()=>[...renderPipelines.values()].map(record=>({name:record.name,hasBase:Boolean(record.base),before:[...record.before.keys()],after:[...record.hooks.keys()]}))
  });

  function normalizeFilter(page,value){const schema=FILTER_SCHEMAS[page];if(!schema)return{};const input=value&&typeof value==='object'?value:{},out={};for(const [field,type] of Object.entries(schema)){const fallback=FILTER_DEFAULTS[page][field];if(type==='boolean')out[field]=Boolean(input[field]??fallback);else if(type==='set')out[field]=[...new Set((Array.isArray(input[field])?input[field]:fallback).map(String))];else out[field]=String(input[field]??fallback);}return out;}
  function registerFilter(page,adapter){if(!FILTER_SCHEMAS[page])throw new Error(`Unknown filter category: ${page}`);if(filterAdapters.has(page))throw new Error(`Filter category already registered: ${page}`);filterAdapters.set(page,Object.freeze({...adapter}));}
  function captureFilter(page){const adapter=filterAdapters.get(page);return normalizeFilter(page,adapter?.capture?.()||FILTER_DEFAULTS[page]);}
  function renderFilter(page){try{return filterAdapters.get(page)?.render?.()}catch(error){console.error('[DeckLibrary] Filter render failed',error)}}
  let restoringFilters=false;
  function persistFilter(page){if(restoringFilters||!FILTER_SCHEMAS[page])return false;const all=readJson(FILTER_KEY,{});all[page]=captureFilter(page);return writeJson(FILTER_KEY,all,'library.filters');}
  function applyFilter(page,value,{renderNow=true,persistNow=true}={}){const adapter=filterAdapters.get(page);if(!adapter)return false;const normalized=normalizeFilter(page,value);restoringFilters=true;try{adapter.apply?.(normalized)}finally{restoringFilters=false}if(persistNow)persistFilter(page);if(renderNow)renderFilter(page);return true;}
  function restoreAllFilters(){
    const neutral=clone(FILTER_DEFAULTS);
    writeJson(FILTER_KEY,neutral,'library.filters.restore');
    for(const page of Object.keys(FILTER_SCHEMAS))applyFilter(page,neutral[page],{renderNow:false,persistNow:false});
    // Hidden routes receive their applied filters when their normal route
    // renderer mounts the list. Only an already active route needs a redraw.
    const current=typeof activePage==='string'?activePage:'home';
    if(FILTER_SCHEMAS[current]){
      restoringFilters=true;
      try{renderFilter(current)}finally{restoringFilters=false;}
    }
  }
  const presets=()=>readJson(PRESET_KEY,{spells:[],conditions:[],weapons:[],gear:[],war:[]});
  function savePreset(page,name){const chosen=String(name??prompt('Preset name')??'').trim();if(!chosen)return false;const all=presets(),list=Array.isArray(all[page])?all[page]:[],existing=list.find(item=>String(item.name).toLowerCase()===chosen.toLowerCase()),entry={id:existing?.id||`preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`,name:chosen,state:captureFilter(page)};all[page]=existing?list.map(item=>item.id===existing.id?entry:item):[...list,entry];writeJson(PRESET_KEY,all,'library.presets');renderFilter(page);try{showToast?.(`Saved filter preset: ${chosen}`)}catch(_){}return true;}
  function deletePreset(page,id){const all=presets();all[page]=(all[page]||[]).filter(item=>item.id!==id);writeJson(PRESET_KEY,all,'library.presets');renderFilter(page);}
  function decorateStrip(container,active,clear,meta={}){const page=({spellActiveFilters:'spells',conditionActiveFilters:'conditions',weaponActiveFilters:'weapons',gearActiveFilters:'gear',warActiveFilters:'war'})[container?.id];if(!page)return;persistFilter(page);const actions=container.querySelector('.deck-v233-filter-actions');if(!actions)return;actions.querySelector('.deck-v233-preset-toggle')?.remove();actions.querySelector('.deck-v233-preset-menu')?.remove();const toggle=document.createElement('button'),menu=document.createElement('div'),list=presets()[page]||[];toggle.type='button';toggle.className='deck-v233-preset-toggle';toggle.textContent='Presets';toggle.setAttribute('aria-haspopup','menu');toggle.setAttribute('aria-expanded','false');menu.className='deck-v233-preset-menu';menu.setAttribute('role','menu');menu.innerHTML=`<button type="button" class="deck-v233-preset-save" data-v233-preset-save="${page}"><span>Save current preset</span><b>＋</b></button>${list.length?list.map(item=>`<div class="deck-v233-preset-row"><button type="button" data-v233-preset-apply="${esc(item.id)}" data-v233-preset-page="${page}"><span>${esc(item.name)}</span></button><button type="button" class="deck-v233-preset-delete" data-v233-preset-delete="${esc(item.id)}" data-v233-preset-page="${page}" aria-label="Delete ${esc(item.name)}">×</button></div>`).join(''):'<div class="deck-v233-preset-empty">No saved presets for this page.</div>'}`;toggle.addEventListener('click',event=>{event.stopPropagation();const open=!menu.classList.contains('is-open');document.querySelectorAll('.deck-v233-preset-menu.is-open').forEach(node=>node.classList.remove('is-open'));menu.classList.toggle('is-open',open);toggle.setAttribute('aria-expanded',String(open))});actions.prepend(toggle);actions.append(menu);}
  function handleFilterClick(event){const save=event.target.closest?.('[data-v233-preset-save]');if(save){event.preventDefault();savePreset(save.dataset.v233PresetSave);return}const applyButton=event.target.closest?.('[data-v233-preset-apply]');if(applyButton){event.preventDefault();const page=applyButton.dataset.v233PresetPage,item=(presets()[page]||[]).find(row=>row.id===applyButton.dataset.v233PresetApply);if(item)applyFilter(page,item.state);return}const remove=event.target.closest?.('[data-v233-preset-delete]');if(remove){event.preventDefault();deletePreset(remove.dataset.v233PresetPage,remove.dataset.v233PresetDelete);return}if(!event.target.closest?.('.deck-v233-filter-actions'))document.querySelectorAll('.deck-v233-preset-menu.is-open').forEach(node=>node.classList.remove('is-open'));requestAnimationFrame(()=>{const page=String(document.body?.dataset?.v204Page||'');if(FILTER_SCHEMAS[page])persistFilter(page)})}
  function toggleFavorites(page,enabled){if(!FILTER_SCHEMAS[page])return false;const current=captureFilter(page);return applyFilter(page,{...current,favorites:enabled===undefined?!current.favorites:Boolean(enabled)},{renderNow:true,persistNow:true});}
  const filters=Object.freeze({toggleFavorites,register:registerFilter,normalize:normalizeFilter,capture:captureFilter,apply:applyFilter,persist:persistFilter,restoreAll:restoreAllFilters,decorateStrip,handleClick:handleFilterClick,presets,savePreset,deletePreset,schemas:FILTER_SCHEMAS,defaults:FILTER_DEFAULTS});
  // Library domains use this facade for both parsed records and exact recovery
  // values.  The latter is required when a multi-record legacy write needs a
  // best-effort rollback without treating localStorage as transactional.
  const storage=Object.freeze({keys:Object.freeze({filters:FILTER_KEY,presets:PRESET_KEY,favorites:FAVORITES_KEY,search:SEARCH_KEY}),readText:(key,options)=>persistence?.readText?.(key,options)??null,writeText:(key,value,options)=>persistence?.writeText?.(key,value,options)??false,remove:(key,options)=>persistence?.remove?.(key,options)??false,readJson,writeJson});
  const api=Object.freeze({version:VERSION,content,renderers,filters,storage,publish,service,getServices:()=>[...services.keys()]});
  window.DeckLibrary=api;window.DeckLibraryV355=api;window.DeckBrowseFiltersV233=filters;app?.provide?.('library',api);
})();
(()=>{
  'use strict';
  const VERSION=window.DeckRelease.version;
  const focusable='button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
  const registrations=new WeakMap(),motionJobs=new WeakMap(),stack=[];let sequence=0;
  const isDialog=node=>Boolean(node?.matches?.('dialog'));
  function legacyCloser(node){
    if(node?.matches?.('.spotlight-overlay'))return()=>{try{if(typeof window.closeSpotlightSearch==='function')return window.closeSpotlightSearch();}catch(_){}node.querySelector('[data-spotlight-close],.spotlight-close,#spotlightCloseButton')?.click();};
    if(node?.matches?.('.deck-modal-backdrop,.character-feature-modal-backdrop-v97,.hbc-update-backdrop'))return()=>{const button=node.querySelector('[data-close],.dialog-x-button,.deck-modal-close,.character-feature-modal-close-v97');if(button)button.click();else node.classList.remove('is-visible','is-open');};return null;
  }
  function isOpen(node){if(!node?.isConnected)return false;if(isDialog(node))return Boolean(node.open);if(node.hidden||node.getAttribute('aria-hidden')==='true')return false;return node.classList.contains('is-open')||node.classList.contains('is-visible')||!node.classList.contains('hidden');}
  function focusableItems(node){return [...(node?.querySelectorAll?.(focusable)||[])].filter(item=>!item.disabled&&!(typeof item.tabIndex==='number'&&item.tabIndex<0)&&!item.hidden&&item.getAttribute?.('type')!=='hidden'&&item.getAttribute?.('aria-hidden')!=='true'&&!item.closest?.('[hidden],[inert],[aria-hidden="true"]')&&!item.matches?.(':disabled')&&(!item.getClientRects||item.getClientRects().length>0)&&(typeof getComputedStyle!=='function'||getComputedStyle(item).visibility!=='hidden'));}
  function isBackdropEvent(event,node){if(event?.target!==node||!node?.getBoundingClientRect)return false;const r=node.getBoundingClientRect();return Number.isFinite(event.clientX)&&Number.isFinite(event.clientY)&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom);}
  function remove(node){const index=stack.lastIndexOf(node);if(index>=0)stack.splice(index,1);}
  function reducedMotion(){const root=document.documentElement;return Boolean(root?.dataset?.deckReducedMotion==='true'||root?.dataset?.deckMotionMode==='none'||root?.classList?.contains('deck-v205-reduced-motion')||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);}
  function cancelMotion(node){const job=node&&motionJobs.get(node);if(job)job.cancelled=true;if(node)motionJobs.delete(node);}
  function afterMotion(node,callback){
    if(!node||typeof callback!=='function'){callback?.();return()=>{}}
    cancelMotion(node);
    const job={cancelled:false};motionJobs.set(node,job);
    const finish=()=>{if(job.cancelled||motionJobs.get(node)!==job)return;motionJobs.delete(node);callback()};
    if(reducedMotion()||typeof node.getAnimations!=='function'){finish();return()=>cancelMotion(node)}
    requestAnimationFrame(()=>{
      if(job.cancelled||motionJobs.get(node)!==job)return;
      const animations=node.getAnimations({subtree:true}).filter(animation=>animation.playState!=='finished'&&animation.effect?.getTiming?.().iterations!==Infinity);
      if(!animations.length){finish();return}
      Promise.allSettled(animations.map(animation=>animation.finished)).then(finish);
    });
    return()=>cancelMotion(node);
  }
  function remember(node,options={}){
    if(!node)return null;const current=registrations.get(node)||{};
    const record={id:current.id||`deck-overlay-${++sequence}`,opener:options.opener||current.opener||null,close:options.close||current.close||legacyCloser(node),kind:options.kind||current.kind||(isDialog(node)?'dialog':'overlay'),restoreFocus:options.restoreFocus===undefined?current.restoreFocus!==false:options.restoreFocus!==false,bound:current.bound||false,active:current.active||false};
    registrations.set(node,record);if(!node.dataset.deckOverlayId)node.dataset.deckOverlayId=record.id;
    if(!record.bound){record.bound=true;if(isDialog(node)){node.addEventListener('close',()=>settled(node));node.addEventListener('cancel',event=>{if(event.defaultPrevented)return;event.preventDefault();close(node,{reason:'cancel'});});}}
    return record;
  }
  function restoreFocus(origin){if(!origin)return;requestAnimationFrame(()=>{const opener=typeof origin==='function'?origin():origin;const current=top();if(opener?.isConnected&&!opener.disabled&&document.activeElement!==opener&&!opener.closest?.('[hidden],[inert],[aria-hidden="true"]')&&(!current||current.contains(opener)))try{opener.focus({preventScroll:true});}catch(_){}});}
  function settled(node){const record=registrations.get(node);if(record&&!record.active)return;cancelMotion(node);remove(node);if(record)record.active=false;node?.setAttribute?.('aria-hidden','true');if(record?.restoreFocus)restoreFocus(record.opener);window.dispatchEvent(new CustomEvent('deck:overlay-close',{detail:{id:record?.id||'',kind:record?.kind||'overlay'}}));}
  function open(node,options={}){if(!node)return false;cancelMotion(node);const record=remember(node,{...options,opener:options.opener||document.activeElement});record.active=true;remove(node);stack.push(node);node.setAttribute('aria-hidden','false');try{if(isDialog(node)&&!node.open){if(options.modal===false)node.show();else node.showModal();}else if(!isDialog(node)){node.hidden=false;node.classList.remove('hidden');node.classList.add('is-open');}}catch(_){if(isDialog(node))node.setAttribute('open','');}requestAnimationFrame(()=>{if(!isOpen(node)||top()!==node)return;const items=focusableItems(node),target=items.includes(options.initialFocus)?options.initialFocus:items.find(item=>item.hasAttribute?.('autofocus'))||items[0];if(target&&node.contains(target))try{target.focus({preventScroll:true});}catch(_){}});window.dispatchEvent(new CustomEvent('deck:overlay-open',{detail:{id:record.id,kind:record.kind}}));return true;}
  function close(node=top(),options={}){if(!node)return false;const record=remember(node);if(typeof record.close==='function')record.close(node,options);else if(isDialog(node)&&node.open)node.close();else if(isDialog(node))node.removeAttribute('open');else{node.classList.remove('is-open','is-visible');node.classList.add('hidden');node.hidden=true;settled(node);}if(!isDialog(node)||!node.open)settled(node);return true;}
  function discover(){document.querySelectorAll?.('dialog[open],.spotlight-overlay:not(.hidden),.deck-modal-backdrop.is-open,.character-feature-modal-backdrop-v97.is-open,.hbc-update-backdrop.is-open').forEach(node=>{const record=remember(node);if(isOpen(node)&&!stack.includes(node)){record.active=true;stack.push(node);}});for(let index=stack.length-1;index>=0;index--)if(!isOpen(stack[index]))stack.splice(index,1);return stack;}
  function top(){discover();return stack[stack.length-1]||null;}function closeTop(options={}){const node=top();return node?close(node,options):false;}
  function trap(event){if(event.key!=='Tab'||event.defaultPrevented)return;const node=top();if(!node||!isOpen(node)||node.getAttribute('aria-modal')==='false')return;const items=focusableItems(node);if(!items.length){event.preventDefault();node.focus?.();return;}const first=items[0],last=items[items.length-1];if(!node.contains(document.activeElement)){event.preventDefault();(event.shiftKey?last:first).focus();}else if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
  function tabAccessNotice(){
    const tabs=window.DeckApp?.service?.('tabs');if(!tabs||!document.body||!document.createElement)return;
    let panel=document.getElementById('deckTabAccessNotice');
    if(!panel){
      panel=document.createElement('aside');panel.id='deckTabAccessNotice';panel.className='deck-tab-access';panel.setAttribute('role','alert');panel.setAttribute('aria-live','assertive');
      panel.innerHTML='<strong data-tab-title></strong><p data-tab-message></p><button type="button" class="deck-v327-init-button" data-tab-export hidden>Download local saves</button><button type="button" class="deck-v327-init-button" data-tab-reload>Reload saved data</button>';
      panel.querySelector('[data-tab-export]').addEventListener('click',async()=>{
        try{await window.DeckApp.service('backup').exportSavedEntries();}
        catch(error){window.alert(error.message);}
      });
      panel.querySelector('[data-tab-reload]').addEventListener('click',()=>{const status=tabs.getStatus();if(status.phase==='conflict'&&!window.confirm('Reload saved data? Unsaved work in this page will be lost. Copy anything you need before reloading.'))return;window.location.reload();});
      document.body.append(panel);
    }
    const status=tabs.getStatus();panel.hidden=status.writable;
    const modal=discover().slice().reverse().find(node=>isDialog(node)&&node.open);
    const parent=modal||document.body;if(panel.parentElement!==parent)parent.append(panel);
    const titles={recovery:'Update paused · backup failed',pending:'Checking editing access…',standby:'Another tab is editing',conflict:'Saving paused: data changed',unavailable:'Saving paused: tab protection unavailable'};
    const messages={recovery:status.reason+' Your original saves are unchanged. Check storage and reload. The local download excludes custom image files.',pending:'Please wait before making changes.',standby:'Use the editing tab. To edit here, close that tab and reload this page. This page has not changed your saved data.',conflict:'This page will not overwrite newer saved data. Unsaved work is kept here; copy it before reloading. Close other editing pages, then reload.',unavailable:'This browser could not safely coordinate editing tabs. Your saved data has not been replaced. Use a current browser with tab-lock support, then reload.'};
    panel.querySelector('[data-tab-title]').textContent=titles[status.phase]||titles.unavailable;
    panel.querySelector('[data-tab-message]').textContent=messages[status.phase]||messages.unavailable;
    panel.querySelector('[data-tab-export]').hidden=status.phase!=='recovery';
    panel.querySelector('[data-tab-reload]').hidden=status.phase==='pending';
  }
  window.DeckApp?.events?.subscribe?.('tabs:state',tabAccessNotice);
  function start(){tabAccessNotice();if(document.documentElement.dataset.deckOverlayOwner===VERSION)return;document.documentElement.dataset.deckOverlayOwner=VERSION;document.addEventListener('keydown',trap,true);document.addEventListener('click',event=>{const dialog=event.target?.matches?.('dialog[open]')?event.target:null;if(dialog&&isBackdropEvent(event,dialog))close(dialog,{reason:'backdrop'});});const legacySelector='dialog,.spotlight-overlay,.deck-modal-backdrop,.character-feature-modal-backdrop-v97,.hbc-update-backdrop';let discoveryFrame=0;new MutationObserver(changes=>{if(!changes.some(change=>change.target?.matches?.(legacySelector)))return;if(discoveryFrame)return;discoveryFrame=requestAnimationFrame(()=>{discoveryFrame=0;discover();});}).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['open','class','hidden','aria-hidden']});discover();}
  const overlays=Object.freeze({getVersion:()=>VERSION,register:remember,open,close,top,closeTop,isOpen,focusableItems,isBackdropEvent,restoreFocus,list:()=>discover().slice(),afterMotion,cancelMotion,start});const components={};
  const notifications={show(message,options={}){try{if(typeof window.showToast==='function')return window.showToast(String(message));}catch(_){}window.dispatchEvent(new CustomEvent('deck:notice',{detail:{message:String(message),tone:options.tone||'info'}}));return false;}};
  window.DeckOverlays=overlays;window.DeckComponents=components;window.DeckNotifications=Object.freeze(notifications);window.DeckApp?.provide?.('overlays',overlays);window.DeckApp?.provide?.('components',components);window.DeckApp?.provide?.('notifications',notifications);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
(()=>{
  'use strict';
  const VERSION=window.DeckRelease.version,MAX_STACK=40;
  const historyOwner=Math.random().toString(36).slice(2);
  const routes=[];
  let routeIndex=0,firstRoute=0,historyEnabled=false,backRequested=false,suppress=false,started=false;
  // Navigation owns finite presentation state only; page/data commits stay with their owners.
  let motionEpoch=0,activeView=null,commitDepth=0,pendingCommit=null;
  const localAnimations=new Map();
  // Bounded session reading positions only. Filters, disclosures and rules stay
  // with their existing owners; history entries reuse these captured locations.
  const contexts=new Map(),MAX_CONTEXTS=64;
  let locationQueued=false,lastLocation=null,previousLocation=null,restoringFocus=false;
  const pageOrder=['home','character','dnd-spells','dnd-feats','help','spells','conditions','weapons','gear','war','feats','favorites'];
  function duration(kind){
    const root=document.documentElement;
    if(root.classList.contains('deck-v205-low-power')||root.dataset.deckLowPower==='true'||root.classList.contains('deck-v327-auto-economy'))return 0;
    if(root.dataset.deckReducedMotion==='true'||root.dataset.deckMotionMode==='none'||root.classList.contains('deck-v205-reduced-motion')||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return 0;
    const token={open:'launch',close:'return',workspace:'workspace',workspaceTap:'workspace-tap',feedback:'feedback',health:'health',page:'navigate',local:'results',subview:'subview',sheet:'panel',artwork:'return',reader:'reader'}[kind]||'navigate';
    const value=parseFloat(getComputedStyle(root).getPropertyValue('--arc-motion-'+token));
    const ms=Number.isFinite(value)?value:({open:380,close:340,workspace:520,page:340,local:120}[kind]||160);
    return root.dataset.deckMotionMode==='restrained'||root.classList.contains('deck-v238-motion-restrained')?Math.min(ms,120):ms;
  }
  function homeSelector(target,targetMode=mode()){
    if(target==='dnd-spells'||target==='dnd-feats'||target==='help')return `[data-v275-character-destination="${target}"]`;
    if(target==='character')return `[data-v275-character-destination="${targetMode==='session'?'session':'character'}"]`;
    if(target==='favorites')return '#deckHomeActions [data-deck-home-favorites]';
    return ['spells','conditions','weapons','gear','war','feats'].includes(target)?`#deckV264CompendiumHome [data-v265-page="${target}"]`:null;
  }
  function activeNode(){
    if(page()==='home')return document.querySelector(window.DeckMobileShellV204?.getWorkspaceMode?.()==='compendium'?'#deckV264CompendiumHome':'#deckV273CharacterHome');
    return document.querySelector('.site-page.is-active')||document.querySelector('#characterPage');}
  function animateNode(node,frames,ms,complete=()=>{},easing='cubic-bezier(.2,.8,.2,1)',delay=0){
    localAnimations.get(node)?.cancel();
    if(!node?.animate||!ms||!visible(node)){complete();return;}
    let animation;
    try{animation=node.animate(frames,{duration:ms,easing,iterations:1,delay,fill:'backwards'});}catch(_){complete();return;}
    localAnimations.set(node,animation);
    const finish=()=>{if(localAnimations.get(node)===animation)localAnimations.delete(node);animation.cancel();complete();};
    animation.finished.then(finish,finish);
  }
  function feedbackNode(node,kind='content',{delay=0,complete,frames}={}){
    const root=document.documentElement;
    if(commitDepth||activeView||document.hidden||root.classList.contains('deck-v327-auto-economy')){complete?.();return;}
    const ms=duration(kind==='reader'?'reader':kind==='health'?'health':'feedback');
    const poses=frames||{
      reader:[{opacity:.35,translate:'0 3px'},{opacity:1,translate:'0 0'}],
      value:[{opacity:.64},{opacity:1}],
      check:[{opacity:.5,scale:.82},{opacity:1,scale:1}],
      favorite:[{scale:.86,filter:'drop-shadow(0 0 5px var(--deck-favorite-gold))'},{scale:1.10,offset:.55},{scale:1}],
      restore:[{opacity:.5,scale:.83},{opacity:1,scale:1.08,offset:.65},{opacity:1,scale:1}],
      edition:[{opacity:.72},{opacity:1}],
    }[kind]||[{opacity:.64,translate:'0 2px'},{opacity:1,translate:'0 0'}];
    animateNode(node,poses,ms,complete,kind==='reader'?'ease-out':undefined,ms?delay:0);
  }
  function updateVisibleResults(change,list){
    const ms=duration('local');
    if(!ms||!list||document.hidden)return change();
    const positions=new Map();
    const rowKey=row=>row.id||row.dataset.v212InlineItem;
    for(const row of list.children){
      const bounds=row.getBoundingClientRect();
      if(bounds.top>=innerHeight)break;
      const key=rowKey(row);
      if(key&&bounds.bottom>0)positions.set(key,bounds.top);
    }
    const result=change();
    const moves=[];
    for(const row of list.children){
      const bounds=row.getBoundingClientRect();
      if(bounds.top>=innerHeight)break;
      const before=positions.get(rowKey(row));
      if(before===undefined||bounds.bottom<=0)continue;
      const distance=before-bounds.top;
      if(Math.abs(distance)>1)moves.push([row,Math.max(-12,Math.min(distance,12))]);
    }
    for(const [row,distance] of moves){
      animateNode(row,[{translate:`0 ${distance}px`},{translate:'0 0'}],ms);
    }
    return result;
  }
  function markDestination(node,ms=650){
    if(!node||!duration('local')||!node.animate)return;
    animateNode(node,[
      {outline:'2px solid color-mix(in srgb,var(--deck-v275-accent,var(--deck-ui-accent-text)) 45%,transparent)',outlineOffset:'-2px'},
      {outline:'2px solid var(--deck-v275-accent,var(--deck-ui-accent-text))',outlineOffset:'-2px',offset:.2},
      {outline:'2px solid transparent',outlineOffset:'-2px'}
    ],ms);
  }
  function feedback(name){
    if(commitDepth||activeView||document.hidden)return;
    const selectors={spells:'#spellCards',conditions:'#conditionCards',weapons:'#weaponCards',gear:'#gearCards',war:'#tree',feats:'#featCards','dnd-feats':'#dndFeatCards',favorites:'#deckV327FavoritesContent',rules:'#deckV327SpellRulesView',character:'#characterSheet'};
    const selector=selectors[name];if(!selector)return;
    revealSubview(selector);
  }
  function revealSubview(selector,{slide=true,direction=0}={}){
    const ms=duration('subview');
    if(!ms)return;
    const offset=direction?`translateX(${direction*10}px)`:'translateY(3px)';
    const frames=slide?[{opacity:.88,transform:offset},{opacity:1,transform:'none'}]:[{opacity:.88},{opacity:1}];
    for(const node of document.querySelectorAll(selector)){
      if(!node.closest('[hidden],[inert],[aria-hidden="true"]'))animateNode(node,frames,ms);
    }
  }
  function switchSubview(change,selector,options){
    if(commitDepth||document.hidden)return change();
    finishTraversal();
    cancelMotion();
    commitDepth++;
    let result;
    try{result=change();}finally{commitDepth--;}
    if(result!==false)revealSubview(selector,options);
    return result;
  }
  function cancelMotion(){
    ++motionEpoch;activeView?.skipTransition();activeView=null;pendingCommit=null;
    for(const animation of localAnimations.values())animation.cancel();localAnimations.clear();
    delete document.documentElement.dataset.deckTransition;
  }
  function finishTraversal(){if(pendingCommit?.traversal)pendingCommit.apply();}
  function transition(change,options={}){
    if(commitDepth)return change();
    finishTraversal();
    if(!options.kind&&options.target===page()){cancelMotion();return Promise.resolve(change());}
    // Skip stale snapshot work rather than queueing user actions behind animations.
    cancelMotion();const epoch=motionEpoch,from=page(),to=options.target||from;
    const kind=options.kind||(from==='home'&&to!=='home'?'open':to==='home'&&from!=='home'?'close':'page');
    const direction=options.direction||(kind==='close'?-1:kind==='open'?1:pageOrder.indexOf(to)>=pageOrder.indexOf(from)?1:-1);
    const easing=getComputedStyle(document.documentElement).getPropertyValue(kind==='workspace'?'--arc-ease-workspace':'--arc-ease-navigate').trim()||(kind==='workspace'?'cubic-bezier(.4,0,.2,1)':'cubic-bezier(.35,0,.2,1)');
    const backFade=Boolean(options.back||kind==='close');
    const ms=backFade?Math.min(180,duration('close')):duration(kind);
    let committed=false,result;
    const commit=()=>{
      if(epoch!==motionEpoch||committed)return result;
      committed=true;pendingCommit=null;commitDepth++;
      try{result=change();}finally{commitDepth--;}
      return result;
    };
    if(backFade||kind!=='workspace'||!started||!ms||document.hidden||typeof document.startViewTransition!=='function'){
      commit();
      if(result!==false&&started&&ms&&!document.hidden){
        const active=activeNode();
        if(backFade){
          // Commit first so the destination owns input immediately. Leave the
          // backdrop visible and fade only the destination content.
          animateNode(active,[{opacity:.86},{opacity:1}],ms,undefined,'ease-out');
        }else if(kind==='workspace')animateNode(active,[{opacity:.65,transform:`translateX(${direction*24}px)`},{opacity:1,transform:'translateX(0)'}],Math.min(ms,320),undefined,easing);
        else{
          const distance=direction*(ms<=120?6:14);
          if(to==='home'){
            const cards=[...active?.querySelectorAll('.deck-v275-front-card-grid > button')||[]];
            for(const [index,card] of cards.entries()){
              const row=location().workspace==='compendium'?Math.floor(index/2):Math.min(index,2);
              animateNode(card,[{opacity:.7,translate:'0 9px',scale:.975},
                {opacity:.7,translate:'0 9px',scale:.975,offset:row*.14+.01},
                {opacity:1,translate:'none',scale:1}],Math.min(ms,260),undefined,easing);
            }
          }else{
            // The catalogue is usable on its first frame. Animate its header
            // without making the whole scrolling list a transition layer.
            const largeCatalogue=['dnd-spells','spells','weapons'].includes(to);
            const surface=largeCatalogue?active?.querySelector('.arcane-v5-page-masthead'):active;
            animateNode(surface,[{opacity:.82,transform:`translateX(${distance}px)`},
              {opacity:1,transform:'none'}],Math.min(ms,230),undefined,easing);
          }

        }
      }
      return Promise.resolve(result);
    }
    document.documentElement.dataset.deckTransition=kind;
    const update=()=>{if(epoch===motionEpoch)commit();};
    pendingCommit={apply:commit,traversal:options.traversal};
    let view;
    try{view=document.startViewTransition(update);activeView=view;}catch(_){commit();delete document.documentElement.dataset.deckTransition;return Promise.resolve(result);}
    view.ready.then(()=>{
      if(epoch!==motionEpoch)return;
      const root=document.documentElement;
      const play=(pseudo,frames)=>root.animate(frames,{duration:ms,easing,fill:'both',pseudoElement:pseudo});
      // Restore full-width travel with opaque artwork. A one-pixel overlap
      // covers antialiasing at the snapshot join without feathering the scenery.
      const restrained=ms<=120;
      const offset=sign=>restrained?`translateX(${12*sign}%)`:`translateX(calc(${100*sign}% ${sign>0?'-':'+'} 1px))`;
      play('::view-transition-old(root)',[{opacity:1,transform:'translateX(0)'},{opacity:restrained?0:1,transform:offset(-direction)}]);
      play('::view-transition-new(root)',[{opacity:restrained?0:1,transform:offset(direction)},{opacity:1,offset:.8},{opacity:1,transform:'translateX(0)'}]);
    }).catch(()=>{/* Unsupported snapshots fall back to the committed view. */});
    const finish=()=>{
      if(epoch!==motionEpoch)return;
      activeView=null;
      delete document.documentElement.dataset.deckTransition;
    };
    view.finished.then(finish,finish);
    return view.updateCallbackDone.then(async()=>{if(options.waitForFinish)await view.finished.catch(()=>{});return result;});
  }

  function page(){try{return String(typeof activePage!=='undefined'?activePage:document.body?.dataset?.v204Page||'home');}catch(_){return document.body?.dataset?.v204Page||'home';}}
  function mode(){return document.body?.dataset?.v202CharacterMode||'sheet';}
  function location({readScroll=true}={}){
    const current=page(),character=window.DeckCharacter;
    return {page:current,mode:current==='character'?mode():'sheet',workspace:window.DeckMobileShellV204?.getWorkspaceMode?.()||'character',
      ...(readScroll?{scrollY:window.scrollY||0}:{}),
      ...(current==='character'?{characterId:character?.getActiveId?.()||'',section:character?.getLastSheetSection?.()||'identity',sessionView:window.DeckSession?.getView?.()||'character'}:{}),
      ...(current==='spells'?{spellView:window.DeckBrowseModesV327?.getSpellView?.()||'spells'}:{}),
      ...(current==='gear'?{gearSection:window.DeckSimplificationV307?.getGearSection?.()||'upgrades'}:{})};
  }
  function routeKey(value){return JSON.stringify([value.page,value.page==='home'?value.workspace:'',value.page==='character'?[value.characterId||'',value.mode,value.mode==='session'?value.sessionView||'character':value.section||'identity']:'',value.spellView||'',value.gearSection||'']);}
  function same(a,b){return Boolean(a&&b&&routeKey(a)===routeKey(b)&&!a.searchOrigin&&!b.searchOrigin&&a.subview===b.subview&&a.view===b.view);}
  const chapterSelector='#characterSheet > :is([data-character-chapter-section],.character-panel,.character-spellcasting-bundle-v83,.character-rules-panel):not([hidden])';
  function switchCharacterSection(change,direction){
    return switchSubview(change,chapterSelector,{direction});
  }
  function focusSelector(){
    const node=document.activeElement;
    if(!node)return '';
    const scope=activeNode(),inside=scope?.contains?.(node),section=node.closest?.('[data-character-section]');
    if(!inside&&!section&&!node.closest?.('#deckHomeActions'))return '';
    const escape=value=>window.CSS?.escape?.(String(value))||String(value).replace(/[^a-zA-Z0-9_-]/g,'');
    if(section)return `[data-character-section="${escape(location().section||section.dataset.characterSection)}"]`;
    if(node.id)return '#'+escape(node.id);
    if(page()==='favorites')for(const [attribute,key] of [['data-v327-favorite-open','v327FavoriteOpen'],['data-favorite-key','favoriteKey'],['data-v327-favorites-filter','v327FavoritesFilter']])if(node.dataset?.[key]!==undefined)return `#deckV327FavoritesPage [${attribute}="${escape(node.dataset[key])}"]`;
    const feature=node.closest?.('[data-progression-feature-id]');if(feature)return `[data-progression-feature-id="${escape(feature.dataset.progressionFeatureId)}"] summary`;
    const gear=node.closest?.('[data-v307-gear-id]');
    if(gear){
      const control=node.hasAttribute('data-favorite-type')?'[data-favorite-type]':'[data-v307-gear-toggle]';
      return `[data-v307-gear-id="${escape(gear.dataset.v307GearId)}"] ${control}`;
    }
    const card=node.closest?.('[data-v212-inline-item],[data-dnd-spell-id],[data-dnd-feat-id],.deck-feat-card');
    if(card){
      const root=card.id?'#'+escape(card.id):`[data-v212-inline-item="${escape(card.dataset.v212InlineItem)}"]`;
      const action=['data-favorite-type','data-dnd-edition','data-dnd-feat-edition','data-spell-add'].find(attribute=>node.hasAttribute(attribute));
      const disclose=card.dataset.dndSpellId?'data-dnd-disclose':card.dataset.dndFeatId?'data-dnd-feat-disclose':'data-v212-inline-toggle';
      const toggle=!action&&node.classList.contains('deck-entry-disclosure-toggle')?'.deck-entry-disclosure-toggle':'';
      return `${root} [${action||disclose}]${toggle}`;
    }
    for(const [attribute,key] of [['data-session-view','sessionView'],['data-v327-spell-view','v327SpellView'],['data-v275-character-destination','v275CharacterDestination'],['data-v265-page','v265Page'],['data-v265-action','v265Action'],['data-deck-page-search','deckPageSearch']])if(node.dataset?.[key])return `[${attribute}="${escape(key==='sessionView'?location().sessionView:key==='featView'?location().featView:key==='v327SpellView'?location().spellView:node.dataset[key])}"]`;
    return '';
  }
  const catalogue=active=>window.DeckLibrary?.service(active);
  function captureContext(){
    const current=location();
    const node=document.activeElement,focus=focusSelector();
    const selection=focus&&node.matches('input[type="search"],input[type="text"],textarea')
      ?[node.selectionStart,node.selectionEnd,node.selectionDirection]:undefined;
    return catalogue(current.page)?.getJump?.()?.context||{...current,focus,selection};
  }
  function rememberContext(value=captureContext()){
    const key=routeKey(value);contexts.delete(key);contexts.set(key,value);
    while(contexts.size>MAX_CONTEXTS)contexts.delete(contexts.keys().next().value);
    return value;
  }
  function restoreRouteFocus(node,selection){
    if(!node)return;
    restoringFocus=true;
    try{
      node.focus({preventScroll:true});
      if(selection&&typeof selection[0]==='number')node.setSelectionRange?.(...selection);
    }finally{restoringFocus=false;}
  }
  function restoreContext(value,{focus=false,reset=true}={}){
    if(suppress&&!value)return false;
    const current=location({readScroll:false}),saved=value||contexts.get(routeKey(current));
    if(saved&&(saved.characterId&&saved.characterId!==current.characterId))return false;
    if(saved&&routeKey(saved)!==routeKey(current))return false;
    if(saved||reset){
      // The browser clamps the target to the new scroll range.
      const top=Math.max(0,Number(saved?.scrollY)||0);
      if(Math.abs(window.scrollY-top)>1||window.scrollX!==0)window.scrollTo({top,left:0,behavior:'instant'});
    }
    if(focus&&saved){let target=null;try{target=saved.focus?document.querySelector(saved.focus):null;}catch(_){}if(visible(target)&&!target.closest?.('[hidden],[inert],[aria-hidden="true"]'))restoreRouteFocus(target,saved.selection);}
    return Boolean(saved);
  }
  function routeAt(index){return routes[index-firstRoute];}
  function previousRoute(){return routeAt(routeIndex-1);}
  function historyMarker(index){return {deckRoute:{owner:historyOwner,index}};}
  function push(value){
    if(!value?.page||same(previousRoute(),value))return;
    if(historyEnabled){
      try{history.pushState(historyMarker(routeIndex+1),'');}
      catch(_){historyEnabled=false;}
    }
    routes.splice(routeIndex-firstRoute,routes.length,value);
    routeIndex++;
    if(routes.length>MAX_STACK){routes.shift();firstRoute++;}
  }
  function beforePageChange(from,to){
    if(!commitDepth)cancelMotion();if(suppress||!from||from===to)return;
    const previous=rememberContext({...captureContext(),page:String(from),origin:String(from)==='home'?homeSelector(to):null});
    capturePrevious(location());
    if(!suppress)push(previous);
  }
  function beforeModeChange(from,to){
    if(suppress||page()!=='character'||!from||from===to)return;
    if(!commitDepth)cancelMotion();const previous=rememberContext({...location(),mode:String(from),focus:focusSelector()});capturePrevious(previous);push(previous);
  }
  function beforeSubviewChange(subview,from,to,{history=true}={}){
    if(suppress||from===to)return;const previous=rememberContext({...location(),focus:focusSelector()});capturePrevious(previous);if(history)push({...previous,subview,view:from});
  }
  function beforeWorkspaceChange(from,to){
    if(suppress||from===to)return;
    const previous={...location(),workspace:from};
    capturePrevious(previous);
    if(previous.page==='home')push(rememberContext({...previous,focus:focusSelector()}));
  }
  function capturePrevious(value){
    if(!previousLocation){
      const {focus,origin,...route}=value;
      previousLocation=route;
    }
  }
  function afterLocationChange(){
    if(suppress||locationQueued)return;
    locationQueued=true;
    requestAnimationFrame(()=>{
      locationQueued=false;
      const current=location(),previous=previousLocation||lastLocation;
      previousLocation=null;
      lastLocation=current;
      window.DeckSessionDockV233?.sync?.();
      if(previous&&routeKey(previous)===routeKey(current)&&previous.workspace===current.workspace)return;
      window.dispatchEvent(new CustomEvent('deck:navigation-change',{detail:{...current,previous}}));
    });
  }
  function setPage(target,{animate=false}={}){
    const next=pageOrder.includes(target)||target==='help'?target:'home';
    const commit=()=>{
      finishTraversal();
      const from=page();
      beforePageChange(from,next);
      if(from!==next)catalogue(from)?.endJump?.();
      activePage=next;
      renderMasterPage();
      window.DeckMobileShellV204?.sync?.();
      if(from!==next)restoreContext(undefined,{focus:true});
      afterLocationChange();
    };
    return animate?transition(commit,{target:next}):commit();
  }
  function visible(node){if(!node?.isConnected)return false;const rect=node.getBoundingClientRect?.(),style=getComputedStyle(node);return Boolean(rect&&rect.width>0&&rect.height>0&&style.display!=='none'&&style.visibility!=='hidden');}
  function clearTransitionState(){cancelMotion();}
  function closeEditorSurface(){const editor=document.getElementById('deckV307DmEditor');if(!editor||editor.hidden)return false;const menu=editor.querySelector('.deck-v398-editor-more');if(menu?.open)menu.open=false;else window.DeckHomebrew?.close?.();return true;}
  function closePill(){const pill=document.getElementById('deckV230CompendiumPill');if(!pill?.classList.contains('is-open'))return false;window.DeckMobileShellV204?.closeCompendiumPill?.();document.querySelector('#deckV204BottomNav [data-v204-destination="compendium"]')?.focus?.({preventScroll:true});return true;}
  function inlineSurface(){return document.querySelector('.multi-picker.is-open,.level-picker.is-open,.build-slot-picker.is-open,.export-menu.is-open,.character-custom-select.is-open,.v89-tool-select.is-open,#v112MobileTools.is-open,#mobileSectionMenuV109.is-open');}
  function closeSurface(){const node=window.DeckOverlays?.top?.();if(node)return window.DeckOverlays.close(node,{reason:'back'});const open=inlineSurface();if(!open)return false;try{window.closeAllMultiPickers?.();}catch(_){}open.classList.remove('is-open');open.querySelector('[aria-expanded="true"]')?.setAttribute('aria-expanded','false');return true;}
  function activeDetail(){
    const scope=document.querySelector('.site-page.is-active,#characterPage.is-active')||document;
    // The Original spell text panel mirrors Normal/Simple, so it is not a Back destination.
    const selector='.deck-v214-transform-list-item.is-open,.deck-v214-transform-list-item.is-opening,details[open]:not(.deck-spell-normal-text)';
    return [...scope.querySelectorAll(selector)].reverse().find(node=>!node.closest('#deckV233SessionActionSheet')&&visible(node));
  }
  function closeDetail(){
    const detail=activeDetail();if(!detail)return false;
    const header=detail.querySelector(':scope > .deck-entry-header');
    const toggle=header?.querySelector(':is(.deck-entry-disclosure-toggle,.deck-entry-card-toggle)')||
      detail.querySelector('[data-dnd-disclose],[data-dnd-feat-disclose],[data-v307-gear-toggle],[data-v212-inline-toggle]');
    const summary=toggle||detail.querySelector('summary');
    if(toggle)toggle.click();else{detail.open=false;detail.classList.remove('is-open','is-opening');}
    summary?.focus?.({preventScroll:true});
    return true;
  }
  function focusFor(previous){const workspace=previous.workspace||'character';return document.querySelector(`#deckV204BottomNav [data-v275-workspace="${workspace}"]`);}
  function restoreRoute(index,{animate=true}={}){
    const previous=routeAt(index);
    if(!previous)return false;
    const returning=index<routeIndex;
    const workspaceReturn=previous.page==='home'&&page()==='home'&&previous.workspace!==location().workspace;
    const commit=()=>{capturePrevious(location());
      routes[routeIndex-firstRoute]=rememberContext();
      routeIndex=index;
      suppress=true;try{
      if(previous.page!==page())setPage(previous.page);
      else catalogue(previous.page)?.endJump?.({rebuild:true});
      if(previous.page==='home'&&previous.workspace)window.DeckMobileShellV204?.setWorkspaceMode?.(previous.workspace);
      if(previous.page==='character'){
        window.DeckCharacterWorkspaceV202?.setMode?.(previous.mode||'sheet');
        if(previous.mode!=='session'&&previous.section)window.DeckCharacterWorkspaceV202?.onSectionSelected?.(previous.section);
      }
      if(previous.page==='spells'&&(previous.spellView||previous.subview==='spell-view'))window.DeckBrowseModesV327?.setSpellView?.(previous.spellView||previous.view);
      if(previous.page==='gear'&&(previous.gearSection||previous.subview==='gear-section'))window.DeckSimplificationV307?.setGearSection?.(previous.gearSection||previous.view);
      if(previous.page==='character'&&previous.mode==='session'&&previous.sessionView)window.DeckSession?.setView?.(previous.sessionView);
      restoreContext({...location(),...previous});
      let target=null,selection;
      for(const selector of [previous.focus,previous.origin]){
        if(!selector)continue;
        try{target=document.querySelector(selector);}catch(_){}
        if(visible(target)&&!target.closest('[hidden],[inert],[aria-hidden="true"]')){
          if(selector===previous.focus)selection=previous.selection;
          break;
        }
        target=null;
      }
      if(!visible(target))target=focusFor(previous);restoreRouteFocus(target,selection);
      if(returning&&previous.searchOrigin)window.DeckSearch?.restore(previous.searchOrigin);
    }finally{suppress=false;afterLocationChange();}};
    if(!animate){
      commitDepth++;
      try{commit();}finally{commitDepth--;}
    }else transition(commit,{traversal:true,back:returning,target:previous.page,kind:workspaceReturn?'workspace':previous.page===page()?'page':undefined,direction:workspaceReturn?(previous.workspace==='compendium'?1:-1):-1}).catch(error=>console.error('[DeckNavigation] Back failed',error));
    return true;
  }
  function hasModalSurface(){const node=window.DeckOverlays?.top?.();return Boolean(node?.matches?.('dialog[open]')&&node.getAttribute?.('aria-modal')!=='false');}
  function nextAction(){if(hasModalSurface())return'sheet';if(document.getElementById('deckV307DmEditor')&&!document.getElementById('deckV307DmEditor').hidden)return'editor';if(document.getElementById('deckV230CompendiumPill')?.classList.contains('is-open'))return'pill';if(window.DeckOverlays?.top?.()||inlineSurface())return'sheet';const jump=catalogue(page())?.getJump?.();if(jump)return jump.returnToSource&&previousRoute()?'page':'detail';if(previousRoute()?.searchOrigin)return'page';if(activeDetail())return'detail';return previousRoute()?'page':'exit';}
  function dismissBackSurface(){
    const action=nextAction();
    if(action==='sheet')return closeSurface();
    if(action==='editor')return closeEditorSurface();
    if(action==='pill')return closePill();
    if(action!=='detail')return false;
    const service=catalogue(page());
    return service?.getJump?.()?service.endJump({restore:true}):closeDetail();
  }
  function validBackIndex(index){
    const activeId=window.DeckCharacter?.getActiveId?.();
    while(index>=firstRoute){
      const entry=routeAt(index);
      if(entry&&(!entry.characterId||entry.characterId===activeId))return index;
      index--;
    }
    return -1;
  }
  function back(){
    if(backRequested)return true;
    finishTraversal();
    if(pendingCommit){cancelMotion();return true;}
    if(dismissBackSurface())return true;
    const target=validBackIndex(routeIndex-1);
    if(target<0)return false;
    if(historyEnabled){
      backRequested=true;
      try{history.go(target-routeIndex);return true;}
      catch(_){backRequested=false;historyEnabled=false;}
    }
    return restoreRoute(target);
  }
  function onHistoryTraversal(event){
    const marker=event.state?.deckRoute;
    if(!historyEnabled||marker?.owner!==historyOwner)return;
    const requested=backRequested;
    backRequested=false;
    const index=marker.index;
    finishTraversal();
    if(index===routeIndex)return;
    // Browser Back may have a system preview even when the flag is absent.
    // Only an explicit Deck Back can own a fade on a history traversal.
    const animate=requested&&event.hasUAVisualTransition!==true;
    cancelMotion();
    if(index<routeIndex){
      // Browser Back still dismisses an open surface first. Restore the current
      // history position without also traversing or rendering another route.
      if(!requested&&index===routeIndex-1&&dismissBackSurface()){
        try{history.pushState(historyMarker(routeIndex),'');}
        catch(_){historyEnabled=false;}
        return;
      }
      const target=validBackIndex(index);
      if(target>=0&&target!==index){history.go(target-index);return;}
      if(target<0){
        if(index<firstRoute&&window.navigation?.canGoBack){history.back();return;}
        try{history.replaceState(historyMarker(index),'');}catch(_){}
        routes.length=0;
        firstRoute=routeIndex=index;
        suppress=true;
        try{setPage('home');}finally{suppress=false;afterLocationChange();}
        return;
      }
      restoreRoute(target,{animate});
    }else if(routeAt(index)){
      restoreRoute(index,{animate});
    }
  }

  function navigate(target,options={}){return transition(()=>{const from=location();const previous=rememberContext({...captureContext(),origin:from.page==='home'?homeSelector(target.page,target.mode):null});capturePrevious(from);if(options.remember!==false)push(options.searchOrigin?{...previous,searchOrigin:options.searchOrigin}:previous);suppress=true;try{setPage(target.page);if(target.page==='home'&&target.workspace)window.DeckMobileShellV204?.setWorkspaceMode?.(target.workspace);if(target.page==='character'&&target.mode)window.DeckCharacterWorkspaceV202?.setMode?.(target.mode);const saved=contexts.get(routeKey(location()));if(saved)restoreContext(saved);else window.scrollTo({top:0,left:0,behavior:'instant'});}finally{suppress=false;afterLocationChange();}return location();},{target:target.page,waitForFinish:options.waitForFinish});}
  function start(){
    if(started)return;
    started=true;lastLocation=location();
    document.addEventListener('pointerdown',()=>{if(activeView&&!pendingCommit)cancelMotion();},true);
    document.addEventListener('visibilitychange',()=>{if(document.hidden){pendingCommit?.apply();cancelMotion();}});
    window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change',()=>{pendingCommit?.apply();cancelMotion();});
    window.addEventListener('deck:ui-preferences-changed',()=>{if(!duration('page')){pendingCommit?.apply();cancelMotion();}});
    try{
      history.scrollRestoration='manual';
      history.replaceState({...history.state,...historyMarker(routeIndex)},'');
      historyEnabled=true;
      window.addEventListener('popstate',onHistoryTraversal);
    }catch(_){}
  }
  const api=Object.freeze({getVersion:()=>VERSION,transition,switchSubview,switchCharacterSection,feedback,feedbackNode,updateVisibleResults,motionDuration:duration,markDestination,beforeSubviewChange,beforeWorkspaceChange,restoreContext,start,armHistory:start,navigate,setPage,back,beforeModeChange,afterLocationChange,nextAction,getLocation:location,captureContext,getStack:()=>routes.slice(0,routeIndex-firstRoute),isRestoringFocus:()=>restoringFocus,isTransitioning:()=>Boolean(activeView||pendingCommit),clearTransitionState});window.DeckNavigation=api;window.DeckNavigationV233=api;window.DeckApp?.provide?.('navigation',api);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
(()=>{
  'use strict';
  const VERSION=window.DeckRelease.version;
  const escClass=value=>String(value||'').trim().replace(/[^a-zA-Z0-9_-]+/g,'-');
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const classNames=value=>String(value||'').trim().split(/\s+/).filter(Boolean).map(escClass).join(' ');
  const DAMAGE_TERMS=Object.freeze(['Acid','Bludgeoning','Blood','Cold','Fire','Force','Lightning','Necrotic','Piercing','Poison','Psychic','Radiant','Slashing','Thunder']);
  const CONDITION_TERMS=Object.freeze(['Bleeding','Blinded','Burning','Charmed','Chilled','Corroded','Deafened','Exhaustion','Feebleminded','Frightened','Frozen','Grappled','Incapacitated','Invisible','Paralyzed','Petrified','Poisoned','Prone','Restrained','Sapped','Soaked','Stunned','Unconscious']);
  const ABILITY_CLASSES=Object.freeze({strength:'strength',str:'strength',dexterity:'dexterity',dex:'dexterity',constitution:'constitution',con:'constitution',intelligence:'intelligence',int:'intelligence',wisdom:'wisdom',wis:'wisdom',charisma:'charisma',cha:'charisma'});
  const SEMANTIC_CLASSES='spell-damage|spell-condition|spell-save-highlight|deck-ability-highlight|deck-mechanic-highlight';
  const mechanicRules=Object.freeze([
    [/\bSpell Save DC\b/gi,'save-dc'],[/\bDeath Sav(?:es?|ing Throws?)\b/gi,'saving-throw'],
    [/\bSpell Attack (?:Rolls?|Modifiers?)\b/gi,'attack-roll'],[/\bOpportunity Attacks?\b/gi,'attack-roll'],
    [/\b(?:Magic|Attack|Dodge|Dash|Disengage|Ready|Hide|Help|Study|Search|Influence|Utilize) Actions?\b/gi,'action'],
    [/\b(?:Short or Long Rest|Short Rest|Long Rest)\b/gi,'recharge'],
    [/\b(?:Total|Half|Three-Quarters) Cover\b/gi,'defense'],
    [/\b(?:Heavily Obscured|Lightly Obscured|Bright Light|Dim Light|Line of Sight|Truesight|Blindsight|Tremorsense|Darkvision)\b/gi,'visibility'],
    [/\b(?:Flying|Climbing|Swimming|Burrowing|Climb|Swim|Burrow) Speed\b/gi,'speed'],
    [/\b(?:Passive Perception|D20 Tests?)\b/gi,'ability-check'],
    [/\b(?:Ritual Casting|as a Ritual|cast a Ritual)\b/gi,'ritual'],
    [/\bProficiency Bonus\b/gi,'proficiency-bonus'],[/\bPB\b/g,'proficiency-bonus'],[/\bproficien(?:cy|t)\b/gi,'proficiency'],[/\bExpertise\b/gi,'expertise'],
    [/\bSaving Throws?\b/gi,'saving-throw'],[/\bSaves? DC\b/gi,'save-dc'],[/\b(?:failed|successful|repeat|repeats|make|makes|reroll) (?:the |a |its )?saves?\b/gi,'saving-throw'],[/\bAbility Scores?\b/gi,'ability-score'],[/\b(?:Spellcasting )?Ability Checks?\b/gi,'ability-check'],[/\bSkill Checks?\b/gi,'skill-check'],
    [/\bArmor Class\b|\bAC\b/g,'armor-class'],[/\bDifficulty Class\b|\bDC\b/g,'difficulty-class'],[/\bTemporary Hit Points?\b|\bTemp(?:orary)? HP\b/gi,'temporary-hit-points'],[/\bHit Points?\b|\bHP\b/g,'hit-points'],
    [/\bAttack Rolls?\b/gi,'attack-roll'],[/\bDamage Rolls?\b/gi,'damage-roll'],[/\bSpell Slots?\b/gi,'spell-slot'],[/\bHit Dice?\b/gi,'hit-die'],
    [/\bBonus Actions?\b/gi,'bonus-action'],[/\bReactions?\b/gi,'reaction'],[/\bActions?\b/g,'action'],[/\bCritical Hits?\b/gi,'critical-hit'],
    [/\bAdvantage\b/gi,'advantage'],[/\bDisadvantage\b/gi,'disadvantage'],[/\bResistance\b/gi,'resistance'],[/\bVulnerability\b/gi,'vulnerability'],[/\bImmunity\b|\bImmune\b/gi,'immunity'],
    [/\bConcentration\b/gi,'concentration'],[/\bBloodied\b/gi,'bloodied'],[/\bDifficult Terrain\b/gi,'difficult-terrain'],[/\b(?:regain|heal(?:ed|ing|s)?)\b/gi,'healing'],[/\bInitiative\b/gi,'initiative'],[/\bSpeed\b/g,'speed']
  ]);
  const damagePattern=new RegExp(`\\b(${DAMAGE_TERMS.join('|')})(\\s+damage)?\\b`,'gi');
  // Protect an entire unambiguous roll before processing individual terms.
  const damageType=DAMAGE_TERMS.join('|');
  const diceAmount=String.raw`\d+\s*d\s*\d+(?:\s*[/–]\s*\d+\s*d\s*\d+)*`;
  const modifierAmount=String.raw`(?:\s*(?:\+|−|-|plus|minus)\s*(?:\d+|(?:your |the )?(?:spellcasting ability|Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) modifier|(?:the )?spell(?:’s|'s)? level|L))*`;
  const typedDamagePattern=new RegExp(String.raw`(?<![\w/])(?:${diceAmount}${modifierAmount}|\d+)\s+(?:(?:additional|extra)\s+)?(${damageType})(?:\s+damage\b(?!\s*(?:,|and|or)\s+(?:${damageType})\b)|(?=[.;:!?)]|$|\s+(?:on (?:a |each )?hit|on (?:a )?(?:failure|success)|per hit)\b|\s+(?:plus|and)\s+(?:${diceAmount}${modifierAmount}|\d+)\s+(?:${damageType})\b))`,'gi');
  const reverseDamagePattern=new RegExp(String.raw`\b(${damageType})\s+damage\s+equal to\s+${diceAmount}${modifierAmount}(?![\w/]|\s*(?:,|or|and)\s+(?:${damageType})\b)`,'gi');
  const abilityRollPattern=/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma|STR|DEX|CON|INT|WIS|CHA)\s+(?:\([A-Za-z][A-Za-z '’-]*\)\s+)?(?:saving throws?|saves?|(?:ability |skill )?checks?)\b(?!\s+DC\b)/gi;
  const reverseSavePattern=/\b(?:save|saves)\s+(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\b/gi;
  const namedSkillPattern=/\b(?:Acrobatics|Animal Handling|Arcana|Athletics|Deception|History|Insight|Intimidation|Investigation|Medicine|Nature|Perception|Performance|Persuasion|Religion|Sleight of Hand|Stealth|Survival) checks?\b/gi;
  const conditionPattern=new RegExp(`\\b(${CONDITION_TERMS.join('|')})(\\s+condition)?\\b`,'gi');
  const semanticSkipPattern=new RegExp(`(?:class=["'][^"']*(?:${SEMANTIC_CLASSES})|data-deck-semantic=)`,'i');
  function semanticClass(value){return String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
  function protect(markup,saved){const token=`@@DECKTERM${saved.length}@@`;saved.push(markup);return token}
  // Presentation only: retain stored rules and conditional recharge clauses verbatim.
  function compactUses(value){
    const period='(?:short or long rest|long or short rest|short rest|long rest|rest|day|combat)', count='(?:Attack Modifier|Proficiency Bonus|PB|Strength modifier|Dexterity modifier|Constitution modifier|Intelligence modifier|Wisdom modifier|Charisma modifier)';
    const title=text=>text.replace(/\b\w+/g,word=>/^(or)$/i.test(word)?word.toLowerCase():word[0].toUpperCase()+word.slice(1).toLowerCase()).replace(/\bPb\b/g,'PB');
    const badge=(n,p)=>`(${title(n)}/${title(p)})`;
    return String(value??'')
      .replace(new RegExp(`\\bA number of times per (${period}) equal to (?:your )?(${count})`,'gi'),(_,p,n)=>badge(n,p))
      .replace(new RegExp(`\\b(?:your )?(${count}) times per (${period})`,'gi'),(_,n,p)=>badge(n,p))
      .replace(new RegExp(`\\b(once|twice|[0-9]+ times) per (${period})`,'gi'),(_,n,p)=>badge(/^once$/i.test(n)?'1':/^twice$/i.test(n)?'2':n.split(' ')[0],p));
  }
  function highlightSegment(segment,{preserveText=false,inheritedDamageType=null}={}){
    if(!segment)return segment;
    const saved=[];
    let result=preserveText?String(segment):compactUses(segment);
    result=result.replace(/\b(?:Wall of (?:Force|Fire|Ice)|Burning Hands|Ray of (?:Frost|Sickness)|Fire Bolt|Poison Spray|Cone of Cold|Chill Touch|Acid Splash)\b/g,
      match=>protect('<span class="deck-rules-reference">'+match+'</span>',saved));
    const damageMarkup=(match,type)=>protect('<span class="spell-damage spell-damage--'+semanticClass(type)+'" data-deck-semantic="damage">'+match+'</span>',saved);
    result=result.replace(typedDamagePattern,damageMarkup).replace(reverseDamagePattern,damageMarkup);
    if(inheritedDamageType&&DAMAGE_TERMS.some(type=>semanticClass(type)===inheritedDamageType)){
      // Only a dice expression explicitly attached to damage inherits a type.
      // Slot counts, radius, healing, generic rolls and multi-purpose dice do not.
      const amount=String.raw`(?:\+\s*)?${diceAmount}${modifierAmount}`;
      const afterDamage=new RegExp(String.raw`(\bdamage\s+(?:increases? by|rises by|is increased by|becomes|of)\s+)(${amount})`,'gi');
      const beforeDamage=new RegExp(String.raw`(?<![\w/])(${amount.trim()})(\s+(?:(?:additional|extra)\s+)?damage\b)`,'gi');
      result=result.replace(afterDamage,(_,prefix,roll)=>prefix+damageMarkup(roll,inheritedDamageType));
      result=result.replace(beforeDamage,(_,roll,suffix)=>damageMarkup(roll+suffix,inheritedDamageType));
    }

    const rollMarkup=(match,ability)=>protect('<span class="deck-ability-highlight deck-ability-highlight--'+ABILITY_CLASSES[ability.toLowerCase()]+'" data-deck-semantic="ability-roll">'+match+'</span>',saved);
    result=result.replace(abilityRollPattern,rollMarkup).replace(reverseSavePattern,rollMarkup);
    result=result.replace(namedSkillPattern,match=>protect('<span class="deck-mechanic-highlight deck-mechanic-highlight--skill-check" data-deck-semantic="mechanic">'+match+'</span>',saved));
    result=result.replace(/(?<![\w+−–-])[+−–-]\d+(?=\s+(?:bonus\s+|penalty\s+)?(?:to\s+)?(?:AC|Armor Class|attack|damage|saving throw|save|speed|feet|Hit Points?|HP)\b)/gi,
      match=>protect('<span class="deck-mechanic-highlight deck-mechanic-highlight--modifier" data-deck-semantic="modifier">'+match+'</span>',saved));
    result=result.replace(damagePattern,(match,type,suffix='',offset,whole)=>{
      const before=whole.slice(Math.max(0,offset-100),offset);
      const after=whole.slice(offset+match.length,offset+match.length+100);
      const resistance=/\b(?:resistan(?:ce|t)|immun(?:ity|e)|vulnerab(?:ility|le))\s+to\s+(?:[\w\s,/-]+\s+)?$/i.test(before)
        && !/[.!?;]/.test(before.trim().split(/\bto\b/i).at(-1));
      const damageList=/^(?:(?:\s*,\s*|\s+(?:and|or)\s+)[A-Za-z]+){1,13}\s+damage\b/i.test(after);
      const bareType=whole.trim().toLowerCase()===type.toLowerCase();
      if(!(suffix||resistance||damageList||bareType))return match;
      return protect('<span class="spell-damage spell-damage--'+semanticClass(type)+'" data-deck-semantic="damage">'+match+'</span>',saved);
    });
    result=result.replace(conditionPattern,(match,name,suffix='',offset,whole)=>{
      const before=whole.slice(Math.max(0,offset-80),offset);
      const after=whole.slice(offset+match.length,offset+match.length+40);
      if(/^(?:Invisible|Frozen|Burning)$/i.test(name)&&/^\s+(?:barrier|wall|eye|force|sensor|object|water|ground|surface|building|flame|weapon|shield)\b/i.test(after)&&!suffix)return match;
      const applied=/\b(?:become[sd]?|is|are|has|have|remains?|be|being|gains?|ends?|from|to|while|until|causes?)\s+(?:the\s+)?$/i.test(before);
      const explicit=suffix||/^\s+(?:Tier\s+)?(?:III|II|I|[1-3])\b/i.test(after)||/^(?:Condition|tier)\b/i.test(after.trim());
      const emphatic=/^[A-Z]/.test(name)&&!/\b(?:starts?|start(?:ed|ing)|keeps?)\s+$/i.test(before)&&offset>0;
      if(!(explicit||applied||emphatic||whole.trim()===name))return match;
      return protect('<span class="spell-condition spell-condition--'+semanticClass(name)+'" data-deck-semantic="condition">'+match+'</span>',saved);
    });
    result=result.replace(/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\b/gi,(match)=>protect(`<span class="deck-ability-highlight deck-ability-highlight--${ABILITY_CLASSES[match.toLowerCase()]}" data-deck-semantic="ability">${match}</span>`,saved));
    result=result.replace(/\b(STR|DEX|CON|INT|WIS|CHA)\b/g,(match)=>protect(`<span class="deck-ability-highlight deck-ability-highlight--${ABILITY_CLASSES[match.toLowerCase()]}" data-deck-semantic="ability">${match}</span>`,saved));
    mechanicRules.forEach(([pattern,kind])=>{result=result.replace(pattern,match=>protect(`<span class="deck-mechanic-highlight deck-mechanic-highlight--${kind}" data-deck-semantic="mechanic">${match}</span>`,saved))});
    saved.forEach((markup,index)=>{result=result.replaceAll(`@@DECKTERM${index}@@`,markup)});
    return result;
  }
  function highlightHTML(html,options={}){
    const stack=[];let skipDepth=0;
    return String(html||'').split(/(<[^>]+>)/g).map(part=>{
      if(!part)return part;
      if(part[0]!=='<'||part.at(-1)!=='>')return skipDepth?part:highlightSegment(part,options);
      const close=part.match(/^<\/\s*([a-z0-9-]+)/i);
      if(close){for(let index=stack.length-1;index>=0;index--){if(stack[index].tag!==close[1].toLowerCase())continue;const removed=stack.splice(index);removed.forEach(entry=>{if(entry.skip)skipDepth--});break}return part}
      const open=part.match(/^<\s*([a-z0-9-]+)/i);if(!open)return part;
      const tag=open[1].toLowerCase(),voidTag=/^(?:br|hr|img|input|meta|link|source|wbr)$/.test(tag)||/\/\s*>$/.test(part);
      const skip=/^(?:code|pre|script|style|kbd|samp)$/.test(tag)||semanticSkipPattern.test(part);
      if(!voidTag){stack.push({tag,skip});if(skip)skipDepth++}
      return part;
    }).join('');
  }
  function highlightText(value,options){return highlightHTML(esc(value),options)}
  // Plain rules stay authoritative. Emphasis is applied to whole useful units
  // before escaping; neither Markdown nor authored HTML is interpreted here.
  function emphasizeRules(value,options={}){
    const text=String(value??'');
    const pattern=/\b(?:\d+d\d+(?:\s*(?:\+|plus)\s*(?:\d+|your spellcasting ability modifier|your Constitution modifier))?\s+(?:Temporary )?Hit Points|(?:only )?once (?:on )?(?:each of your turns|each turn|per turn)|half (?:the initial )?damage(?: only)?|no (?:damage|effect)|until (?:the (?:start|end) of (?:your|its|the target’s|the target's) next turn|your next turn (?:starts|ends))|maximum (?:20|30)|max (?:20|30))\b|[+−-]\d+\s+(?:AC|Temporary HP|maximum HP|current HP)\b/gi;
    const ranges=[];let used=0;
    for(const match of text.matchAll(pattern)){
      // Keep flavor and ordinary prose quiet; never bold entire paragraphs.
      if(ranges.length>=6||used+match[0].length>Math.max(30,text.length*.34))continue;
      ranges.push([match.index,match.index+match[0].length]);used+=match[0].length;
    }
    let result='',position=0;
    for(const[start,end]of ranges){result+=highlightText(text.slice(position,start),{...options,preserveText:true})+'<strong>'+highlightText(text.slice(start,end),{...options,preserveText:true})+'</strong>';position=end;}
    return result+highlightText(text.slice(position),{...options,preserveText:true});
  }
  function ruleSentences(value){
    return String(value??'').trim().split(/(?<!\b(?:e\.g|i\.e|etc|vs|ft|in|Mr|Ms|Dr)\.)(?<=[.!?])\s+(?=[A-Z])|\n+/).map(part=>part.trim()).filter(Boolean);
  }
  function readingModes(normal,simple){
    return simple&&simple!==normal
      ? '<div class="deck-reading-normal">'+normal+'</div><div class="deck-reading-simple">'+simple+'</div>'
      : normal;
  }
  function rulesList(entries){
    return '<ul class="deck-reading-list">'+entries.map(text=>'<li>'+emphasizeRules(text)+'</li>').join('')+'</ul>';
  }
  const rulesHeading=/^((?:At Higher Levels|Using a Higher-Level Spell Slot|Higher[- ]Slots?|Higher-Level Slot|Cantrip Upgrade|Cantrip Scaling|Scaling|Extinguishing|Failed Save|Successful Save|Failure|Success))\s*[.:]\s*/i;
  function normalizedRulesHeading(label){
    if(/^Cantrip/i.test(label))return 'Cantrip Scaling';
    if(/^(?:At Higher Levels|Using a Higher-Level Spell Slot|Higher[- ]Slots?|Higher-Level Slot)$/i.test(label))return 'Higher-Level Slot';
    return label;
  }
  function rulesText(value,{benefits=false,inheritedDamageType=null}={}){
    const text=String(value??'').replace(/\r\n?/g,'\n'),lines=text.split('\n'),blocks=[];let paragraph=[],bullets=[];
    const inline=part=>{
      const boost=part.match(/^(?:(?:STR|DEX|CON|INT|WIS|CHA|One ability)\b|Increase\b)[^.!?]{0,190}\b(?:maximum|max)\s+\d+\)?[.]?/i);
      if(benefits&&boost)return '<span class="deck-dnd-feat-boost">'+emphasizeRules(boost[0])+'</span>'+emphasizeRules(part.slice(boost[0].length));
      const label=part.match(/^([A-Z][A-Za-z ’'-]{1,38}:)\s*/);
      return label?'<strong>'+highlightText(label[1],{preserveText:true})+'</strong> '+emphasizeRules(part.slice(label[0].length),{inheritedDamageType}):emphasizeRules(part,{inheritedDamageType});
    };
    const flush=()=>{
      if(paragraph.length){
        const content=paragraph.join(' '),heading=content.match(rulesHeading);
        blocks.push('<p>'+(heading?'<strong>'+esc(normalizedRulesHeading(heading[1]))+':</strong> '+inline(content.slice(heading[0].length)):inline(content))+'</p>');
        paragraph=[];
      }
      if(bullets.length){blocks.push('<ul>'+bullets.map(part=>'<li>'+inline(part)+'</li>').join('')+'</ul>');bullets=[];}
    };
    for(let index=0;index<lines.length;index++){
      const line=lines[index],next=lines[index+1]||'';
      if(!line.trim()){if(paragraph.length)flush();continue;}
      if(rulesHeading.test(line.trim())&&(paragraph.length||bullets.length))flush();
      const statStart=/^(?:Tiny|Small|Medium|Large|Huge|Gargantuan)\b.*\b(?:Construct|Undead|Beast|Elemental|Celestial|Fiend|Fey)\b/.test(next)||/^Size\s+(?:HP|Hit Points|AC)\b/i.test(line)||/^d\d+\s/.test(line)||/\S {2,}\S/.test(line);
      if(statStart){flush();blocks.push('<div class="deck-dnd-source-block" tabindex="0" role="region" aria-label="Spell table or stat block">'+highlightText(lines.slice(index).join('\n'),{preserveText:true})+'</div>');break;}
      if(/^[•●-]\s/.test(line.trim())){if(paragraph.length)flush();let bullet=line.trim().replace(/^[•●-]\s+/,'' );while(index+1<lines.length&&lines[index+1].trim()&&!/^[•●-]\s/.test(lines[index+1].trim())&&!rulesHeading.test(lines[index+1].trim()))bullet+=' '+lines[++index].trim();bullets.push(bullet);}
      else{if(bullets.length)flush();if(paragraph.length&&/[.!?]$/.test(paragraph.at(-1))&&/^[A-Z]/.test(line))flush();paragraph.push(line.trim());}
    }
    flush();return blocks.join('');
  }
  function singleDamageType(value){
    const text=String(value??'');
    if(/\b(?:damage types?|chosen type|type of damage|random damage|damage of (?:a|the) type)\b/i.test(text))return null;
    const ambiguous=new RegExp(String.raw`\b(?:${damageType})(?:\s+damage)?\s*(?:,|or|and)\s*(?:${damageType})\b`,'i');
    if(ambiguous.test(text))return null;
    const types=new Set([...text.matchAll(damagePattern)].filter(match=>match[2]).map(match=>semanticClass(match[1])));
    for(const pattern of [typedDamagePattern,reverseDamagePattern])for(const match of text.matchAll(pattern))types.add(semanticClass(match[1]));
    return types.size===1?[...types][0]:null;
  }
  function annotate(markup,part){return String(markup||'').replace(/^(\s*<[a-z][^ >]*)(?=[ >])/i,`$1 data-deck-card-part="${part}"`)}
  const iconPages='#spellsPage,#conditionsPage,#weaponsPage,#gearPage,#warTacticsPage,#featsPage,#deckV327FavoritesPage';
  let iconDialog=null,iconMotion=null,iconOrigin=null,iconClosing=false;
  function iconLabel(title){const template=document.createElement('template');template.innerHTML=String(title||'');return template.content.textContent.trim()||'Card';}
  function iconButton(markup,title){
    if(!/data-deck-icon-kind=/.test(markup)||/data-deck-icon-preview/.test(markup))return markup;
    // Use the existing artwork slot as the control, so the card sizing and
    // disclosure transitions still apply to the same grid item.
    const slot=markup.match(/^<span class="([^"]+)"(?: aria-hidden="true")?>([\s\S]*)<\/span>$/);
    if(!slot)return markup;
    return `<button type="button" class="${slot[1]} deck-icon-button" data-deck-icon-preview aria-haspopup="dialog" aria-label="${esc('Enlarge '+iconLabel(title)+' icon')}">${slot[2]}</button>`;
  }
  function closeIcon(){
    if(!iconDialog?.open)return false;
    if(iconClosing)return true;
    const image=iconDialog.querySelector('img');
    const frame=iconDialog.querySelector('.deck-icon-preview-frame');
    const finish=()=>{
      iconMotion?.cancel();iconMotion=null;iconOrigin=null;iconClosing=false;
      iconDialog.close();image.removeAttribute('src');
    };
    const duration=window.DeckNavigation?.motionDuration('artwork');
    if(!duration||!frame.animate){finish();return true;}
    iconClosing=true;
    const current=image.getBoundingClientRect();
    iconMotion?.cancel();
    const initial=image.getBoundingClientRect();
    const source=iconOrigin?.isConnected&&iconOrigin.getBoundingClientRect();
    const visible=source?.width&&source.height&&source.bottom>0&&source.right>0&&source.top<innerHeight&&source.left<innerWidth;
    const transform=box=>`translate(${box.left-initial.left}px,${box.top-initial.top}px) scale(${box.width/initial.width},${box.height/initial.height})`;
    const canReturn=visible&&initial.width&&initial.height;
    iconMotion=frame.animate(canReturn?
      [{transform:transform(current)},{transform:transform(source)}]:
      [{opacity:1},{opacity:0}],{duration,easing:'cubic-bezier(.3,0,.4,1)',fill:'both'});
    iconMotion.finished.then(finish,finish);
    return true;
  }
  function openIcon(trigger){
    const page=trigger?.closest?.(iconPages);
    if(!trigger?.isConnected||!trigger.matches('[data-deck-icon-preview]')||!page||page.hidden||page.getAttribute('aria-hidden')==='true'||trigger.closest('#deckV260MobileHomeDashboard,#deckV264CompendiumHome,#homePage,nav'))return false;
    const art=trigger.querySelector('img'),source=art?.currentSrc||art?.src;if(!source)return false;
    if(!iconDialog){
      iconDialog=document.createElement('dialog');iconDialog.className='deck-icon-preview';iconDialog.id='deckIconPreview';iconDialog.setAttribute('aria-label','Enlarged card icon');
      iconDialog.innerHTML='<div class="deck-icon-preview-frame"><button type="button" class="deck-icon-preview-close" aria-label="Close enlarged icon">×</button><img class="deck-icon-preview-image" alt="" draggable="false"></div>';
      iconDialog.querySelector('button').addEventListener('click',closeIcon);
      iconDialog.addEventListener('click',event=>{if(event.target===iconDialog)closeIcon();});
      document.body.append(iconDialog);
      window.DeckOverlays.register(iconDialog,{kind:'icon-preview',close:closeIcon});
    }
    if(iconClosing)return false;
    iconMotion?.cancel();
    iconOrigin=art;
    const label=String(trigger.getAttribute('aria-label')||'Card icon').replace(/^Enlarge /,'');iconDialog.setAttribute('aria-label',label);const image=iconDialog.querySelector('img');
    const origin=art.getBoundingClientRect();
    image.alt=label;image.src=source;
    const close=iconDialog.querySelector('button');
    window.DeckOverlays.open(iconDialog,{kind:'icon-preview',opener:trigger,initialFocus:close,close:closeIcon});
    const duration=window.DeckNavigation?.motionDuration('artwork');
    if(duration&&origin.width&&origin.height&&image.animate){
      const destination=image.getBoundingClientRect();
      if(destination.width&&destination.height){
        const translate=`translate(${origin.left-destination.left}px, ${origin.top-destination.top}px)`;
        const scale=`scale(${origin.width/destination.width}, ${origin.height/destination.height})`;
        iconMotion=image.animate([{transform:`${translate} ${scale}`},{transform:'none'}],{duration,easing:'cubic-bezier(.2,.75,.25,1)'});
        close.animate([{opacity:0},{opacity:0,offset:.55},{opacity:1}],{duration});
      }
    }
    return true;
  }
  document.addEventListener('click',event=>{const trigger=event.target?.closest?.('[data-deck-icon-preview]');if(trigger&&openIcon(trigger)){event.preventDefault();event.stopImmediatePropagation();}},true);
  document.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target?.matches?.('[data-deck-icon-preview]')&&event.target.closest(iconPages)){event.preventDefault();event.stopImmediatePropagation();event.target.click();}},true);
  function main({icon='',title='',titleBadge='',metadata='',copyClass='',titleTag='strong',preview=iconButton(icon,title),titleToggle='',titleActions=''}={}){
    const tag=['strong','h3','h4'].includes(titleTag)?titleTag:'strong';
    const heading=`<${tag} class="deck-entry-title">${title}${titleBadge}</${tag}>`;
    const titleMarkup=titleToggle?`<span class="deck-entry-title-line"><button type="button" class="deck-entry-title-toggle" ${titleToggle}>${heading}</button></span>`:heading;
    return `<span class="deck-entry-header-main" data-deck-card-part="main">${annotate(preview,'icon')}<span class="deck-entry-header-copy deck-v354-card-text deck-v329-card-title ${classNames(copyClass)}" data-deck-card-part="text">${titleMarkup}${metadata}${titleActions}</span></span>`;
  }
  function chevron(className='deck-v203-list-arrow',markup='<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"></path></svg>'){
    return `<span class="${classNames(className)} deck-entry-chevron" data-deck-card-part="chevron" aria-hidden="true">${markup}</span>`;
  }
  function actions({favorite='',leading='',content='',className='',label='Card actions'}={}){
    if(!favorite&&!leading&&!content)return'';
    return `<span class="${classNames(className)}" data-deck-card-part="actions" aria-label="${label}">${leading}${favorite}${content}</span>`;
  }
  function disclosure({kind='',icon='',title='',titleBadge='',leading='',titleActions='',titleActionsExpandedOnly=false,expanded=false,metadata='',favorite='',toggleAttributes='',summaryClass='',chevronClass='deck-v203-list-arrow'}={}){
    const safeKind=escClass(kind),classes=`deck-v212-list-summary deck-v214-transform-summary deck-entry-header deck-entry-header--${safeKind} deck-v354-card-header deck-v329-summary ${classNames(summaryClass)}`.trim();
    const actionsHidden=titleActionsExpandedOnly&&!expanded;
    const titleActionSlot=titleActions?`<span class="deck-entry-title-actions" data-deck-card-part="title-actions"${titleActionsExpandedOnly?' data-deck-expanded-only':''} aria-hidden="${actionsHidden}"${actionsHidden?' inert':''}>${titleActions}</span>`:'';
    const preview=iconButton(icon,title),hasPreview=/data-deck-icon-preview/.test(preview);
    const headerAttrs=`data-deck-card-header="true" data-deck-header-contract="${safeKind}-list"`;
    const favoriteSlot=actions({favorite,leading,className:'deck-v354-summary-actions deck-v329-summary-actions',label:leading?'Spell actions':'Favorite'});
    const spellRow=kind==='spell'?`<span class="deck-spell-tag-row">${metadata}${titleActionSlot}</span>`:'';
    const content=main({icon,title,titleBadge,metadata:spellRow||metadata,preview,
      titleToggle:titleActions?toggleAttributes:'',titleActions:spellRow?'':titleActionSlot});
    const indicator=chevron(chevronClass);
    const favoriteClass=(favorite||leading?' deck-entry-header--with-favorite':'')+(leading?' deck-entry-header--with-leading':'');
    if(titleActions){
      return `<div class="${classes}${favoriteClass} deck-entry-header--with-title-actions" ${headerAttrs}>${content}${favoriteSlot}<button type="button" class="deck-entry-disclosure-toggle" ${toggleAttributes}>${indicator}</button></div>`;
    }
    if(hasPreview||favorite||leading){
      const label=/\baria-label\s*=/.test(toggleAttributes)?'':`aria-label="${esc('Show '+iconLabel(title)+' details')}"`;
      return `<div class="${classes}${favoriteClass} deck-entry-header--preview" ${headerAttrs}>${content}${favoriteSlot}${indicator}<button type="button" class="deck-entry-card-toggle" ${label} ${toggleAttributes}></button></div>`;
    }
    return `<button type="button" class="${classes}" ${headerAttrs} ${toggleAttributes}>${content}${indicator}</button>`;
  }
  function setDisclosure(row,open,toggleSelector,name){
    const header=row.querySelector(':scope > .deck-entry-header');
    const body=row.querySelector(':scope > .deck-v214-transform-expanded');
    const actions=header?.querySelector('[data-deck-expanded-only]');
    if(!open&&(body?.contains(document.activeElement)||actions?.contains(document.activeElement))){
      (header?.matches(toggleSelector)?header:header?.querySelector(toggleSelector))?.focus({preventScroll:true});
    }
    const reveal=open && row.isConnected && !row.classList.contains('is-open');
    const state=String(open);
    row.classList.toggle('is-open',open);
    header?.setAttribute('aria-expanded',state);
    for(const panel of [body,actions]){
      if(!panel)continue;
      panel.inert=!open;
      panel.setAttribute('aria-hidden',String(!open));
    }
    if(reveal && row.closest('#dndSpellsPage,#spellsPage,#dndFeatsPage,#featsPage,#conditionsPage,#gearPage,#weaponsPage')){
      const text=body?.querySelector('.deck-dnd-description,.deck-dnd-external-description,.deck-dnd-feat-mechanics,.deck-feat-body,.deck-weapon-mechanics,.deck-condition-effects,.condition-summary,.gear-text,.spell-description');
      if(text)window.DeckNavigation?.feedbackNode(text,'reader');
    }
    for(const control of row.querySelectorAll(toggleSelector)){
      control.setAttribute('aria-expanded',state);
      if(name)control.setAttribute('aria-label',(open?'Collapse ':'Expand ')+name);
    }
  }
  function expanded({kind='',icon='',title='',titleBadge='',leading='',metadata='',favorite='',actionContent='',headerClass='',copyClass='',actionsClass=''}={}){
    const safeKind=escClass(kind),classes=`deck-entry-header deck-entry-header--${safeKind}-expanded deck-entry-header--expanded deck-v354-card-header deck-v329-card-header ${classNames(headerClass)}`.trim();
    return `<header class="${classes}" data-deck-card-header="true" data-deck-header-contract="${safeKind}-expanded">${main({icon,title,titleBadge,metadata,copyClass,titleTag:'h4'})}${actions({favorite,leading,content:actionContent,className:`deck-entry-header-actions deck-v354-card-actions deck-v329-card-actions ${actionsClass}`,label:'Card actions'})}</header>`;
  }
  function state(kind,{title='',message='',action=''}={}){const safeKind=['empty','loading','error','saved'].includes(kind)?kind:'empty';return `<section class="deck-v354-state deck-v354-state--${safeKind}" role="${safeKind==='error'?'alert':'status'}"><strong>${title}</strong>${message?`<p>${message}</p>`:''}${action}</section>`;}
  function control(node,{label,expanded,controls,current}={}){if(!node)return node;if(label)node.setAttribute('aria-label',label);if(expanded!==undefined)node.setAttribute('aria-expanded',String(Boolean(expanded)));if(controls)node.setAttribute('aria-controls',controls);if(current!==undefined)node.setAttribute('aria-current',current?'page':'false');return node;}
  function mount(node,host,{before=null,after=null}={}){if(!node||!host)return null;const target=typeof host==='string'?(document.getElementById(host)||document.querySelector(host)):host;if(!target)return null;if(before&&before.parentElement===target){if(node.parentElement!==target||node.nextSibling!==before)target.insertBefore(node,before)}else if(after&&after.parentElement===target){if(node.parentElement!==target||after.nextSibling!==node)target.insertBefore(node,after.nextSibling)}else if(node.parentElement!==target)target.append(node);return node;}
  function resultCount({shown=0,total=null,noun='results'}={}){
    const visible=Math.max(0,Number(shown)||0),available=total!==null&&total!==undefined&&Number.isFinite(Number(total))?Math.max(0,Number(total)):null;
    const plural=String(noun),singular=plural.endsWith('entries')?plural.slice(0,-3)+'y':plural.endsWith('s')?plural.slice(0,-1):plural,label=(available===null?visible:available)===1?singular:plural;
    return available===null||available===visible?`${visible} ${label}`:`${visible} of ${available} ${label}`;
  }
  function filterSummary({page='',shown=0,total=null,noun='results',active=[]}={}){
    const entries=Array.isArray(active)?active:[],hasActive=entries.length>0;
    const chips=entries.map(item=>{
      const group=String(item.group||'').trim(),label=String(item.label||'').trim(),accessible=`Remove ${group?group+' ':''}filter: ${label}`;
      return `<button type="button" class="active-filter-chip" data-deck-filter-remove="${escClass(item.key)}" data-deck-filter-value="${esc(item.value)}" data-deck-filter-page="${escClass(page)}" aria-label="${esc(accessible)}">${group?`<small>${esc(group)}</small>`:''}<span>${esc(label)}</span><i aria-hidden="true">×</i></button>`;
    }).join('');
    return `<section class="deck-filter-summary" aria-label="${esc(noun)} results and active filters"><span class="deck-filter-summary__count" role="status" aria-live="polite">${esc(resultCount({shown,total,noun}))}</span>${hasActive?`<div class="deck-filter-summary__chips">${chips}</div><button type="button" class="active-filter-reset deck-filter-clear" data-deck-filter-reset="${escClass(page)}">Clear all</button>`:''}</section>`;
  }
  function filterEmpty({page='',noun='results',active=false}={}){
    const label=String(noun),title=`No matching ${label}`,message=active?`No ${label} match the current search and filters. Remove a filter or clear all filters to see more results.`:`No ${label} are available in this view.`;
    return state('empty',{title:esc(title),message:esc(message),action:active?`<button type="button" class="button button--ghost" data-deck-filter-reset="${escClass(page)}">Clear all filters</button>`:''});
  }
  function updateRollResult(host,{label,total,detail,modifier,die,note=''}){
    if(!host.firstElementChild)host.innerHTML=`
      <div class="deck-session-roll-heading">
        <strong class="deck-v272-roll-total"><small>Total</small><b></b></strong>
        <strong class="deck-v272-roll-label"></strong>
        <small class="deck-roll-natural" hidden></small>
      </div>
      <div class="deck-v272-roll-equation"><span data-roll-dice></span><span>Modifier <strong></strong></span></div>
      <p class="deck-roll-note" hidden></p>`;
    const number=host.querySelector('.deck-v272-roll-total b');
    const natural=host.querySelector('.deck-roll-natural');
    const outcome=die===1||die===20?String(die):'';
    host.dataset.natural=outcome;
    number.textContent=String(total);
    number.setAttribute('aria-label',`Total ${total}`);
    host.querySelector('.deck-v272-roll-label').textContent=label;
    natural.hidden=!outcome;
    natural.textContent=outcome?`Natural ${outcome}`:'';
    const dice=host.querySelector('[data-roll-dice]');
    if(die!==undefined&&!detail){
      if(!dice.firstElementChild)dice.innerHTML='D20 <strong></strong>';
      dice.firstElementChild.textContent=String(die);
    }else dice.textContent=detail;
    const signed=modifier>=0?`+${modifier}`:String(modifier);
    host.querySelector('.deck-v272-roll-equation > span:last-child strong').textContent=signed;
    const extra=host.querySelector('.deck-roll-note');
    extra.hidden=!note;
    extra.textContent=note;
    host.setAttribute('aria-label',`${label}: ${detail||'rolled '+die}, modifier ${signed}, total ${total}${outcome?', natural '+outcome:''}${note?', '+note:''}`);
    window.DeckNavigation?.feedbackNode?.(number,'value');
  }
  function spellVersions({name,edition,next,canSwitch=true,editionTarget,officialActive=true,variants,selected,isAvailable=()=>true}){
    const chips=variants?variants.map(value=>{
      const label=value.edition||'Buffed';
      return `<button type="button" class="deck-spell-version-toggle${value.edition?'':' deck-buff-toggle'}" data-buff-spell-variant="${esc(value.id)}" aria-label="${esc(label)} · ${esc(value.name)}" aria-pressed="${selected.id===value.id}"${isAvailable(value)?'':' aria-disabled="true"'}>${label}</button>`;
    }).join(''):'';
    if(variants&&!edition)return chips;
    const editionChip=next||editionTarget?
      `<button type="button" class="deck-spell-version-toggle" data-spell-edition-cycle="${esc(editionTarget||'')}"${editionTarget?` aria-pressed="${officialActive}"`:''} aria-label="${esc(name)}: ${esc(edition)}${next?`. Switch to ${esc(next)}`:''}"${canSwitch?'':' aria-disabled="true"'}>${esc(edition)}</button>`:
      `<span class="deck-spell-version-toggle" data-spell-edition-label="${esc(edition)}">${esc(edition)}</span>`;
    return editionChip+chips;
  }
  const cards=Object.freeze({main,chevron,actions,disclosure,setDisclosure,expanded,spellVersions}),controls=Object.freeze({mount}),filters=Object.freeze({summary:filterSummary,empty:filterEmpty,count:resultCount}),terms=Object.freeze({singleDamageType,highlightText,highlightHTML,highlightSegment,emphasizeRules,rulesText,ruleSentences,readingModes,rulesList,damage:DAMAGE_TERMS,conditions:CONDITION_TERMS,abilities:ABILITY_CLASSES}),shared=window.DeckComponents||{};shared.icons=Object.freeze({button:iconButton,open:openIcon,close:closeIcon,isOpen:()=>Boolean(iconDialog?.open)});shared.cards=cards;shared.rollResults=Object.freeze({update:updateRollResult});shared.controls=controls;shared.filters=filters;shared.terms=terms;shared.state=state;shared.control=control;shared.getVersion=()=>VERSION;window.DeckComponents=Object.freeze(shared);window.highlightGameTerms=highlightText;window.highlightGameTermsHTML=highlightHTML;window.DeckApp?.provide?.('components',window.DeckComponents);
})();
/* Shared Character progression presentation. Bounded session-only reading state; no character/rules persistence. */
(()=>{
  'use strict';
  const app=window.DeckApp;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const rules=()=>app.service('characterProgression');
  function rulesNotes(notes){
    const messages=[...new Set(notes.map(note=>note.message))];
    return messages.length?`<aside class="deck-progression-note" role="note"><strong>Rules note</strong><ul>${messages.map(message=>`<li>${esc(message)}</li>`).join('')}</ul></aside>`:'';
  }
  // Presentation of existing derived choices only; never changes eligibility or saves.
  function choiceState(choice){
    const structured=!!(choice.spell||choice.skill||choice.options.length);
    const valid=[...new Set(choice.valid)].filter(value=>String(value).trim());
    const recorded=choice.values.some(value=>String(value).trim());
    const complete=structured?choice.complete&&valid.length===choice.count:recorded;
    const review=structured&&choice.values.some(value=>value&&(!choice.valid.includes(value)||choice.values.length>choice.count))||structured&&new Set(choice.values).size!==choice.values.length;
    return {structured,complete,pending:choice.active&&!complete,label:!choice.active?'Not currently required':!structured?(recorded?'Decision recorded · apply effects manually':'Record a player decision'):review?'Saved selections need review':complete?'Eligible choices complete':`${valid.length} of ${choice.count} eligible choices selected`};
  }
  function featureChoices(view,feature){
    return view.choices.filter(choice=>choice.active&&choice.sectionId===feature.sectionId&&choice.feature===feature.name&&(choice.unlock===feature.unlock||!feature.repeatAt?.length));
  }
  function progress(view){
    const active=view.choices.filter(choice=>choice.active),pending=active.filter(choice=>choiceState(choice).pending);
    const notes=pending.filter(choice=>!choiceState(choice).structured).length;
    return {active,pending,notes,options:pending.length-notes};
  }
  function progressText(info){return `${info.options} option group${info.options===1?'':'s'} to finish · ${info.notes} player decision${info.notes===1?'':'s'} to record`;}
  function overview(record){
    const view=rules().derive(record);if(view.edition!=='2024')return '';
    const info=progress(view);if(!info.pending.length)return '';
    return `<div class="deck-progression-overview"><strong>Missing Progression Choices</strong><span>${info.pending.length?esc(progressText(info)):'No outstanding tracked choices at current class levels.'}</span><button type="button" data-character-section="features">Review on Features</button></div>`;
  }
  function choiceSummary(view,state){
    const info=progress(view);
    if(!info.pending.length)return '';
    return `<aside class="deck-progression-note deck-progression-pending" aria-label="Missing Progression Choices"><strong>Missing Progression Choices</strong><p>${info.pending.length?esc(progressText(info)):'No outstanding tracked choices at current class levels.'}</p>${info.pending.length?`<details class="deck-progression-review-list" data-progression-review-list${state.reviewOpen?' open':''}><summary>Review ${info.pending.length} unfinished group${info.pending.length===1?'':'s'}</summary><ul>${info.pending.map(choice=>`<li><button type="button" data-progression-review="${esc(choice.id)}"><strong>${esc(choice.feature)} · ${esc(choice.className)} ${choice.unlock}</strong><span>${esc(choiceState(choice).label)}</span></button></li>`).join('')}</ul></details>`:''}</aside>`;
  }
  function select(choice,index){
    const value=choice.values[index]||'';
    return `<label class="character-field"><span>${esc(choice.feature)}${choice.count>1?' · Choice '+(index+1):''}</span><select data-progression-choice="${esc(choice.id)}" data-progression-choice-index="${index}" aria-label="${esc(choice.feature)} choice ${index+1}"><option value="">Choose…</option>${value&&!choice.options.some(o=>o.value===value)?`<option value="${esc(value)}" selected>${esc(value)} · currently ineligible</option>`:''}${choice.options.map(o=>`<option value="${esc(o.value)}"${o.value===value?' selected':''}>${esc(o.label)}${o.legacy?' · '+esc(o.edition)+' reference':''}</option>`).join('')}</select></label>`;
  }
  function choiceMarkup(choice){
    const notes=(rules().referenceNotes?.(choice.sectionId,{area:'choice',choiceId:choice.id})||[]).filter(note=>note.code==='legacy-options'?choice.values.some(value=>choice.options.some(option=>option.value===value&&option.legacy)):note.code==='spellbook-level-floor'?choice.values.some(value=>choice.options.some(option=>option.value===value&&option.level===0)):true);
    const controls=choice.options.length||choice.spell||choice.skill?Array.from({length:choice.count},(_,i)=>select(choice,i)).join(''):`<label class="character-field character-field--textarea"><span>Player decision</span><textarea rows="2" data-progression-decision="${esc(choice.id)}" aria-label="${esc(choice.feature)} player decision">${esc(choice.values.join('\n'))}</textarea></label>${notes.some(note=>note.code==='manual-choice')?'':'<small>Decision saved as a rules note. This reference does not supply a complete option catalogue or an automated effect for this choice.</small>'}`;
    const status=choiceState(choice);
    return `<fieldset data-progression-choice-group="${esc(choice.id)}" class="deck-progression-choice"${choice.active?'':' disabled'} aria-labelledby="progression-choice-${esc(choice.id)}"><div class="deck-progression-choice-heading"><strong id="progression-choice-${esc(choice.id)}">${esc(choice.feature)} · ${esc(choice.className)} ${choice.unlock}</strong><small class="deck-progression-choice-status">${esc(status.label)}</small></div>${choice.spell?.kind==='spellbook'&&choice.spell.minLevel===1?`<small>Spellbook additions: level 1–${esc(choice.spell.maxLevel)}${choice.spell.school?' '+esc(choice.spell.school):''} Wizard spells. Cantrips are learned separately. Saved ineligible choices are retained for review and do not grant spells.</small>`:''}${controls}${choice.active&&status.structured&&!choice.options.length?'<small>No eligible options are available. Review this feature’s rules and prerequisites; saved selections are retained.</small>':''}${choice.values.length>choice.count?`<small>Additional saved values retained: ${esc(choice.values.slice(choice.count).join(' · '))}</small>`:''}${rulesNotes(notes)}</fieldset>`;
  }
  // Reading state never enters character records. Stable record/feature IDs keep
  // rerenders and identical-name characters independent; least-recently-used cap.
  const readings=new Map(),MAX_CHARACTERS=12,MAX_OPEN=200;
  let index=null;
  const normal=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
  function reading(key){
    const value=readings.get(key)||{query:'',mode:'all',reviewOpen:false,open:new Set(),groups:new Set(),classKey:'',readyLevels:new Set()};
    readings.delete(key);readings.set(key,value);
    while(readings.size>MAX_CHARACTERS)readings.delete(readings.keys().next().value);
    return value;
  }
  function searchIndex(){
    if(!index)index=new Map(rules().dataset().sections.flatMap(section=>section.features.map(feature=>[feature.id,normal(feature.searchText)])));
    return index;
  }
  function rememberOpen(state,id,open){
    state.open.delete(id);if(open)state.open.add(id);
    while(state.open.size>MAX_OPEN)state.open.delete(state.open.values().next().value);
  }
  function progressionMilestones(view,entry){
    const choices=progress(view).pending.filter(choice=>choice.className===entry.className&&choice.unlock===entry.level);
    const upcoming=view.features.filter(feature=>feature.className===entry.className&&!feature.active).sort((a,b)=>a.unlock-b.unlock);
    const nextLevel=upcoming[0]?.unlock;
    const next=upcoming.filter(feature=>feature.unlock===nextLevel).map(feature=>feature.name);
    const rows=[
      choices.length?['Level '+entry.level+' choices',choices.map(choice=>choice.feature).join(' · ')]:null,
      next.length?['Next at level '+nextLevel,[...new Set(next)].join(' · ')]:null
    ].filter(Boolean);
    return rows.length?`<dl class="deck-progression-milestones">${rows.map(([label,value])=>
      `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`:'';
  }
  function featureView(record){
    const view=rules().derive(record,{includeOptions:true});
    if(view.edition!=='2014')return view;
    const features=[],diagnostics=[];
    const entries=view.entries.map(entry=>{
      const {classFeatures,subclassFeatures}=window.DeckReferences.featureSet({
        className:entry.className,subclass:entry.subclassName
      },view.edition);
      function section(kind,name,references){
        if(!references.length)return null;
        const id=`2014:${entry.key}:${kind==='class'?'class':normal(name)}`;
        for(const reference of references){
          const {__id,name,level}=reference;
          features.push({id:__id,instanceId:__id,sectionId:id,className:entry.className,
            name,unlock:level,active:level<=entry.level,reference});
        }
        return {id,name,kind,scope:'2014 rules reference'};
      }
      const main=section('class',entry.className+' Class',classFeatures);
      const subclass=section('subclass',entry.subclassName,subclassFeatures);
      if(!main)diagnostics.push(`${entry.className}: no 2014 class reference is mapped.`);
      if(entry.subclassName&&!subclass)diagnostics.push(`${entry.subclassName}: no 2014 subclass reference is mapped.`);
      return {...entry,section:main,subclass};
    });
    return {...view,entries,features,diagnostics};
  }
  function featureRules(section,feature,choices){
    if(feature.reference){
      const reference=feature.reference;
      const body=window.DeckReferences.isTextReady()?window.DeckReferences.featureBody(reference):
        `<button type="button" class="button button--ghost" data-progression-load-text>Load feature rules</button>`;
      return `<div class="deck-progression-rules" data-progression-reference-id="${esc(reference.__id)}">${body}</div>`;
    }
    const body=window.DeckComponents?.terms?.highlightHTML(feature.contentHtml,{preserveText:true})||feature.contentHtml;
    return `<div class="deck-progression-rules">${body}${rulesNotes(rules().referenceNotes?.(section.id,{featureId:feature.id})||[])}${choices.map(choiceMarkup).join('')}<a href="${esc(feature.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source reference</a></div>`;
  }
  function featureCard(view,section,feature,state){
    const choices=featureChoices(view,feature),pending=choices.some(choice=>choiceState(choice).pending);
    return `<details class="deck-progression-feature" data-progression-feature-id="${esc(feature.instanceId)}" data-progression-feature-key="${esc(feature.id)}" data-progression-pending="${pending}" data-progression-unlock="${feature.unlock}"${state.open.has(feature.instanceId)?' open':''}>
      <summary><span><strong>${esc(feature.name)}</strong>${pending?'<small class="deck-progression-choice-status">Needs choices</small>':''}</span></summary>
      ${featureRules(section,feature,choices)}
    </details>`;
  }
  async function loadFeatureText(container){
    const button=container?.querySelector('[data-progression-load-text]');
    if(!button||button.disabled)return;
    const references=window.DeckReferences;
    const entry=references.featureEntry(container.dataset.progressionReferenceId);
    if(!entry)return;
    button.disabled=true;
    button.textContent='Loading feature rules…';
    const loaded=await references.loadText();
    if(!container.isConnected)return;
    if(loaded){
      const restoreFocus=document.activeElement===button;
      container.innerHTML=references.featureBody(entry);
      if(restoreFocus)container.querySelector('a')?.focus({preventScroll:true});
    }else{
      button.disabled=false;
      button.textContent='Retry loading feature rules';
    }
  }
  function features(record,customMarkup=''){
    const view=featureView(record);
    const legacy=view.edition==='2014';
    if(!view.entries.length)return '<p class="deck-progression-note">Choose a class on Identity to see its progression.</p>'+customMarkup;
    const key=window.DeckCharacter?.getActiveId?.()||'unsaved',state=reading(key),valid=new Set(view.features.map(f=>f.instanceId));
    const classes=view.entries.filter(entry=>!entry.duplicate);
    if(!classes.some(entry=>entry.key===state.classKey))state.classKey=(classes.find(entry=>entry.primary)||classes[0]).key;
    const classPicker=`<label class="character-field deck-feature-class-picker"><span>Class</span><span class="deck-feature-class-control"><select data-feature-class aria-label="Class">${classes.map(entry=>`<option value="${esc(entry.key)}"${entry.key===state.classKey?' selected':''}>${esc(entry.className)} · Level ${entry.level}</option>`).join('')}</select>${window.DeckComponents.cards.chevron('deck-control-chevron')}</span></label>`;
    for(const id of state.open)if(!valid.has(id))state.open.delete(id);
    return `<div class="deck-progression" data-progression-character="${esc(key)}" data-progression-edition="${view.edition}"><div class="character-panel__heading"><h3>Class progression</h3><span>${view.totalLevel} total levels · ${view.edition} rules</span></div>${classPicker}<div class="deck-progression-tools"><label class="deck-progression-search"><span>Search features</span><input type="search" data-progression-search maxlength="160" value="${esc(state.query)}" placeholder="Name, effect, spell, uses…" autocomplete="off"></label><div class="deck-progression-actions">${legacy?'':`<div class="deck-progression-modes" role="group" aria-label="Feature view"><button type="button" data-progression-mode="pending" aria-pressed="${state.mode==='pending'}">Needs choices</button><button type="button" data-progression-mode="all" aria-pressed="${state.mode==='all'}">Available</button></div>`}<button type="button" data-progression-collapse>Collapse all</button></div><small data-progression-count role="status" aria-live="polite" aria-atomic="true"></small></div><div class="deck-progression-empty" data-progression-empty hidden><p>No features match these filters.</p><button type="button" data-progression-reset>Reset filters</button></div>${classes.map(entry=>{
      const groups=[entry.section,entry.subclass].filter(Boolean);
      const accent=getCharacterIconAccent('class-'+entry.key);
      return `<section class="deck-progression-class" data-progression-class="${esc(entry.key)}" style="--deck-feature-class-color:${esc(accent)}"${state.classKey!==entry.key?' hidden':''}>
        <h3 class="deck-feature-class-title">${esc(entry.className)} · Level ${entry.level}</h3>${groups.map(section=>{
        const items=view.features.filter(f=>f.sectionId===section.id&&f.active).sort((a,b)=>a.unlock-b.unlock),levels=[...new Set(items.map(f=>f.unlock))];
        if(!items.length)return '';
        return `<details class="deck-progression-group" data-progression-group="${esc(section.id)}"${state.groups.has(section.id)?' open':''}><summary><strong>${esc(section.name)}</strong>${window.DeckComponents.cards.chevron('deck-control-chevron')}</summary><div class="deck-progression-group-body"><small>${esc(section.scope)} · Class levels</small>${legacy?'':rulesNotes(rules().referenceNotes?.(section.id)||[])}<div class="deck-progression-features">${levels.map(level=>`<div class="deck-progression-level-group" data-progression-level><h5 class="deck-progression-level">Level ${level}</h5>${items.filter(f=>f.unlock===level).map(feature=>featureCard(view,section,feature,state)).join('')}</div>`).join('')}</div>${legacy?'':`<details class="deck-progression-reference"><summary>Complete supplied reference and tables · ${esc(section.name)}</summary><div class="deck-progression-rules">${section.kind==='class'?rules().dataset().introductionHtml[entry.key]:''}${section.referenceHtml}</div></details>`}</div></details>`;
      }).join('')}${progressionMilestones(view,entry)}</section>`;
    }).join('')}${customMarkup}${choiceSummary(view,state)}${view.diagnostics.length?`<details class="deck-progression-reference" data-progression-diagnostics><summary>Rules gaps and checks (${view.diagnostics.length})</summary><ul>${view.diagnostics.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></details>`:''}</div>`;
  }
  function bind(panel){
    const root=panel?.querySelector?.('[data-progression-character]');if(!root||root.dataset.progressionBound)return;
    root.dataset.progressionBound='true';const state=reading(root.dataset.progressionCharacter),search=root.querySelector('[data-progression-search]'),cards=[...root.querySelectorAll('[data-progression-feature-id]')],texts=searchIndex();
    const legacy=root.dataset.progressionEdition==='2014';
    function applyFilters(){
      const pending=!legacy&&state.mode==='pending';
      const picker=root.querySelector('[data-feature-class]');
      picker.value=state.classKey;
      if(!search)return;
      let shown=0,total=0;
      for(const card of cards){
        const name=card.querySelector('summary').textContent;
        const reference=legacy?window.DeckReferences.featureEntry(card.dataset.progressionFeatureKey):null;
        const text=(reference?normal(reference.text||name):texts.get(card.dataset.progressionFeatureKey)||normal(name))+' level '+card.dataset.progressionUnlock;
        card.hidden=(pending&&card.dataset.progressionPending!=='true')||!window.DeckSearchMatching.matches(card.querySelector('summary').textContent,state.query,'',text);
        if(card.closest('[data-progression-class]')?.dataset.progressionClass===state.classKey){total++;if(!card.hidden)shown++;}
      }
      for(const group of root.querySelectorAll('[data-progression-level],[data-progression-group]'))
        group.hidden=![...group.querySelectorAll('[data-progression-feature-id]')].some(card=>!card.hidden);
      for(const group of root.querySelectorAll('[data-progression-class]'))
        group.hidden=group.dataset.progressionClass!==state.classKey;
      for(const button of root.querySelectorAll('[data-progression-mode]'))button.setAttribute('aria-pressed',String(button.dataset.progressionMode===state.mode));
      for(const group of root.querySelectorAll('[data-progression-group]')){
        const searching=state.query.trim()||pending;
        group.open=state.groups.has(group.dataset.progressionGroup)||Boolean(searching&&!group.hidden&&group.closest('[data-progression-class]')?.dataset.progressionClass===state.classKey);
      }
      const count=root.querySelector('[data-progression-count]');count.textContent=`${shown} of ${total} features · ${pending?'Needs choices':'Available'}`;
      root.querySelector('[data-progression-empty]').hidden=shown!==0;
    }
    root.addEventListener('change',event=>{
      if(!event.target.matches('[data-feature-class]'))return;
      state.classKey=event.target.value;applyFilters();
    });
    root.addEventListener('input',event=>{if(event.target!==search)return;state.query=search.value.slice(0,160);applyFilters();});
    root.addEventListener('click',event=>{
      if(!root.isConnected||root.dataset.progressionCharacter!==(window.DeckCharacter?.getActiveId?.()||'unsaved'))return;
      const load=event.target.closest?.('[data-progression-load-text]');
      if(load){loadFeatureText(load.closest('[data-progression-reference-id]'));return;}
      const review=event.target.closest?.('[data-progression-review]');
      if(review){
        const group=[...root.querySelectorAll('[data-progression-choice-group]')].find(node=>node.dataset.progressionChoiceGroup===review.dataset.progressionReview);
        const card=group?.closest('[data-progression-feature-id]');if(!card||group.disabled)return;
        const owner=card.closest('[data-progression-class]');
        if(owner)state.classKey=owner.dataset.progressionClass;
        state.query='';state.mode='all';search.value='';applyFilters();
        const section=card.closest('[data-progression-group]');
        section.open=true;
        state.groups.add(section.dataset.progressionGroup);
        card.open=true;rememberOpen(state,card.dataset.progressionFeatureId,true);
        const controls=[...group.querySelectorAll('select,textarea')];
        const control=controls.find(node=>!node.value)||controls[0];
        group.scrollIntoView?.({block:'center',behavior:'instant'});control?.focus?.({preventScroll:true});return;
      }
      const mode=event.target.closest?.('[data-progression-mode]');
      if(mode){state.mode=mode.dataset.progressionMode==='pending'?'pending':'all';applyFilters();return;}
      if(event.target.closest?.('[data-progression-reset]')){state.query='';state.mode='all';search.value='';applyFilters();search.focus({preventScroll:true});return;}
      if(event.target.closest?.('[data-progression-collapse]')){
        state.open.clear();state.groups.clear();state.reviewOpen=false;for(const details of root.querySelectorAll('details[open]'))details.open=false;
      }
    });
    root.addEventListener('toggle',event=>{const card=event.target;if(!root.isConnected||root.dataset.progressionCharacter!==(window.DeckCharacter?.getActiveId?.()||'unsaved'))return;if(card.matches?.('[data-progression-review-list]'))state.reviewOpen=card.open;if(card.matches?.('[data-progression-feature-id]')){
      rememberOpen(state,card.dataset.progressionFeatureId,card.open);
      if(card.open)loadFeatureText(card.querySelector('[data-progression-reference-id]'));
    }},true);
    // Synchronous user intent also covers a rerender before the native toggle
    // event is delivered. The native event then records the settled open value.
    root.addEventListener('click',event=>{const summary=event.target.closest?.('summary'),card=summary?.parentElement;if(event.defaultPrevented||!root.isConnected||root.dataset.progressionCharacter!==(window.DeckCharacter?.getActiveId?.()||'unsaved'))return;if(card?.matches?.('[data-progression-group]')){
      if(card.open)state.groups.delete(card.dataset.progressionGroup);
      else state.groups.add(card.dataset.progressionGroup);
    }if(card?.matches?.('[data-progression-review-list]'))state.reviewOpen=!card.open;if(card?.matches?.('[data-progression-feature-id]'))rememberOpen(state,card.dataset.progressionFeatureId,!card.open);});
    applyFilters();
  }
  function levelChange(preview){
    const {before,after,index}=preview,old=rules().derive(before),next=rules().derive(after);
    const total=record=>[{...record},...(record.multiclasses||[])].filter(row=>row.className).reduce((sum,row)=>sum+Number(row.level||1),0);
    const pb=record=>window.getCharacterProficiencyBonus?.(total(record)||record.level);
    const entry=index===null?before:before.multiclasses[index],label=entry.className||'Unselected class';
    const changes=(a,b,key)=>{const ids=new Set(a.map(key));return b.filter(row=>!ids.has(key(row)))};
    const list=(title,rows)=>rows.length?`<details class="deck-level-preview-list"><summary>${esc(title)} (${rows.length})</summary><ul>${rows.map(text=>`<li>${esc(text)}</li>`).join('')}</ul></details>`:'';
    const featureLabel=f=>`${f.name} · ${f.className} ${f.unlock}`;
    const choiceLabel=c=>`${c.feature} · ${c.className} ${c.unlock}`;
    const grantLabel=g=>`${g.spell} · ${g.className} ${g.unlock} · ${g.source} · ${grantKind(g.kind)}`;
    const activeOld=old.features.filter(f=>f.active),activeNext=next.features.filter(f=>f.active),choiceOld=old.choices.filter(c=>c.active),choiceNext=next.choices.filter(c=>c.active);
    const gained=changes(activeOld,activeNext,f=>f.instanceId),lost=changes(activeNext,activeOld,f=>f.instanceId);
    const newChoices=changes(choiceOld,choiceNext,c=>c.id),inactive=changes(choiceNext,choiceOld,c=>c.id);
    const invalid=choiceNext.filter(c=>c.values.length&&c.values.some(value=>!c.valid.includes(value))&&(!choiceOld.find(old=>old.id===c.id)?.values.some(value=>!choiceOld.find(old=>old.id===c.id).valid.includes(value))));
    const slotRows=[],resourceRows=[],trimmed=[];
    for(let i=1;i<=9;i++){
      const a=before.spellSlotUses?.[i]||[],b=after.spellSlotUses?.[i]||[];
      if(JSON.stringify(a)!==JSON.stringify(b))slotRows.push(`Level ${i}: ${a.filter(v=>v!==false).length}/${a.length} → ${b.filter(v=>v!==false).length}/${b.length} available`);
      if(a.slice(b.length).some(v=>v===false))trimmed.push(`Level ${i} slots: ${a.slice(b.length).filter(v=>v===false).length} spent marker(s) outside the new pool will be removed.`);
    }
    const oldResources=rules().resources(before),newResources=rules().resources(after),keys=new Set([...oldResources,...newResources].map(r=>r.key));
    for(const key of keys){
      const a=oldResources.find(r=>r.key===key),b=newResources.find(r=>r.key===key),prior=before.classResourcesV88?.[key]||[],future=after.classResourcesV88?.[key]||[],name=b?.label||a?.label||key;
      const available=(values,max)=>Array.from({length:max||0},(_,i)=>values[i]!==false).filter(Boolean).length;
      if(a?.max!==b?.max||available(prior,a?.max)!==available(future,b?.max))resourceRows.push(`${name}: ${a?available(prior,a.max)+'/'+a.max:'inactive'} → ${b?available(future,b.max)+'/'+b.max:'inactive'} available`);
      const dropped=prior.slice(future.length).filter(v=>v===false).length;if(dropped)trimmed.push(`${name}: ${dropped} spent marker(s) outside the new pool will be removed.`);
    }
    const capacity=[];
    for(const cap of next.capacities){const prior=old.capacities.find(c=>c.classKey===cap.classKey);for(const [key,title] of [['prepared','Preparation capacity'],['cantrips','Cantrips'],['maxSpellLevel','Eligible spell level']])if(prior?.[key]!==cap[key])capacity.push(`${cap.className} · ${title}: ${prior?.[key]??'not supplied'} → ${cap[key]??'not supplied'}`);}
    const oldPact=old.pact[0],newPact=next.pact[0];if(oldPact?.level!==newPact?.level)capacity.push(`Pact slot level: ${oldPact?.level||'none'} → ${newPact?.level||'none'}`);
    const retained=next.diagnostics.filter(message=>/saved manual|saved class|choose a class source/.test(message));
    const diagnostics=[...new Set([...next.diagnostics,...(next.edition==='2014'?['2014 feature/choice/grant progression is not supplied. Review those rules and class resources manually.']:[])])];
    return `<div class="deck-level-preview-copy"><p><strong>${esc(label)} ${entry.level} → ${preview.level}</strong>${index===null?' · Primary class':' · Multiclass '+(index+1)}</p><p>Total class levels: ${total(before)} → ${total(after)} · App proficiency bonus: ${pb(before)==null?'not supplied':'+'+pb(before)} → ${pb(after)==null?'not supplied':'+'+pb(after)}</p><p>HP, Hit Dice, ability scores and manual effects require your review. Saved choices, manual spells and custom notes are retained; inactive or ineligible automatic grants stop applying.</p>${trimmed.length?`<aside role="note"><strong>Resource state changes</strong><ul>${trimmed.map(text=>`<li>${esc(text)}</li>`).join('')}</ul></aside>`:''}${list('Features becoming available',gained.map(featureLabel))}${list('Features becoming locked',lost.map(featureLabel))}${list('Choices becoming active',newChoices.map(choiceLabel))}${list('Choices no longer active · saved values kept',inactive.map(choiceLabel))}${list('Saved choices newly needing review',invalid.map(choiceLabel))}${list('Spell grants added',changes(old.grants,next.grants,g=>g.id).map(grantLabel))}${list('Spell grants removed · other sources/manual selections may remain',changes(next.grants,old.grants,g=>g.id).map(grantLabel))}${list('Spell capacities and Pact level',capacity)}${list('Normal spell slot availability',slotRows)}${list('Tracked class resource availability',resourceRows)}${list('Retained spell selections to review',retained)}${list('Rules gaps and checks',diagnostics)}${![gained,lost,newChoices,inactive,invalid,capacity,slotRows,resourceRows].some(rows=>rows.length)&&!changes(old.grants,next.grants,g=>g.id).length&&!changes(next.grants,old.grants,g=>g.id).length?'<p>No other tracked changes in the supplied progression. Review the complete feature rules for manual effects.</p>':''}<small>Only supplied rules and the app’s existing slot/resource calculations are previewed. Newly added uses follow existing available defaults; remaining uses keep their spent state where their index still exists. This is not a rest or an automatic completion of new choices.</small></div>`;
  }
  const grantKind=kind=>({alwaysPrepared:'Always Prepared',known:'Automatically known',spellbook:'Spellbook entry',featureCast:'Feature casting'}[kind]||'Grant');
  const shortGrantSource=source=>String(source.source||source.feature||'').replace(/ · Subclass Spells$/,'');
  function grantSources(sources){
    return sources.map(source=>`<div class="deck-spell-source"><span>${esc(shortGrantSource(source))}</span>${source.legacyReference||source.spellEdition==='2014'?'<small>2014 spell reference</small>':''}${source.requirement?`<small>${esc(source.requirement)}</small>`:''}${source.usage?`<small>${esc(source.usage)}</small>`:''}</div>`).join('');
  }
  function preparationMarkup(record,status=rules().castingStatus(record)){
    if(status.edition==='2014'){
      const entries=rules().entries(record).filter(entry=>!entry.duplicate&&entry.caster!=='none');
      const entry=entries.length===1?entries[0]:null;
      if(!entry||!(['cleric','druid','wizard'].includes(entry.key)||entry.key==='paladin'&&entry.level>=2))return '';
      const modifier=Math.floor(((Number(record.abilities?.[entry.ability])||10)-10)/2);
      const limit=Math.max(1,modifier+(entry.key==='paladin'?Math.floor(entry.level/2):entry.level));
      const used=status.counts.prepared;
      return `<div class="deck-casting-feedback"><div class="deck-casting-budget"><strong>${esc(entry.className)} ${entry.level}</strong><span>${used} / ${limit} prepared</span>${used>limit?'<small>Over preparation capacity</small>':''}</div></div>`;
    }
    const issues=status.spells.filter(spell=>spell.row.manual&&!spell.row.alwaysPrepared&&spell.candidates.length&&!spell.classKey);
    return `<div class="deck-casting-feedback"><div class="deck-casting-budgets">${status.classes.map(budget=>`<div class="deck-casting-budget" data-casting-budget="${esc(budget.classKey)}"><strong>${esc(budget.className)} ${budget.level}</strong><span>${budget.limit===null?budget.used+' prepared':budget.used+' / '+budget.limit+' prepared'}</span>${budget.limit!==null&&budget.used>budget.limit?'<small>Over preparation capacity</small>':''}</div>`).join('')}</div><p data-casting-source-status role="status">${issues.length?`${issues.length} spell source${issues.length===1?'':'s'} need a class on Learn.`:''}</p></div>`;
  }
  function spellClassBadge(spell){
    if(!spell)return '';
    const {row,classKey,className}=spell;
    const classes=new Map();
    for(const grant of row.sources||[]){
      if(!grant.className)continue;
      const key=normal(grant.className).replace(/[^a-z0-9]+/g,'');
      const entry=classes.get(key)||{key,name:grant.className,subclass:false,sources:[]};
      entry.subclass||=grant.subclass||Boolean(grant.sectionId&&!grant.sectionId.endsWith(':main'));
      if(grant.source&&!entry.sources.includes(grant.source))entry.sources.push(grant.source);
      classes.set(key,entry);
    }
    if(!classes.size&&className)classes.set(classKey,{key:classKey,name:className,sources:[]});
    if(!classes.size)return '';
    return [...classes.values()].map(entry=>{
      const name=esc(entry.name);
      const label=entry.subclass
        ?`<span class="character-spell-subclass-label${entry.name.length>6?' is-long':''}" aria-hidden="true"><span>${name} Subclass</span><span>${name} Sub</span></span><span class="visually-hidden">${name} Subclass</span>`
        :name;
      const source=entry.sources.length?` title="${esc(entry.sources.join(' · '))}"`:'';
      return `<small class="character-spell-class" style="--class-accent:${esc(getCharacterIconAccent('class-'+entry.key))}"${source}>${label}</small>`;
    }).join('');
  }
  function spellSourceControls(status,level){
    const spells=status.spells.filter(({row,candidates,classKey})=>row.level===Number(level)&&row.manual&&!row.alwaysPrepared&&
      (candidates.length>1||candidates.length===1&&!classKey));
    if(!spells.length)return '';
    return `<div class="character-spell-source-choices"><strong>Preparation class</strong>${spells.map(({key,row,assigned,candidates})=>
      `<label class="character-field"><span>${esc(row.name)}</span><select data-progression-spell-source="${esc(key)}" aria-label="${esc(row.name)} preparation class"><option value="">${candidates.length>1?'Choose class':'Automatic'}</option>${candidates.map(entry=>`<option value="${esc(entry.key)}"${entry.key===assigned?' selected':''}>${esc(entry.className)}</option>`).join('')}</select></label>`).join('')}</div>`;
  }
  function casterSummary(record,automatic=false){
    const classes=rules().entries(record).filter(entry=>!entry.duplicate&&entry.ability);
    const primary=classes.find(entry=>entry.primary)||classes[0];
    const metric=(kind,ability,label,value)=>automatic&&ability?
      `<button type="button" class="deck-modifier-trigger" data-deck-breakdown="${kind}" data-casting-ability="${esc(ability)}" aria-haspopup="dialog" aria-label="Show ${kind==='spell-save'?'Spell Save DC':'Spell Attack Bonus'} breakdown"><span>${label}</span> <strong>${esc(value)}</strong></button>`:
      `<span>${label} <strong>${esc(value)}</strong></span>`;
    const row=(name,ability,manual,displayAbility=ability)=>`<div class="deck-session-caster"><span>${esc(name)}${displayAbility?` <small class="deck-caster-ability" style="--casting-accent:${esc(getCharacterIconAccent('ability-'+displayAbility))}">${esc(displayAbility.toUpperCase())}</small>`:''}</span>
      ${metric('spell-save',ability,automatic?'Save DC':'DC',getSpellSaveDc(ability,manual))}
      ${metric('spell-attack',ability,automatic?'Spell attack':'Attack',getSpellAttackBonus(ability,manual))}</div>`;
    if(!classes.length){
      if(automatic&&!record.spellcastingAbility)return '';
      return row('Custom',automatic?record.spellcastingAbility:undefined,!automatic,record.spellcastingAbility);
    }
    return classes.map(entry=>!automatic&&entry===primary?row(entry.className,undefined,true,entry.ability):row(entry.className,entry.ability,false)).join('');
  }

  function readySpells(record,status=rules().castingStatus(record)){
    const spells=window.DeckCharacter.preparedSpells();
    if(!spells.length)return '<p>No ready spells. Use Learn to add spells, then Prepare to choose what to bring.</p>';
    const sources=new Map(status.spells.map(spell=>[spell.row.displayKey,spell]));
    const levels=new Map();
    for(const spell of spells){
      if(!levels.has(spell.level))levels.set(spell.level,[]);
      levels.get(spell.level).push(spell);
    }
    const open=reading(window.DeckCharacter.getActiveId()).readyLevels;
    return [...levels].map(([level,group])=>`<details class="deck-ready-level" data-ready-level="${level}"${open.has(String(level))?' open':''}>
      <summary><strong>${level===0?'Cantrips':'Level '+level}</strong><small>${group.length}</small>${window.DeckComponents.cards.chevron('deck-control-chevron')}</summary>
      <ul>${group.map(spell=>`<li>
        ${window.DeckReferences?.spellButton(spell.name,spell)||`<span>${esc(spell.name)}</span>`}
        ${spellClassBadge(sources.get(spell.key))}
      </li>`).join('')}</ul>
    </details>`).join('');
  }

  document.addEventListener('toggle',event=>{
    const group=event.target;
    if(!group.isConnected||!group.matches?.('[data-ready-level]'))return;
    const open=reading(window.DeckCharacter.getActiveId()).readyLevels;
    if(group.open)open.add(group.dataset.readyLevel);
    else open.delete(group.dataset.readyLevel);
  },true);

  function refreshCasting(scope,record){
    if(!scope)return;
    const status=rules().castingStatus(record),feedback=scope.querySelector?.('[data-preparation-feedback]');
    if(feedback)feedback.innerHTML=preparationMarkup(record,status);
    const ready=scope.querySelector('[data-ready-spells]');
    if(ready){
      const markup=readySpells(record,status);
      if(ready.innerHTML!==markup)ready.innerHTML=markup;
    }
    for(const [attribute,value] of [['data-v416-prepared-count',status.counts.prepared],['data-v416-known-count',status.counts.known],['data-casting-always-count',status.counts.alwaysPrepared]]){
      const node=scope.querySelector?.('['+attribute+']');if(node)node.textContent=String(value);
    }
    const host=scope.querySelector('[data-learning-spell-sources]');
    if(host){
      const focus=host.contains(document.activeElement)?document.activeElement.dataset.progressionSpellSource:'';
      const markup=spellSourceControls(status,host.dataset.learningSpellSources);
      if(host.innerHTML!==markup){
        host.innerHTML=markup;
        if(focus)[...host.querySelectorAll('[data-progression-spell-source]')].find(node=>node.dataset.progressionSpellSource===focus)?.focus({preventScroll:true});
      }
    }
    const spells=new Map(status.spells.map(spell=>[spell.row.displayKey,spell]));
    for(const node of scope.querySelectorAll?.('[data-spell-preparation-class]')||[]){
      const spell=spells.get(node.dataset.spellPreparationClass);
      const markup=spellClassBadge(spell);
      if(node.innerHTML!==markup)node.innerHTML=markup;
      const toggle=node.closest('.character-spell-card-v90')?.querySelector('.deck-prepare-toggle:not([data-legacy-preparation])');
      if(toggle)toggle.hidden=!spell?.classKey;
    }
  }

  const api=Object.freeze({features,bind,overview,levelChange,preparationMarkup,spellClassBadge,spellSourceControls,casterSummary,readySpells,refreshCasting});app?.provide?.('characterProgressionView',api);
})();
