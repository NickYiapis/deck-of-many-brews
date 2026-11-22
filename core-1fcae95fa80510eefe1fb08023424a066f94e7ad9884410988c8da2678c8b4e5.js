
(function(){
  'use strict';
  const VERSION=window.DeckRelease.version;
  
  const SECTION_KEY='hb-v109-mobile-sections';
  const character=window.DeckCharacter;
  const persistence=window.DeckPersistence;
  const MODES=new Set(['build','sheet','session']);
  const CHARACTER_SECTIONS=['identity','spellcasting','features','rules'];
  const SUBCLASS_LEVEL_2014={Cleric:1,Sorcerer:1,Warlock:1,Druid:2,Wizard:2,Artificer:3,Barbarian:3,Bard:3,Fighter:3,Monk:3,Paladin:3,Ranger:3,Rogue:3};
  const SPELLCASTING_CLASSES=new Set(['Artificer','Bard','Cleric','Druid','Paladin','Ranger','Sorcerer','Warlock','Wizard']);
  let library=null;
  let uiRefreshPending=false;
  let portraitTargetId='';
  let levelPreview=null;

  
  function clone(value){try{return JSON.parse(JSON.stringify(value));}catch(_){return value;}}
  function now(){return new Date().toISOString();}
  function safeCharacter(raw){try{return normalizeCharacter(raw||{});}catch(_){return raw&&typeof raw==='object'?clone(raw):{};}}
  function defaultCharacter(){try{return createDefaultCharacter();}catch(_){return {name:'',className:'',level:1,portraitDataUrl:''};}}
  function characterName(character){return String(character?.name||'').trim()||'Unnamed Character';}
  function characterClass(character){return String(character?.className||'').trim()||'No class selected';}
  function characterLevel(character){return Math.max(1,Math.min(20,Number(character?.level)||1));}
  function initials(character){
    const words=characterName(character).split(/\s+/).filter(Boolean);
    if(characterName(character)==='Unnamed Character')return'D20';
    return words.slice(0,2).map(word=>word[0]||'').join('').toUpperCase()||'D20';
  }
  function portraitHtml(character,edit=true){
    const url=String(character?.portraitDataUrl||'');
    return `${url?`<img src="${escapeHTML(url)}" alt="" decoding="async" loading="lazy">`:`<span class="deck-v202-portrait-initials">${escapeHTML(initials(character))}</span>`}${edit?'<span class="deck-v202-portrait-edit" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 20h4l11-11-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg></span>':''}`;
  }
  function refreshLibrary(){library=character.getLibrary();return library;}
  function getActiveEntry(){return library?.characters?.find(entry=>entry.id===library.activeCharacterId)||null;}
  function getEntry(id){return library?.characters?.find(entry=>entry.id===String(id))||null;}
  function flushLibrary(){const ok=character.flushCurrent({source:'character.workspace'});refreshLibrary();if(!ok)try{showToast?.('Character library could not be saved. Storage may be full.');}catch(_){}return ok;}
  let workspacePatchPending=false;
  function patchWorkspaceFromState(){
    const workspace=document.getElementById('deckV202CharacterWorkspace');
    const entry=getActiveEntry();
    if(!workspace||!entry)return;
    const character=entry.character||characterState||defaultCharacter();
    const progress=buildProgress(character);
    const progression=workspace.querySelector('[data-character-progression-overview]');
    const overview=window.DeckApp?.service?.('characterProgressionView')?.overview?.(character)||'';
    if(progression&&progression.innerHTML!==overview)progression.innerHTML=overview;
    const setText=(node,value)=>{if(!node)return;const next=String(value??'');if(node.textContent!==next)node.textContent=next;};
    const name=workspace.querySelector('.deck-v202-current-copy strong');
    const summaryNode=workspace.querySelector('.deck-v202-current-copy small');
    setText(name,characterName(character));
    setText(summaryNode,summary(character));
    const heading=workspace.querySelector('.deck-v202-progress-head h3');
    const note=workspace.querySelector('.deck-v202-progress-head p');
    const percent=workspace.querySelector('.deck-v202-progress-percent');
    const track=workspace.querySelector('.deck-v202-progress-track');
    const fill=workspace.querySelector('.deck-v202-progress-fill');
    setText(heading,`Character Complete ${progress.percent}%`);
    setText(note,progress.percent===100?'Core build choices are complete. Advanced details remain fully editable.':`${progress.total-progress.completed} required choice${progress.total-progress.completed===1?'':'s'} remaining. Tap any item to jump directly to it.`);
    setText(percent,`${progress.percent}%`);
    if(track&&track.getAttribute('aria-valuenow')!==String(progress.percent))track.setAttribute('aria-valuenow',String(progress.percent));
    if(fill&&fill.style.getPropertyValue('--deck-v202-progress')!==`${progress.percent}%`)fill.style.setProperty('--deck-v202-progress',`${progress.percent}%`);
    progress.items.forEach(item=>{
      const button=workspace.querySelector(`[data-v202-build-jump="${CSS.escape(item.key)}"]`);
      if(!button)return;
      const kind=!item.required?'optional':item.complete?'complete':'issue';
      const desiredClass=`is-${kind}`;
      if(!button.classList.contains(desiredClass)){
        button.classList.remove('is-optional','is-complete','is-issue');
        button.classList.add(desiredClass);
      }
      const icon=button.querySelector('.deck-v202-check-icon');
      const title=button.querySelector('.deck-v202-check-copy strong');
      const detail=button.querySelector('.deck-v202-check-copy small');
      setText(icon,!item.required?'i':item.complete?'✓':'!');
      setText(title,item.label);
      setText(detail,item.complete?(item.done||'Complete'):(item.issue||'Required'));
    });
  }
  function scheduleWorkspacePatch(){
    if(workspacePatchPending)return;
    workspacePatchPending=true;
    requestAnimationFrame(()=>{workspacePatchPending=false;patchWorkspaceFromState();});
  }
  function syncActiveCharacter(nextState){
    if(!library)return;character.commands.replaceActive(nextState||characterState||{},{source:'character.legacy-save',recordHistory:false,retainOnFailure:true});refreshLibrary();
    scheduleWorkspacePatch();
  }
  function initializeLibrary(){
    character.configure({normalize:safeCharacter,createDefault:defaultCharacter,getActiveRef:()=>characterState,setActiveRef:value=>{characterState=value;window.characterState=value;},collect:()=>collectCharacterForm?.(),prepareLevelChange:record=>normalizeCharacterSpellSlotUsesV573(record),render:()=>{try{renderCharacterCreator?.();}catch(_){}}});character.initialize();refreshLibrary();
  }
  function persistCurrentImmediately(){
    const saved=character.flushCurrent({collect:true,source:'character.workspace-immediate'});refreshLibrary();return saved;
  }
  function activeCount(){return library?.characters?.filter(entry=>!entry.archivedAt).length||0;}
  function readSectionState(){return Object.assign({character:'identity'},persistence.readJson(SECTION_KEY,{})||{});}
  function writeSection(section){
    const state=readSectionState();
    state.character=section||'identity';
    persistence.writeJson(SECTION_KEY,state,{source:'character.section'});
  }
  function applySection(section){
    const next=section==='session'?'session':normalizeSection(section);
    writeSection(next);
    if(next!=='session'){character.setWorkspace({lastSheetSection:next});refreshLibrary();}
    syncPanels();
  }
  function normalizeSection(section){return section==='equipment'?'features':['identity','spellcasting','features','rules'].includes(section)?section:'identity';}
  function ensureSectionNavigation(){
    let nav=document.getElementById('deckCharacterSections');
    if(!nav){nav=document.createElement('nav');nav.id='deckCharacterSections';}
    nav.className='deck-character-page-pill';
    nav.setAttribute('aria-label','Character Sheet pages');
    const buttons=[...nav.querySelectorAll('[data-character-section]')];
    if(buttons.length!==CHARACTER_SECTIONS.length||buttons.some((button,index)=>button.dataset.characterSection!==CHARACTER_SECTIONS[index])||nav.querySelector('.deck-character-nav-icon')){
      nav.innerHTML=CHARACTER_SECTIONS.map(section=>`<button type="button" data-character-section="${section}"><span>${section[0].toUpperCase()+section.slice(1)}</span></button>`).join('');
    }
    if(nav.parentElement!==document.body)document.body.append(nav);
    return nav;
  }
  function sectionNavigationVisible(mode){
    const page=document.body?.dataset?.v204Page;
    const characterPage=document.getElementById('characterPage');
    const onCharacterPage=page?page==='character':Boolean(characterPage?.classList.contains('is-active'));
    return onCharacterPage&&mode!=='session';
  }
  function panelSection(panel){
    if(panel.id==='deckV264GearNotesPanel')return 'features';
    const chapter=panel.dataset.characterChapterSection;
    if(['identity','spellcasting','features','equipment','rules'].includes(chapter))return normalizeSection(chapter);
    if(panel.classList.contains('character-panel--identity'))return 'identity';
    if(panel.matches('.character-panel--spellcasting-v77,.character-panel--prepared-v82,.character-spellcasting-bundle-v83'))return 'spellcasting';
    if(panel.matches('.character-rules-panel'))return 'rules';
    return '';
  }
  function syncPanels(){
    const mode=character.getLibrary()?.mode||'sheet';
    const section=normalizeSection(character.getLibrary()?.lastSheetSection||readSectionState().character);
    document.body.dataset.v202CharacterMode=mode;
    document.body.dataset.deckCharacterSection=section;
    const nav=ensureSectionNavigation(),visible=sectionNavigationVisible(mode);
    nav.hidden=!visible;nav.inert=!visible;nav.setAttribute('aria-hidden',String(!visible));nav.dataset.selectedIndex=String(CHARACTER_SECTIONS.indexOf(section));nav.querySelectorAll('[data-character-section]').forEach(button=>{const selected=button.dataset.characterSection===section;button.classList.toggle('is-active',selected);button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-current',selected?'page':'false');});
    const identity=section==='identity'&&mode!=='session';
    for(const element of [document.querySelector('[data-character-identity-summary]'),document.getElementById('deckV260CharacterMobileToolbar'),document.querySelector('#characterPage .character-sheet__actions'),document.querySelector('[data-character-progression-overview]')])if(element){element.hidden=!identity;element.inert=!identity;}
    if(!identity)document.querySelector('#deckV260CharacterMobileToolbar details[open]')?.removeAttribute('open');
    const sheet=document.getElementById('characterSheet');if(!sheet)return;
    sheet.removeAttribute('data-v109-character-section');
    sheet.removeAttribute('data-v154-character-section');
    sheet.hidden=false;sheet.inert=false;sheet.setAttribute('aria-hidden','false');sheet.style.removeProperty('display');
    for(const panel of sheet.children){
      if(!panel.matches('.character-panel,.character-rules-panel,.character-class-features-v91,.character-class-features-v96,.deck-v125-session-sheet,.character-spellcasting-bundle-v83,[data-character-chapter-section]'))continue;
      const session=panel.id==='deckV125SessionSheet';
      const kind=panelSection(panel),supported=Boolean(kind);
      const visible=mode==='session'?session&&window.DeckSession?.getView?.()!=='initiative':!session&&kind===section&&(section!=='features'||panel.id==='deckV264GearNotesPanel');
      panel.classList.toggle('deck-v265-retired-character-panel',!session&&!supported);
      panel.classList.remove('deck-v292-retired-surface');
      panel.hidden=!visible;panel.inert=!visible;panel.setAttribute('aria-hidden',String(!visible));
      if(visible)panel.style.removeProperty('display');else panel.style.display='none';
      if(panel.id==='deckV264GearNotesPanel')panel.classList.toggle('is-visible',visible);
    }
  }
  function subclassRequirement(character){
    const klass=String(character?.className||'');
    if(!klass)return {required:false,level:3};
    const level=characterLevel(character);
    const threshold=character?.rulesVersion==='2014'?(SUBCLASS_LEVEL_2014[klass]||3):3;
    return {required:level>=threshold,level:threshold};
  }
  function requiresSpellcastingAbility(character){
    const klass=String(character?.className||'');
    const subclass=String(character?.subclass||'').toLowerCase();
    if(SPELLCASTING_CLASSES.has(klass))return true;
    if(/eldritch knight|arcane trickster/.test(subclass))return true;
    return Boolean(String(character?.cantrips||character?.preparedSpells||character?.spellbook||'').trim());
  }
  function skillCount(character){return Object.values(character?.skills||{}).filter(value=>value?.proficient||value?.expertise).length;}
  function abilityScoresComplete(character){return ['str','dex','con','int','wis','cha'].every(key=>Number.isFinite(Number(character?.abilities?.[key]))&&Number(character.abilities[key])>=1);}
  function buildItems(character){
    const subclass=subclassRequirement(character);
    const spellcasting=requiresSpellcastingAbility(character);
    const skills=skillCount(character);
    return [
      {key:'name',label:'Character Name',complete:Boolean(String(character?.name||'').trim()),required:true,section:'identity',selector:'[data-character-field="name"]',done:'Named',issue:'Add a character name'},
      {key:'species',label:'Species',complete:Boolean(String(character?.species||'').trim()),required:true,section:'identity',selector:'[data-character-field="species"]',done:String(character?.species||''),issue:'Choose a species'},
      {key:'background',label:'Background',complete:Boolean(String(character?.background||'').trim()),required:true,section:'identity',selector:'[data-character-field="background"]',done:String(character?.background||''),issue:'Choose a background'},
      {key:'className',label:'Class',complete:Boolean(String(character?.className||'').trim()),required:true,section:'identity',selector:'[data-character-field="className"]',done:String(character?.className||''),issue:'Choose a class'},
      {key:'subclass',label:'Subclass',complete:!subclass.required||Boolean(String(character?.subclass||'').trim()),required:subclass.required,section:'identity',selector:'[data-character-field="subclass"]',done:subclass.required?String(character?.subclass||''):`Available at level ${subclass.level}`,issue:'Subclass required'},
      {key:'abilities',label:'Ability Scores',complete:abilityScoresComplete(character),required:true,section:'statsSkills',selector:'[data-ability-score]',done:'All six scores set',issue:'Complete ability scores'},
      {key:'skills',label:'Skill Proficiencies',complete:skills>=2,required:true,section:'statsSkills',selector:'[data-skill-prof]:not(:checked),[data-skill-proficiency]:not(:checked)',done:`${skills} selected`,issue:`Choose ${Math.max(0,2-skills)} more`},
      {key:'spellcastingAbility',label:'Spellcasting Ability',complete:!spellcasting||Boolean(String(character?.spellcastingAbility||'').trim()),required:spellcasting,section:'spellcasting',selector:'[data-character-field="spellcastingAbility"]',done:spellcasting?String(character?.spellcastingAbility||'').toUpperCase():'Not required',issue:'Choose a spellcasting ability'}
    ];
  }
  function buildProgress(character){
    const items=buildItems(character);
    const required=items.filter(item=>item.required);
    const completed=required.filter(item=>item.complete).length;
    return {items,completed,total:required.length,percent:required.length?Math.round(completed/required.length*100):100};
  }
  function relativeTime(value){
    const date=new Date(value||0); if(Number.isNaN(date.getTime()))return'Unknown';
    const seconds=Math.round((date.getTime()-Date.now())/1000); const abs=Math.abs(seconds);
    const units=abs<60?['second',seconds]:abs<3600?['minute',Math.round(seconds/60)]:abs<86400?['hour',Math.round(seconds/3600)]:abs<2592000?['day',Math.round(seconds/86400)]:abs<31536000?['month',Math.round(seconds/2592000)]:['year',Math.round(seconds/31536000)];
    try{return new Intl.RelativeTimeFormat(undefined,{numeric:'auto'}).format(units[1],units[0]);}catch(_){return date.toLocaleDateString();}
  }
  function summary(character){return `${characterClass(character)} · Level ${characterLevel(character)}`;}
  function ensureWorkspace(){
    const shell=document.querySelector('#characterPage .character-shell');
    const header=shell?.querySelector('.character-sheet__header');
    if(!shell||!header)return null;
    let workspace=document.getElementById('deckV202CharacterWorkspace');
    if(!workspace){workspace=document.createElement('div');workspace.id='deckV202CharacterWorkspace';header.insertAdjacentElement('afterend',workspace);}
    return workspace;
  }
  function renderChecklistItem(item){
    const kind=!item.required?'optional':item.complete?'complete':'issue';
    const icon=!item.required?'i':item.complete?'✓':'!';
    const detail=item.complete?(item.done||'Complete'):(item.issue||'Required');
    return `<button type="button" class="deck-v202-check-item is-${kind}" data-v202-build-jump="${escapeHTML(item.key)}"><span class="deck-v202-check-icon" aria-hidden="true">${icon}</span><span class="deck-v202-check-copy"><strong>${escapeHTML(item.label)}</strong><small>${escapeHTML(detail)}</small></span><span class="deck-v202-check-jump">Open</span></button>`;
  }
  function renderWorkspace(){
    const workspace=ensureWorkspace(); if(!workspace||!library)return;
    const entry=getActiveEntry(); const character=entry?.character||characterState||defaultCharacter(); const progress=buildProgress(character); const mode=MODES.has(library.mode)?library.mode:'build';
    const availableCharacters=library.characters.filter(item=>!item.archivedAt).length;
    document.body.dataset.v202CharacterMode=mode;
    const title=document.querySelector('#characterPage .character-sheet__header h2');
    if(title)title.textContent=mode==='build'?'Character Builder':mode==='session'?'Session Mode':'Character Sheet';
    const toolbar=document.getElementById('deckV260CharacterMobileToolbar');
    workspace.innerHTML=`
      <section class="deck-v202-workspace-card" data-character-identity-summary aria-label="Character workspace">
        <div class="deck-v202-workspace-top">
          <div class="deck-v202-current-character">
            <button type="button" class="deck-v202-portrait-button" data-v202-action="portrait" aria-label="Change ${escapeHTML(characterName(character))} portrait">${portraitHtml(character,true)}</button>
            <div class="deck-v202-current-copy"><span>Current Character</span><strong>${escapeHTML(characterName(character))}</strong><small>${escapeHTML(summary(character))}</small></div>
          </div>
          <div data-character-toolbar-mount></div>
          <div class="deck-v202-workspace-actions">
            <button type="button" class="button button--primary deck-v202-library-button deck-v252-character-switch" data-v202-action="library" aria-haspopup="dialog" aria-controls="deckV202CharacterLibraryDialog"><span>Switch Character</span><b aria-label="${availableCharacters} available characters">${availableCharacters}</b></button>
            <button type="button" class="button button--ghost deck-v202-new-button" data-v202-action="new">New Character</button>
          </div>
        </div>
        <div class="deck-v202-mode-switch" role="group" aria-label="Character mode">
          <button type="button" class="deck-v202-mode-button ${mode==='build'?'is-active':''}" data-v202-mode="build" aria-pressed="${mode==='build'}">Build Mode</button>
          <button type="button" class="deck-v202-mode-button ${mode==='sheet'?'is-active':''}" data-v202-mode="sheet" aria-pressed="${mode==='sheet'}">Character Sheet</button>
        </div>
        <div data-character-progression-overview>${window.DeckApp?.service?.('characterProgressionView')?.overview?.(character)||''}</div>
      </section>
      <section class="deck-v202-workspace-card deck-v202-build-progress" id="deckV202BuildProgress" aria-label="Character build progress">
        <div class="deck-v202-progress-head"><div><h3>Character Complete ${progress.percent}%</h3><p>${progress.percent===100?'Core build choices are complete. Advanced details remain fully editable.':`${progress.total-progress.completed} required choice${progress.total-progress.completed===1?'':'s'} remaining. Tap any item to jump directly to it.`}</p></div><strong class="deck-v202-progress-percent">${progress.percent}%</strong></div>
        <div class="deck-v202-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress.percent}"><div class="deck-v202-progress-fill" style="--deck-v202-progress:${progress.percent}%"></div></div>
        <div class="deck-v202-checklist">${progress.items.map(renderChecklistItem).join('')}</div>
      </section>`;
    if(toolbar)workspace.querySelector('[data-character-toolbar-mount]')?.append(toolbar);
    else window.DeckMobileUsabilityV260?.sync?.();
    ensureSectionNavigation();
    syncPanels();
  }
  function scheduleUiRefresh(){
    if(uiRefreshPending)return; uiRefreshPending=true;
    requestAnimationFrame(()=>{uiRefreshPending=false;renderWorkspace();if(document.getElementById('deckV202CharacterLibraryDialog')?.open)renderLibraryDialog();});
  }
  function ensureLevelDialog(){
    let dialog=document.getElementById('deckCharacterLevelPreview');if(dialog)return dialog;
    dialog=document.createElement('dialog');dialog.id='deckCharacterLevelPreview';dialog.className='deck-level-preview';dialog.setAttribute('aria-labelledby','deckCharacterLevelPreviewTitle');
    dialog.innerHTML='<div class="deck-level-preview-shell"><header class="deck-v202-library-head"><div><h2 id="deckCharacterLevelPreviewTitle">Preview level change</h2><p>No level change is saved until you apply it.</p></div><button type="button" class="dialog-x-button" data-level-cancel aria-label="Cancel level change">×</button></header><div class="deck-v202-library-body" data-level-body></div><footer class="deck-level-preview-actions"><p data-level-status role="status" aria-live="polite"></p><button type="button" class="button button--ghost" data-level-cancel>Cancel</button><button type="button" class="button button--primary" data-level-apply>Apply level change</button></footer></div>';
    dialog.addEventListener('close',()=>{levelPreview=null;});
    dialog.addEventListener('click',event=>{
      if(event.target.closest?.('[data-level-cancel]')){dialog.close();return;}
      if(!event.target.closest?.('[data-level-apply]')||!levelPreview)return;
      const request=levelPreview.preview,button=dialog.querySelector('[data-level-apply]');button.disabled=true;
      const ok=character.commands.levelChange(request);
      if(!ok){
        const stale=character.getActiveId()!==request.characterId||JSON.stringify(character.getActive())!==request.expected;
        dialog.querySelector('[data-level-status]').textContent=stale?'Character changed after this preview. Cancel and choose the level again to review the latest effects.':'Level change was not confirmed. The open character keeps the previous level. Retry or cancel.';
        button.disabled=stale;return;
      }
      const opener=levelPreview?.selector;dialog.close();refreshLibrary();
      try{renderCharacterCreator?.();}catch(_){}
      window.DeckIdentityDropdownV210?.invalidate?.();scheduleWorkspacePatch();
      const restored=opener&&document.querySelector(opener)?.closest?.('[data-character-select]')?.querySelector('[data-character-select-toggle]');
      window.DeckOverlays?.restoreFocus?.(restored);
    });
    document.body.append(dialog);return dialog;
  }
  function previewLevelChange(request,hidden){
    let preview;try{preview=character.previewLevelChange(request);}catch(_){showToast?.('Level preview could not be prepared. The level is unchanged.');return false;}
    if(!preview)return false;
    const presentation=window.DeckApp?.service?.('characterProgressionView');if(!presentation?.levelChange)return false;
    const dialog=ensureLevelDialog(),opener=hidden?.closest?.('[data-character-select]')?.querySelector('[data-character-select-toggle]')||document.activeElement;
    const selector=preview.index===null?'[data-character-field="level"]':`[data-multiclass-field="level"][data-multiclass-index="${preview.index}"]`;
    levelPreview={preview,selector};dialog.querySelector('[data-level-body]').innerHTML=presentation.levelChange(preview);
    dialog.querySelector('[data-level-status]').textContent='';dialog.querySelector('[data-level-apply]').disabled=false;
    if(!window.DeckOverlays?.open?.(dialog,{kind:'level-preview',opener,initialFocus:dialog.querySelector('[data-level-cancel]')}))if(!dialog.open)dialog.showModal();
    return true;
  }
  function ensureDialog(){
    let dialog=document.getElementById('deckV202CharacterLibraryDialog');
    if(dialog)return dialog;
    dialog=document.createElement('dialog'); dialog.id='deckV202CharacterLibraryDialog';
    dialog.setAttribute("aria-labelledby","deckV202CharacterLibraryTitle");
    dialog.innerHTML='<div class="deck-v202-library-shell"><header class="deck-v202-library-head"><div><h2 id="deckV202CharacterLibraryTitle">Character Library</h2><p>Switch characters without overwriting the current sheet.</p></div><button type="button" class="dialog-x-button" data-v202-library-action="close" aria-label="Close">×</button><div class="deck-v202-library-head-actions"><button type="button" class="button button--ghost" data-v202-library-action="new">New Character</button></div></header><div class="deck-v202-library-body" id="deckV202CharacterLibraryBody"></div></div>';
    document.body.append(dialog);
    return dialog;
  }
  function libraryCard(entry){
    const character=entry.character||{}; const current=entry.id===library.activeCharacterId; const archived=Boolean(entry.archivedAt);
    const absolute=new Date(entry.lastPlayedAt||entry.updatedAt||entry.createdAt).toLocaleString();
    return `<article class="deck-v202-library-card ${current?'is-current':''} ${archived?'is-archived':''}" data-v202-character-id="${escapeHTML(entry.id)}">
      <button type="button" class="deck-v202-library-portrait" data-v202-library-action="portrait" title="Change portrait" aria-label="Change portrait">${portraitHtml(character,false)}</button>
      <div class="deck-v202-library-card-main"><div class="deck-v202-library-card-title"><strong>${escapeHTML(characterName(character))}</strong>${current?'<span class="deck-v202-current-pill">Current</span>':''}</div><div class="deck-v202-library-summary">${escapeHTML(summary(character))}</div><div class="deck-v202-library-last" title="${escapeHTML(absolute)}">Last played ${escapeHTML(relativeTime(entry.lastPlayedAt||entry.updatedAt||entry.createdAt))}</div></div>
      <div class="deck-v202-library-card-actions">
        ${archived?'<button type="button" data-v202-library-action="restore">Restore</button>':`<button type="button" data-v202-library-action="open" ${current?'disabled':''}>${current?'Open now':'Open'}</button><button type="button" data-v202-library-action="session">Resume Session</button>`}
        <button type="button" data-v202-library-action="duplicate">Duplicate</button><button type="button" data-v202-library-action="export">Export</button>
        ${String(character?.portraitDataUrl||'')?'<button type="button" data-v202-library-action="remove-portrait">Remove Portrait</button>':''}
        ${archived?'':`<button type="button" class="is-danger" data-v202-library-action="archive">Archive</button>`}
        <button type="button" class="is-danger" data-v202-library-action="delete">Delete</button>
      </div>
    </article>`;
  }
  function renderLibraryDialog(){
    const body=document.getElementById('deckV202CharacterLibraryBody'); if(!body||!library)return;
    const active=library.characters.filter(entry=>!entry.archivedAt).sort((a,b)=>String(b.lastPlayedAt).localeCompare(String(a.lastPlayedAt)));
    const archived=library.characters.filter(entry=>entry.archivedAt).sort((a,b)=>String(b.archivedAt).localeCompare(String(a.archivedAt)));
    body.innerHTML=`<section class="deck-v202-library-section"><div class="deck-v202-library-section-title"><h3>Characters</h3><span>${active.length}</span></div>${active.length?`<div class="deck-v202-library-grid">${active.map(libraryCard).join('')}</div>`:'<div class="deck-v202-library-empty">No active characters.</div>'}</section>${archived.length?`<section class="deck-v202-library-section"><div class="deck-v202-library-section-title"><h3>Archived</h3><span>${archived.length}</span></div><div class="deck-v202-library-grid">${archived.map(libraryCard).join('')}</div></section>`:''}`;
  }
  function openLibrary(){const dialog=ensureDialog();renderLibraryDialog();if(!window.DeckOverlays?.open?.(dialog,{kind:'character-library',opener:document.activeElement,initialFocus:dialog.querySelector('[data-v202-library-action="close"]')}))if(!dialog.open)dialog.showModal();}
  function setMode(mode,options={}){
    if(!MODES.has(mode)||!library)return;
    const restoreFocus=document.activeElement?.matches?.('[data-v202-mode]');
    try { window.DeckNavigationV233?.beforeModeChange?.(library.mode, mode); } catch (_) {}
    const currentSection=library.mode==='session'?'session':normalizeSection(library.lastSheetSection);
    if(currentSection!=='session')library.lastSheetSection=currentSection;
    character.setWorkspace({mode,lastSheetSection:library.lastSheetSection});refreshLibrary();
    if(mode==='session')applySection('session');
    else if(currentSection==='session'||options.forceSection)applySection(options.section||library.lastSheetSection||'identity');
    renderWorkspace();
    if(document.body.dataset.v204Page==='character')window.DeckNavigation?.restoreContext?.();
    window.DeckNavigation?.feedback?.('character');
    if(restoreFocus)try{document.querySelector(`[data-v202-mode="${CSS.escape(mode)}"]`)?.focus?.({preventScroll:true});}catch(_){}
    try { window.DeckNavigationV233?.afterLocationChange?.(); window.DeckSessionDockV233?.sync?.(); } catch (_) {}
  }
  function onSectionSelected(section,{animate=false}={}){
    if(!library)return;
    section=section==='session'?section:normalizeSection(section);
    const previous=library.mode==='session'?'session':normalizeSection(library.lastSheetSection);
    if(animate&&previous===section)window.DeckNavigation?.clearPredictiveState?.();
    const commit=()=>{
      if(previous!==section&&previous!=='session'&&section!=='session')window.DeckNavigation?.beforeSubviewChange?.('character-section',previous,section);
      window.deckV210FlushCharacterDerivedSheet?.();
      const restoreFocus=document.activeElement?.matches?.('[data-character-section]');
      writeSection(section);
      const nextMode=section==='session'?'session':(library.mode==='session'?'sheet':library.mode);
      try{window.DeckNavigationV233?.beforeModeChange?.(library.mode,nextMode);}catch(_){}
      if(section==='session')library.mode='session';
      else{library.lastSheetSection=section;if(library.mode==='session')library.mode='sheet';}
      character.setWorkspace({mode:library.mode,lastSheetSection:library.lastSheetSection});refreshLibrary();renderWorkspace();
      if(previous!==section)window.DeckNavigation?.restoreContext?.();
      window.DeckNavigation?.feedback?.('character');
      if(restoreFocus&&section!=='session')try{document.querySelector(`[data-character-section="${CSS.escape(section)}"]`)?.focus?.({preventScroll:true});}catch(_){}
      try{window.DeckNavigationV233?.afterLocationChange?.();window.DeckSessionDockV233?.sync?.();}catch(_){}
    };
    return animate&&previous!==section&&window.DeckNavigation?.transition?window.DeckNavigation.transition(commit,{kind:'page',target:'character',direction:CHARACTER_SECTIONS.indexOf(section)>=CHARACTER_SECTIONS.indexOf(previous)?1:-1}):commit();
  }
  function activateEntry(entry,mode='sheet'){
    if(!entry||entry.archivedAt)return;
    if(!character.select(entry.id,{mode:MODES.has(mode)?mode:'sheet'}))return;refreshLibrary();
    const targetSection=library.mode==='session'?'session':library.mode==='build'?(buildProgress(characterState).items.find(item=>item.required&&!item.complete)?.section||'identity'):(library.lastSheetSection||'identity');
    applySection(targetSection);
    renderWorkspace();
  }
  function createNewCharacter(){
    const fresh=defaultCharacter();
    fresh.player=String(characterState?.player||'');
    fresh.rulesVersion=characterState?.rulesVersion==='2014'?'2014':'2024';
    const id=character.create({character:fresh,activate:true,mode:'build'});refreshLibrary();if(id){try{renderCharacterCreator();}catch(_){}applySection('identity');renderWorkspace();showToast?.('New character created.');}
  }
  function duplicateCharacter(id){
    const nextId=character.duplicate(id);refreshLibrary();if(nextId){try{renderCharacterCreator();}catch(_){}applySection('identity');renderWorkspace();renderLibraryDialog();showToast?.('Character duplicated.');}
  }
  function exportEntry(id){
    const entry=getEntry(id);if(!entry)return;
    const payload={app:'D&D Homebrew Compendium',type:'character',version:3,exportedAt:now(),character:clone(entry.character),libraryMeta:{createdAt:entry.createdAt,updatedAt:entry.updatedAt,lastPlayedAt:entry.lastPlayedAt}};
    downloadJsonFile(`character-${slugify(characterName(entry.character))}.json`,payload);showToast?.('Character exported as JSON.');
  }
  function archiveCharacter(id){
    const entry=getEntry(id);if(!entry||entry.archivedAt)return;
    if(!confirm(`Archive ${characterName(entry.character)}?`))return;
    if(character.archive(id)){refreshLibrary();try{renderCharacterCreator();}catch(_){}applySection(library.lastSheetSection||'identity');renderWorkspace();renderLibraryDialog();showToast?.('Character archived.');}
  }
  function restoreCharacter(id){if(character.restore(id)){refreshLibrary();renderWorkspace();renderLibraryDialog();showToast?.('Character restored.');}}
  function deleteCharacter(id){
    const entry=getEntry(id);if(!entry)return;
    const label=characterName(entry.character);
    if(!confirm(`Permanently delete ${label}? This cannot be undone.`))return;
    if(character.delete(id)){refreshLibrary();try{renderCharacterCreator();}catch(error){console.error('[Deck v202] Character render after delete failed',error);}applySection(library.lastSheetSection||'identity');renderWorkspace();renderLibraryDialog();showToast?.(`${label} deleted.`);}
  }
  function removePortrait(id){
    if(character.updateRecord(id,record=>{record.portraitDataUrl='';},'character.portrait-remove')){refreshLibrary();renderWorkspace();renderLibraryDialog();}
  }
  function requestPortrait(id){portraitTargetId=id||library.activeCharacterId;document.getElementById('deckV202PortraitInput')?.click();}
  function processPortrait(file){
    if(!file||!file.type.startsWith('image/')){showToast?.('Choose an image file.');return;}
    if(file.size>8*1024*1024){showToast?.('Portrait image is too large. Choose an image under 8 MB.');return;}
    const reader=new FileReader();
    reader.onload=()=>{
      const image=new Image();
      image.onload=()=>{
        const size=320,canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;const context=canvas.getContext('2d');
        const scale=Math.max(size/image.width,size/image.height);const width=image.width*scale,height=image.height*scale;context.drawImage(image,(size-width)/2,(size-height)/2,width,height);
        let data='';try{data=canvas.toDataURL('image/webp',.80);}catch(_){data=canvas.toDataURL('image/jpeg',.82);}
        const id=portraitTargetId||library.activeCharacterId;if(character.updateRecord(id,record=>{record.portraitDataUrl=data;},'character.portrait')){refreshLibrary();renderWorkspace();renderLibraryDialog();showToast?.('Portrait updated.');}
      };
      image.onerror=()=>showToast?.('Could not read that portrait image.');
      image.src=String(reader.result||'');
    };
    reader.readAsDataURL(file);
  }
  function importCharacter(raw,options={}){
    const result=character.importCharacter(raw,{activate:true});refreshLibrary();if(result.ok){try{renderCharacterCreator();}catch(_){}applySection('identity');renderWorkspace();if(options.openLibrary)openLibrary();}return result.id||null;
  }
  function jumpToBuildItem(key){
    const item=buildItems(characterState||{}).find(candidate=>candidate.key===key);if(!item)return;
    character.setWorkspace({mode:'build',lastSheetSection:item.section});refreshLibrary();applySection(item.section);renderWorkspace();
    const id=character.getActiveId(),section=normalizeSection(item.section);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(character.getActiveId()!==id||document.body.dataset.v204Page!=='character'||character.getLibrary()?.mode!=='build'||normalizeSection(character.getLibrary()?.lastSheetSection)!==section)return;
      let target=document.querySelector(`#characterSheet ${item.selector}`);
      if(target?.type==='hidden')target=target.closest('[data-character-select]')?.querySelector('[data-character-select-toggle]')||target.closest('.character-field')||target;
      if(!target&&item.key==='skills')target=document.querySelector('#characterSheet .skill-row');
      const card=target?.closest?.('.character-field,.ability-card,.skill-row,.character-panel')||target;
      if(card){card.scrollIntoView({behavior:window.DeckUIV205?.prefersReducedMotion?.()?'auto':'smooth',block:'center'});card.classList.add('deck-v202-jump-highlight');card.addEventListener('animationend',()=>card.classList.remove('deck-v202-jump-highlight'),{once:true});}
      try{target?.focus?.({preventScroll:true});}catch(_){}
    }));
  }
  function reviewRules(kind,book=''){
    if(!persistCurrentImmediately())return false;
    const id=character.getActiveId();onSectionSelected('rules');
    requestAnimationFrame(()=>{
      if(character.getActiveId()!==id||document.body.dataset.v204Page!=='character'||character.getLibrary()?.mode==='session'||normalizeSection(character.getLibrary()?.lastSheetSection)!=='rules')return;
      const target=kind==='version'?document.querySelector('#characterSheet [data-character-select-key="rulesVersion"] [data-character-select-toggle]'):[...document.querySelectorAll('#characterSheet [data-character-source-filter]')].find(input=>input.dataset.characterSourceFilter===book)||document.querySelector('#characterSheet [data-character-source-filter]');
      target?.scrollIntoView?.({block:'center',behavior:'auto'});target?.focus?.({preventScroll:true});
    });return true;
  }
  function handleWorkspaceClick(event){
    const review=event.target.closest?.('[data-character-review-rules]');if(review){event.preventDefault();reviewRules(review.dataset.characterReviewRules,review.dataset.characterReviewBook||'');return;}
    const section=event.target.closest?.('[data-character-section]');if(section){event.preventDefault();onSectionSelected(section.dataset.characterSection,{animate:true});return;}
    const mode=event.target.closest?.('[data-v202-mode]');if(mode){event.preventDefault();setMode(mode.dataset.v202Mode);return;}
    const action=event.target.closest?.('[data-v202-action]');if(action){event.preventDefault();const kind=action.dataset.v202Action;if(kind==='library')openLibrary();if(kind==='new')createNewCharacter();if(kind==='portrait')requestPortrait(library.activeCharacterId);return;}
    const jump=event.target.closest?.('[data-v202-build-jump]');if(jump){event.preventDefault();jumpToBuildItem(jump.dataset.v202BuildJump);}
  }
  function handleLibraryClick(event){
    const action=event.target.closest?.('[data-v202-library-action]');if(!action)return;
    event.preventDefault();const kind=action.dataset.v202LibraryAction;if(kind==='close'){ensureDialog().close();return;}if(kind==='new'){createNewCharacter();renderLibraryDialog();return;}
    const id=action.closest('[data-v202-character-id]')?.dataset.v202CharacterId;if(!id)return;
    if(kind==='open')activateEntry(getEntry(id),'sheet');
    else if(kind==='session')activateEntry(getEntry(id),'session');
    else if(kind==='duplicate')duplicateCharacter(id);
    else if(kind==='export')exportEntry(id);
    else if(kind==='archive')archiveCharacter(id);
    else if(kind==='restore')restoreCharacter(id);
    else if(kind==='delete')deleteCharacter(id);
    else if(kind==='portrait')requestPortrait(id);
    else if(kind==='remove-portrait')removePortrait(id);
    renderLibraryDialog();
  }
  function installInput(){
    if(document.getElementById('deckV202PortraitInput'))return;
    const input=document.createElement('input');input.id='deckV202PortraitInput';input.type='file';input.accept='image/*';input.hidden=true;
    input.addEventListener('change',()=>{const file=input.files?.[0];input.value='';processPortrait(file);});document.body.append(input);
  }
  function bind(){
    character.subscribe(event=>{if(event.type==='changed'){refreshLibrary();scheduleWorkspacePatch();}});
    document.addEventListener('click',event=>{
      if(event.target.closest?.('[data-character-review-rules],[data-character-section],#deckV202CharacterWorkspace'))handleWorkspaceClick(event);
      if(event.target.closest?.('#deckV202CharacterLibraryDialog'))handleLibraryClick(event);
    },false);
    window.addEventListener('pagehide',persistCurrentImmediately,{passive:true});
  }
  function boot(){
    const tabs=window.DeckApp?.service?.('tabs');if(tabs&&tabs.getStatus().phase!=='active'){if(tabs.getStatus().phase==='pending')tabs.ready.then(allowed=>{if(allowed)boot();});return;}
    initializeLibrary();installInput();ensureDialog();renderWorkspace();bind();
    const mode=MODES.has(library.mode)?library.mode:'build';
    if(mode==='session')applySection('session');
    else if(readSectionState().character==='session')applySection(library.lastSheetSection||'identity');
    window.DeckCharacterWorkspaceV202=Object.freeze({syncActiveCharacter,flush:flushLibrary,save:persistCurrentImmediately,openLibrary,setMode,syncPanels,onSectionSelected,importCharacter,previewImport:character.previewImport,getLibrary:()=>character.getLibrary(),getBuildProgress:()=>clone(buildProgress(characterState||{})),previewLevelChange,selectCharacter:(id,mode='sheet')=>activateEntry(getEntry(id),mode),getVersion:()=>VERSION});
  }
  
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
