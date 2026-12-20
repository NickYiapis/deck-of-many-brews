
(function(){
  'use strict';

  let saveFrame=0,saveCharacterId='',renderFrame=0;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const state=()=>{try{return characterState||null}catch(_){return null}};
  const page=()=>{try{return typeof activePage!=='undefined'?activePage:(document.body.classList.contains('is-home-page')?'home':document.body.dataset.v204Page||'home')}catch(_){return document.body.dataset.v204Page||'home'}};
  const charMode=()=>document.body.dataset.v202CharacterMode||'sheet';
  const presentationText=(slot,fallback)=>esc(window.DeckAuthoring?.presentation?.()?.[slot]||fallback);
  const fantasyIcon=key=>typeof getDeckFantasyIconSvg==='function'?getDeckFantasyIconSvg(key):'';
  const fantasyAccent=key=>typeof getCharacterIconAccent==='function'?getCharacterIconAccent(key):'#d8d5e8';

  function getMode(){return window.DeckMobileShellV204?.getWorkspaceMode?.()||'character';}
  function setMode(value,{stay=true}={}){window.DeckMobileShellV204?.setWorkspaceMode?.(value,{home:!stay});syncHome();}
  function syncNav(){window.DeckMobileShellV204?.syncWorkspaceNav?.();}

  function frontGearButton(){
    return `<div class="deck-ai-home-group"><button type="button" class="deck-help-home" data-v275-character-destination="help" aria-label="Open Rules guide">Rules</button></div><div class="deck-v283-front-actions" aria-label="Home actions"><button type="button" class="deck-v283-front-action deck-v283-front-search deck-fantasy-icon" style="color:${fantasyAccent('page-smart-search')}" data-v265-action="search" aria-label="Open Smart Search" title="Search">${fantasyIcon('page-smart-search')}</button><button type="button" class="deck-v283-front-action deck-front-favorites" data-deck-home-favorites aria-label="Open Favorites" title="Favorites"><span aria-hidden="true">★</span></button><button type="button" class="deck-v283-front-action deck-v275-front-gear deck-fantasy-icon" style="color:${fantasyAccent('action-settings')}" data-v275-more aria-label="Open Settings" title="Settings">${fantasyIcon('action-settings')}</button></div>`;
  }
  function updateHomeCharacter(root){
    const sheet=state();
    const name=String(sheet?.name||'').trim()||'Unnamed character';
    const current=Number(sheet?.currentHp)||0;
    const max=Number(sheet?.maxHp)||0;
    const temporary=Number(sheet?.tempHp)||0;
    for(const [field,value] of Object.entries({name,hp:`${current}/${max} HP · ${temporary} Temp HP`})){
      const node=root.querySelector(`[data-home-character="${field}"]`);
      if(node.textContent!==value)node.textContent=value;
    }
  }
  function characterHome(force=false){
    let root=document.getElementById('deckV273CharacterHome');if(root&&!force){updateHomeCharacter(root);return root;}
    if(!root){root=document.createElement('section');root.id='deckV273CharacterHome';root.className='deck-v275-front-page deck-v275-character-front';root.setAttribute('aria-label','Character workspace home');}
    root.innerHTML=`
      <div class="deck-v315-home-launch-stack">
      <div class="deck-v275-front-card-grid deck-v275-character-card-grid">
        <button type="button" style="--deck-v275-accent:#9b8cff" data-v275-character-destination="character">
          <span class="deck-v275-front-card-icon deck-fantasy-icon">${fantasyIcon('page-character-sheet')}</span>
          <span class="deck-v275-front-card-copy"><strong>${presentationText('destination.character.label','Character Sheet')}</strong><span class="deck-home-character-detail" data-home-character="name"></span></span>
        </button>
        <button type="button" style="--deck-v275-accent:#62d98e" data-v275-character-destination="session">
          <span class="deck-v275-front-card-icon deck-fantasy-icon">${fantasyIcon('page-session')}</span>
          <span class="deck-v275-front-card-copy"><strong>${presentationText('destination.session.label','Session')}</strong><span class="deck-home-character-detail" data-home-character="hp"></span></span>
        </button>
        <button type="button" class="deck-dnd-home-destination" style="--deck-v275-accent:#a88cff" data-v275-character-destination="dnd-spells">
          <span class="deck-v275-front-card-icon deck-fantasy-icon">${fantasyIcon('page-dnd-spells')}</span><span class="deck-v275-front-card-copy"><strong>D&amp;D Spells</strong><small>Official spells, edition versions, classes, and filters</small></span>
        </button>
        <button type="button" class="deck-dnd-feats-home-destination" style="--deck-v275-accent:#c8a8ff" data-v275-character-destination="dnd-feats">
          <span class="deck-v275-front-card-icon deck-fantasy-icon">${fantasyIcon('page-dnd-feats')}</span><span class="deck-v275-front-card-copy"><strong>D&amp;D Feats</strong><small>Feat mechanics, editions, and filters</small></span>
        </button>
      </div></div>`;
    updateHomeCharacter(root);
    return root;
  }
  function compendiumHome(force=false){
    let root=document.getElementById('deckV264CompendiumHome');if(root&&!force)return root;
    if(!root){root=document.createElement('section');root.id='deckV264CompendiumHome';root.className='deck-v275-front-page deck-v275-compendium-front';root.setAttribute('aria-label','Compendium home');}
    root.innerHTML=`<div class="deck-v315-home-launch-stack"><div class="deck-v265-compendium-home-grid deck-v275-front-card-grid"><button style="--deck-v265-accent:#a88cff" data-v265-page="spells"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-spells')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.spells.label','Buffed Spells')}</strong><small>${presentationText('destination.spells.description','Levels, schools, classes, and favorites')}</small></span></button><button style="--deck-v265-accent:#ff9678" data-v265-page="conditions"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-conditions')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.conditions.label','Conditions')}</strong><small>${presentationText('destination.conditions.description','Rules, effects, and custom states')}</small></span></button><button style="--deck-v265-accent:#d9dce5" data-v265-page="weapons"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-weapons')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.weapons.label','Weapons')}</strong><small>${presentationText('destination.weapons.description','Damage, properties, masteries, and roles')}</small></span></button><button style="--deck-v265-accent:#79c8ff" data-v265-page="gear"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-gear')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.gear.label','Gear Upgrades')}</strong><small>${presentationText('destination.gear.description','Armor and weapon upgrades, tiers, and rules')}</small></span></button><button style="--deck-v265-accent:#43d7c1" data-v265-page="war"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-war-tactics')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.war.label','War Tactics')}</strong><small>${presentationText('destination.war.description','Paths, prerequisites, and selected tactics')}</small></span></button><button type="button" style="--deck-v265-accent:#b9a1ff" data-v265-page="feats"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-compendium-feats')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.feats.label','Buffed Feats')}</strong><small>${presentationText('destination.feats.description','General, racial, and fighting styles')}</small></span></button></div></div>`;
    return root;
  }
  function syncHome(force=false){
    const mode=getMode();
    let dashboard=document.getElementById('deckV260MobileHomeDashboard');
    if(!dashboard){
      dashboard=document.createElement('section');
      dashboard.id='deckV260MobileHomeDashboard';
      dashboard.setAttribute('aria-label','Mobile home dashboard');
      document.querySelector('.app-shell').prepend(dashboard);
    }
    document.getElementById('deckV264ModeSwitch')?.remove();
    const front=mode==='compendium'?compendiumHome(force):characterHome(force);
    front.dataset.deckHomeRenderState=page()==='home'?'active':'inactive';
    if(front.hasAttribute('data-home-swipe-preview')){
      front.removeAttribute('data-home-swipe-preview');
      front.inert=false;
      front.removeAttribute('aria-hidden');
    }
    const previous=dashboard.querySelector(':scope > .deck-v275-front-page');
    if(previous&&previous!==front)previous.replaceWith(front);
    else if(!previous)dashboard.append(front);
    if(!dashboard.querySelector('#deckHomeActions')){
      dashboard.insertAdjacentHTML('afterbegin',`<div id="deckHomeActions" class="deck-v283-front-action-row">${frontGearButton()}</div>`);
    }
    window.DeckHomebrew?.applyPresentation?.();
  }
  function stageHomeSwipe(workspace){
    const dashboard=document.getElementById('deckV260MobileHomeDashboard');
    const front=workspace==='compendium'?compendiumHome():characterHome();
    front.dataset.deckHomeRenderState='preview';
    front.setAttribute('data-home-swipe-preview','');
    front.setAttribute('aria-hidden','true');
    front.inert=true;
    dashboard.append(front);
    window.DeckHomebrew?.applyPresentation?.();
    return front;
  }

  const CURRENCY_DENOMINATIONS=window.DeckCharacter.currencyDenominations;
  function blankFeature(id=`field-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,6)}`){
    return {id,name:'',text:'',type:'feature'};
  }
  function customFields(){
    const fields=state()?.customGearNotesV264;
    return Array.isArray(fields)?fields:[];
  }
  function editCustomField(target,attribute,key,denomination){
    const st=state();if(!st)return;
    const fields=customFields(),id=target.getAttribute(attribute);
    const field=fields.find(row=>row.id===id);
    if(!field)return;
    const previous=denomination?field.currencyAmounts?.[denomination]:field[key];
    if((previous??'')===target.value)return;
    if(denomination){
      field.currencyAmounts={...field.currencyAmounts,[denomination]:target.value};
    }else{
      field[key]=target.value;
      if(key==='type'&&target.value==='currency')field.currencyAmounts??={};
    }
    if(key==='type')renderCustomPanel();
    else{
      const panel=document.getElementById('deckV264GearNotesPanel');
      if(panel)panel.__featuresSignature=JSON.stringify(customFields());
    }
    commit();
  }
  function commit(){
    window.DeckCharacter?.markUnsaved?.('character.queued-edit');const id=window.DeckCharacter?.getActiveId?.();
    if(saveFrame){if(saveCharacterId===id)return;cancelAnimationFrame(saveFrame)}
    saveCharacterId=id;
    saveFrame=requestAnimationFrame(()=>{if(saveCharacterId!==id)return;saveFrame=0;saveCharacterId='';if(id!==window.DeckCharacter?.getActiveId?.())return;try{saveCharacterState?.()}catch(_){}});
  }
  let classReference;
  function renderCustomPanel(){
    const sheet=document.getElementById('characterSheet'),st=state();if(!sheet||!st)return null;
    let panel=document.getElementById('deckV264GearNotesPanel');
    if(!panel){panel=document.createElement('section');panel.id='deckV264GearNotesPanel';panel.className='character-panel';panel.dataset.characterChapterSection='features';sheet.append(panel)}
    const fields=customFields(),progression=globalThis.DeckApp?.service?.("characterProgressionView"),signature=JSON.stringify(fields),progressionSignature=progression?JSON.stringify([window.DeckCharacter?.getActiveId?.(),st.className,st.subclass,st.level,st.rulesVersion,st.multiclasses,st.progressionChoices,st.abilities,st.skills,st.selectedSpellsByLevel,st.manualSpellClassByKey]):'';if(panel.__featuresSignature===signature&&panel.__progressionSignature===progressionSignature)return panel;
    panel.__featuresSignature=signature;panel.__progressionSignature=progressionSignature;
    const customMarkup=`<div class="deck-v265-custom-head"><h3>Custom Features</h3><button type="button" class="deck-v265-add-field" data-v265-add-field>+ Add entry</button></div><div class="deck-v265-custom-list">${fields.map((field,index)=>{
      const type=['currency','item','feature'].includes(field.type)?field.type:'feature';
      return `<article class="deck-v265-custom-field" data-v265-custom-id="${esc(field.id)}"><div class="deck-v265-custom-field-head"><input type="text" value="${esc(field.name||'')}" placeholder="Title" data-v265-custom-name="${esc(field.id)}" aria-label="Entry title ${index+1}"><button type="button" class="deck-v265-custom-delete" data-v265-delete-field="${esc(field.id)}" aria-label="Delete ${esc(field.name||'entry')}">×</button></div><label class="deck-v265-custom-option"><span>Type</span><select data-v265-custom-type="${esc(field.id)}"><option value="feature" ${type==='feature'?'selected':''}>Feature</option><option value="item" ${type==='item'?'selected':''}>Item</option><option value="currency" ${type==='currency'?'selected':''}>Currency</option></select></label><textarea rows="3" placeholder="Add a description…" data-v265-custom-text="${esc(field.id)}" aria-label="${esc(field.name||`Entry ${index+1}`)} text">${esc(field.text||'')}</textarea>${type==='currency'?`<div class="deck-v265-custom-details deck-v265-custom-currencies">${CURRENCY_DENOMINATIONS.map(key=>`<label class="deck-v265-custom-option"><span>${key.toUpperCase()}</span><input type="text" inputmode="decimal" value="${esc(field.currencyAmounts?.[key])}" data-v265-custom-currency-amount="${esc(field.id)}" data-v265-currency-denomination="${key}" aria-label="${esc(field.name||`Entry ${index+1}`)} ${key.toUpperCase()}"></label>`).join('')}</div>`:''}${type==='item'?`<div class="deck-v265-custom-details"><label class="deck-v265-custom-option"><span>Rarity</span><select data-v265-custom-rarity="${esc(field.id)}">${['Common','Uncommon','Rare','Very Rare','Legendary','Artifact'].map(rarity=>`<option value="${rarity}" ${field.rarity===rarity?'selected':''}>${rarity}</option>`).join('')}</select></label><label class="deck-v265-custom-option"><span>Item type</span><input type="text" value="${esc(field.itemType||'')}" placeholder="e.g. Wondrous item" data-v265-custom-item-type="${esc(field.id)}"></label></div>`:''}</article>`;
    }).join('')}</div>`;
    panel.innerHTML=progression?progression.features(st,customMarkup):customMarkup;
    if(classReference)panel.prepend(classReference);
    progression?.bind?.(panel);
    return panel;
  }
  function showClassReference(selection){
    const panel=renderCustomPanel(),markup=window.DeckReferences.catalogueMarkup(selection);
    if(!panel||!markup)return null;
    if(!classReference)classReference=document.createElement('div');
    classReference.innerHTML=markup;
    panel.prepend(classReference);
    return classReference.firstElementChild;
  }
  function syncCharacterNavigation(){
    if(!document.getElementById('characterSheet'))return;
    renderCustomPanel();
    window.DeckCharacterWorkspaceV202?.syncPanels?.();
    document.getElementById('deckV165CharacterSectionBar')?.remove();
  }
  function scheduleCharacterSync(){scheduleFull();}

  function abilityMod(key){const st=state();try{return getAbilityModifier(st?.abilities?.[key])}catch(_){return Math.floor(((Number(st?.abilities?.[key])||10)-10)/2)}}
  function pb(){try{return getCharacterProficiencyBonus()}catch(_){return 2}}
  function penalty(){try{return typeof getCharacterD20PenaltyV573==='function'?getCharacterD20PenaltyV573():0}catch(_){return 0}}
  function signed(n){n=Number(n)||0;return n>=0?`+${n}`:String(n)}
  let rollNoticeTimer=0;
  function ensureRollNotice(){
    let notice=document.getElementById('deckV272RollNotice');
    if(notice)return notice;
    notice=document.createElement('div');
    notice.id='deckV272RollNotice';
    notice.className='deck-roll-card deck-v272-roll-notice';
    notice.setAttribute('role','status');
    notice.setAttribute('aria-live','polite');
    notice.setAttribute('aria-atomic','true');
    notice.setAttribute('aria-hidden','true');
    document.body.append(notice);
    return notice;
  }
  function hideRollNotice(){
    const notice=document.getElementById('deckV272RollNotice');
    if(!notice)return;
    notice.classList.remove('is-visible');
    notice.setAttribute('aria-hidden','true');
    if(rollNoticeTimer){clearTimeout(rollNoticeTimer);rollNoticeTimer=0;}
  }
  function showRollNotice(label,die,mod,total,ability){
    const notice=ensureRollNotice();
    if(rollNoticeTimer)clearTimeout(rollNoticeTimer);
    notice.setAttribute('aria-hidden','false');
    notice.classList.add('is-visible');
    notice.style.setProperty('--deck-roll-ability',getCharacterIconAccent('ability-'+ability));
    window.DeckComponents.rollResults.update(notice,{label,die,modifier:mod,total});
    rollNoticeTimer=window.setTimeout(hideRollNotice,3000);
  }
  function openModifierBreakdown(button){
    const type=button.dataset.deckBreakdown;
    const skill=type==='skill'&&CHARACTER_SKILLS.find(item=>item.name===button.closest('[data-skill-name]')?.dataset.skillName);
    const title=skill?skill.name:type==='spell-save'?'Spell Save DC':'Spell Attack Bonus';
    const ability=button.dataset.castingAbility;
    const rows=skill?getSkillModifierBreakdown(skill):getSpellModifierBreakdown(type==='spell-save'?'save':'attack',ability,!ability);
    const unsigned=type==='spell-save';
    const total=rows?.reduce((sum,[,value])=>sum+value,0);
    const shown=rows?(unsigned?String(total):signed(total)):'—';
    const content=rows?`<dl class="deck-modifier-breakdown">${rows.map(([label,value])=>
      `<div><dt>${esc(label)}</dt><dd>${unsigned&&(label==='Base DC'||label==='Manual override')?value:signed(value)}</dd></div>`).join('')}
      <div class="deck-modifier-total"><dt>Total</dt><dd>${shown}</dd></div></dl>`:
      '<p>Choose a spellcasting ability to calculate this value.</p>';
    window.DeckReferences.showReader({title,content,opener:button});
  }
  function directRoll(mod,label,output,ability){const die=Math.floor(Math.random()*20)+1,total=die+(Number(mod)||0);if(output)output.textContent='';showRollNotice(label,die,Number(mod)||0,total,ability);return total}
  function deathBoxes(type,count){const label=type==='success'?'Success':'Failure';return[1,2,3].map(i=>`<label title="${label} ${i}"><input type="checkbox" data-v265-death="${type}" data-v265-death-index="${i}" aria-label="Death save ${label.toLowerCase()} ${i}" ${Number(count)>=i?'checked':''}><span class="deck-session-check-mark" aria-hidden="true"></span></label>`).join('')}
  function syncDeathSaves(panel,st){
    for(const input of panel.querySelectorAll('[data-v265-death]')){
      const count=input.dataset.v265Death==='success'?st.deathSaveSuccesses:st.deathSaveFailures;
      input.checked=Number(count)>=Number(input.dataset.v265DeathIndex);
    }
  }
  const healthFields=['currentHp','maxHp','tempHp'];
  const healthFeedback=new WeakMap();
  function showHealthChange(bar,vitals){
    const values=[Math.max(0,Number(vitals.currentHp)||0),Math.max(0,Number(vitals.tempHp)||0)];
    const characterId=window.DeckCharacter.getActiveId();
    const previous=healthFeedback.get(bar);
    if(!previous||previous.characterId!==characterId){
      if(previous){clearTimeout(previous.timer);bar.closest('.deck-v265-session-vitals').querySelector('.deck-health-change').textContent='';}
      healthFeedback.set(bar,{values,characterId,timer:0});
      return;
    }
    const before=previous.values;
    const [hp,temp]=values.map((value,index)=>value-before[index]);
    previous.values=values;
    if((!hp&&!temp)||!bar.getClientRects().length)return;
    const vitalsSection=bar.closest('.deck-v265-session-vitals');
    const chip=vitalsSection.querySelector('.deck-health-change');
    const max=Math.max(0,Number(vitals.maxHp)||0);
    const pools=[
      {node:bar,from:before[0],to:values[0],capacity:max},
      {node:vitalsSection.querySelector('[data-health-pool="temp"]'),from:before[1],to:values[1],capacity:Math.max(max,before[1],values[1])},
    ];
    for(const {node,from,to,capacity} of pools){
      if(from===to||!capacity)continue;
      const flash=node.querySelector('.deck-session-health-flash');
      const start=Math.min(from,to,capacity)*100/capacity;
      const end=Math.min(Math.max(from,to),capacity)*100/capacity;
      flash.style.insetInlineStart=start+'%';
      flash.style.inlineSize=(end-start)+'%';
      flash.dataset.tone=to<from?'loss':'gain';
      const frames=to<from?[{opacity:.74,scale:'1 1'},{opacity:0,scale:'0 1'}]
        :[{opacity:.64},{opacity:0}];
      window.DeckNavigation?.feedbackNode(flash,'health',{frames});
    }
    chip.textContent=[[temp,'Temp HP'],[hp,'HP']].filter(([value])=>value).map(([value,label])=>
      `${value<0?'−'+Math.abs(value):signed(value)} ${label}`).join(' · ');
    chip.dataset.tone=hp+temp<0?'loss':'gain';
    clearTimeout(previous.timer);
    window.DeckNavigation?.feedbackNode?.(chip,'value');
    previous.timer=setTimeout(()=>{chip.textContent='';},1900);
  }
  function syncHealthCells(bar,total){
    if(bar.dataset.healthCapacity===String(total))return;
    bar.dataset.healthCapacity=String(total);
    const step=total>10?1000/total:100;
    bar.style.setProperty('--deck-hp-cell',`${step}%`);
    // At very high totals, use a repeating mask for the same 10-HP spacing.
    // The individual corner radii would be subpixel at typical mobile widths.
    if(total>600){
      bar.style.removeProperty('--deck-hp-mask');
      bar.style.removeProperty('--deck-hp-mask-size');
      return;
    }
    bar.style.setProperty('--deck-hp-mask-size','100%');
    const cells=Math.max(1,Math.ceil(total/10));
    const gap=`min(1px,${step*.045}%)`;
    const rects=Array.from({length:cells},(_,index)=>{
      const start=index*step;
      const width=index===cells-1?100-start:step;
      const before=index===0?'0px':gap,after=index===cells-1?'0px':gap;
      return `<rect style="x:calc(${start}% + ${before});width:calc(${width}% - ${before} - ${after})" y="0" height="100%" rx="2" ry="2"/>`;
    }).join('');
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">${rects}</svg>`;
    bar.style.setProperty('--deck-hp-mask',`url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  }
  function paintHealthTrack(bar,amount,capacity,label,editing){
    bar.classList.toggle('is-editing',editing);
    syncHealthCells(bar,capacity);
    bar.setAttribute('aria-label',label);
    bar.style.setProperty('--deck-health-width',`${capacity>0?Math.min(amount,capacity)/capacity*100:0}%`);
  }
  function syncHealthBar(st,{committedState=st}={}){
    const vitals=document.querySelector('#deckV125SessionSheet .deck-v265-session-vitals');
    if(!vitals)return;
    const hpBar=vitals.querySelector('[data-health-pool="hp"]');
    const tempBar=vitals.querySelector('[data-health-pool="temp"]');
    const max=Math.max(0,Number(st.maxHp)||0);
    const current=Math.max(0,Number(st.currentHp)||0);
    const temp=Math.max(0,Number(st.tempHp)||0);
    if(committedState)showHealthChange(hpBar,committedState);
    paintHealthTrack(tempBar,temp,Math.max(max,temp),`${temp} temporary HP`,!committedState);
    paintHealthTrack(hpBar,current,max,`${current} / ${max} HP`,!committedState);
  }
  function healthTrack(pool){
    return `<span class="deck-session-health-track" data-health-pool="${pool}" role="img"><span class="deck-session-health-paint" aria-hidden="true"><span class="deck-session-${pool}-fill"></span><span class="deck-session-health-flash"></span></span></span>`;
  }
  function syncSessionVitals(vitals,st){
    const values={currentHp:Number(st.currentHp)||0,maxHp:Number(st.maxHp)||0,tempHp:Number(st.tempHp)||0,
      armorClass:Number(st.armorClass??10),initiativeTotal:getCharacterInitiativeModifier(st),speed:Number(st.speed??30)};
    const setting=vitals.querySelector('[data-jack-initiative-setting]');
    if(setting){
      setting.hidden=st.rulesVersion!=='2014'||!getJackOfAllTradesBonus('ability',false,st);
      setting.querySelector('input').checked=!!st.initiativeIncludesProficiency;
      const bonus=getJackOfAllTradesBonus('initiative',false,st);
      vitals.querySelector('[data-v265-vital="initiativeTotal"]').title=bonus?'Includes Jack of All Trades +'+bonus:'Initiative';
    }
    const active=document.activeElement;
    const editing=vitals.contains(active)&&healthFields.includes(active.dataset.v265Vital);
    for(const input of vitals.querySelectorAll('[data-v265-vital]')){
      if(editing&&input===active)continue;
      const value=String(values[input.dataset.v265Vital]);
      if(input.value!==value)input.value=value;
    }
    const display=editing&&Number.isFinite(active.valueAsNumber)?{...st,[active.dataset.v265Vital]:active.valueAsNumber}:st;
    syncHealthBar(display,{editing,committedState:st});
  }
  function updateSessionAbility(input,key,value){
    const st=state();
    if(!st||!key)return;
    if(value==='')return;
    st.abilities[key]=Math.max(1,Math.min(30,Math.trunc(Number(value))||10));
    const card=input.closest('[data-ability-card]');
    if(!input.matches('[data-ability-score]'))card.querySelector('[data-ability-score]').value=st.abilities[key];
    const modifier=card.querySelector('.deck-v266-ability-mod');
    const nextModifier=signed(abilityMod(key));
    if(modifier.textContent!==nextModifier){
      modifier.textContent=nextModifier;
      window.DeckNavigation?.feedbackNode?.(modifier,'value');
    }
    if(key==='dex')document.querySelector('#deckV125SessionSheet [data-v265-vital="initiativeTotal"]').value=getCharacterInitiativeModifier(st);
    window.updateSkillTotalsV169();
    window.DeckRepairV288Final?.refresh();
    commit();
  }
  function updateSessionSkill(input){
    const st=state(),name=input.dataset.skillProf||input.dataset.skillExpertise;
    if(!st||!name||input.disabled)return;
    const data=st.skills[name]??={proficient:false,expertise:false,bonus:0};
    if(input.hasAttribute('data-skill-prof')){
      data.proficient=input.checked;
      if(!data.proficient)data.expertise=false;
    }else{
      data.expertise=input.checked;
      if(data.expertise)data.proficient=true;
    }
    const effective=window.DeckCharacter.progression.skillData(st,name);
    const card=input.closest('[data-skill-name]');
    card.querySelector('[data-skill-prof]').checked=Boolean(effective.proficient);
    card.querySelector('[data-skill-expertise]').checked=Boolean(effective.expertise);
    window.updateSkillTotalsV169();
    commit();
  }
  function updateAllSkillBonus(value){
    const st=state();
    if(!st)return;
    st.skillGlobalBonus=Number(value)||0;
    window.updateSkillTotalsV169();
    commit();
  }
  // Session-only reading preferences. The existing render owner restores them after a redraw.
  const statsOpen={abilities:true,skills:true};
  function statsDisclosure(kind,label,alternate=false){
    const controls=alternate?CHARACTER_ABILITIES.map(ability=>`session-${kind}-${ability.key}`).join(' '):`session-${kind}`;
    return `<button type="button" class="deck-session-stat-disclosure" data-session-stats-toggle="${kind}" aria-label="${label}" aria-controls="${controls}" aria-expanded="${statsOpen[kind]}">${window.DeckComponents.cards.chevron('deck-control-chevron')}</button>`;
  }
  function sessionAction(key,label){
    return `<button type="button" class="deck-session-inline-action" data-v246-strip-action="${key}" aria-haspopup="dialog">${label}</button>`;
  }
  function statsBody(kind,id,content){
    const closed=statsOpen[kind]?'':' inert aria-hidden="true"';
    return `<div id="${id}" class="deck-session-disclosure-body" data-session-stats-group="${kind}"${closed}><div class="deck-session-disclosure-inner">${content}</div></div>`;
  }
  function sessionStats(){
    const st=state();if(!st)return'';
    const abilities=typeof CHARACTER_ABILITIES!=='undefined'?CHARACTER_ABILITIES:[];
    const skills=typeof CHARACTER_SKILLS!=='undefined'?CHARACTER_SKILLS:[];
    const byKey=Object.fromEntries(abilities.map(a=>[a.key,a]));
    const normalOrder=['str','int','dex','wis','con','cha'].map(k=>byKey[k]).filter(Boolean);
    const altOrder=['str','dex','con','int','wis','cha'].map(k=>byKey[k]).filter(Boolean);
    const perception=skills.find(skill=>skill.name==='Perception')||{name:'Perception',ability:'wis'};
    let perceptionMod=abilityMod('wis');try{perceptionMod=getSkillModifier(perception)}catch(_){}
    const passive=10+perceptionMod,alt=!!st.statsViewAlternate;
    const abilityHtml=ability=>{
      const key=ability.key,score=Math.max(1,Math.min(30,Number(st.abilities?.[key])||10)),mod=abilityMod(key),proficient=Array.isArray(st.saveProficiencies)&&st.saveProficiencies.includes(key);
      return `<article class="ability-card ability-card--${esc(key)} deck-v266-ability-card" data-ability-card="${esc(key)}">
        <strong class="deck-v266-ability-mod">${signed(mod)}</strong><span class="deck-v266-ability-name">${esc(ability.short||ability.label||key.toUpperCase())}</span>
        <div class="character-stepper deck-v266-ability-stepper"><button class="character-stepper-button character-stepper-button--ability character-stepper-button--${esc(key)}" type="button" data-ability-adjust="${esc(key)}" data-step="-1" aria-label="Decrease ${esc(ability.label||key)}">−1</button><input type="number" data-ability-score="${esc(key)}" min="1" max="30" value="${score}" aria-label="${esc(ability.label||key)} score"><button class="character-stepper-button character-stepper-button--ability character-stepper-button--${esc(key)}" type="button" data-ability-adjust="${esc(key)}" data-step="1" aria-label="Increase ${esc(ability.label||key)}">+1</button></div>
        <label class="character-checkbox character-checkbox--save deck-v266-save-prof"><input type="checkbox" data-save-proficiency="${esc(key)}" aria-label="${esc(ability.label||key)} save proficiency" ${proficient?'checked':''}><span class="character-checkbox-text">Save Proficiency</span></label>
        <div class="deck-v265-ability-rolls"><button type="button" data-v265-ability-roll="check" data-v265-ability-key="${esc(key)}">Check</button><button type="button" data-v265-ability-roll="save" data-v265-ability-key="${esc(key)}">Save</button></div>
        <output class="deck-v265-skill-result" data-v265-ability-result="${esc(key)}"></output>
      </article>`;
    };
    const skillHtml=(skill,compact=false)=>{
      const data=window.DeckCharacter?.progression?.skillData(st,skill.name)||st.skills?.[skill.name]||{proficient:false,expertise:false,bonus:0};let total=abilityMod(skill.ability);try{total=getSkillModifier(skill)}catch(_){}
      const short=byKey[skill.ability]?.short||skill.ability.toUpperCase();
      return `<article class="deck-v266-skill-card ${compact?'deck-v169-skill-card--alt':''}" data-skill-name="${esc(skill.name)}" data-skill-ability="${esc(skill.ability)}">
        <button type="button" class="deck-v169-skill-mod deck-modifier-trigger" data-deck-breakdown="skill" aria-haspopup="dialog" aria-label="Show ${esc(skill.name)} modifier breakdown"><strong data-skill-total="${esc(skill.name)}">${signed(total)}</strong></button><button type="button" class="deck-v169-skill-name deck-modifier-trigger" data-session-skill-roll aria-label="Roll ${esc(skill.name)} check">${esc(skill.name)} <em class="skill-ability-label ability-label--${esc(skill.ability)}">${esc(short)}</em></button>
        <label class="deck-session-skill-check deck-v169-skill-prof" title="Proficiency"><input type="checkbox" data-skill-prof="${esc(skill.name)}" aria-label="${esc(skill.name)} proficiency" ${data.proficient?'checked':''}${data.automatic?' disabled title="Granted by progression; change its choice on Features"':''}><span class="deck-session-check-mark" aria-hidden="true"></span></label>
        <label class="deck-session-skill-check deck-v169-skill-exp" title="Expertise"><input type="checkbox" data-skill-expertise="${esc(skill.name)}" aria-label="${esc(skill.name)} expertise" ${data.expertise?'checked':''}${data.automatic?' disabled title="Granted by progression; change its choice on Features"':''}><span class="deck-session-check-mark" aria-hidden="true"></span></label>
        <em class="deck-v265-skill-result"></em>
      </article>`;
    };
    const toolbar=`<div class="deck-v169-skill-toolbar"><label class="deck-v169-skill-global-mod"><span class="deck-v169-skill-toolbar-label">All Skills</span><input class="skill-bonus-input deck-v169-skill-global-input" type="number" data-skill-global-bonus aria-label="All Skills modifier" value="${Number(st.skillGlobalBonus)||0}"></label>${statsDisclosure('skills','Skill checks',alt)}</div>`;
    const heading=`<div class="character-panel__heading character-panel__heading--actions deck-v332-session-stats-head"><h3>Stats, Saves & Skills</h3><div class="deck-v332-session-stat-actions"><button class="button button--ghost deck-v332-session-save-button" type="button" data-v292-session-apply-saves>Apply Class Saves</button><button class="deck-v332-session-alt-button ${alt?'is-active':''}" type="button" data-v332-session-alt aria-pressed="${alt?'true':'false'}"><span class="deck-v332-session-alt-dot" aria-hidden="true"></span><span>Alternate View</span></button>${sessionAction('roll','Roll')}</div></div>`;
    const abilityToggle=`<div class="deck-session-ability-heading"><span>Ability Checks</span>${statsDisclosure('abilities','Ability checks',alt)}</div>`;
    if(!alt)return `<section class="deck-v266-session-stats">${heading}<div class="character-stats-default-v83">
      ${abilityToggle}${statsBody('abilities','session-abilities',`<div class="ability-grid">${normalOrder.map(abilityHtml).join('')}</div>`)}
      <div>${toolbar}${statsBody('skills','session-skills',`<div class="character-stats-skills-head-v83"><span>Skills</span><span>Tap the skill name to roll</span></div><div class="skill-grid deck-v266-skill-grid">${skills.map(skill=>skillHtml(skill,false)).join('')}</div>`)}</div>
    </div></section>`;
    return `<section class="deck-v266-session-stats">${heading}${abilityToggle}${toolbar}<div class="character-alt-skill-groups-v83">
      ${altOrder.map(ability=>{
        const rows=skills.filter(skill=>skill.ability===ability.key);
        return `<div class="deck-session-ability-group" data-ability-group="${esc(ability.key)}">
          ${statsBody('abilities',`session-abilities-${ability.key}`,abilityHtml(ability))}
          ${statsBody('skills',`session-skills-${ability.key}`,`<div class="character-alt-skill-list-v83">${rows.map(skill=>skillHtml(skill,true)).join('')}</div>`)}
        </div>`;
      }).join('')}
    </div></section>`;
  }
    function enhanceSessionStats(panel){
    if(!panel)return;
    panel.querySelector('#characterStatRollerButton')?.remove();
  }
    function renderSession(){
    ;let panel=document.getElementById('deckV125SessionSheet');
    if(page()!=='character'||charMode()!=='session'||!state()){panel?.remove();return}
    const sheet=document.getElementById('characterSheet');if(!sheet)return;const st=state();
    if(!panel){panel=document.createElement('section');panel.id='deckV125SessionSheet';panel.className='deck-v125-session-sheet';sheet.append(panel)}
    const characterId=window.DeckCharacter.getActiveId();
    let grid=panel.firstElementChild;
    if(panel.dataset.sessionCharacter!==characterId||!grid){
      panel.dataset.sessionCharacter=characterId;
      panel.innerHTML=`<div class="deck-v125-session-grid">
      <section class="deck-v265-session-vitals deck-v125-wide"><header class="deck-session-vitals-heading"><h3>Vitals</h3><span class="deck-health-change" role="status" aria-atomic="true"></span></header><div class="deck-health-tracks">
        ${healthTrack('temp')}
        ${healthTrack('hp')}
      </div><div class="deck-v266-vitals-layout">
        <div class="deck-v266-vitals-row deck-v266-vitals-row--health"><label class="deck-v265-vital deck-v265-vital--hp deck-v266-hp-pair"><span>HP</span><span class="deck-v266-hp-inputs"><input type="number" min="0" data-v265-vital="currentHp" aria-label="Current HP"><i>/</i><input type="number" min="0" data-v265-vital="maxHp" aria-label="Maximum HP"></span></label><label class="deck-v265-vital deck-v265-vital--temp"><span>Temp HP</span><input type="number" min="0" data-v265-vital="tempHp" aria-label="Temp HP"></label></div>
        <div class="deck-v266-vitals-row deck-v266-vitals-row--defense"><div class="deck-v265-vital deck-v268-vital-ac"><span>AC</span><input type="number" min="0" data-v265-vital="armorClass" aria-label="AC"></div><label class="deck-v265-vital deck-v268-vital-init"><span>Initiative</span><input type="number" data-v265-vital="initiativeTotal"></label><label class="deck-v265-vital deck-v268-vital-speed"><span>Speed</span><input type="number" min="0" data-v265-vital="speed"></label></div>
        <label data-jack-initiative-setting hidden><input type="checkbox" data-jack-initiative-proficient> Initiative bonus already includes proficiency</label>
      </div></section>
      <section class="deck-v265-session-spells" aria-label="Spellcasting"></section>
      </div>`;
      grid=panel.firstElementChild;
    }
    const vitals=grid.firstElementChild;
    syncSessionVitals(vitals,st);
    // Keep Vitals and Spellcasting mounted so the same bars and dots can animate on rest.
    const spells=grid.querySelector(':scope > .deck-v265-session-spells');
    for(const child of [...grid.children]){
      if(child!==vitals&&child!==spells)child.remove();
    }
    const success=Number(st.deathSaveSuccesses)||0,failure=Number(st.deathSaveFailures)||0;
    const inspiration=Number.isFinite(Number(st.heroicInspirationCount))?Math.max(0,Number(st.heroicInspirationCount)):(st.heroicInspiration?1:0);
    spells.insertAdjacentHTML('beforebegin',`
      <section class="deck-v265-session-status deck-v125-wide"><header class="deck-session-status-heading"><h3>Status</h3>${sessionAction('rest','Rest')}</header><div class="deck-v265-status-row deck-v266-status-row"><label class="deck-v265-status-field deck-v268-status-exhaustion"><span>Exhaustion</span><input type="number" min="0" max="6" step="0.5" data-v265-vital="exhaustionLevel" value="${Number(st.exhaustionLevel)||0}"></label><label class="deck-v265-status-field deck-v266-heroic-field deck-v268-status-inspiration"><span>Inspiration</span><input type="number" min="0" step="1" data-v265-vital="heroicInspirationCount" value="${inspiration}"></label></div><div class="deck-v265-death"><div class="deck-v265-death-head"><strong>Death Saves</strong><button type="button" class="deck-v268-death-reset" data-v265-death-reset>Reset</button></div><div class="deck-v265-death-tracks"><div class="deck-v265-death-track"><span>Successes</span><div class="deck-v265-death-boxes deck-v265-death-boxes--success">${deathBoxes('success',success)}</div></div><div class="deck-v265-death-track"><span>Failures</span><div class="deck-v265-death-boxes deck-v265-death-boxes--failure">${deathBoxes('failure',failure)}</div></div></div></div></section>
      ${sessionStats()}`);
    spells.insertAdjacentHTML('afterend',`
      <section class="deck-v265-session-notes deck-v125-wide"><h3>Session Notes</h3><textarea data-v265-session-note rows="4" placeholder="Tactical reminders, concentration, loot, NPC names…">${esc(st.notesSplit?.session||st.notes||'')}</textarea></section>
      <div class="deck-v125-wide" data-session-journal-host>${window.DeckApp.service('sessionLibrary')?.sessionJournal(st)||''}</div>`);
    enhanceSessionStats(panel);
    const background=window.DeckAuthoring?.presentation?.()?.['session.background'];
    if(panel.dataset.v399SessionBackground!==String(background||'')){panel.style.removeProperty('--deck-v397-background');panel.classList.remove('deck-v399-session-background');panel.dataset.v399SessionBackground=background||'';}
    if(background)window.DeckHomebrew?.mediaURL?.(background)?.then(url=>{if(url&&panel.isConnected&&panel.dataset.v399SessionBackground===background&&window.DeckAuthoring?.presentation?.()?.['session.background']===background){panel.style.setProperty('--deck-v397-background',`url("${url}")`);panel.classList.add('deck-v399-session-background');}});
    window.dispatchEvent(new CustomEvent('deck:runtime-character-render',{detail:{mode:'session'}}));
    syncDock();
  }
    function refreshSession(){;renderSession()}
  function updateVital(input){const st=state();if(!st)return;const key=input.dataset.v265Vital;let value=Number(input.value)||0;if(['currentHp','maxHp','tempHp','armorClass','speed','heroicInspirationCount'].includes(key))value=Math.max(0,value);if(key==='heroicInspirationCount')value=Math.round(value);if(key==='exhaustionLevel')value=Math.max(0,Math.min(6,Math.round(value*2)/2));if(key==='initiativeTotal')st.initiativeBonus=value-abilityMod('dex')-getJackOfAllTradesBonus('initiative',false,st);else st[key]=value;if(key==='heroicInspirationCount')st.heroicInspiration=value>0;commit();input.value=String(key==='initiativeTotal'?getCharacterInitiativeModifier(st):st[key]);
    if(healthFields.includes(key))syncHealthBar(st);
    if(key==='exhaustionLevel'){
      window.updateSkillTotalsV169();
      window.DeckRepairV288Final?.refresh();
    }
  }

  function rollSkill(card){const name=card.dataset.skillName,skill=(typeof CHARACTER_SKILLS!=='undefined'?CHARACTER_SKILLS:[]).find(row=>row.name===name);if(!skill)return;let mod=abilityMod(skill.ability);try{mod=getSkillModifier(skill)}catch(_){}directRoll(mod,`${name} check`,card.querySelector('.deck-v265-skill-result'),skill.ability)}

  function syncDock(){;document.getElementById('deckV233SessionDock')?.remove();document.querySelectorAll('[data-v261-home-action="roll"],[data-v261-home-action="condition"],[data-v261-character-action="dice"]').forEach(node=>node.remove());document.getElementById('characterDiceTrayV102')?.remove();document.getElementById('characterDiceColorModalV102')?.remove()}
  function syncMore(){document.querySelectorAll('#deckV204MoreDialog button').forEach(button=>{if(/library|dice settings/i.test(button.textContent||''))button.remove()})}
  function fullSync(){;const p=page();syncNav();if(p==='home')syncHome();syncDock();if(document.getElementById('deckV204MoreDialog')?.open)syncMore();if(p==='character'){syncCharacterNavigation();if(charMode()==='session')renderSession()}}
  function scheduleFull(){if(renderFrame)return;renderFrame=requestAnimationFrame(()=>{renderFrame=0;fullSync()})}

  function onClick(event){
    const breakdown=event.target.closest?.('#characterSheet [data-deck-breakdown]');
    if(breakdown){
      event.preventDefault();
      event.stopImmediatePropagation();
      openModifierBreakdown(breakdown);
      return;
    }
    const visibleNotice=document.getElementById('deckV272RollNotice');if(visibleNotice?.classList.contains('is-visible')&&!event.target.closest?.('#deckV272RollNotice,[data-v265-ability-roll],#deckV125SessionSheet .deck-v266-skill-card'))hideRollNotice();
    const characterDestination=event.target.closest?.('[data-v275-character-destination]');if(characterDestination){event.preventDefault();event.stopImmediatePropagation();const destination=characterDestination.dataset.v275CharacterDestination;if(destination!=='help')setMode('character');try{window.DeckMobileShellV204?.go?.(destination)}catch(_){}scheduleFull();return}
    if(event.target.closest?.('[data-deck-home-favorites]')){event.preventDefault();window.DeckFavorites?.open?.();return}
    const more=event.target.closest?.('[data-v275-more]');if(more){event.preventDefault();try{window.DeckUIV205?.openSettings?.(more)}catch(_){}return}
    const mode=event.target.closest?.('[data-v265-mode]');if(mode){event.preventDefault();setMode(mode.dataset.v265Mode);return}
    const p=event.target.closest?.('[data-v265-page]');if(p){event.preventDefault();setMode('compendium');try{window.DeckMobileShellV204?.setPage?.(p.dataset.v265Page)}catch(_){}scheduleFull();return}
    if(event.target.closest?.('[data-v265-action="search"]')){event.preventDefault();try{window.DeckSmartSearchV247?.open?.()}catch(_){document.getElementById('globalSearchButton')?.click()}return}
    if(event.target.closest?.('[data-v265-add-field]')){
      const st=state();if(!st)return;
      st.customGearNotesV264=[...customFields(),blankFeature()];
      commit();syncCharacterNavigation();
      requestAnimationFrame(()=>document.querySelector('#deckV264GearNotesPanel .deck-v265-custom-field:last-child input')?.focus());
      return;
    }
    const del=event.target.closest?.('[data-v265-delete-field]');
    if(del){
      const st=state(),fields=customFields(),remaining=fields.filter(field=>field.id!==del.dataset.v265DeleteField);
      if(st&&remaining.length!==fields.length){
        st.customGearNotesV264=remaining;
        commit();syncCharacterNavigation();
      }
      return;
    }
    const sessionAlt=event.target.closest?.('#deckV125SessionSheet [data-v332-session-alt]');if(sessionAlt){event.preventDefault();event.stopImmediatePropagation();const st=state();if(st){st.statsViewAlternate=!Boolean(st.statsViewAlternate);commit();renderSession()}return}
    if(event.target.closest?.('#deckV125SessionSheet [data-v292-session-apply-saves]')){
      event.preventDefault();event.stopImmediatePropagation();
      if(applyCharacterClassSaves()){
        const saves=state().saveProficiencies;
        document.querySelectorAll('#characterSheet [data-save-proficiency]').forEach(input=>{
          input.checked=saves.includes(input.dataset.saveProficiency);
        });
      }
      return;
    }
    const abilityAdjust=event.target.closest?.('#deckV125SessionSheet [data-ability-adjust]');
    if(abilityAdjust){
      event.preventDefault();event.stopImmediatePropagation();
      const key=abilityAdjust.dataset.abilityAdjust;
      updateSessionAbility(abilityAdjust,key,(Number(state()?.abilities?.[key])||10)+Number(abilityAdjust.dataset.step));
      return;
    }
    const disclosure=event.target.closest?.('#deckV125SessionSheet [data-session-stats-toggle]');
    if(disclosure){
      const kind=disclosure.dataset.sessionStatsToggle;
      const open=statsOpen[kind]=!statsOpen[kind];
      disclosure.setAttribute('aria-expanded',String(open));
      disclosure.closest('.deck-v266-session-stats').querySelectorAll(`[data-session-stats-group="${kind}"]`).forEach(group=>{
        if(!open&&group.contains(document.activeElement))disclosure.focus({preventScroll:true});
        group.toggleAttribute('inert',!open);
        if(open)group.removeAttribute('aria-hidden');
        else group.setAttribute('aria-hidden','true');
      });
      return;
    }
    const roll=event.target.closest?.('[data-v265-ability-roll]');if(roll){event.preventDefault();event.stopImmediatePropagation();const key=roll.dataset.v265AbilityKey,isSave=roll.dataset.v265AbilityRoll==='save';let mod=abilityMod(key)-penalty()+(isSave?0:getJackOfAllTradesBonus('ability'));if(isSave){try{mod=getSaveModifier((CHARACTER_ABILITIES||[]).find(a=>a.key===key))}catch(_){if(state()?.saveProficiencies?.includes(key))mod+=pb()}}directRoll(mod,`${key.toUpperCase()} ${isSave?'save':'check'}`,document.querySelector(`[data-v265-ability-result="${CSS.escape(key)}"]`),key);return}
    const skill=event.target.closest?.('#deckV125SessionSheet .deck-v266-skill-card');if(skill&&(event.target.closest('[data-session-skill-roll]')||!event.target.closest('input,label,button,select,textarea'))){event.preventDefault();event.stopImmediatePropagation();rollSkill(skill);return}
    const deathReset=event.target.closest?.('[data-v265-death-reset]');
    if(deathReset){const st=state();st.deathSaveSuccesses=0;st.deathSaveFailures=0;commit();syncDeathSaves(deathReset.closest('#deckV125SessionSheet'),st);return}
    if(event.target.closest?.('#mobileSectionMenuV109 .v109-mobile-menu__button,[data-v154-char-section],[data-v109-section]'))requestAnimationFrame(()=>requestAnimationFrame(syncCharacterNavigation));
    if(event.target.closest?.('#deckV204BottomNav,[data-v275-workspace],[data-v275-character-destination],[data-v202-mode],[data-v261-home-action],#deckV260CharacterMobileToolbar'))scheduleFull();
  }
  function onInput(event){
    const target=event.target;
    if(target.matches?.('#deckV125SessionSheet [data-v265-vital]')&&healthFields.includes(target.dataset.v265Vital)){
      const st=state();
      if(st){
        const draft=Number.isFinite(target.valueAsNumber)?{...st,[target.dataset.v265Vital]:target.valueAsNumber}:st;
        syncHealthBar(draft,{committedState:null});
      }
      return;
    }
    if(target.matches?.('#deckV125SessionSheet [data-ability-score]')){
      event.stopImmediatePropagation();
      updateSessionAbility(target,target.dataset.abilityScore,target.value);
      return;
    }
    if(target.matches?.('#deckV125SessionSheet [data-skill-global-bonus]')){
      event.stopImmediatePropagation();
      if(target.value!=='')updateAllSkillBonus(target.value);
      return;
    }
    if(target.hasAttribute?.('data-v265-custom-currency-amount')){
      const denomination=target.dataset.v265CurrencyDenomination;
      if(CURRENCY_DENOMINATIONS.includes(denomination))editCustomField(target,'data-v265-custom-currency-amount','currencyAmounts',denomination);
      return;
    }
    for(const [attribute,key] of [['data-v265-custom-name','name'],['data-v265-custom-text','text'],['data-v265-custom-item-type','itemType']]){
      if(!target.hasAttribute?.(attribute))continue;
      editCustomField(target,attribute,key);
      return;
    }
    if(target.matches?.('[data-v265-session-note]')){const st=state();st.notesSplit={backstory:'',session:'',goals:'',npcs:'',treasure:'',rules:'',...(st.notesSplit||{})};st.notesSplit.session=target.value;commit();return}}
  function onChange(event){const target=event.target;if(target.hasAttribute?.("data-progression-spell-source")){const key=target.dataset.progressionSpellSource,ok=window.DeckCharacter.commands.spellSource({key,classKey:target.value});target.value=window.DeckCharacter.getActive()?.manualSpellClassByKey?.[key]||'';window.DeckApp?.service?.('characterProgressionView')?.refreshCasting(document.getElementById('characterSheet'),state());if(!ok)try{showToast?.('Preparation class could not be saved. The open character keeps its previous source.')}catch(_){}return}if(target.hasAttribute?.("data-progression-choice")||target.hasAttribute?.("data-progression-decision")){const id=target.getAttribute("data-progression-choice")||target.getAttribute("data-progression-decision"),st=state(),values=target.hasAttribute("data-progression-decision")?[target.value]:[...(st.progressionChoices?.[id]||[])];if(target.hasAttribute("data-progression-choice"))values[Number(target.dataset.progressionChoiceIndex)||0]=target.value;const ok=window.DeckCharacter.commands.progressionChoice({id,values});if(ok){renderCustomPanel();try{renderCharacterCreator?.()}catch(_){}}else try{showToast?.("This choice could not be saved. Check its eligibility and storage.")}catch(_){}return}
    if(target.matches?.('[data-v265-custom-type],[data-v265-custom-rarity]')){
      const key=target.hasAttribute('data-v265-custom-type')?'type':'rarity';
      editCustomField(target,`data-v265-custom-${key}`,key);
      return;
    }
    if(target.closest?.('#deckV264GearNotesPanel'))return;if(target.matches?.('#deckV125SessionSheet [data-ability-score]')){
      // Session handles the draft in place. The Sheet's delegated change handler would rebuild the entire sheet.
      event.stopImmediatePropagation();
      const key=target.dataset.abilityScore;
      target.value=state().abilities[key];
      return;
    }
    if(target.matches?.('#deckV125SessionSheet [data-skill-global-bonus]')){
      updateAllSkillBonus(target.value);
      return;
    }
    if(target.matches?.('#deckV125SessionSheet [data-save-proficiency]')){
      event.stopImmediatePropagation();
      const st=state(),key=target.dataset.saveProficiency;
      st.saveProficiencies=st.saveProficiencies.filter(value=>value!==key);
      if(target.checked)st.saveProficiencies.push(key);
      commit();
      return;
    }
    if(target.matches?.('#deckV125SessionSheet [data-skill-prof],#deckV125SessionSheet [data-skill-expertise]')){
      event.stopImmediatePropagation();
      updateSessionSkill(target);
      return;
    }
    if(target.matches?.('[data-jack-initiative-proficient]')){const st=state();st.initiativeIncludesProficiency=target.checked;commit();refreshSession();return}
    if(target.matches?.('[data-v265-vital]')){updateVital(target);return}if(target.matches?.('[data-v265-inspiration]')){state().heroicInspiration=target.checked;commit();return}if(target.matches?.('[data-v265-death]')){
      const st=state(),key=target.dataset.v265Death==='success'?'deathSaveSuccesses':'deathSaveFailures';
      const index=Number(target.dataset.v265DeathIndex),current=Number(st[key])||0;
      st[key]=target.checked?Math.max(current,index):Math.min(current,index-1);
      commit();syncDeathSaves(target.closest('#deckV125SessionSheet'),st);
      return;
    }if(target.matches?.('#deckV125SessionSheet [data-v83-stats-alt]')){state().statsViewAlternate=target.checked;commit();renderSession();return}if(target.closest?.('#characterSheet'))requestAnimationFrame(()=>{if(charMode()==='session')enhanceSessionStats(document.getElementById('deckV125SessionSheet'));else syncCharacterNavigation()})}

  function install(){

    window.addEventListener('deck:navigation-change',event=>{
      hideRollNotice();
      const {previous,page:nextPage,mode,characterId}=event.detail;
      if(nextPage==='character'&&mode==='session'&&previous?.page===nextPage&&previous.mode===mode&&previous.characterId===characterId)return;
      scheduleFull();
    },{passive:true});
    window.DeckCharacter?.subscribe?.(event=>{
      if(event.type==='saved'||event.type==='save-status'||event.type==='save-error')return;
      const command=event.detail.command;
      if(['character.legacy-save','character.rest-preference','spell-slot','class-resource','cast-spell'].includes(command)||event.detail.undid==='cast-spell')return;
      scheduleCharacterSync();
    });
    window.renderCharacterSessionPanelV125=renderSession;window.refreshCharacterSessionPanelV209=refreshSession;
    document.addEventListener('click',onClick,true);document.addEventListener('input',onInput,true);document.addEventListener('change',onChange,true);
    window.addEventListener('deck:session-view',hideRollNotice,{passive:true});
    window.addEventListener('pageshow',scheduleFull,{passive:true});;
    requestAnimationFrame(fullSync);
    window.DeckDualWorkspaceV264={sync:fullSync,refreshPresentation:()=>syncHome(true),setMode,getMode,stageHomeSwipe,renderSession,renderCustomPanel,showClassReference};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
