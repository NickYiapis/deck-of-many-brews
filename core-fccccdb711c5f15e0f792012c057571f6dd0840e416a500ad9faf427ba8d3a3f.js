
(()=>{
  'use strict';
  const VERSION=window.DeckRelease.version;
  const DB_NAME='deck-of-many-brews-safety';
  const DB_VERSION=1;
  const STORE='snapshots';
  const MAX_SNAPSHOTS=10;
  const DATA_VERSION=5;
  const DATA_VERSION_KEY='homebrewCompendium.appDataVersion';
  const AUTO_KEY='deck-v327-last-automatic-backup-at';
  const DAY=24*60*60*1000;
  const persistence=window.DeckPersistence;
  const controller=new AbortController(),signal=controller.signal;
  const JOURNAL_ID='restore-in-progress';
  const DOWNLOAD_KEY='deckOfManyBrews.lastBackupDownload.v1';
  persistence.registerKey(DOWNLOAD_KEY,{owner:'backup',format:'json'});
  let lastDownload=persistence.readJson(DOWNLOAD_KEY,null),restoring=false,needsReload=false;
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const notify=message=>{try{showToast?.(message)}catch(_){}}
  const portableKeys = new Set([
    STORAGE_KEY, FAVORITES_KEY, TACTIC_EDITS_KEY, SPELL_EDITS_KEY, GEAR_EDITS_KEY, WEAPON_EDITS_KEY, CONDITION_EDITS_KEY, CHARACTER_STORAGE_KEY,
    "warTacticsSkillTreeBuild.v2", "warTacticsSkillTreeBuildSlots.v1", "warTacticsDmEdits.v1",
    "homebrewCompendiumFavorites.v1", "homebrewCompendiumSpellEdits.v1", "homebrewCompendiumGearEdits.v1", "homebrewCompendiumWeaponEdits.v1", "homebrewCompendiumConditionEdits.v1",
    "homebrewCompendiumCharacterCreator.v1", "homebrewCompendiumCharacterLibrary.v1",
    "hb-v109-mobile-sections",
    "hb-v112-density-mode", "hb-v113-mobile-war-tiers-and-presets", "hb-v114-roll-history", "hb-v120-mobile-filters", "hb-v121-mobile-qa-state",
    "homebrewCompendium.appDataVersion", "homebrewCompendium.lastDataMigrationAt", "homebrewCompendium.updatePromptDismissed",
    "deckOfManyBrews.warFilters.v145", "deck-v154-gear-tools-state", "deck-v154-gear-view", "deck-v307-gear-section", "deck-v307-gear-tiers-initialized", "deck-v184-active-gear-tool", "deck-v189-weapon-view",
    "deckOfManyBrews.contentBrowseViews.v1", "homebrewCompendiumLastCompendiumPage.v1", "homebrewCompendiumUiPreferences.v1", "homebrewDiceColorsV101",
    "deckOfManyBrews.navigationStack.v233", "homebrewCompendiumBrowseFilters.v1", "homebrewCompendiumFilterPresets.v1", "homebrewCompendiumSmartSearch.v1", "deck-v272-war-all-init",
    "homebrewCompendiumDmRichEdits.v1", "deckOfManyBrews.v286.lastCompendiumPage", "deck-v314-perf-enabled",
    "deckOfManyBrews.authoringContent.v1",
      "deck-v316-spell-view", "deck-v316-implicit-all-migrated", "deck-v316-war-tier-selection",
      "deckOfManyBrews.initiativeRecovery.v1", "deckOfManyBrews.encounterTemplates.v1", "deck-v327-session-view", "deckOfManyBrews.referenceCollections.v1"
  ].filter(Boolean));

  async function exportFile() {
    try {
      if (!characterState) characterState = createDefaultCharacter();
      if(await window.DeckBackupV327?.getRecoveryStatus?.().then(value=>value.pending||value.needsReload||value.restoring))throw new Error("Finish recovery and reload before exporting a new backup.");
      if(collectCharacterForm()===false)throw new Error("Character edits could not be collected. Backup was not downloaded.");
      syncActiveBuild();
      saveState();
      if(saveCharacterState()===false)throw new Error("Character edits could not be saved. Retry Save Character before exporting.");
      if(window.DeckPersistence?.flush?.()===false)throw new Error("Pending saves failed. Backup was not downloaded.");
      const allowedSnapshot = {};
      portableKeys.forEach(key => {
        const value = localStorage.getItem(key);
        if (typeof value === "string") allowedSnapshot[key] = value;
      });
      const mediaOwner = window.DeckLibrary?.authoring || window.DeckAuthoring;
      const media = mediaOwner?.exportMedia ? await mediaOwner.exportMedia() : null;
      if (media?.ok === false) throw new Error("Media backup failed; no incomplete backup was downloaded.");
      if(!media){const content=allowedSnapshot["deckOfManyBrews.authoringContent.v1"];if(content&&Object.keys(JSON.parse(content).media||{}).length)throw new Error("Image backup is unavailable; no incomplete backup was downloaded.");}
      if(media&&mediaOwner?.validateMediaReferences){const raw=allowedSnapshot['deckOfManyBrews.authoringContent.v1'];if(raw)await mediaOwner.validateMediaReferences(JSON.parse(raw),media);}
      const exportedAt = new Date().toISOString();
      const payload = {
        app: "D&D Homebrew Compendium",
        type: "global-export",
        version: media ? 4 : 3,
        schemaVersion: 2,
        exportedAt,
        activePage,
        warTactics: { activeSlot: builds.activeSlot, currentBuild: state, slots: builds.slots },
        favorites,
        dmEdits: { tactics: tacticEdits, spells: spellEdits, gear: gearEdits, weapons: weaponEdits, conditions: conditionEdits },
        character: normalizeCharacter(characterState),
        rawLocalStorage: { all: allowedSnapshot },
        ...(media ? { media } : {})
      };
      const filename = `Deck-backup-${VERSION}-${exportedAt.slice(0,19).replace(/:/g,"-")}Z.json`;
      if(!await downloadJsonFile(filename, payload))return;
      window.dispatchEvent(new CustomEvent("deck:backup-file-started", { detail: { filename, startedAt: exportedAt, entries: Object.keys(allowedSnapshot).length } }));
      showToast(window.DeckAndroid ? "Choose where to save your backup." : "Backup download started. Your browser controls where the file is saved.");
    } catch (error) {
      console.error(error);
      showToast(error?.message || "Could not start the backup download.");
    }
  }


  function sanitizeCharacterLibrary(raw) {
    const safe = sanitizeCharacterInputV283(raw) || {};
    if(safe.schemaVersion!==undefined&&![1,2].includes(Number(safe.schemaVersion)))throw new Error("Unsupported Character library schema.");
    if (!Array.isArray(safe.characters)) throw new Error("Character library is missing its character list.");
    if(safe.characters.length>250)throw new Error("Character library exceeds the supported size; no characters were discarded.");
    const ids=new Set();
    safe.characters = safe.characters.map(entry => {
      if(!entry||typeof entry!=='object'||Array.isArray(entry)||!entry.character||typeof entry.character!=='object'||Array.isArray(entry.character))throw new Error("Invalid Character library entry.");
      if(entry.id){if(ids.has(String(entry.id)))throw new Error(`Duplicate Character ID: ${entry.id}`);ids.add(String(entry.id));}
      const cleanEntry = sanitizeCharacterInputV283(entry) || {};
      cleanEntry.character = normalizeCharacter(cleanEntry.character || {});
      return cleanEntry;
    });
    return safe;
  }
  function prepareStorageValue(key, value) {
    if (!portableKeys.has(key)) throw new Error(`Import contains an app-external storage key: ${key}`);
    if (typeof value !== "string" || value.length > 4 * 1024 * 1024) throw new Error(`Storage value for ${key} is invalid or too large.`);
    if (key === CHARACTER_STORAGE_KEY || key === "homebrewCompendiumCharacterCreator.v1") return JSON.stringify(normalizeCharacter(JSON.parse(value)));
    if (key === "homebrewCompendiumCharacterLibrary.v1") return JSON.stringify(sanitizeCharacterLibrary(JSON.parse(value)));
    if (key === "deckOfManyBrews.referenceCollections.v1") {
      const data=JSON.parse(value),rows=data?.collections??[],pins=data?.pins??[],editions=data?.editions??{};
      const text=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
      const refs=(value,max)=>Array.isArray(value)&&value.length<=max&&value.every(ref=>text(ref,200));
      if(!data||typeof data!=='object'||Array.isArray(data)||!Array.isArray(rows)||rows.length>40||
        rows.some(row=>!text(row?.id,80)||!text(row?.name,64)||!refs(row?.refs??[],200))||
        new Set(rows.map(row=>row.id)).size!==rows.length||!refs(pins,12)||!editions||
        typeof editions!=='object'||Array.isArray(editions)||Object.entries(editions).some(([ref,edition])=>!text(ref,200)||!['2014','2024'].includes(edition))){
        throw new Error('The backup contains invalid favorite collections.');
      }
    }
    if (key === "deckOfManyBrews.authoringContent.v1") {
      const content = JSON.parse(value);
      if (!content || typeof content !== "object" || Array.isArray(content) || ![1, 2, 3].includes(Number(content.schemaVersion)) || !content.entries || typeof content.entries !== "object" || Array.isArray(content.entries)) throw new Error("Authoring content store is invalid.");
      if (Object.keys(content.entries).length > 5000) throw new Error("Authoring content store has too many entries.");
      return JSON.stringify(content);
    }
    if (/^[\s]*[\[{]/.test(value)) return JSON.stringify(sanitizeCharacterInputV283(JSON.parse(value)));
    return value;
  }
  function prepareFileImport(payload) {
    if (![2, 3, 4].includes(Number(payload?.version))) throw new Error("Unsupported global export version.");
    if (Number(payload?.version) === 4 && (!payload.media || !Array.isArray(payload.media.assets))) throw new Error("Backup media bundle is missing or invalid.");
    const pending = new Map();
    const add = (key, value) => {
      if(value===undefined||value===null)return;
      if (typeof value !== "string") throw new Error(`Invalid stored value for ${key}.`);
      pending.set(key, prepareStorageValue(key, value));
    };
    const raw = payload.rawLocalStorage;
    if (raw?.all && typeof raw.all === "object" && !Array.isArray(raw.all)) {
      const unknown = Object.keys(raw.all).filter(key => !portableKeys.has(key));
      if (unknown.length) throw new Error(`Import rejected: ${unknown.length} non-app storage key${unknown.length === 1 ? "" : "s"} found.`);
      Object.entries(raw.all).forEach(([key, value]) => {if(typeof value!=="string")throw new Error(`Invalid stored value for ${key}.`);add(key,value);});
    } else if (raw && typeof raw === "object") {
      [[STORAGE_KEY, raw.warBuilds], [FAVORITES_KEY, raw.favorites], [TACTIC_EDITS_KEY, raw.tacticEdits], [SPELL_EDITS_KEY, raw.spellEdits], [GEAR_EDITS_KEY, raw.gearEdits], [WEAPON_EDITS_KEY, raw.weaponEdits], [CONDITION_EDITS_KEY, raw.conditionEdits], [CHARACTER_STORAGE_KEY, raw.character], ["homebrewCompendiumCharacterLibrary.v1", raw.characterLibrary]].forEach(([key, value]) => add(key, value));
    } else {
      if (payload.warTactics?.slots) add(STORAGE_KEY, JSON.stringify({ activeSlot: payload.warTactics.activeSlot || "1", slots: payload.warTactics.slots }));
      if (payload.favorites) add(FAVORITES_KEY, JSON.stringify(payload.favorites));
      if (payload.dmEdits?.tactics) add(TACTIC_EDITS_KEY, JSON.stringify(payload.dmEdits.tactics));
      if (payload.dmEdits?.spells) add(SPELL_EDITS_KEY, JSON.stringify(payload.dmEdits.spells));
      if (payload.dmEdits?.gear) add(GEAR_EDITS_KEY, JSON.stringify(payload.dmEdits.gear));
      if (payload.dmEdits?.weapons) add(WEAPON_EDITS_KEY, JSON.stringify(payload.dmEdits.weapons));
      if (payload.dmEdits?.conditions) add(CONDITION_EDITS_KEY, JSON.stringify(payload.dmEdits.conditions));
      if (payload.character) add(CHARACTER_STORAGE_KEY, JSON.stringify(normalizeCharacter(payload.character)));
      if (payload.characterLibrary) add("homebrewCompendiumCharacterLibrary.v1", typeof payload.characterLibrary === "string" ? payload.characterLibrary : JSON.stringify(payload.characterLibrary));
    }
    if (!pending.size) throw new Error("The export contains no supported saved data.");
    return pending;
  }
  const CHARACTER_LIBRARY_KEY='homebrewCompendiumCharacterLibrary.v1';
  function characterImportPlan(pending){
    const imported=pending.get(CHARACTER_LIBRARY_KEY),legacy=pending.get(CHARACTER_STORAGE_KEY);
    if(!imported&&!legacy)return null;
    const libraryBefore=localStorage.getItem(CHARACTER_LIBRARY_KEY),activeBefore=localStorage.getItem(CHARACTER_STORAGE_KEY);
    const local=libraryBefore?sanitizeCharacterLibrary(JSON.parse(libraryBefore)):{schemaVersion:2,characters:[]};
    const incoming=imported?JSON.parse(imported):{schemaVersion:2,characters:[{character:JSON.parse(legacy)}]};
    const now=new Date().toISOString();
    const localIds=new Map(local.characters.map(row=>[row.id,row]).filter(([id])=>id));
    const used=new Set([...localIds.keys(),...incoming.characters.map(row=>row.id)]);
    for(const row of incoming.characters){
      if(row.id)continue;
      let id;
      do{id=crypto.randomUUID?.()||`char-import-${Date.now()}-${Math.random().toString(36).slice(2)}`;}while(used.has(id));
      row.id=id;used.add(id);row.createdAt=row.createdAt||now;
    }
    const conflicts=incoming.characters.filter(row=>localIds.has(row.id));
    const additions=incoming.characters.filter(row=>!localIds.has(row.id));
    return {
      names:incoming.characters.map(row=>({name:row.character.name||'Unnamed character',matched:localIds.has(row.id)})),
      localCount:local.characters.length,added:additions.length,matched:conflicts.length,legacy:!imported,
      apply(mode){
        if(localStorage.getItem(CHARACTER_LIBRARY_KEY)!==libraryBefore||localStorage.getItem(CHARACTER_STORAGE_KEY)!==activeBefore){
          throw new Error('The Character Library changed during review. Reopen the backup to review it again.');
        }
        let library=mode==='merge'?{...local,characters:[...local.characters,...additions]}:incoming;
        if(!library.characters.length)throw new Error('This backup has no characters to restore.');
        if(library.characters.length>250)throw new Error('This import would exceed the 250-character limit. No data was changed.');
        const active=library.characters.find(row=>row.id===library.activeCharacterId&&!row.archivedAt)||
          library.characters.find(row=>!row.archivedAt);
        library={...library,activeCharacterId:active?.id||''};
        pending.set(CHARACTER_LIBRARY_KEY,JSON.stringify(library));
        if(active)pending.set(CHARACTER_STORAGE_KEY,JSON.stringify(active.character));
        else pending.delete(CHARACTER_STORAGE_KEY);
      }
    };
  }
  function importFile(file) {
    if (!file) return;
    if (Number(file.size) > 192 * 1024 * 1024) {
      showToast("Import rejected: file is larger than 192 MB.");
      if (els.globalImportInput) els.globalImportInput.value = "";
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", async () => {
      try {
        const payload = JSON.parse(String(reader.result || "{}"));
        if (payload.type === "global-export") {
          const pending = prepareFileImport(payload);
          const backup=window.DeckBackupV327;
          if(!backup?.validateRestore||!backup?.applyImport)throw new Error("Recovery storage is unavailable. No imported data was changed.");
          const mediaBundle=Number(payload.version)===4?payload.media:null;
          await backup.validateRestore([...pending.entries()],mediaBundle);
          const characterPlan=characterImportPlan(pending);
          const accepted = window.DeckUXV330?.confirmImportSummary
            ? await window.DeckUXV330.confirmImportSummary(pending, payload, {fileName:file.name,characterPlan})
            : window.confirm(`Import ${pending.size} validated app data entr${pending.size === 1 ? "y" : "ies"}? Existing matching entries will be replaced. Other site storage is never touched.`);
          if (!accepted) { showToast("Import cancelled."); return; }
          characterPlan?.apply(accepted===true?'replace':accepted);
          await backup.applyImport([...pending.entries()],{media:mediaBundle});
          showToast("Import complete. Reloading saved data...");
          window.setTimeout(() => window.location.reload(), 450);
          return;
        }
        if (payload.type === "character" && payload.character) {
          const recovery=await window.DeckBackupV327?.getRecoveryStatus?.();if(recovery?.pending||recovery?.needsReload||recovery?.restoring)throw new Error("Finish recovery and reload before importing a Character.");
          const preview=window.DeckCharacter.previewImport(payload);
          if(!preview.valid)throw new Error(preview.errors.join(' '));
          if(!window.DeckCharacterWorkspaceV202?.importCharacter)throw new Error('The Character Library is unavailable.');
          const accepted=await window.DeckUXV330.confirmImportSummary(new Map(),payload,{fileName:file.name,singleCharacter:preview});
          if(!accepted)return;
          if(!window.DeckCharacterWorkspaceV202.importCharacter(preview.character,{openLibrary:true}))throw new Error('Could not save the imported character.');
          showToast('Character added as a new library entry.');
          return;
        }
        showToast("Unsupported import file.");
      } catch (error) {
        console.error(error);
        showToast(error?.message || "Could not import this file.");
      } finally {
        if (els.globalImportInput) els.globalImportInput.value = "";
      }
    });
    const failedRead=()=>{showToast("The backup file could not be read. No imported data was changed.");if(els.globalImportInput)els.globalImportInput.value="";};
    reader.addEventListener("error",failedRead);
    reader.addEventListener("abort",failedRead);
    try{reader.readAsText(file);}catch(_){failedRead();}
  }

  function isAppKey(key){
    const value=String(key||'');
    if(portableKeys.has(value))return true;
    return /^(?:homebrewCompendium|warTacticsSkillTree|deckOfManyBrews|homebrewDiceColors|deck-v\d+-|hb-v\d+-)/.test(value)&&value!==AUTO_KEY&&value!=='deckOfManyBrews.lastProtectedRelease.v1';
  }
  function collectEntries(){
    const entries={};for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(isAppKey(key))entries[key]=localStorage.getItem(key);}return entries;
  }
  function openDb(){
    return new Promise((resolve,reject)=>{
      persistence.openDatabase(DB_NAME,DB_VERSION,{upgrade:db=>{if(!db.objectStoreNames.contains(STORE)){const store=db.createObjectStore(STORE,{keyPath:'id'});store.createIndex('createdAt','createdAt')}}}).then(resolve,reject);
    });
  }
  function requestValue(request){return persistence.requestValue(request,'Backup operation failed.')}
  function transactionDone(transaction){
    return new Promise((resolve,reject)=>{
      transaction.oncomplete=()=>resolve();
      transaction.onerror=()=>reject(transaction.error||new Error('Backup storage transaction failed.'));
      transaction.onabort=()=>reject(transaction.error||new Error('Backup storage transaction was cancelled.'));
    });
  }
  async function storeRequest(mode,operation){
    const db=await openDb();
    try{
      if(mode==='readwrite')persistence.assertWritable({database:DB_NAME});
      const transaction=db.transaction(STORE,mode);if(mode==='readwrite')persistence.guardTransaction(transaction);
      const request=operation(transaction.objectStore(STORE)),done=transactionDone(transaction);
      const [value]=await Promise.all([requestValue(request),done]);
      return value;
    }finally{db.close()}
  }
  async function allSnapshots(){
    return (await storeRequest('readonly',store=>store.getAll())||[]).filter(row=>row.id!==JOURNAL_ID).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  async function prune(protectedIds=[]){
    if(await getSnapshot(JOURNAL_ID))return;
    const rows=await allSnapshots();
    const protectedSet=new Set([...protectedIds,rows.find(row=>row.reason==='pre-update')?.id]),protectedCount=rows.filter(row=>protectedSet.has(row.id)).length;
    for(const row of rows.filter(row=>!protectedSet.has(row.id)).slice(Math.max(0,MAX_SNAPSHOTS-protectedCount)))await storeRequest('readwrite',store=>store.delete(row.id));
  }
  async function exportSavedEntries(){
    const all=collectEntries();
    const exportedAt=new Date().toISOString();
    return downloadJsonFile(`Deck-local-saves-${exportedAt.slice(0,10)}.json`,{
      app:'D&D Homebrew Compendium',type:'global-export',version:3,schemaVersion:2,exportedAt,
      rawLocalStorage:{all:Object.fromEntries(Object.entries(all).filter(([key])=>portableKeys.has(key)))}
    },document.getElementById('deckTabAccessNotice'));
  }
  async function protectUpgrade(previous){
    if(!Object.keys(collectEntries()).length)return;
    await createSnapshot('pre-update',{startup:true,previous});
  }
  async function createSnapshot(reason='manual',options={}){
    if(!options.startup&&persistence.flush?.()===false)throw new Error('Could not save pending edits; recovery snapshot was not created.');
    const entries=collectEntries();
    if(!Object.keys(entries).length&&!options.force)return null;
    const createdAt=new Date().toISOString();
    // Destructive Session actions need the live owner, since its local recovery
    // mirror may be stale after a successfully saved encounter action.
    if(reason==='pre-update'&&!options.includeSession){
      const session=await window.DeckSession.exportSaved();
      if(session)entries['deckOfManyBrews.initiativeRecovery.v1']=JSON.stringify(session);
    }
    if(options.includeSession){
      const session=window.DeckSession?.exportState?.();
      if(!session?.initialized)throw new Error('Current encounters are unavailable; recovery snapshot was not created.');
      entries['deckOfManyBrews.initiativeRecovery.v1']=JSON.stringify({schemaVersion:session.schemaVersion,updatedAt:createdAt,activeId:session.activeId,encounters:session.encounters});
    }
    const snapshot={id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,app:'Deck of Many Brews',version:VERSION,schemaVersion:1,reason:String(reason||'manual'),createdAt,entries};
    const verify=reason==='pre-update'||reason==='pre-migration';
    if(verify&&Object.keys(entries).length){
      snapshot.sourceVersion=options.startup?(options.previous||null):VERSION;
      const content=JSON.parse(entries['deckOfManyBrews.authoringContent.v1']||'{}');
      if(Object.keys(content.media||{}).length)snapshot.media=await mediaOwner().exportMedia();
      await validateRestore(Object.entries(entries),snapshot.media);
    }
    await storeRequest('readwrite',store=>store.add(snapshot));
    if(verify&&JSON.stringify(await getSnapshot(snapshot.id))!==JSON.stringify(snapshot))throw new Error('Recovery copy failed verification.');

    await prune([snapshot.id,options.preserveId]);
    window.dispatchEvent(new CustomEvent('deck:backup-change',{detail:{id:snapshot.id,reason:snapshot.reason}}));
    return Object.freeze({id:snapshot.id,version:snapshot.version,reason:snapshot.reason,createdAt:snapshot.createdAt,count:Object.keys(entries).length});
  }
  async function getSnapshot(id){return storeRequest('readonly',store=>store.get(String(id)))}
  async function readJournal(){
    const value=await getSnapshot(JOURNAL_ID);if(!value)return null;
    if(value.schemaVersion!==1||!['pending','completed'].includes(value.phase)||!Array.isArray(value.before))throw new Error('The interruption recovery record is invalid. It has been retained; keep your full backup file.');
    const keys=new Set();for(const row of value.before){if(!Array.isArray(row)||row.length!==2||!isAppKey(row[0])||keys.has(row[0])||(row[1]!==null&&typeof row[1]!=='string'))throw new Error('The interruption recovery record is invalid. It has been retained; keep your full backup file.');keys.add(row[0]);}
    return value;
  }
  async function deleteSnapshot(id){if(String(id)===JOURNAL_ID||await getSnapshot(JOURNAL_ID))throw new Error('Finish interruption recovery before deleting safety copies.');await storeRequest('readwrite',store=>store.delete(String(id)));window.dispatchEvent(new Event('deck:backup-change'))}
  function validatedEntries(entries){
    if(!Array.isArray(entries)||!entries.length)throw new Error('This backup contains no restorable app data.');
    const keys=new Set();return entries.map(row=>{
      if(!Array.isArray(row)||row.length!==2)throw new Error('Invalid recovery entry.');
      const [key,value]=row;if(!isAppKey(key)||keys.has(key)||typeof value!=='string'||value.length>4*1024*1024)throw new Error(`Invalid or duplicate recovery entry: ${key}`);
      keys.add(key);
      // The existing importer remains the validation owner for current keys.
      if(portableKeys.has(key))return [key,prepareStorageValue(key,value)];
      if(/^[\s]*[\[{]/.test(value))JSON.parse(value);
      return [key,value];
    });
  }
  const mediaOwner=()=>window.DeckLibrary?.authoring||window.DeckAuthoring;
  function sessionPayload(entries){
    const values=new Map(entries),raw=values.get('deckOfManyBrews.initiativeRecovery.v1');if(!raw)return null;
    const payload=JSON.parse(raw),templates=values.get('deckOfManyBrews.encounterTemplates.v1');
    if(templates){const value=JSON.parse(templates);payload.templates=Array.isArray(value)?value:value.templates;}
    if(!window.DeckSession?.importState||!window.DeckSession?.validateImport)throw new Error('Session recovery is unavailable. No imported data was changed.');
    window.DeckSession.validateImport(payload);return payload;
  }
  async function validateRestore(entries,media=null){
    const checked=validatedEntries(entries),values=new Map(checked),owner=mediaOwner(),content=values.get('deckOfManyBrews.authoringContent.v1');
    if(media){if(!owner?.validateMedia||!owner?.snapshotMedia||!owner?.restoreMedia||!owner?.importMedia)throw new Error('Media recovery is unavailable. No imported data was changed.');if(!content)await owner.validateMedia(media);}
    if(content){const parsed=JSON.parse(content);if(owner?.validateMediaReferences)await owner.validateMediaReferences(parsed,media);else if(Object.keys(parsed.media||{}).length)throw new Error('Image reference validation is unavailable.');}
    sessionPayload(checked);return checked;
  }
  function writeEntries(entries,source){
    const failed=[];
    // Try every rollback entry even when an earlier write fails.
    for(const [key,value] of entries){try{const okay=value===null?persistence.remove(key,{source}):persistence.writeText(key,value,{source});if(!okay||localStorage.getItem(key)!==value)failed.push(key);}catch(_){failed.push(key);}}
    if(failed.length)throw new Error(`Could not save ${failed.length} local data entr${failed.length===1?'y':'ies'}.`);
  }
  async function finishJournal(journal){
    // A durable completion marker separates failed cleanup from an incomplete
    // restore. A later restart must never roll back a completed operation.
    await storeRequest('readwrite',store=>store.put({...journal,phase:'completed',before:[],mediaBefore:null,sessionBefore:null}));
    try{await storeRequest('readwrite',store=>store.delete(JOURNAL_ID));}catch(_){/* completion marker is sufficient */}
  }
  async function rollback(journal){
    const failed=[];
    if(journal.mediaBefore){try{const result=await mediaOwner()?.restoreMedia(journal.mediaBefore);if(!result?.ok)throw new Error('Image recovery unavailable');}catch(_){failed.push('images');}}
    if(journal.sessionBefore){try{if(!window.DeckSession?.importState)throw new Error('Session recovery unavailable');await window.DeckSession.importState(journal.sessionBefore);}catch(_){failed.push('Session');}}
    try{writeEntries(journal.before,'backup-rollback');}catch(_){failed.push('local saves');}
    if(failed.length)throw new Error(`Recovery is incomplete (${failed.join(', ')}). The original recovery record is retained. Open Settings → Data & Recovery and retry before editing or importing again.`);
    await finishJournal(journal);
  }
  function requireReload(){
    needsReload=true;
    persistence.cancelWrites();
  }
  async function applyImport(entries,{media=null,replace=false,reason='pre-import',snapshotId=null}={}){
    if(restoring)throw new Error('A restore is already running.');
    if(needsReload)throw new Error('Reload the app before another import or restore.');
    restoring=true;let journal=null;
    try{
      const pending=await readJournal();
      if(pending?.phase==='pending')throw new Error('An interrupted restore needs recovery. Open Settings → Data & Recovery and retry recovery first.');
      if(pending)await storeRequest('readwrite',store=>store.delete(JOURNAL_ID));
      const checked=await validateRestore(entries,media),session=sessionPayload(checked);
      if(session)await window.DeckSession.initialize();
      if(persistence.flush?.()===false)throw new Error('Could not save pending edits. Import cancelled.');
      const original=collectEntries(),incoming=new Map(checked),keys=new Set([...incoming.keys(),...(replace?Object.keys(original):[])]);
      // Session restoration also writes its recovery mirror and template key.
      if(session){keys.add('deckOfManyBrews.initiativeRecovery.v1');keys.add('deckOfManyBrews.encounterTemplates.v1');}
      const before=[...keys].map(key=>[key,localStorage.getItem(key)]),owner=mediaOwner();
      const mediaBefore=media?await owner.snapshotMedia(media.assets.map(row=>row.id)):null;
      const sessionBefore=session?window.DeckSession.exportState():null;
      const safety=await createSnapshot(reason,{force:true,preserveId:snapshotId});
      const preparedJournal={id:JOURNAL_ID,schemaVersion:1,phase:'pending',reason,createdAt:new Date().toISOString(),snapshotId:safety.id,before,mediaBefore,sessionBefore};
      await storeRequest('readwrite',store=>store.put(preparedJournal));journal=preparedJournal;
      if(media){const result=await owner.importMedia(media);if(!result?.ok)throw new Error('Image storage failed.');}
      const changes=replace?[...keys].filter(key=>!incoming.has(key)).map(key=>[key,null]):[];
      writeEntries([...changes,...checked],'backup-restore');
      if(session)await window.DeckSession.importState(session);
      await finishJournal(journal);journal=null;requireReload();
      return {ok:true};
    }catch(error){
      if(journal){try{await rollback(journal);}catch(recoveryError){throw recoveryError;}}
      throw error;
    }finally{restoring=false;renderPanel();}
  }
  async function recoverInterrupted(){
    if(restoring)throw new Error('A restore is already running.');
    restoring=true;
    try{const journal=await readJournal();if(!journal)return {ok:true,reloadRequired:false};if(journal.phase==='pending')await rollback(journal);else await storeRequest('readwrite',store=>store.delete(JOURNAL_ID));requireReload();return {ok:true,reloadRequired:true};}
    finally{restoring=false;renderPanel();}
  }
  async function restoreSnapshot(id){
    if(String(id)===JOURNAL_ID)throw new Error('Use interruption recovery for that record.');
    const snapshot=await getSnapshot(id);
    if(!snapshot||snapshot.schemaVersion!==1||!snapshot.entries||typeof snapshot.entries!=='object'||Array.isArray(snapshot.entries))throw new Error('That recovery snapshot is unavailable or invalid.');
    await applyImport(Object.entries(snapshot.entries),{replace:true,reason:'pre-restore',snapshotId:snapshot.id,media:snapshot.media||null});return snapshot;
  }

  function label(reason){return ({manual:'Manual backup','pre-update':'Before update','pre-import':'Before import','pre-restore':'Before restore','pre-migration':'Before data upgrade',automatic:'Automatic backup'})[reason]||String(reason||'Backup').replace(/-/g,' ')}
  function time(value){try{return new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(value))}catch(_){return String(value||'')}}
  function ensurePanel(){
    const body=document.getElementById('deckSettingsView-data');if(!body)return null;
    let section=document.getElementById('deckV327BackupSettingsSection');
    if(section)return section;
    section=document.createElement('details');
    section.id='deckV327BackupSettingsSection';
    section.className='deck-v240-settings-section';
    section.innerHTML='<summary><span><strong>Data & Recovery</strong><small>Local saves, recovery snapshots, and portable backup files.</small></span><span class="deck-v240-section-chevron" aria-hidden="true">⌄</span></summary><div class="deck-v240-settings-section-body"><div id="deckV327BackupPanel"><div class="deck-v327-data-guide"><section><strong>Local saves</strong><small>Characters, choices, homebrew, preferences and Session state save in this browser. Custom image bytes are stored separately on this device.</small></section><section><strong>Recovery snapshots</strong><small data-v327-snapshot-summary>Loading on-device safety copies…</small></section><section><strong>Backup files</strong><small>Portable JSON with local saves, Character Library, DM edits, Session recovery and templates, plus custom image bytes. Keep a downloaded full backup before moving devices or clearing browser data. Import validates and previews changes before writing.</small></section></div><div class="deck-v327-backup-actions"><button type="button" class="button" data-v327-backup-create>Create Recovery Snapshot</button><button type="button" class="button button--ghost" data-v327-backup-export>Download App Backup</button><button type="button" class="button button--ghost" data-v327-backup-import>Import Backup File</button></div><p class="deck-v327-backup-status" data-v327-backup-file-status aria-live="polite">No backup download recorded on this device.</p><div class="deck-v327-backup-status" data-v327-recovery-status role="status"></div><h3 class="deck-v327-backup-heading">Recovery snapshots on this device</h3><div class="deck-v327-backup-list" data-v327-backup-list><div class="deck-v327-backup-empty">Loading recovery snapshots…</div></div></div></div>';
    section.open=true;body.append(section);
    return section;
  }
  async function renderPanel(){
    const section=ensurePanel();if(!section)return;
    const host=section.querySelector('[data-v327-backup-list]');if(!host)return;
    try{
      const journal=await readJournal(),rows=await allSnapshots();
      const recovery=section.querySelector('[data-v327-recovery-status]');
      if(recovery)recovery.innerHTML=journal?.phase==='pending'?'<p><strong>Interrupted restore needs recovery.</strong> Original local data, affected image bytes and Session records are retained. Retry recovery before editing or importing again.</p><button type="button" class="button" data-v327-recovery-retry>Retry Recovery</button>':needsReload?'<p>Saved data has changed. Reload to use it safely.</p><button type="button" class="button" data-v327-recovery-reload>Reload App</button>':'';
      const summary=section.querySelector('[data-v327-snapshot-summary]');
      if(summary)summary.textContent=(rows.length?`${rows.length} kept · latest ${time(rows[0].createdAt)}. `:`Up to ${MAX_SNAPSHOTS} stay on this device. `)+'Update snapshots include referenced custom images. Other copies may contain references only. They cannot recover images that were deleted or replaced. Use a full backup file for those.';
      const fileStatus=section.querySelector('[data-v327-backup-file-status]');
      if(fileStatus&&lastDownload)fileStatus.textContent=`Last download requested ${time(lastDownload.startedAt)} · ${lastDownload.filename}. Check your downloads for the saved file.`;
      host.innerHTML=rows.length?rows.map(row=>'<div class="deck-v327-backup-row"><span class="deck-v327-backup-copy"><strong>'+esc(label(row.reason))+'</strong><small>'+esc(time(row.createdAt))+' · '+esc(row.version||'Unknown version')+' · '+Object.keys(row.entries||{}).length+' entries</small></span><span class="deck-v327-backup-row-actions"><button type="button" data-v327-backup-restore="'+esc(row.id)+'">Restore</button><button type="button" data-v327-backup-delete="'+esc(row.id)+'" aria-label="Delete backup">×</button></span></div>').join(''):'<div class="deck-v327-backup-empty">No recovery snapshots yet.</div>';
    }catch(error){host.innerHTML='<div class="deck-v327-backup-empty">'+esc(error.message||'Local recovery storage is unavailable in this browser.')+'</div>'}
  }
  async function migrateSafely(){
    let stored=0;try{stored=Number(persistence.readText(DATA_VERSION_KEY)||0)}catch(_){ }
    if(stored>=DATA_VERSION||await getSnapshot(JOURNAL_ID))return;
    await createSnapshot('pre-migration',{force:true});
    if(!persistence.writeText(DATA_VERSION_KEY,String(DATA_VERSION),{source:'migration'}))throw new Error('Could not save the data version.');
    if(!persistence.writeText('homebrewCompendium.lastDataMigrationAt',new Date().toISOString(),{source:'migration'}))throw new Error('Could not save the migration timestamp.');
  }
  persistence.registerMigration('app-data-v4',{version:DATA_VERSION,run:migrateSafely});
  async function automaticBackup(){
    if(restoring||await getSnapshot(JOURNAL_ID))return;
    let previous=0;try{previous=Number(persistence.readText(AUTO_KEY)||0)}catch(_){ }
    if(Date.now()-previous<DAY)return;
    const result=await createSnapshot('automatic');
    if(result)persistence.writeText(AUTO_KEY,String(Date.now()),{source:'automatic-backup'});
  }
  function revealPanel(){
    const section=ensurePanel();if(!section)return false;
    const tab=document.getElementById('deckSettingsTab-data');
    if(tab?.getAttribute('aria-selected')!=='true')tab?.click();
    section.open=true;renderPanel();section.scrollIntoView?.({block:'start',behavior:'auto'});section.querySelector('[data-v327-backup-create]')?.focus?.({preventScroll:true});return true;
  }
  function openPanel(opener){
    const dialog=document.getElementById('deckV205SettingsDialog');
    if(dialog?.open)return revealPanel();
    window.addEventListener('deck:settings-rendered',revealPanel,{once:true,signal});
    window.DeckUIV205?.openSettings?.(opener);return true;
  }
  function noteDownload(event){const detail=event?.detail||{};lastDownload={startedAt:detail.startedAt||new Date().toISOString(),filename:String(detail.filename||'the backup file')};try{persistence.writeJson(DOWNLOAD_KEY,lastDownload,{source:'backup-download'});}catch(_){}renderPanel()}
  const api=Object.freeze({getVersion:()=>VERSION,requiresReload:()=>needsReload,exportSavedEntries,protectUpgrade,createSnapshot,listSnapshots:allSnapshots,validateRestore,applyImport,recoverInterrupted,getRecoveryStatus:async()=>{const journal=await readJournal();return {pending:journal?.phase==='pending',needsReload,restoring};},restoreSnapshot,deleteSnapshot,render:renderPanel,open:openPanel,exportFile,importFile});
  window.DeckApp.provide('backup',api);
  function install(){
    ensurePanel();renderPanel();
    readJournal().then(journal=>{if(journal?.phase==='pending')notify('An interrupted restore needs recovery. Open Settings → Data & Recovery before editing.');else if(journal?.phase==='completed')storeRequest('readwrite',store=>store.delete(JOURNAL_ID)).catch(()=>{});}).catch(error=>notify(error.message));
    const idle=callback=>typeof requestIdleCallback==='function'?requestIdleCallback(callback,{timeout:1200}):setTimeout(callback,80);
    idle(async()=>{try{await persistence.runMigration('app-data-v4');await automaticBackup();renderPanel()}catch(error){console.warn('[Deck] Automatic backup setup failed',error)}});
    document.addEventListener('click',async event=>{
      if(event.target.closest?.('#deckV205SettingsButton,.deck-v205-settings-launch')){requestAnimationFrame(()=>{ensurePanel();renderPanel()});return}
      if(event.target.closest?.('[data-v327-recovery-reload]')){event.preventDefault();location.reload();return}
      if(event.target.closest?.('[data-v327-recovery-retry]')){event.preventDefault();try{await recoverInterrupted();notify('Original data recovered. Reloading…');setTimeout(()=>location.reload(),350)}catch(error){notify(error.message)}return}
      if(event.target.closest?.('[data-v327-backup-create]')){event.preventDefault();try{await createSnapshot('manual',{force:true});notify('Recovery snapshot created.');renderPanel()}catch(error){notify(error.message||'Could not create a recovery snapshot.')}return}
      if(event.target.closest?.('[data-v327-backup-export]')){event.preventDefault();document.getElementById('globalExportButton')?.click();return}
      if(event.target.closest?.('[data-v327-backup-import]')){event.preventDefault();document.getElementById('globalImportInput')?.click();return}
      const restore=event.target.closest?.('[data-v327-backup-restore]');
      if(restore){event.preventDefault();if(!window.confirm('Restore this recovery snapshot? Current local data will first be saved as another recovery snapshot. Snapshots without image bytes require a full backup file to recover missing images.'))return;try{await restoreSnapshot(restore.dataset.v327BackupRestore);notify('Recovery snapshot restored. Reloading…');setTimeout(()=>location.reload(),350)}catch(error){notify(error.message||'Could not restore this recovery snapshot.')}return}
      const remove=event.target.closest?.('[data-v327-backup-delete]');
      if(remove){event.preventDefault();if(!window.confirm('Delete this local recovery snapshot?'))return;try{await deleteSnapshot(remove.dataset.v327BackupDelete);renderPanel()}catch(error){notify('Could not delete that recovery snapshot.')}}
    },{capture:true,signal});
    window.addEventListener('deck:backup-change',renderPanel,{passive:true,signal});
    window.addEventListener('deck:backup-file-started',noteDownload,{passive:true,signal});
    window.DeckBackupV327=api;
  }
  window.DeckLifecycle.register('backup-recovery',{init:install,destroy(){controller.abort();}});
})();
