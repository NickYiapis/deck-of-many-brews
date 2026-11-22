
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
  function characterHome(force=false){
    let root=document.getElementById('deckV273CharacterHome');if(root&&!force)return root;
    if(!root){root=document.createElement('section');root.id='deckV273CharacterHome';root.className='deck-v275-front-page deck-v275-character-front';root.setAttribute('aria-label','Character workspace home');}
    root.innerHTML=`
      <div class="deck-v315-home-launch-stack"><div class="deck-v283-front-action-row">${frontGearButton()}</div>
      <div class="deck-v275-front-card-grid deck-v275-character-card-grid">
        <button type="button" style="--deck-v275-accent:#9b8cff" data-v275-character-destination="character">
          <span class="deck-v275-front-card-icon deck-fantasy-icon">${fantasyIcon('page-character-sheet')}</span>
          <span class="deck-v275-front-card-copy"><strong>${presentationText('destination.character.label','Character Sheet')}</strong><small>${presentationText('destination.character.description','Identity, spellcasting, notes, rules, and character management')}</small></span>
        </button>
        <button type="button" style="--deck-v275-accent:#62d98e" data-v275-character-destination="session">
          <span class="deck-v275-front-card-icon deck-fantasy-icon">${fantasyIcon('page-session')}</span>
          <span class="deck-v275-front-card-copy"><strong>${presentationText('destination.session.label','Session')}</strong><small>${presentationText('destination.session.description','Vitals, status, stats, skills, saves, death saves, and play notes')}</small></span>
        </button>
        <button type="button" class="deck-dnd-home-destination" style="--deck-v275-accent:#a88cff" data-v275-character-destination="dnd-spells">
          <span class="deck-v275-front-card-icon deck-fantasy-icon">${fantasyIcon('page-dnd-spells')}</span><span class="deck-v275-front-card-copy"><strong>D&amp;D Spells</strong><small>Official spells, edition versions, classes, and filters</small></span>
        </button>
        <button type="button" class="deck-dnd-feats-home-destination" style="--deck-v275-accent:#c8a8ff" data-v275-character-destination="dnd-feats">
          <span class="deck-v275-front-card-icon deck-fantasy-icon">${fantasyIcon('page-dnd-feats')}</span><span class="deck-v275-front-card-copy"><strong>D&amp;D Feats</strong><small>Feat mechanics, editions, and filters</small></span>
        </button>
      </div></div>`;
    return root;
  }
  function compendiumHome(force=false){
    let root=document.getElementById('deckV264CompendiumHome');if(root&&!force)return root;
    if(!root){root=document.createElement('section');root.id='deckV264CompendiumHome';root.className='deck-v275-front-page deck-v275-compendium-front';root.setAttribute('aria-label','Compendium home');}
    root.innerHTML=`<div class="deck-v315-home-launch-stack"><div class="deck-v283-front-action-row">${frontGearButton()}</div><div class="deck-v265-compendium-home-grid deck-v275-front-card-grid"><button style="--deck-v265-accent:#a88cff" data-v265-page="spells"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-spells')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.spells.label','Spells')}</strong><small>${presentationText('destination.spells.description','Levels, schools, classes, and favorites')}</small></span></button><button style="--deck-v265-accent:#ff9678" data-v265-page="conditions"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-conditions')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.conditions.label','Conditions')}</strong><small>${presentationText('destination.conditions.description','Rules, effects, and custom states')}</small></span></button><button style="--deck-v265-accent:#d9dce5" data-v265-page="weapons"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-weapons')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.weapons.label','Weapons')}</strong><small>${presentationText('destination.weapons.description','Damage, properties, masteries, and roles')}</small></span></button><button style="--deck-v265-accent:#79c8ff" data-v265-page="gear"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-gear')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.gear.label','Gear')}</strong><small>${presentationText('destination.gear.description','Armor and weapon upgrades, tiers, and rules')}</small></span></button><button style="--deck-v265-accent:#43d7c1" data-v265-page="war"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-war-tactics')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.war.label','War Tactics')}</strong><small>${presentationText('destination.war.description','Paths, prerequisites, and selected tactics')}</small></span></button><button type="button" style="--deck-v265-accent:#b9a1ff" data-v265-page="feats"><span class="deck-v265-compendium-home-icon">${fantasyIcon('page-compendium-feats')}</span><span class="deck-v265-compendium-home-copy"><strong>${presentationText('destination.feats.label','Feats')}</strong><small>${presentationText('destination.feats.description','General, racial, and fighting styles')}</small></span></button></div></div>`;
    return root;
  }
  function syncHome(force=false){
    ;
    const dashboard=document.getElementById('deckV260MobileHomeDashboard');if(!dashboard)return;
    document.getElementById('deckV264ModeSwitch')?.remove();
    const mode=getMode();
    const front=mode==='compendium'?compendiumHome(force):characterHome(force);
    front.dataset.deckHomeRenderState=page()==='home'?'active':'inactive';
    if(dashboard.firstElementChild!==front||dashboard.childElementCount!==1)dashboard.replaceChildren(front);
    window.DeckHomebrew?.applyPresentation?.();
  }

  const CURRENCY_DENOMINATIONS=window.DeckCharacter.currencyDenominations;
  const EMPTY_FEATURE_ID='first-custom-feature';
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
    const isPlaceholder=!fields.length&&id===EMPTY_FEATURE_ID;
    const field=isPlaceholder?blankFeature(id):fields.find(row=>row.id===id);
    if(!field)return;
    const previous=denomination?field.currencyAmounts?.[denomination]:field[key];
    if((previous??'')===target.value)return;
    if(denomination){
      field.currencyAmounts={...field.currencyAmounts,[denomination]:target.value};
    }else{
      field[key]=target.value;
      if(key==='type'&&target.value==='currency')field.currencyAmounts??={};
    }
    if(isPlaceholder)st.customGearNotesV264=[field];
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
    const visibleFields=fields.length?fields:[blankFeature(EMPTY_FEATURE_ID)];
    panel.innerHTML=`${progression?.features(st)||''}<div class="deck-v265-custom-head"><h3>Custom Features</h3><button type="button" class="deck-v265-add-field" data-v265-add-field>Add Field</button></div><div class="deck-v265-custom-list">${visibleFields.map((field,index)=>{
      const type=['currency','item','feature'].includes(field.type)?field.type:'feature';
      return `<article class="deck-v265-custom-field" data-v265-custom-id="${esc(field.id)}"><div class="deck-v265-custom-field-head"><input type="text" value="${esc(field.name||'')}" placeholder="Title" data-v265-custom-name="${esc(field.id)}" aria-label="Entry title ${index+1}"><button type="button" class="deck-v265-custom-delete" data-v265-delete-field="${esc(field.id)}" ${fields.length?'':'disabled'} aria-label="Delete ${esc(field.name||'entry')}">×</button></div><textarea rows="4" placeholder="Write anything here…" data-v265-custom-text="${esc(field.id)}" aria-label="${esc(field.name||`Entry ${index+1}`)} text">${esc(field.text||'')}</textarea><label class="deck-v265-custom-option"><span>Type</span><select data-v265-custom-type="${esc(field.id)}"><option value="feature" ${type==='feature'?'selected':''}>Feature</option><option value="item" ${type==='item'?'selected':''}>Item</option><option value="currency" ${type==='currency'?'selected':''}>Currency</option></select></label>${type==='currency'?`<div class="deck-v265-custom-details deck-v265-custom-currencies">${CURRENCY_DENOMINATIONS.map(key=>`<label class="deck-v265-custom-option"><span>${key.toUpperCase()}</span><input type="text" inputmode="decimal" value="${esc(field.currencyAmounts?.[key])}" data-v265-custom-currency-amount="${esc(field.id)}" data-v265-currency-denomination="${key}" aria-label="${esc(field.name||`Entry ${index+1}`)} ${key.toUpperCase()}"></label>`).join('')}</div>`:''}${type==='item'?`<div class="deck-v265-custom-details"><label class="deck-v265-custom-option"><span>Rarity</span><select data-v265-custom-rarity="${esc(field.id)}">${['Common','Uncommon','Rare','Very Rare','Legendary','Artifact'].map(rarity=>`<option value="${rarity}" ${field.rarity===rarity?'selected':''}>${rarity}</option>`).join('')}</select></label><label class="deck-v265-custom-option"><span>Item type</span><input type="text" value="${esc(field.itemType||'')}" placeholder="e.g. Wondrous item" data-v265-custom-item-type="${esc(field.id)}"></label></div>`:''}</article>`;
    }).join('')}</div>`;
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
  function ensureRollNotice(){let notice=document.getElementById('deckV272RollNotice');if(notice)return notice;notice=document.createElement('div');notice.id='deckV272RollNotice';notice.className='deck-v272-roll-notice';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');notice.setAttribute('aria-atomic','true');document.body.append(notice);return notice}
  function hideRollNotice(){const notice=document.getElementById('deckV272RollNotice');if(!notice)return;notice.classList.remove('is-visible');notice.setAttribute('aria-hidden','true');if(rollNoticeTimer){clearTimeout(rollNoticeTimer);rollNoticeTimer=0}}
  function showRollNotice(label,die,mod,total){const notice=ensureRollNotice();if(rollNoticeTimer)clearTimeout(rollNoticeTimer);notice.innerHTML=`<span class="deck-v272-roll-caption">Roll result</span><span class="deck-v272-roll-label">${esc(label)}</span><span class="deck-v272-roll-total"><small>Total</small><b>${total}</b></span><span class="deck-v272-roll-equation"><span><small>D20</small><strong>${die}</strong></span><span><small>Modifier</small><strong>${signed(mod)}</strong></span></span>`;notice.setAttribute('aria-label',`${label}: rolled ${die}, modifier ${signed(mod)}, total ${total}`);notice.setAttribute('aria-hidden','false');notice.classList.add('is-visible');
    const duration=window.DeckNavigation?.motionDuration('local');
    if(duration)notice.querySelector('.deck-v272-roll-total')?.animate?.([{scale:'.94'},{scale:'1'}],{duration,easing:'ease-out'});
    rollNoticeTimer=window.setTimeout(hideRollNotice,3000)}
  function directRoll(mod,label,output){const die=Math.floor(Math.random()*20)+1,total=die+(Number(mod)||0);if(output)output.textContent='';showRollNotice(label,die,Number(mod)||0,total);return total}
  function deathBoxes(type,count){const label=type==='success'?'Success':'Failure';return[1,2,3].map(i=>`<label title="${label} ${i}"><input type="checkbox" data-v265-death="${type}" data-v265-death-index="${i}" aria-label="Death save ${label.toLowerCase()} ${i}" ${Number(count)>=i?'checked':''}></label>`).join('')}
  function spellSummary(){try{return typeof spellSlotSummaryV90==='function'?spellSlotSummaryV90():'No slots tracked'}catch(_){return'No slots tracked'}}
  const healthFraction=st=>st.maxHp>0?Math.min(1,Math.max(0,(Number(st.currentHp)||0)/st.maxHp)):0;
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
      return `<article class="deck-v266-skill-card ${compact?'deck-v169-skill-card--alt':''}" data-skill-name="${esc(skill.name)}" data-skill-ability="${esc(skill.ability)}" role="button" tabindex="0">
        <strong class="deck-v169-skill-mod" data-skill-total="${esc(skill.name)}">${signed(total)}</strong><span class="deck-v169-skill-name">${esc(skill.name)}</span>${compact?'':`<em class="skill-ability-label ability-label--${esc(skill.ability)} deck-v169-skill-stat">${esc(short)}</em>`}
        <label class="deck-session-skill-check deck-v169-skill-prof" title="Proficiency"><input type="checkbox" data-skill-prof="${esc(skill.name)}" aria-label="${esc(skill.name)} proficiency" ${data.proficient?'checked':''}${data.automatic?' disabled title="Granted by progression; change its choice on Features"':''}></label>
        <label class="deck-session-skill-check deck-v169-skill-exp" title="Expertise"><input type="checkbox" data-skill-expertise="${esc(skill.name)}" aria-label="${esc(skill.name)} expertise" ${data.expertise?'checked':''}${data.automatic?' disabled title="Granted by progression; change its choice on Features"':''}></label>
        <em class="deck-v265-skill-result"></em>
      </article>`;
    };
    const toolbar=`<div class="deck-v169-skill-toolbar"><div class="deck-v169-skill-global-mod"><span class="deck-v169-skill-toolbar-label">All Skills</span><div class="character-stepper deck-v169-skill-stepper"><button class="character-stepper-button character-stepper-button--skill" type="button" data-skill-global-bonus-adjust="-1" aria-label="Decrease all-skill modifier">−1</button><input class="skill-bonus-input deck-v169-skill-global-input" type="number" data-skill-global-bonus value="${Number(st.skillGlobalBonus)||0}"><button class="character-stepper-button character-stepper-button--skill" type="button" data-skill-global-bonus-adjust="1" aria-label="Increase all-skill modifier">+1</button></div></div><div class="deck-v169-passive-perception" data-v169-passive-perception>Passive Perception ${passive}</div></div>`;
    const heading=`<div class="character-panel__heading character-panel__heading--actions deck-v332-session-stats-head"><h3>Stats, Saves & Skills</h3><div class="deck-v332-session-stat-actions"><button class="button button--ghost deck-v332-session-save-button" type="button" data-v292-session-apply-saves>Apply Class Saves</button><button class="deck-v332-session-alt-button ${alt?'is-active':''}" type="button" data-v332-session-alt aria-pressed="${alt?'true':'false'}"><span class="deck-v332-session-alt-dot" aria-hidden="true"></span><span>Alternate View</span></button></div></div>`;
    if(!alt)return `<section class="deck-v266-session-stats">${heading}<div class="character-stats-default-v83"><div class="ability-grid">${normalOrder.map(abilityHtml).join('')}</div><div>${toolbar}<div class="character-stats-skills-head-v83"><span>Skills</span><span>Tap the skill name to roll</span></div><div class="skill-grid deck-v266-skill-grid">${skills.map(skill=>skillHtml(skill,false)).join('')}</div></div></div></section>`;
    return `<section class="deck-v266-session-stats">${heading}${toolbar}<div class="character-alt-skill-groups-v83">${altOrder.map(ability=>{const rows=skills.filter(skill=>skill.ability===ability.key);return `<div class="deck-session-ability-group" data-ability-group="${esc(ability.key)}">${abilityHtml(ability)}<div class="character-alt-skill-list-v83">${rows.map(skill=>skillHtml(skill,true)).join('')}</div></div>`}).join('')}</div></section>`;
  }
    function enhanceSessionStats(panel){
    if(!panel)return;
    panel.querySelector('#characterStatRollerButton')?.remove();
    panel.querySelectorAll('.deck-v266-skill-card').forEach(card=>{const name=card.dataset.skillName||'';card.setAttribute('aria-label',`Roll ${name} check; use the controls above the skill list to set the shared manual modifier`)});
  }
    function renderSession(){
    ;let panel=document.getElementById('deckV125SessionSheet');
    if(page()!=='character'||charMode()!=='session'||!state()){panel?.remove();return}
    const sheet=document.getElementById('characterSheet');if(!sheet)return;const st=state(),scrollY=window.scrollY||0;
    if(!panel){panel=document.createElement('section');panel.id='deckV125SessionSheet';panel.className='deck-v125-session-sheet';sheet.append(panel)}
    const dex=abilityMod('dex'),initiative=dex+(Number(st.initiativeBonus)||0),success=Number(st.deathSaveSuccesses)||0,failure=Number(st.deathSaveFailures)||0;
    const inspiration=Number.isFinite(Number(st.heroicInspirationCount))?Math.max(0,Number(st.heroicInspirationCount)):(st.heroicInspiration?1:0);
    const showQuickActions=Boolean(panel.querySelector('[data-session-quick][open]'));
    panel.innerHTML=`<div class="deck-v125-session-grid">
      <section class="deck-v265-session-vitals deck-v125-wide"><h3>Vitals</h3><div class="deck-v266-vitals-layout">
        <div class="deck-v266-vitals-row deck-v266-vitals-row--health"><label class="deck-v265-vital deck-v265-vital--hp deck-v266-hp-pair"><span>HP</span><span class="deck-v266-hp-inputs"><input type="number" min="0" data-v265-vital="currentHp" value="${Number(st.currentHp)||0}" aria-label="Current HP"><i>/</i><input type="number" min="0" data-v265-vital="maxHp" value="${Number(st.maxHp)||0}" aria-label="Maximum HP"></span><span class="deck-combatant-hp-track" aria-hidden="true"><span style="--deck-hp-fraction:${healthFraction(st)}"></span></span></label><label class="deck-v265-vital deck-v265-vital--temp"><span>Temp HP</span><input type="number" min="0" data-v265-vital="tempHp" value="${Number(st.tempHp)||0}"></label></div>
        <div class="deck-v266-vitals-row deck-v266-vitals-row--defense"><label class="deck-v265-vital deck-v268-vital-ac"><span>AC</span><input type="number" min="0" data-v265-vital="armorClass" value="${Number(st.armorClass)||10}"></label><label class="deck-v265-vital deck-v268-vital-init"><span>Init</span><input type="number" data-v265-vital="initiativeTotal" value="${initiative}"></label><label class="deck-v265-vital deck-v268-vital-speed"><span>Speed</span><input type="number" min="0" data-v265-vital="speed" value="${Number(st.speed)||30}"></label></div>
      </div>${window.DeckSessionStateV246?.quickActions(st,showQuickActions)||''}</section>
      <section class="deck-v265-session-status deck-v125-wide"><h3>Status</h3><div class="deck-v265-status-row deck-v266-status-row"><label class="deck-v265-status-field deck-v268-status-exhaustion"><span>Exhaustion</span><input type="number" min="0" max="6" step="0.5" data-v265-vital="exhaustionLevel" value="${Number(st.exhaustionLevel)||0}"></label><label class="deck-v265-status-field deck-v266-heroic-field deck-v268-status-inspiration"><span>Inspiration</span><input type="number" min="0" step="1" data-v265-vital="heroicInspirationCount" value="${inspiration}"></label></div><div class="deck-v265-death"><div class="deck-v265-death-head"><strong>Death Saves</strong><button type="button" class="deck-v268-death-reset" data-v265-death-reset>Reset</button></div><div class="deck-v265-death-tracks"><div class="deck-v265-death-track"><span>Successes</span><div class="deck-v265-death-boxes deck-v265-death-boxes--success">${deathBoxes('success',success)}</div></div><div class="deck-v265-death-track"><span>Failures</span><div class="deck-v265-death-boxes deck-v265-death-boxes--failure">${deathBoxes('failure',failure)}</div></div></div></div></section>
      ${sessionStats()}
      <section class="deck-v265-session-spells"><h3>Spellcasting</h3><div class="deck-v125-spell-stats"><span>DC <strong>${esc(typeof getSpellSaveDc==='function'?getSpellSaveDc():'—')}</strong></span><span>Attack <strong>${esc(typeof getSpellAttackBonus==='function'?getSpellAttackBonus():'—')}</strong></span></div><p>${esc(spellSummary())}</p></section>
      <section class="deck-v265-session-notes deck-v125-wide"><h3>Session Notes</h3><textarea data-v265-session-note rows="4" placeholder="Tactical reminders, concentration, loot, NPC names…">${esc(st.notesSplit?.session||st.notes||'')}</textarea></section>
      <div class="deck-v125-wide" data-session-journal-host>${window.DeckApp.service('sessionLibrary')?.sessionJournal(st)||''}</div>
    </div>`;
    enhanceSessionStats(panel);
    const background=window.DeckAuthoring?.presentation?.()?.['session.background'];
    if(panel.dataset.v399SessionBackground!==String(background||'')){panel.style.removeProperty('--deck-v397-background');panel.classList.remove('deck-v399-session-background');panel.dataset.v399SessionBackground=background||'';}
    if(background)window.DeckHomebrew?.mediaURL?.(background)?.then(url=>{if(url&&panel.isConnected&&panel.dataset.v399SessionBackground===background&&window.DeckAuthoring?.presentation?.()?.['session.background']===background){panel.style.setProperty('--deck-v397-background',`url("${url}")`);panel.classList.add('deck-v399-session-background');}});
    window.dispatchEvent(new CustomEvent('deck:runtime-character-render',{detail:{mode:'session'}}));
    requestAnimationFrame(()=>{syncDock();if(Math.abs((window.scrollY||0)-scrollY)>2)window.scrollTo({top:scrollY,left:0,behavior:'auto'})});
  }
    function refreshSession(){;renderSession()}
  function updateVital(input){const st=state();if(!st)return;const key=input.dataset.v265Vital;let value=Number(input.value)||0;if(['currentHp','maxHp','tempHp','armorClass','speed','heroicInspirationCount'].includes(key))value=Math.max(0,value);if(key==='heroicInspirationCount')value=Math.round(value);if(key==='exhaustionLevel')value=Math.max(0,Math.min(6,Math.round(value*2)/2));const previousHp=healthFraction(st);if(key==='initiativeTotal')st.initiativeBonus=value-abilityMod('dex');else st[key]=value;if(key==='heroicInspirationCount')st.heroicInspiration=value>0;commit();input.value=String(key==='initiativeTotal'?abilityMod('dex')+(Number(st.initiativeBonus)||0):st[key]);
    if(key==='currentHp'||key==='maxHp'){
      const fill=document.querySelector('#deckV125SessionSheet .deck-combatant-hp-track > span');
      const hp=healthFraction(st);
      const prior=fill&&getComputedStyle(fill).transform;
      fill?.style.setProperty('--deck-hp-fraction',hp);
      if(fill&&previousHp!==hp&&window.DeckNavigation?.motionDuration('local')){
        fill.getAnimations?.().forEach(animation=>animation.cancel());
        fill.animate?.([{transform:prior==='none'?`scaleX(${previousHp})`:prior},{transform:`scaleX(${hp})`}],{duration:150,easing:'ease-out'});
      }
    }
  }
  function rollSkill(card){const name=card.dataset.skillName,skill=(typeof CHARACTER_SKILLS!=='undefined'?CHARACTER_SKILLS:[]).find(row=>row.name===name);if(!skill)return;let mod=abilityMod(skill.ability);try{mod=getSkillModifier(skill)}catch(_){}directRoll(mod,`${name} check`,card.querySelector('.deck-v265-skill-result'))}

  function syncDock(){;document.getElementById('deckV233SessionDock')?.remove();document.querySelectorAll('[data-v261-home-action="roll"],[data-v261-home-action="condition"],[data-v261-character-action="dice"]').forEach(node=>node.remove());document.getElementById('characterDiceTrayV102')?.remove();document.getElementById('characterDiceColorModalV102')?.remove()}
  function syncMore(){document.querySelectorAll('#deckV204MoreDialog button').forEach(button=>{if(/library|dice settings/i.test(button.textContent||''))button.remove()})}
  function fullSync(){;const p=page();syncNav();if(p==='home')syncHome();syncDock();if(document.getElementById('deckV204MoreDialog')?.open)syncMore();if(p==='character'){syncCharacterNavigation();if(charMode()==='session')renderSession()}}
  function scheduleFull(){if(renderFrame)return;renderFrame=requestAnimationFrame(()=>{renderFrame=0;fullSync()})}

  function onClick(event){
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
    const abilityAdjust=event.target.closest?.('#deckV125SessionSheet [data-ability-adjust]');if(abilityAdjust){event.preventDefault();const st=state(),key=abilityAdjust.dataset.abilityAdjust,step=Number(abilityAdjust.dataset.step)||0;if(st&&key){st.abilities=st.abilities||{};st.abilities[key]=Math.max(1,Math.min(30,(Number(st.abilities[key])||10)+step));commit();renderSession()}return}
    const skillAdjust=event.target.closest?.('#deckV125SessionSheet [data-v266-skill-adjust]');if(skillAdjust){event.preventDefault();event.stopImmediatePropagation();const st=state(),name=skillAdjust.dataset.v266SkillAdjust,step=Number(skillAdjust.dataset.step)||0;if(st&&name){st.skills=st.skills||{};st.skills[name]=st.skills[name]||{proficient:false,expertise:false,bonus:0};st.skills[name].bonus=(Number(st.skills[name].bonus)||0)+step;commit();renderSession()}return}
    const roll=event.target.closest?.('[data-v265-ability-roll]');if(roll){event.preventDefault();event.stopImmediatePropagation();const key=roll.dataset.v265AbilityKey,isSave=roll.dataset.v265AbilityRoll==='save';let mod=abilityMod(key)-penalty();if(isSave){try{mod=getSaveModifier((CHARACTER_ABILITIES||[]).find(a=>a.key===key))}catch(_){if(state()?.saveProficiencies?.includes(key))mod+=pb()}}directRoll(mod,`${key.toUpperCase()} ${isSave?'save':'check'}`,document.querySelector(`[data-v265-ability-result="${CSS.escape(key)}"]`));return}
    const skill=event.target.closest?.('#deckV125SessionSheet .deck-v266-skill-card');if(skill&&!event.target.closest('input,label,button,select,textarea')){event.preventDefault();event.stopImmediatePropagation();rollSkill(skill);return}
    if(event.target.closest?.('[data-v265-death-reset]')){const st=state();st.deathSaveSuccesses=0;st.deathSaveFailures=0;commit();renderSession();return}
    if(event.target.closest?.('#mobileSectionMenuV109 .v109-mobile-menu__button,[data-v154-char-section],[data-v109-section]'))requestAnimationFrame(()=>requestAnimationFrame(syncCharacterNavigation));
    if(event.target.closest?.('#deckV204BottomNav,[data-v275-workspace],[data-v275-character-destination],[data-v202-mode],[data-v261-home-action],#deckV260CharacterMobileToolbar'))scheduleFull();
  }
  function onInput(event){const target=event.target;if(target.matches?.('#deckV125SessionSheet [data-ability-score]')){const st=state(),key=target.dataset.abilityScore;if(st&&key){st.abilities=st.abilities||{};st.abilities[key]=Math.max(1,Math.min(30,Number(target.value)||10));commit()}return}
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
    if(target.closest?.('#deckV264GearNotesPanel'))return;if(target.matches?.('#deckV125SessionSheet [data-save-proficiency]')){const st=state(),key=target.dataset.saveProficiency;if(st&&key){st.saveProficiencies=Array.isArray(st.saveProficiencies)?st.saveProficiencies.filter(value=>value!==key):[];if(target.checked)st.saveProficiencies.push(key);commit();renderSession()}return}if(target.matches?.('#deckV125SessionSheet [data-skill-prof]')){const st=state(),name=target.dataset.skillProf;if(st&&name){st.skills=st.skills||{};st.skills[name]=st.skills[name]||{proficient:false,expertise:false,bonus:0};st.skills[name].proficient=target.checked;if(!target.checked)st.skills[name].expertise=false;commit();renderSession()}return}if(target.matches?.('#deckV125SessionSheet [data-skill-expertise]')){const st=state(),name=target.dataset.skillExpertise;if(st&&name){st.skills=st.skills||{};st.skills[name]=st.skills[name]||{proficient:false,expertise:false,bonus:0};st.skills[name].expertise=target.checked;if(target.checked)st.skills[name].proficient=true;commit();renderSession()}return}if(target.matches?.('[data-v265-vital]')){updateVital(target);return}if(target.matches?.('[data-v265-inspiration]')){state().heroicInspiration=target.checked;commit();return}if(target.matches?.('[data-v265-death]')){const key=target.dataset.v265Death==='success'?'deathSaveSuccesses':'deathSaveFailures',index=Math.max(1,Math.min(3,Number(target.dataset.v265DeathIndex)||1)),st=state(),current=Number(st[key])||0;st[key]=target.checked?Math.max(current,index):Math.min(current,index-1);commit();renderSession();const marker=document.querySelector('[data-v265-death="'+target.dataset.v265Death+'"][data-v265-death-index="'+index+'"]');window.DeckNavigation?.feedbackNode?.(marker?.nextElementSibling||marker,'check');return}if(target.matches?.('#deckV125SessionSheet [data-v83-stats-alt]')){state().statsViewAlternate=target.checked;commit();renderSession();return}if(target.closest?.('#characterSheet'))requestAnimationFrame(()=>{if(charMode()==='session')enhanceSessionStats(document.getElementById('deckV125SessionSheet'));else syncCharacterNavigation()})}
  function onKey(event){if((event.key==='Enter'||event.key===' ')&&event.target.matches?.('#deckV125SessionSheet .deck-v266-skill-card')){event.preventDefault();rollSkill(event.target)}}

  function install(){

    window.addEventListener('deck:navigation-change',scheduleFull,{passive:true});
    window.DeckCharacter?.subscribe?.(event=>{if(event?.type==='saved'||event?.type==='save-status'||event?.detail?.command==='character.legacy-save')return;scheduleCharacterSync();});
    window.renderCharacterSessionPanelV125=renderSession;window.refreshCharacterSessionPanelV209=refreshSession;
    document.addEventListener('click',onClick,true);document.addEventListener('input',onInput,true);document.addEventListener('change',onChange,true);document.addEventListener('keydown',onKey,true);
    window.addEventListener('pageshow',scheduleFull,{passive:true});;
    requestAnimationFrame(fullSync);
    window.DeckDualWorkspaceV264={sync:fullSync,refreshPresentation:()=>syncHome(true),setMode,getMode,renderSession,renderCustomPanel,showClassReference};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
