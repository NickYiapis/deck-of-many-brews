
(function(){
  'use strict';
  
  
  const character=window.DeckCharacter;
  const DEFAULT_DOCK=['roll','condition','rest'];
  const TRACKER_DEFAULTS=[
    {id:'sneakAttack',label:'Sneak Attack'},
    {id:'divineStrike',label:'Divine Strike'},
    {id:'oncePerTurn',label:'Once-per-turn feature'},
    {id:'opportunityAttack',label:'Opportunity Attack reminder'}
  ];
  const ICONS={
    roll:'page-dice',
    condition:'page-conditions',
    rest:'<path d="M19 15.5A7.5 7.5 0 0 1 8.5 5 8 8 0 1 0 19 15.5z"/>',
    attack:'<path d="m14 4 6 6-9 9H5v-6z"/><path d="m12 6 6 6M4 20l5-5"/>',
    castSpell:'<path d="m12 2 1.6 5.1L19 9l-5.4 1.9L12 16l-1.6-5.1L5 9l5.4-1.9z"/><path d="M5 15l.8 2.2L8 18l-2.2.8L5 21l-.8-2.2L2 18l2.2-.8z"/>',
    concentration:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
    reaction:'<path d="M20 7h-8a5 5 0 0 0-5 5v1"/><path d="m10 4-3 3 3 3"/><path d="M4 17h8a5 5 0 0 0 5-5v-1"/><path d="m14 20 3-3-3-3"/>',
    deathSaves:'<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.7A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/><path d="M9 12h6M12 9v6"/>',
    initiative:'<path d="M5 21V4h11l-2 4 2 4H5"/><path d="M8 16h9"/>',
    note:'<path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    endTurn:'<path d="M4 12h14"/><path d="m13 7 5 5-5 5"/><path d="M4 5v14"/>'
  };
  const ACTIONS={
    roll:{label:'Roll'},damage:{label:'Damage'},heal:{label:'Heal'},condition:{label:'Condition'},rest:{label:'Rest'},attack:{label:'Attack'},castSpell:{label:'Cast Spell'},concentration:{label:'Concentration'},reaction:{label:'Reaction'},deathSaves:{label:'Death Saves'},initiative:{label:'Initiative'},note:{label:'Note'},endTurn:{label:'End Turn'}
  };
  let currentAction='';
  let pendingConcentration=null;
  let pendingSaveDc=0;
  let pendingCast=null;

  const svg=id=>{const value=ICONS[id]||ICONS.roll;if(typeof hasDeckFantasyIcon==='function'&&hasDeckFantasyIcon(value))return `<span class="deck-fantasy-icon" style="color:${DECK_FANTASY_ICON_ACCENTS[value]||''}">${getDeckFantasyIconSvg(value)}</span>`;return `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">${value}</svg>`;};
  const esc=value=>{try{return typeof escapeHTML==='function'?escapeHTML(String(value??'')):String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}catch(_){return String(value??'');}};
  const toast=message=>{try{showToast?.(message);}catch(_){}};
  const page=()=>{try{return String(activePage||document.body.dataset.v204Page||'home');}catch(_){return document.body.dataset.v204Page||'home';}};
  const mode=()=>document.body.dataset.v202CharacterMode||'sheet';
  const isActive=()=>page()==='character'&&mode()==='session';
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,Number(n)||0));
  const signed=n=>(Number(n)||0)>=0?`+${Number(n)||0}`:String(Number(n)||0);
  const rollDie=sides=>Math.floor(Math.random()*Math.max(2,Number(sides)||20))+1;
  const normalizeName=value=>String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();

  function ensureState(){
    if(!window.characterState)return null;
    const state=window.characterState;
    const allowed=Object.keys(ACTIONS);
    const raw=Array.isArray(state.sessionQuickActionsV246)?state.sessionQuickActionsV246:DEFAULT_DOCK;
    const dock=[];raw.forEach(id=>{id=String(id);if(allowed.includes(id)&&!dock.includes(id)&&dock.length<3)dock.push(id);});
    DEFAULT_DOCK.forEach(id=>{if(!dock.includes(id)&&dock.length<3)dock.push(id);});
    allowed.forEach(id=>{if(!dock.includes(id)&&dock.length<3)dock.push(id);});
    state.sessionQuickActionsV246=dock.slice(0,3);
    const old=state.sessionTurnStateV246&&typeof state.sessionTurnStateV246==='object'?state.sessionTurnStateV246:{};
    const trackers=Array.isArray(old.trackers)?old.trackers:[];
    const normalizedTrackers=TRACKER_DEFAULTS.map(def=>{
      const found=trackers.find(item=>String(item?.id)===def.id)||{};
      return {id:def.id,label:String(found.label||def.label).slice(0,60),used:Boolean(found.used),enabled:found.enabled!==false};
    });
    const concentration=old.concentration&&typeof old.concentration==='object'?old.concentration:{};
    state.sessionTurnStateV246={
      reactionAvailable:old.reactionAvailable!==false,
      turnCount:Math.max(1,Number(old.turnCount)||1),
      roundCount:Math.max(1,Number(old.roundCount)||1),
      trackers:normalizedTrackers,
      concentration:{...concentration,name:String(concentration.name||''),spellId:String(concentration.spellId||''),durationLabel:String(concentration.durationLabel||''),roundsRemaining:concentration.roundsRemaining===null||concentration.roundsRemaining===undefined||concentration.roundsRemaining===''?null:(Number.isFinite(Number(concentration.roundsRemaining))?Math.max(0,Number(concentration.roundsRemaining)):null)},
      lastConcentrationSave:String(old.lastConcentrationSave||'')
    };
    const spent=state.hitDiceSpentV246&&typeof state.hitDiceSpentV246==='object'?state.hitDiceSpentV246:{};
    state.hitDiceSpentV246=Object.fromEntries(Object.entries(spent).map(([key,value])=>[String(key),Math.max(0,Number(value)||0)]));
    const rest=state.restPreferencesV246&&typeof state.restPreferencesV246==='object'?state.restPreferencesV246:{};
    state.restPreferencesV246={exhaustionMode:['one','none','clear'].includes(rest.exhaustionMode)?rest.exhaustionMode:'one'};
    return state;
  }

  function commit(message,{closeAfter=false,renderPanel=false}={}){
    try{
      ensureState();
      character?.commands?.replaceActive?.(window.characterState,{source:'character.session-edit',recordHistory:false});
      if(renderPanel)window.renderCharacterSessionPanelV125?.();else window.refreshCharacterSessionPanelV209?.();
      renderDock();
    }catch(error){console.error('[Deck v246] Session state save failed',error);}
    if(message)toast(message);
    if(closeAfter)close();
  }

  function conditions(){try{return [...(conditionsExpanded||[])].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||'')));}catch(_){return [];}}
  function activeConditions(){const state=ensureState();state.activeConditions=Array.isArray(state.activeConditions)?state.activeConditions:[];return state.activeConditions;}
  function conditionName(id){return conditions().find(item=>String(item.id)===String(id))?.name||String(id||'Condition');}
  function currentTurn(){return ensureState()?.sessionTurnStateV246;}
  function currentConcentration(){return currentTurn()?.concentration;}

  function renderDock(){document.getElementById('deckV233SessionDock')?.remove();return null;}

  function ensureDialog(){
    let dialog=document.getElementById('deckV233SessionActionSheet');
    if(!dialog){dialog=document.createElement('dialog');dialog.id='deckV233SessionActionSheet';document.body.append(dialog);}
    dialog.className='deck-v241-session-pill deck-v246-session-pill';
    dialog.setAttribute('aria-labelledby','deckV233SessionActionTitle');
    if(!dialog.querySelector('#deckV233SessionActionBody'))dialog.innerHTML='<div class="deck-v241-pill-head"><strong id="deckV233SessionActionTitle">Session Action</strong><button class="deck-v241-pill-close" type="button" data-v233-session-close aria-label="Close">×</button></div><div id="deckV233SessionActionBody"></div>';
    if(!dialog.dataset.v246Bound){
      dialog.dataset.v246Bound='true';
      dialog.addEventListener('close',()=>{currentAction='';pendingConcentration=null;pendingCast=null;pendingSaveDc=0;renderDock();updateScrollTopOffset();});
    }
    return dialog;
  }

  function durationRounds(label){
    const text=String(label||'').toLowerCase();let m=text.match(/(\d+)\s*round/);if(m)return Number(m[1]);m=text.match(/(\d+)\s*minute/);if(m)return Number(m[1])*10;m=text.match(/(\d+)\s*hour/);if(m)return Number(m[1])*600;return null;
  }

  function dockEditorBody(){
    const state=ensureState();const selected=state.sessionQuickActionsV246;
    const options=Object.entries(ACTIONS).map(([id,item])=>`<option value="${esc(id)}">${esc(item.label)}</option>`).join('');
    return `<div class="deck-v246-sheet-section"><div class="deck-v246-sheet-head"><strong>Three per-character actions</strong><small>The current compact three-button dock is preserved.</small></div><div class="deck-v246-dock-editor">${selected.map((id,index)=>`<label class="deck-v246-dock-slot"><span>Slot ${index+1}</span><select data-v246-dock-slot="${index}">${options.replace(`value="${esc(id)}"`,`value="${esc(id)}" selected`)}</select></label>`).join('')}</div><div class="deck-v246-action-grid"><button class="deck-v246-action-button" data-v246-dock-reset><strong>Reset</strong><small>Roll · Condition · Rest</small></button><button class="deck-v246-action-button is-success" data-v246-dock-save><strong>Save Dock</strong><small>Store for this character</small></button></div></div>`;
  }

  function rollBody(){return '<div class="deck-v241-session-options deck-v241-session-options--roll"><button type="button" class="deck-v241-session-option" data-v246-roll="initiative"><strong>Initiative</strong><small>Roll initiative</small></button><button type="button" class="deck-v241-session-option" data-v246-roll="attack"><strong>Attack</strong><small>Current attack</small></button><button type="button" class="deck-v241-session-option" data-v246-roll="damage"><strong>Damage</strong><small>Current damage</small></button><button type="button" class="deck-v241-session-option" data-v246-roll="heal"><strong>Heal</strong><small>Healing roll</small></button></div>';}
  function conditionBody(){
    const active=new Set(activeConditions().map(item=>String(item.id)));const list=conditions();
    return list.length?`<div class="deck-v241-condition-options" role="listbox" aria-label="Conditions" aria-multiselectable="true">${list.map(item=>`<button type="button" class="deck-v241-condition-option" role="option" data-v246-condition-toggle="${esc(item.id)}" aria-pressed="${active.has(String(item.id))}" aria-selected="${active.has(String(item.id))}"><span>${esc(item.name)}</span></button>`).join('')}</div>`:'<div class="deck-v241-condition-empty">No conditions are available.</div>';
  }

  function castSpellBody(){
    const rows=character.preparedSpells();
    return rows.length ? `<div class="deck-v246-spell-list">${rows.map(row=>spellActionRow(row,'data-v246-cast-spell','Cast',row.level?`Level ${row.level}`:'Cantrip',row.key)).join('')}</div>`
      : '<p class="deck-v246-empty">Prepare a spell in Spellcasting to cast it here.</p>';
  }
  function castPreviewBody(){
    const spell=pendingCast.spell;
    const pools=character.spellPools().filter(pool=>pool.level>=spell.level&&pool.slots.includes(true));
    const slots=spell.level===0?'<p>Cantrip · No slot required</p>':pools.length?`<label>Spell slot<select name="slot">${pools.map(pool=>`<option value="${pool.kind}:${pool.level}">${pool.kind==='pact'?'Pact · ':''}Level ${pool.level} · ${pool.slots.filter(Boolean).length} available</option>`).join('')}</select></label>`:'<p>No eligible spell slots are available.</p>';
    const details=spell.concentration===undefined?'<label>Concentration<select name="concentration"><option value="no">No</option><option value="yes">Yes</option></select></label>':'';
    const replaces=pendingCast.expectedConcentration&&spell.concentration!==false?`<p class="deck-v246-warning">${spell.concentration?'This cast replaces':'If you select concentration, this cast replaces'} ${esc(pendingCast.expectedConcentration)}.</p>`:'';
    return `<form class="deck-session-action-form" data-session-cast>${slots}${details}${replaces}<p role="status" data-session-action-status hidden></p><button type="submit" class="deck-v327-init-button is-primary" ${spell.level>0&&!pools.length?'disabled':''}>Confirm cast</button></form>`;
  }
  function openCast(key,opener){
    const spell=character.preparedSpells().find(row=>row.key===key);
    if(!spell)return;
    pendingCast={spell,characterId:character.getActiveId(),expectedConcentration:currentConcentration()?.name||''};
    render('confirmCast',opener);
  }
  function hpActionBody(action){
    return `<form class="deck-session-action-form" data-session-hp="${action}"><label>${action==='damage'?'Damage taken':'Healing received'}<input name="amount" type="number" inputmode="numeric" min="1" max="99999" required></label><p role="status" data-session-action-status hidden></p><button type="submit" class="deck-v327-init-button is-primary">Apply ${action==='damage'?'damage':'healing'}</button></form>`;
  }
  function submitAction(event){
    const form=event.target;
    if(!form.matches?.('[data-session-cast],[data-session-hp]'))return;
    event.preventDefault();
    if(!isActive()||!form.closest('dialog[open]')||form.querySelector('button[type="submit"]').disabled)return;
    const data=new FormData(form);
    let message;
    if(form.hasAttribute('data-session-cast')){
      if(!pendingCast)return;
      const {spell,characterId,expectedConcentration}=pendingCast;
      const [kind,level]=String(data.get('slot')||'').split(':');
      const result=character.commands.castSpell({characterId,key:spell.key,kind,level:Number(level),expectedConcentration,concentration:data.get('concentration')==='yes'});
      if(result)message=`Cast ${result.name}${result.level?` at level ${result.level}`:''}.`;
    }else{
      const amount=Number(data.get('amount')),action=form.dataset.sessionHp;
      if(!Number.isInteger(amount)||amount<1||amount>99999)return;
      const success=action==='damage'?character.commands.damage({amount,absorbTemp:true}):character.commands.heal({amount});
      if(success){
        if(action==='damage'&&currentConcentration()?.name){offerConSave(amount);return;}
        message=action==='damage'?`Took ${amount} damage.`:`Applied ${amount} healing.`;
      }
    }
    if(message){
      form.querySelector('button[type="submit"]').disabled=true;
      pendingCast=null;close();toast(message);
    }else{
      const status=form.querySelector('[data-session-action-status]');
      status.hidden=false;status.textContent='Could not save this action. Check the current character and resources, then try again.';
    }
  }

  function spellActionRow(row,action,label,note=row.duration||'Duration not listed',value=row.name){
    const edition=row.edition||ensureState().rulesVersion,name=window.DeckReferences?.spellButton(row.name,{edition,id:row.id,kind:row.kind})||`<strong>${esc(row.name)}</strong>`;
    return `<div class="deck-v246-spell-row"><span>${name}<small>${esc(note)}</small></span><button type="button" class="deck-spell-reference-cast" ${action}="${esc(value)}">${esc(label)}</button></div>`;
  }
  function concentrationBody(){
    const concentration=currentConcentration();const concentrationSpells=character.preparedSpells().filter(row=>row.concentration);
    if(pendingConcentration){
      return `<div class="deck-v246-sheet-section"><div class="deck-v246-warning"><strong>Replace concentration?</strong><br>Starting <strong>${esc(pendingConcentration.name)}</strong> will end <strong>${esc(concentration.name)}</strong>.</div><div class="deck-v246-action-grid"><button class="deck-v246-action-button" data-v246-con-keep><strong>Keep Current</strong><small>${esc(concentration.name)}</small></button><button class="deck-v246-action-button is-danger" data-v246-con-replace><strong>Replace</strong><small>Start ${esc(pendingConcentration.name)}</small></button></div></div>`;
    }
    if(concentration.name){
      const rounds=concentration.roundsRemaining===null?'Not tracked':`${concentration.roundsRemaining} round${concentration.roundsRemaining===1?'':'s'} left`;
      return `<div class="deck-v246-sheet-section"><div class="deck-v246-sheet-head"><strong>${esc(concentration.name)}</strong><small>${esc(concentration.durationLabel||rounds)}</small></div><div class="deck-v246-result">${esc(rounds)}${currentTurn().lastConcentrationSave?` · ${esc(currentTurn().lastConcentrationSave)}`:''}</div><div class="deck-v246-inline-fields"><label class="deck-v246-field"><span>Damage taken</span><input id="deckV246ConDamage" type="number" min="0" inputmode="numeric" value="0"></label><label class="deck-v246-field"><span>Save DC</span><input id="deckV246ConDc" type="number" min="10" value="${Math.max(10,pendingSaveDc||10)}"></label></div><div class="deck-v246-action-grid"><button class="deck-v246-action-button" data-v246-con-save><strong>Roll CON Save</strong><small>DC ${Math.max(10,pendingSaveDc||10)}</small></button><button class="deck-v246-action-button" data-v246-con-damage><strong>Apply Damage</strong><small>Reduce HP and roll</small></button><button class="deck-v246-action-button" data-v246-con-round="-1"><strong>−1 Round</strong><small>Advance duration</small></button><button class="deck-v246-action-button is-danger" data-v246-con-end><strong>End</strong><small>Stop concentration</small></button></div>${concentrationSpells.length?`<details><summary>Replace with another concentration spell</summary><div class="deck-v246-spell-list">${concentrationSpells.map(row=>spellActionRow(row,'data-v246-start-concentration','Replace')).join('')}</div></details>`:''}</div>`;
    }
    return `<div class="deck-v246-sheet-section"><div class="deck-v246-sheet-head"><strong>No active concentration</strong><small>Choose a prepared spell or enter one manually.</small></div>${concentrationSpells.length?`<div class="deck-v246-spell-list">${concentrationSpells.map(row=>spellActionRow(row,'data-v246-start-concentration','Start')).join('')}</div>`:'<div class="deck-v246-empty">No prepared concentration spells were detected.</div>'}<div class="deck-v246-inline-fields"><label class="deck-v246-field"><span>Manual spell/effect</span><input id="deckV246ConName" placeholder="Concentration effect"></label><label class="deck-v246-field"><span>Rounds</span><input id="deckV246ConRounds" type="number" min="0" placeholder="Optional"></label></div><button class="deck-v246-action-button is-success" data-v246-con-manual><strong>Start Concentration</strong><small>Track the manual effect</small></button></div>`;
  }

  function deathSavesBody(){
    const state=ensureState();const successes=clamp(state.deathSaveSuccesses,0,3),failures=clamp(state.deathSaveFailures,0,3);
    const boxes=(type,count)=>[1,2,3].map(index=>`<button class="deck-v246-action-button ${count>=index?'is-active':''}" data-v246-death="${type}" data-v246-death-index="${index}"><strong>${index}</strong><small>${count>=index?'Marked':'Clear'}</small></button>`).join('');
    return `<div class="deck-v246-sheet-section"><div class="deck-v246-sheet-head"><strong>Death Saves</strong><small>Success ${successes}/3 · Failure ${failures}/3</small></div><span class="deck-v246-field"><span>Successes</span></span><div class="deck-v246-action-grid deck-v246-action-grid--three">${boxes('success',successes)}</div><span class="deck-v246-field"><span>Failures</span></span><div class="deck-v246-action-grid deck-v246-action-grid--three">${boxes('failure',failures)}</div><button class="deck-v246-action-button" data-v246-death-reset><strong>Reset Death Saves</strong><small>Clear successes and failures</small></button></div>`;
  }

  function turnBody(){
    const turn=currentTurn();
    return `<div class="deck-v246-sheet-section"><div class="deck-v246-sheet-head"><strong>Round ${turn.roundCount} · Turn ${turn.turnCount}</strong><small>Next Turn and Next Round reset reaction and enabled once-per-turn trackers.</small></div><div class="deck-v246-toggle-row"><span><strong>Reaction</strong><small>${turn.reactionAvailable?'Available':'Spent'}</small></span><button data-v246-reaction-toggle>${turn.reactionAvailable?'Spend':'Restore'}</button></div>${turn.trackers.map(item=>`<div class="deck-v246-toggle-row"><span><strong>${esc(item.label)}</strong><small>${item.enabled?(item.used?'Used this turn':'Available this turn'):'Hidden'}</small></span><button data-v246-tracker-toggle="${esc(item.id)}" ${item.enabled?'':'disabled'}>${item.used?'Reset':'Mark Used'}</button></div>`).join('')}<div class="deck-v246-action-grid"><button class="deck-v246-action-button is-success" data-v246-next-turn><strong>Next Turn</strong><small>Reset turn state</small></button><button class="deck-v246-action-button is-success" data-v246-next-round><strong>Next Round</strong><small>Reset and advance duration</small></button></div><details><summary>Edit tracker labels</summary><div class="deck-v246-dock-editor">${turn.trackers.map(item=>`<label class="deck-v246-field"><span>${esc(item.id)}</span><input data-v246-tracker-label="${esc(item.id)}" value="${esc(item.label)}"></label>`).join('')}<button class="deck-v246-action-button" data-v246-tracker-label-save><strong>Save Labels</strong><small>Store for this character</small></button></div></details></div>`;
  }

  function hitDiceGroups(){
    let groups=[];
    try{groups=(getCharacterHitDiceGroups?.()||[]).map(group=>({die:Number(group.die),count:Number(group.count)||0,classes:Array.isArray(group.classes)?group.classes:[]})).filter(group=>group.die&&group.count);}catch(_){}
    if(groups.length)return groups;
    String(ensureState()?.hitDice||'').replace(/(\d+)d(\d+)/gi,(_,count,die)=>{groups.push({die:Number(die),count:Number(count),classes:[]});return _;});
    return groups;
  }
  function spentFor(die){return Math.max(0,Number(ensureState()?.hitDiceSpentV246?.[String(die)])||0);}
  function availableDice(group){return Math.max(0,group.count-spentFor(group.die));}
  function relevantResources(type){
    const state=ensureState(),uses=Array.isArray(state?.limitedUsesV114)?state.limitedUsesV114:[];
    if(type==='short')return uses.filter(item=>String(item.reset||'')==='Short Rest'&&(Number(item.current)||0)>0);
    return uses.filter(item=>['Short Rest','Long Rest'].includes(String(item.reset||''))&&(Number(item.current)||0)>0);
  }
  function unaffectedRestResources(){const state=ensureState(),uses=Array.isArray(state?.limitedUsesV114)?state.limitedUsesV114:[];return uses.filter(item=>!['Short Rest','Long Rest'].includes(String(item.reset||''))&&(Number(item.current)||0)>0);}
  function countSpentSlots(){
    let count=0;const uses=ensureState()?.spellSlotUses;if(uses&&typeof uses==='object')Object.values(uses).forEach(row=>{if(Array.isArray(row))row.forEach(value=>{if(value===false)count++;});});return count;
  }
  function countSpentClassResources(){
    let count=0;const resources=ensureState()?.classResourcesV88;if(resources&&typeof resources==='object')Object.values(resources).forEach(row=>{if(Array.isArray(row))row.forEach(value=>{if(value===false)count++;});});return count;
  }

  function restChoiceBody(){
    return `<div class="deck-v241-session-options deck-v241-session-options--rest"><button type="button" class="deck-v241-session-option" data-v246-rest-preview="short"><strong>Short Rest</strong><small>Preview resources and choose Hit Dice</small></button><button type="button" class="deck-v241-session-option" data-v246-rest-preview="long"><strong>Long Rest</strong><small>Preview every recovery before applying</small></button></div>${canUndoRest()?'<button class="deck-v246-action-button" data-v246-rest-undo><strong>Undo Last Rest</strong><small>Restore the previous tracked state</small></button>':''}`;
  }
  function shortRestPreview(){
    const groups=hitDiceGroups();const resources=relevantResources('short');const conditionsCount=activeConditions().length;
    return `<div class="deck-v246-sheet-section"><div class="deck-v246-sheet-head"><strong>Short Rest Preview</strong><small>Nothing changes until Apply.</small></div><ul class="deck-v246-preview-list"><li>${resources.length?`${resources.length} Short-Rest resource${resources.length===1?'':'s'} will be restored: ${esc(resources.map(item=>item.name||'Resource').join(', '))}`:'No spent Short-Rest resources are currently tracked.'}</li><li class="is-unchanged">HP changes only through the Hit Dice selected below.</li><li class="is-unchanged">${conditionsCount?`${conditionsCount} active condition${conditionsCount===1?' remains':'s remain'} unchanged.`:'No active conditions are tracked.'}</li><li class="is-unchanged">Concentration and death saves are unaffected.</li></ul>${groups.length?`<div class="deck-v246-sheet-section"><div class="deck-v246-sheet-head"><strong>Hit Dice</strong><small>CON ${signed(getConModifier())}; spent dice are tracked per character.</small></div>${groups.map(group=>`<label class="deck-v246-dice-row"><span><strong>d${group.die}</strong><small>${availableDice(group)} available · ${spentFor(group.die)} spent of ${group.count}</small></span><input class="deck-v246-number" data-v246-spend-die="${group.die}" type="number" min="0" max="${availableDice(group)}" value="0"></label>`).join('')}</div>`:'<div class="deck-v246-warning">No class Hit Dice pool is available for this character.</div>'}<div class="deck-v246-action-grid"><button class="deck-v246-action-button" data-v246-rest-back><strong>Back</strong><small>Choose rest type</small></button><button class="deck-v246-action-button is-success" data-v246-rest-apply="short"><strong>Apply Short Rest</strong><small>Restore and roll selected dice</small></button></div></div>`;
  }
  function longRestPreview(){
    const state=ensureState(),groups=hitDiceGroups(),resources=relevantResources('long'),unaffected=unaffectedRestResources(),slots=countSpentSlots(),classResources=countSpentClassResources();
    const total=groups.reduce((sum,g)=>sum+g.count,0),totalSpent=groups.reduce((sum,g)=>sum+spentFor(g.die),0),is2014=state.rulesVersion==='2014',allowance=is2014?Math.max(1,Math.floor(total/2)):totalSpent;
    let remaining=Math.min(totalSpent,allowance);const defaults={};groups.forEach(group=>{const recover=Math.min(spentFor(group.die),remaining);defaults[group.die]=recover;remaining-=recover;});
    const concentration=currentConcentration()?.name;
    return `<div class="deck-v246-sheet-section"><div class="deck-v246-sheet-head"><strong>Long Rest Preview</strong><small>${is2014?'2014 Hit Dice recovery':'2024 Hit Point Dice recovery'}</small></div><ul class="deck-v246-preview-list"><li>HP ${Number(state.currentHp)||0} → ${Math.max(0,Number(state.maxHp)||0)}; Temporary HP ${Number(state.tempHp)||0} → 0.</li><li>${resources.length?`${resources.length} spent Short/Long-Rest Limited Use entr${resources.length===1?'y':'ies'} will reset.`:'No spent Short/Long-Rest Limited Use entries are tracked.'}</li>${unaffected.length?`<li class="is-unchanged">${unaffected.length} Dawn/Manual resource entr${unaffected.length===1?'y remains':'ies remain'} unchanged.</li>`:''}<li>${slots?`${slots} expended spell slot${slots===1?'':'s'} will restore.`:'No expended spell slots are detected.'}</li><li>${classResources?`${classResources} tracked class-resource use${classResources===1?'':'s'} will restore.`:'No spent class-resource boxes are detected.'}</li><li>Death saves will clear; reaction and once-per-turn trackers will reset.</li><li class="${concentration?'is-warning':'is-unchanged'}">${concentration?`Concentration on ${esc(concentration)} will end.`:'No concentration effect is active.'}</li><li class="is-unchanged">${activeConditions().length?`${activeConditions().length} active condition${activeConditions().length===1?' remains':'s remain'} unchanged.`:'No active conditions are tracked.'}</li></ul>${totalSpent?`<div class="deck-v246-sheet-section"><div class="deck-v246-sheet-head"><strong>Hit Dice Recovery</strong><small>${is2014?`Recover up to ${Math.min(totalSpent,allowance)} of ${totalSpent} spent dice.`:`Recover all ${totalSpent} spent dice.`}</small></div>${groups.filter(group=>spentFor(group.die)>0).map(group=>`<label class="deck-v246-dice-row"><span><strong>d${group.die}</strong><small>${spentFor(group.die)} spent of ${group.count}</small></span><input class="deck-v246-number" data-v246-recover-die="${group.die}" type="number" min="0" max="${spentFor(group.die)}" value="${is2014?defaults[group.die]:spentFor(group.die)}" ${is2014?'':'readonly'}></label>`).join('')}</div>`:'<div class="deck-v246-result">No spent Hit Dice are tracked by the new rest system.</div>'}<label class="deck-v246-field"><span>Exhaustion handling</span><select id="deckV246ExhaustionMode"><option value="one" ${state.restPreferencesV246.exhaustionMode==='one'?'selected':''}>Reduce by 1</option><option value="none" ${state.restPreferencesV246.exhaustionMode==='none'?'selected':''}>Leave unchanged</option><option value="clear" ${state.restPreferencesV246.exhaustionMode==='clear'?'selected':''}>Clear all</option></select></label><div class="deck-v246-action-grid"><button class="deck-v246-action-button" data-v246-rest-back><strong>Back</strong><small>Choose rest type</small></button><button class="deck-v246-action-button is-success" data-v246-rest-apply="long"><strong>Apply Long Rest</strong><small>Commit the previewed changes</small></button></div></div>`;
  }

  function bodyFor(action){
    if(action==='confirmCast')return castPreviewBody();if(action==='damage'||action==='heal')return hpActionBody(action);if(action==='roll')return rollBody();if(action==='condition')return conditionBody();if(action==='rest')return restChoiceBody();if(action==='customize')return dockEditorBody();if(action==='castSpell')return castSpellBody();if(action==='concentration')return concentrationBody();if(action==='deathSaves')return deathSavesBody();if(action==='endTurn')return turnBody();return '<div class="deck-v246-empty">No additional controls are required for this action.</div>';
  }

  function render(action,opener=document.activeElement){
    const dialog=ensureDialog();currentAction=action;
    const title=action==='confirmCast'?`Cast ${pendingCast.spell.name}`:action==='customize'?'Customize Session Dock':ACTIONS[action]?.label||'Session Action';
    dialog.querySelector('#deckV233SessionActionTitle').textContent=title;
    dialog.querySelector('#deckV233SessionActionBody').innerHTML=bodyFor(action);
    renderDock();
    if(!dialog.open)window.DeckOverlays.open(dialog,{kind:'session-action',opener,modal:['confirmCast','damage','heal'].includes(action),initialFocus:dialog.querySelector('select,input')||dialog.querySelector('[data-v233-session-close]')});
    else if(action==='confirmCast')dialog.querySelector('select,button[type="submit"]:not([disabled])')?.focus({preventScroll:true});
    updateScrollTopOffset();
  }
  function close(){const dialog=document.getElementById('deckV233SessionActionSheet');if(dialog?.open)window.DeckOverlays.close(dialog,{reason:'session-action'});else currentAction='';}
  function closeCompendium(){try{window.DeckMobileShellV204?.closeCompendiumPill?.();}catch(_){}document.body.classList.remove('deck-v241-compendium-pill-open');}
  function open(action){if(!isActive())return;closeCompendium();if(currentAction===action&&ensureDialog().open){close();return;}if(action==='attack'||action==='initiative'){render('roll');handleRoll(action);return;}if(action==='reaction'){toggleReaction();return;}if(action==='note'){focusNote();return;}render(action);}

  function healingRoll(){let formula='1d8';const candidate=String(ensureState()?.damageDice||'').trim();if(/^\d+d\d+(?:\s*[+-]\s*\d+)?$/i.test(candidate))formula=candidate;const match=formula.match(/^(\d+)d(\d+)(?:\s*([+-])\s*(\d+))?$/i);const count=Math.max(1,Number(match?.[1])||1),sides=Math.max(4,Number(match?.[2])||8),modifier=(match?.[3]==='-'?-1:1)*(Number(match?.[4])||0),state=ensureState();close();if(typeof window.deckV250OpenDiceRoll==='function'){window.deckV250OpenDiceRoll({title:'Healing Roll',explain:'Roll healing dice and preview the resulting HP without automatically applying it.',rows:[{id:'healing-dice',label:'Healing dice',note:`${formula}${modifier?` with ${signed(modifier)} modifier`:''}.`,count,sides,min:1,max:40}],context:{kind:'healing',modifier,beforeHp:Number(state?.currentHp)||0,maxHp:Number(state?.maxHp)||0}},(vals,info)=>toast(`Healing roll: ${info.presentation.total}`));return;}let total=modifier;for(let i=0;i<count;i++)total+=rollDie(sides);toast(`Healing roll ${formula}: ${total}`);}
  function handleRoll(kind){
    if(kind==='heal'){healingRoll();return;}
    if(kind==='initiative'){const modifier=getAbilityModifier(ensureState().abilities?.dex)+(Number(ensureState().initiativeBonus)||0);const die=rollDie(20);showRollResult('Initiative',die+modifier,`d20 ${die} ${signed(modifier)}`);return;}
    const result=window.DeckApp.service('characterRolls')?.[kind]?.();
    if(!result)return;
    const label=kind==='attack'?'Attack':'Damage';
    showRollResult(label,result.total,`${result.detail}${kind==='attack'?' '+signed(result.mod):' '+result.type}`);
  }
  function showRollResult(label,total,detail){
    const body=ensureDialog().querySelector('#deckV233SessionActionBody');
    let result=body.querySelector('[data-session-roll-result]');
    if(!result){result=document.createElement('p');result.dataset.sessionRollResult='';result.className='deck-v246-result';result.setAttribute('role','status');body.append(result);}
    result.textContent=`${label} · ${total} (${detail})`;
  }

  function toggleCondition(id,option){const active=activeConditions().some(item=>String(item.id)===String(id));character?.commands?.condition?.({action:active?'remove':'add',id,duration:''});const next=!active;const row=option||document.querySelector(`[data-v246-condition-toggle="${CSS.escape(String(id))}"]`);if(row){row.setAttribute('aria-pressed',next?'true':'false');row.setAttribute('aria-selected',next?'true':'false');row.focus({preventScroll:true});}toast(`${conditionName(id)} ${next?'added':'removed'}.`);return next;}

  function getConModifier(){const state=ensureState();try{return typeof getAbilityModifier==='function'?getAbilityModifier(state.abilities?.con):Math.floor(((Number(state.abilities?.con)||10)-10)/2);}catch(_){return Math.floor(((Number(state.abilities?.con)||10)-10)/2);}}
  function getPb(){try{return typeof getCharacterProficiencyBonus==='function'?getCharacterProficiencyBonus():2;}catch(_){return 2;}}
  function conSaveModifier(){const state=ensureState();return getConModifier()+(Array.isArray(state.saveProficiencies)&&state.saveProficiencies.includes('con')?getPb():0);}
  function startConcentration(name){
    const row=character.preparedSpells().find(item=>normalizeName(item.name)===normalizeName(name));
    const next={name:String(name||row?.name||'Concentration'),spellId:String(row?.spellId||''),durationLabel:String(row?.duration||''),roundsRemaining:durationRounds(row?.duration)};
    const current=currentConcentration();
    if(current?.name&&normalizeName(current.name)!==normalizeName(next.name)){pendingConcentration=next;render('concentration');return;}
    character?.commands?.concentration?.({...next,action:'start'});pendingConcentration=null;toast(`Concentration started: ${next.name}.`);render('concentration');
  }
  function manualConcentration(){const name=String(document.getElementById('deckV246ConName')?.value||'').trim();if(!name){toast('Enter a spell or effect name.');return;}const roundsRaw=document.getElementById('deckV246ConRounds')?.value;const rounds=roundsRaw===''?null:Math.max(0,Number(roundsRaw)||0);const current=currentConcentration();const next={name,spellId:'',durationLabel:rounds===null?'':`${rounds} rounds`,roundsRemaining:rounds};if(current.name&&normalizeName(current.name)!==normalizeName(name)){pendingConcentration=next;render('concentration');return;}character?.commands?.concentration?.({...next,action:'start'});toast(`Concentration started: ${name}.`);render('concentration');}
  function replaceConcentration(){if(!pendingConcentration)return;const next=pendingConcentration;pendingConcentration=null;character?.commands?.concentration?.({...next,action:'start'});toast(`Concentration replaced with ${next.name}.`);render('concentration');}
  function endConcentration(message='Concentration ended.'){character?.commands?.concentration?.({action:'end'});pendingConcentration=null;pendingSaveDc=0;toast(message);render('concentration');}
  function rollConSave(dc){dc=Math.max(10,Number(dc)||10);const die=rollDie(20),mod=conSaveModifier(),total=die+mod,success=total>=dc,old=currentConcentration().name;currentTurn().lastConcentrationSave=`CON save ${die} ${signed(mod)} = ${total} vs DC ${dc} · ${success?'Success':'Failure'}`;commit('',{});if(!success){character?.commands?.concentration?.({action:'end'});toast(`${old||'Concentration'} ended after a failed save.`);}else toast(`Concentration save succeeded: ${total} vs DC ${dc}.`);pendingSaveDc=0;render('concentration');}
  function applyConDamage(){const amount=Math.max(0,Number(document.getElementById('deckV246ConDamage')?.value)||0);if(!amount){toast('Enter the damage taken.');return;}const temp=Math.max(0,Number(ensureState().tempHp)||0),absorbed=Math.min(temp,amount);character?.commands?.damage?.({amount,absorbTemp:true});pendingSaveDc=Math.max(10,Math.floor(amount/2));toast(`Took ${amount} damage${absorbed?` (${absorbed} absorbed by Temporary HP)`:''}. Roll concentration DC ${pendingSaveDc}.`);render('concentration');}
  function offerConSave(amount){if(!currentConcentration()?.name||!(Number(amount)>0))return;pendingSaveDc=Math.max(10,Math.floor(Number(amount)/2));render('concentration');toast(`Concentration check available: DC ${pendingSaveDc}.`);}
  function tickConcentration(){const concentration=currentConcentration();if(Number.isFinite(concentration.roundsRemaining)){const name=concentration.name,ends=concentration.roundsRemaining<=1;character?.commands?.concentration?.({action:'advance'});if(ends)toast(`${name} duration ended.`);}}

  function toggleReaction(){const turn=currentTurn();turn.reactionAvailable=!turn.reactionAvailable;commit(`Reaction ${turn.reactionAvailable?'restored':'spent'}.`);if(currentAction==='endTurn')render('endTurn');}
  function resetTurn({round=false}={}){const turn=currentTurn();turn.reactionAvailable=true;turn.trackers.forEach(item=>{if(item.enabled)item.used=false;});if(round){turn.roundCount+=1;turn.turnCount=1;tickConcentration();}else turn.turnCount+=1;commit(round?'Next round started.':'Next turn started.');render('endTurn');}
  function focusNote(){close();const note=document.querySelector('#deckV125SessionSheet [data-v125-session-note]');if(note){note.scrollIntoView({block:'center',behavior:document.documentElement.dataset.deckMotion==='none'?'auto':'smooth'});note.focus({preventScroll:true});}else toast('Session Notes are not available.');}

  function canUndoRest(){return ['short-rest','long-rest'].includes(character.latestAction());}
  function undoRest(){if(!canUndoRest()||!character.commands.undo(character.latestAction())){toast('No rest is available to undo.');return;}toast('Last rest undone.');window.renderCharacterSessionPanelV125?.();render('rest');}
  function rollSelectedHitDice(){
    const state=ensureState(),groups=hitDiceGroups(),con=getConModifier(),spend=[];let healing=0;const results=[];
    groups.forEach(group=>{const input=document.querySelector(`[data-v246-spend-die="${CSS.escape(String(group.die))}"]`);const count=clamp(input?.value,0,availableDice(group));let groupHealing=0;for(let index=0;index<count;index++){const die=rollDie(group.die),gain=Math.max(0,die+con);healing+=gain;groupHealing+=gain;results.push(`d${group.die} ${die}${signed(con)}=${gain}`);}if(count)spend.push({die:group.die,count,healing:groupHealing});});
    const before=Number(state.currentHp)||0,max=Math.max(0,Number(state.maxHp)||0),healed=max?Math.min(max,before+healing)-before:healing;return {count:results.length,healed,results,spend,log:results.length?`${results.join(' | ')} · healed ${healed} HP (${before} → ${before+healed})`:''};
  }
  function applyShortRest(){const dice=rollSelectedHitDice();const ok=character?.commands?.rest?.({type:'short',hitDiceSpend:dice.spend,hitDiceRollLog:dice.log});if(ok)toast(`Short Rest applied${dice.count?`; ${dice.count} Hit Dice healed ${dice.healed} HP`:''}.`);window.renderCharacterSessionPanelV125?.();render('rest');}
  function applyLongRest(){
    const state=ensureState(),groups=hitDiceGroups(),is2014=state.rulesVersion==='2014',total=groups.reduce((sum,g)=>sum+g.count,0),totalSpent=groups.reduce((sum,g)=>sum+spentFor(g.die),0),allowance=is2014?Math.max(1,Math.floor(total/2)):totalSpent;
    const recoverEntries=groups.map(group=>{const input=document.querySelector(`[data-v246-recover-die="${CSS.escape(String(group.die))}"]`);return {die:group.die,count:clamp(input?.value,0,spentFor(group.die))};});
    if(is2014&&recoverEntries.reduce((sum,item)=>sum+item.count,0)>Math.min(totalSpent,allowance)){toast(`Choose no more than ${Math.min(totalSpent,allowance)} Hit Dice to recover.`);return;}
    const mode=String(document.getElementById('deckV246ExhaustionMode')?.value||state.restPreferencesV246.exhaustionMode),ok=character?.commands?.rest?.({type:'long',hitDiceRecovery:recoverEntries,hitDicePoolTotal:total,exhaustionMode:mode});if(ok)toast('Long Rest applied: HP, spell slots, tracked features, reaction, and death saves restored.');window.renderCharacterSessionPanelV125?.();render('rest');
  }

  function saveDock(){const selects=[...document.querySelectorAll('[data-v246-dock-slot]')].sort((a,b)=>Number(a.dataset.v246DockSlot)-Number(b.dataset.v246DockSlot));const ids=selects.map(select=>String(select.value));if(new Set(ids).size!==ids.length){toast('Each dock slot must use a different action.');return;}ensureState().sessionQuickActionsV246=ids;commit('Session dock saved for this character.');close();}
  function saveTrackerLabels(){const turn=currentTurn();document.querySelectorAll('[data-v246-tracker-label]').forEach(input=>{const item=turn.trackers.find(row=>row.id===input.dataset.v246TrackerLabel);const value=String(input.value||'').trim();if(item&&value)item.label=value.slice(0,60);});commit('Turn tracker labels saved.');render('endTurn');}

  function quickActions(state,expanded){
    const turn=state.sessionTurnStateV246;
    const conditions=state.activeConditions?.length||0;
    return `<details class="deck-session-actions" data-session-quick${expanded?' open':''}>
      <summary>Quick actions${window.DeckComponents.cards.chevron('deck-control-chevron')}</summary>
      <div class="deck-session-quick-actions">
        <button type="button" data-v246-strip-action="damage" aria-haspopup="dialog">Damage</button>
        <button type="button" data-v246-strip-action="heal" aria-haspopup="dialog">Heal</button>
        <button type="button" data-v246-strip-action="roll" aria-haspopup="dialog">Roll</button>
        <button type="button" data-v246-strip-action="rest" aria-haspopup="dialog">Rest</button>
        <button type="button" data-v246-strip-action="concentration" aria-haspopup="dialog">Concentration${turn?.concentration?.name?' · '+esc(turn.concentration.name):''}</button>
        <button type="button" data-v246-strip-action="condition" aria-haspopup="dialog">Conditions${conditions?' · '+conditions:''}</button>
        <button type="button" data-v246-strip-action="reaction" aria-pressed="${turn?.reactionAvailable===false}">Reaction ${turn?.reactionAvailable===false?'spent':'ready'}</button>
        ${character.latestAction()==='cast-spell'?'<button type="button" data-session-undo-cast>Undo cast</button>':''}
      </div>
    </details>`;
  }

  function updateScrollTopOffset(){if(!isActive())return;const dialog=document.getElementById('deckV233SessionActionSheet');let px=148;if(dialog?.open){const rect=dialog.getBoundingClientRect();if(rect.height>0)px=Math.max(px,Math.ceil(window.innerHeight-rect.top+10));}document.documentElement.style.setProperty('--deck-v241-scroll-top-open-bottom',`${px}px`);}
  function sync(){renderDock();ensureDialog();const active=isActive();document.body.classList.toggle('deck-v233-session-active',active);if(!active)close();updateScrollTopOffset();}

  function handleClick(event){
    const action=event.target.closest?.('[data-v233-session-action]');if(action){event.preventDefault();event.stopImmediatePropagation();open(action.dataset.v233SessionAction);return true;}
    const strip=event.target.closest?.('[data-v246-strip-action]');if(strip){event.preventDefault();event.stopImmediatePropagation();open(strip.dataset.v246StripAction);return true;}
    if(event.target.closest?.('[data-v233-session-close]')){event.preventDefault();event.stopImmediatePropagation();close();return true;}
    const roll=event.target.closest?.('[data-v246-roll]');if(roll){event.preventDefault();event.stopImmediatePropagation();handleRoll(roll.dataset.v246Roll);return true;}
    const condition=event.target.closest?.('[data-v246-condition-toggle]');if(condition){event.preventDefault();event.stopImmediatePropagation();toggleCondition(condition.dataset.v246ConditionToggle,condition);return true;}
    const preview=event.target.closest?.('[data-v246-rest-preview]');if(preview){event.preventDefault();event.stopImmediatePropagation();const body=document.getElementById('deckV233SessionActionBody');if(body)body.innerHTML=preview.dataset.v246RestPreview==='short'?shortRestPreview():longRestPreview();document.getElementById('deckV233SessionActionTitle').textContent=preview.dataset.v246RestPreview==='short'?'Short Rest Preview':'Long Rest Preview';updateScrollTopOffset();return true;}
    if(event.target.closest?.('[data-v246-rest-back]')){event.preventDefault();event.stopImmediatePropagation();render('rest');return true;}
    const applyRest=event.target.closest?.('[data-v246-rest-apply]');if(applyRest){event.preventDefault();event.stopImmediatePropagation();applyRest.dataset.v246RestApply==='short'?applyShortRest():applyLongRest();return true;}
    if(event.target.closest?.('[data-v246-rest-undo]')){event.preventDefault();event.stopImmediatePropagation();undoRest();return true;}
    if(event.target.closest?.('[data-v246-dock-reset]')){event.preventDefault();event.stopImmediatePropagation();document.querySelectorAll('[data-v246-dock-slot]').forEach((select,index)=>select.value=DEFAULT_DOCK[index]);return true;}
    if(event.target.closest?.('[data-v246-dock-save]')){event.preventDefault();event.stopImmediatePropagation();saveDock();return true;}
    const cast=event.target.closest?.('[data-v246-cast-spell]');
    if(cast){event.preventDefault();event.stopImmediatePropagation();if(isActive())openCast(cast.dataset.v246CastSpell,cast);return true;}
    if(event.target.closest?.('[data-session-undo-cast]')){event.preventDefault();event.stopImmediatePropagation();if(isActive()&&character.commands.undo('cast-spell'))toast('Cast undone.');return true;}
    const start=event.target.closest?.('[data-v246-start-concentration]');if(start){event.preventDefault();event.stopImmediatePropagation();startConcentration(start.dataset.v246StartConcentration);return true;}
    if(event.target.closest?.('[data-v246-con-manual]')){event.preventDefault();event.stopImmediatePropagation();manualConcentration();return true;}
    if(event.target.closest?.('[data-v246-con-keep]')){event.preventDefault();event.stopImmediatePropagation();pendingConcentration=null;render('concentration');return true;}
    if(event.target.closest?.('[data-v246-con-replace]')){event.preventDefault();event.stopImmediatePropagation();replaceConcentration();return true;}
    if(event.target.closest?.('[data-v246-con-end]')){event.preventDefault();event.stopImmediatePropagation();endConcentration();return true;}
    if(event.target.closest?.('[data-v246-con-damage]')){event.preventDefault();event.stopImmediatePropagation();applyConDamage();return true;}
    if(event.target.closest?.('[data-v246-con-save]')){event.preventDefault();event.stopImmediatePropagation();rollConSave(document.getElementById('deckV246ConDc')?.value||pendingSaveDc||10);return true;}
    if(event.target.closest?.('[data-v246-con-round]')){event.preventDefault();event.stopImmediatePropagation();tickConcentration();commit('Concentration duration advanced.');render('concentration');return true;}
    if(event.target.closest?.('[data-v246-reaction-toggle]')){event.preventDefault();event.stopImmediatePropagation();toggleReaction();return true;}
    const tracker=event.target.closest?.('[data-v246-tracker-toggle]');if(tracker){event.preventDefault();event.stopImmediatePropagation();const item=currentTurn().trackers.find(row=>row.id===tracker.dataset.v246TrackerToggle);if(item){item.used=!item.used;commit(`${item.label} ${item.used?'marked used':'reset'}.`);render('endTurn');}return true;}
    if(event.target.closest?.('[data-v246-next-turn]')){event.preventDefault();event.stopImmediatePropagation();resetTurn();return true;}
    if(event.target.closest?.('[data-v246-next-round]')){event.preventDefault();event.stopImmediatePropagation();resetTurn({round:true});return true;}
    if(event.target.closest?.('[data-v246-tracker-label-save]')){event.preventDefault();event.stopImmediatePropagation();saveTrackerLabels();return true;}
    const death=event.target.closest?.('[data-v246-death]');if(death){event.preventDefault();event.stopImmediatePropagation();const key=death.dataset.v246Death==='success'?'deathSaveSuccesses':'deathSaveFailures',index=clamp(death.dataset.v246DeathIndex,1,3),state=ensureState(),value=(Number(state[key])||0)>=index?index-1:index;character?.commands?.deathSaves?.(key==='deathSaveSuccesses'?{successes:value}:{failures:value});toast('Death saves updated.');render('deathSaves');return true;}
    if(event.target.closest?.('[data-v246-death-reset]')){event.preventDefault();event.stopImmediatePropagation();character?.commands?.deathSaves?.({successes:0,failures:0});toast('Death saves cleared.');render('deathSaves');return true;}
    return false;
  }

  function observeDamage(event){const hp=event.target.closest?.('#deckV125SessionSheet [data-v125-hp]');if(!hp)return;const delta=Number(hp.dataset.v125Hp)||0;if(delta<0&&currentConcentration()?.name)requestAnimationFrame(()=>offerConSave(Math.abs(delta)));}

  
  function boot(){
    ensureState();renderDock();ensureDialog();sync();
    const api=window.DeckSessionDockV233||{};Object.assign(api,{ensure:()=>({dock:renderDock(),dialog:ensureDialog()}),sync,open,close,handle:handleClick});window.DeckSessionDockV233=api;
    window.addEventListener('click',event=>{observeDamage(event);handleClick(event);},true);
    document.addEventListener('submit',submitAction,true);
    window.addEventListener('resize',updateScrollTopOffset,{passive:true});
    window.addEventListener('deck:runtime-character-render',()=>requestAnimationFrame(sync),{passive:true});
    window.addEventListener('pageshow',()=>{requestAnimationFrame(sync);},{passive:true});
    document.addEventListener('change',event=>{if(event.target?.id==='deckV246ExhaustionMode'){ensureState().restPreferencesV246.exhaustionMode=event.target.value;commit('',{});}},true);
    requestAnimationFrame(()=>{try{window.renderCharacterSessionPanelV125?.();}catch(_){}sync();});
  }
  window.DeckSessionStateV246={sync,quickActions,open,close,getState:()=>JSON.parse(JSON.stringify(ensureState()?.sessionTurnStateV246||{}))};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
