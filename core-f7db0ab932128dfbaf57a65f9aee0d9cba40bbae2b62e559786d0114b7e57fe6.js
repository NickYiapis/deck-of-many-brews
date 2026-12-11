(()=>{
  'use strict';
  const VERSION=window.DeckRelease.version,session=window.DeckSession,persistence=window.DeckPersistence,controller=new AbortController(),signal=controller.signal;
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const toast=message=>{try{showToast?.(message)}catch(_){}};
  const finite=value=>value!==''&&value!==null&&value!==undefined&&Number.isFinite(Number(value));
  let busy=false,pendingRenderPolicy=null,viewRequest=0,renderedEncounter=null;
  let turnRoster,turnRow;
  const turnObserver=typeof ResizeObserver==='function'?new ResizeObserver(placeTurnMarker):null;
  function placeTurnMarker(){
    if(!turnRoster?.isConnected||!turnRow?.isConnected)return;
    turnRoster.style.setProperty('--deck-turn-y',`${turnRow.offsetTop+8}px`);
    turnRoster.style.setProperty('--deck-turn-height',`${Math.max(0,turnRow.offsetHeight-16)}px`);
  }
  function syncTurnMarker(root){
    const roster=root.querySelector('.deck-v327-init-list');
    const row=roster?.querySelector('[aria-current="step"]');
    if(roster===turnRoster&&row===turnRow){placeTurnMarker();return;}
    turnObserver?.disconnect();
    turnRoster=roster;
    turnRow=row;
    if(roster&&row){
      placeTurnMarker();
      turnObserver?.observe(roster);
      turnObserver?.observe(row);
    }
  }
  function presentTurn(root,prior,active,action){
    syncTurnMarker(root);
    if(!action.startsWith('turn.'))return;
    if(prior.round!==active.round)window.DeckNavigation?.feedbackNode?.(root.querySelector('.deck-v327-round strong'),'value');
    if(prior.activeCombatantId===active.activeCombatantId||!pendingRenderPolicy?.followTurn||!turnRow)return;
    const heading=turnRow.querySelector('.deck-v357-row-main');
    const box=heading.getBoundingClientRect();
    const top=Math.max(16,document.querySelector('.deck-cover-search[data-docked]')?.getBoundingClientRect().bottom+8||0);
    const bottom=document.getElementById('deckV204BottomNav')?.getBoundingClientRect().top||innerHeight;
    if(box.top<top||box.bottom>bottom-8){
      heading.scrollIntoView({block:'center',behavior:window.DeckNavigation?.motionDuration('local')?'smooth':'instant'});
    }
  }
  function characters(){try{return (window.DeckCharacter?.getLibrary?.().characters||[]).filter(row=>!row.archivedAt)}catch(_){return []}}
  function ensure(){let host=document.getElementById('deckV327SessionWorkspace');if(host)return host;const sheet=document.getElementById('deckV125SessionSheet');if(!sheet)return null;host=document.createElement('div');host.id='deckV327SessionWorkspace';host.innerHTML='<nav class="deck-v327-session-tabs" data-deck-subview-tabs aria-label="Session workspace"><button type="button" data-session-view="character">Character</button><button type="button" data-session-view="initiative">Initiative</button></nav><div class="deck-v367-session-status" id="deckV367SessionStatus" role="status" aria-live="polite" aria-atomic="true"></div><section id="deckV327InitiativeRoot" aria-label="Initiative tracker"></section>';sheet.parentNode.insertBefore(host,sheet);return host}
  function controlKey(node){
    if(!node)return'';const row=node.closest?.('[data-combatant]'),prefix=row?`combatant:${row.dataset.combatant}:`:'';
    if(node.matches?.('[data-combatant]'))return`${prefix}row`;
    if(node.matches?.('[data-session-section]'))return`section:${node.dataset.sessionSection}`;
    if(node.matches?.('[data-session-view]'))return`view:${node.dataset.sessionView}`;
    if(node.matches?.('[data-field]'))return`${prefix}field:${node.dataset.field}`;
    if(node.matches?.('[data-hp-amount]'))return`${prefix}hp-amount`;
    if(node.matches?.('[data-action]'))return`${prefix}action:${node.dataset.action}`;
    for(const [selector,key] of [['[data-encounter-name]','encounter-name'],['[data-encounter]','encounter-select'],['[data-character]','character-select'],['[data-template-name]','template-name'],['[data-template]','template-select'],['[data-encounter-notes]','encounter-notes']])if(node.matches?.(selector))return key;
    const form=node.closest?.('form');if(form?.matches?.('[data-add-form]'))return`add:${node.name||node.getAttribute?.('name')||node.type}`;if(form?.matches?.('[data-condition-form]'))return`${prefix}condition:${node.name||node.type}`;if(form?.matches?.('[data-concentration-form]'))return`${prefix}concentration:${node.name||node.type}`;
    if(node.matches?.('summary'))return row?`${prefix}details`:'support-details';return'';
  }
  function draftGroup(node){const row=node.closest?.('[data-combatant]'),id=row?.dataset.combatant||'';if(node.closest?.('[data-add-form]'))return'add';if(node.matches?.('[data-template-name]'))return'template-name';if(node.closest?.('[data-condition-form]'))return`condition:${id}`;if(node.closest?.('[data-concentration-form]'))return`concentration:${id}`;return''}
  function captureUi(root,policy={}){
    if(!root?.children?.length)return null;const discard=new Set(policy.discardDrafts||[]),drafts=[];
    root.querySelectorAll('[data-add-form] input,[data-hp-amount],[data-condition-form] input,[data-condition-form] select,[data-concentration-form] input,[data-concentration-form] select,[data-template-name],[data-template],[data-character],[data-encounter-name],[data-encounter-notes],[data-field]:focus').forEach(node=>{const group=draftGroup(node);if(policy.discardAllDrafts||discard.has(group))return;const key=controlKey(node);if(key&&!drafts.some(row=>row.key===key))drafts.push({key,value:node.value})});
    const active=document.activeElement,focusKey=root.contains?.(active)?controlKey(active):'',selection=focusKey&&typeof active.selectionStart==='number'?{start:active.selectionStart,end:active.selectionEnd,direction:active.selectionDirection}:null;
    const open=policy.discardAllDrafts?[]:[...root.querySelectorAll('details[open]')].map(details=>controlKey(details.querySelector(':scope>summary'))).filter(Boolean);
    const closed=policy.discardAllDrafts?[]:[...root.querySelectorAll('details:not([open])')].map(details=>controlKey(details.querySelector?.(':scope>summary'))).filter(Boolean);
    const reading=!root.hidden&&document.body.dataset.v204Page==='character'&&window.DeckCharacter?.getLibrary()?.mode==='session'&&session.getView()==='initiative';
    return {drafts,closed,focusKey:reading?focusKey:'',selection:reading?selection:null,open,scrollX:reading?window.scrollX||0:null,scrollY:reading?window.scrollY||0:null};
  }
  function restoreUi(root,snapshot){
    if(!snapshot)return;const controls=[...root.querySelectorAll('input,textarea,select,button,summary,[data-combatant][tabindex]')],find=key=>controls.find(node=>controlKey(node)===key);
    for(const draft of snapshot.drafts){const node=find(draft.key);if(node)node.value=draft.value}for(const key of snapshot.closed||[]){const summary=find(key);if(summary?.parentElement?.matches?.('details'))summary.parentElement.open=false}for(const key of snapshot.open){const summary=find(key);if(summary?.parentElement?.matches?.('details'))summary.parentElement.open=true}
    let focus=find(snapshot.focusKey);const closedParent=focus?.closest?.('details:not([open])');if(closedParent)focus=closedParent.querySelector(':scope>summary');if(focus&&focus!==document.activeElement){focus.focus?.({preventScroll:true});if(snapshot.selection&&typeof focus.setSelectionRange==='function')try{focus.setSelectionRange(snapshot.selection.start,snapshot.selection.end,snapshot.selection.direction)}catch(_){}}
    if(snapshot.scrollY!==null&&(Math.abs(window.scrollY-snapshot.scrollY)>1||Math.abs(window.scrollX-snapshot.scrollX)>1))window.scrollTo?.({left:snapshot.scrollX,top:snapshot.scrollY,behavior:'instant'});
  }
  function feedback(message,tone=''){const host=document.getElementById('deckV327SessionWorkspace'),status=document.getElementById('deckV367SessionStatus');host?.toggleAttribute?.('aria-busy',message==='Saving…'||message==='Loading…');if(status){status.textContent=message;status.dataset.tone=tone}}
  function durationLabel(value){if(!value)return'';return value.mode==='timed'?`${value.remaining} · ${value.event.replace('-',' ')}`:'manual'}
  function effectMarkup(item){const conditions=item.conditions.map(value=>`<span class="deck-v357-effect">${esc(value.name)} <small>${esc(durationLabel(value.duration))}</small>${value.duration.mode==='timed'?`<button type="button" data-action="condition-advance" data-effect="${esc(value.id)}" aria-label="Advance ${esc(value.name)} duration">−</button>`:''}<button type="button" data-action="condition-remove" data-effect="${esc(value.id)}" aria-label="Remove ${esc(value.name)}">×</button></span>`).join('');const concentration=item.concentration?`<span class="deck-v357-effect is-concentration">Concentrating: ${esc(item.concentration.name)} <small>${esc(durationLabel(item.concentration.duration))}</small><button type="button" data-action="concentration-end" aria-label="End concentration">×</button></span>`:'';return conditions+concentration}
  const hpFraction=item=>item.maxHp>0?Math.min(1,Math.max(0,item.currentHp/item.maxHp)):0;
  function rowMarkup(item,currentId){
    const record=item.sourceCharacterId?window.DeckCharacter?.getRecord?.(item.sourceCharacterId):null,status=item.sourceCharacterId?(record?'linked':'missing'):'snapshot';
    return `<article id="${esc(`deck-session-combatant-${encodeURIComponent(item.id)}`)}" tabindex="-1" aria-label="${esc(item.name)}${item.id===currentId?' — current turn':''}" ${item.id===currentId?'aria-current="step"':''} class="deck-v327-init-row ${item.id===currentId?'is-current':''}" data-combatant="${esc(item.id)}"><div class="deck-v357-row-main"><label class="deck-session-row-name"><span>Name</span><input class="deck-v327-row-input" aria-label="Name for ${esc(item.name)}" maxlength="80" data-field="name" value="${esc(item.name)}"></label><label class="deck-session-row-initiative"><span>Initiative</span><input class="deck-v327-row-input" type="number" inputmode="numeric" aria-label="Initiative for ${esc(item.name)}" data-field="initiative" value="${item.initiative??''}"></label><span class="deck-v357-vital" role="group" aria-label="Hit points for ${esc(item.name)}: ${item.currentHp} of ${item.maxHp||'unknown maximum'}${item.tempHp?`, ${item.tempHp} temporary`:''}"><small>HP</small><strong>${item.currentHp}/${item.maxHp||'—'}</strong>${item.tempHp?`<span class="deck-session-temp-hp">Temp ${item.tempHp}</span>`:''}${item.maxHp>0?`<span class="deck-combatant-hp-track" aria-hidden="true"><span style="--deck-hp-fraction:${hpFraction(item)}"></span></span>`:''}</span><label class="deck-session-row-armor"><span>AC</span><input class="deck-v327-row-input" type="number" inputmode="numeric" min="0" aria-label="Armor class for ${esc(item.name)}" data-field="armorClass" value="${item.armorClass}"></label></div><div class="deck-v357-row-meta">${item.id===currentId?'<span class="deck-session-current-label">Current turn</span>':''}${item.currentHp===0?'<span class="deck-session-zero-hp">0 HP</span>':''}<span class="deck-v357-link is-${status}">${status}</span>${effectMarkup(item)}</div><div class="deck-v357-fast-controls"><label><span>Amount</span><input class="deck-v327-row-input" type="number" inputmode="numeric" min="1" value="1" data-hp-amount aria-label="HP amount for ${esc(item.name)}"></label><button type="button" class="deck-v327-init-button is-damage" data-action="damage">Damage</button><button type="button" class="deck-v327-init-button is-heal" data-action="heal">Heal</button><button type="button" class="deck-v327-init-button" data-action="temp">Temp HP</button></div>${item.sourceCharacterId?`<div class="deck-v357-link-controls"><button type="button" class="deck-v327-init-button" data-action="refresh-link" ${record?'':'disabled'}>Refresh</button><button type="button" class="deck-v327-init-button" data-action="unlink">Unlink</button>${record?'<button type="button" class="deck-v327-init-button" data-action="open-character">Character</button>':''}</div>`:''}<details class="deck-v357-effects"><summary>Combatant details & effects</summary><div class="deck-v357-hp-overrides"><label>Current HP<input class="deck-v327-init-input" data-field="currentHp" type="number" min="0" value="${item.currentHp}"></label><label>Max HP<input class="deck-v327-init-input" data-field="maxHp" type="number" min="0" value="${item.maxHp}"></label><label>Temp HP<input class="deck-v327-init-input" data-field="tempHp" type="number" min="0" value="${item.tempHp}"></label></div><form data-condition-form><input class="deck-v327-init-input" name="name" required maxlength="80" placeholder="Condition"><input class="deck-v327-init-input" name="remaining" type="number" inputmode="numeric" min="1" placeholder="Duration"><select class="deck-v327-init-select" name="event" aria-label="Condition timing"><option value="manual">Manual</option><option value="start-turn">Start turn</option><option value="end-turn">End turn</option><option value="round">Round</option></select><button class="deck-v327-init-button" type="submit">Add</button></form><form data-concentration-form><input class="deck-v327-init-input" name="name" required maxlength="80" placeholder="Concentration effect"><input class="deck-v327-init-input" name="remaining" type="number" inputmode="numeric" min="1" placeholder="Duration"><select class="deck-v327-init-select" name="event" aria-label="Concentration timing"><option value="manual">Manual</option><option value="start-turn">Start turn</option><option value="end-turn">End turn</option><option value="round">Round</option></select><button class="deck-v327-init-button" type="submit">Start</button></form><textarea class="deck-v327-init-input deck-v357-notes" data-field="notes" maxlength="500" placeholder="Combatant notes">${esc(item.notes)}</textarea><button type="button" class="deck-v327-init-button is-danger" data-action="remove" aria-label="Remove ${esc(item.name)} from encounter">Remove combatant</button></details></article>`
  }
  function turnMarkup(active,current,next,index){
    return `<div class="deck-v327-order-bar"><h3 class="deck-session-encounter-title">${esc(active.name)}</h3><div class="deck-v327-round"><span>Round</span><strong>${active.round}</strong></div><div class="deck-v327-turn" aria-live="polite" aria-atomic="true"><small>${current?`Turn ${index+1} of ${active.combatants.length}`:'Open Encounter setup to add combatants'}</small><button type="button" class="deck-session-current" data-action="current" ${current?'':'disabled'} aria-label="${current?`Show current combatant: ${esc(current.name)}`:'No active combatant'}"><strong>${current?esc(current.name):'No active turn'}</strong>${current?'<span>Show current</span>':''}</button><small>${next?`Next: ${esc(next.name)}${index===active.combatants.length-1?` · Round ${active.round+1}`:''}`:''}</small></div><div class="deck-v327-init-actions deck-v327-order-actions"><button type="button" class="deck-v327-init-button" data-action="previous" aria-keyshortcuts="ArrowLeft" ${active.combatants.length?'':'disabled'}>Previous</button><button type="button" class="deck-v327-init-button" data-action="undo" aria-keyshortcuts="u" ${active.history.length?'':'disabled'}>Undo</button><button type="button" class="deck-v327-init-button is-primary is-turn-primary" data-action="next" aria-keyshortcuts="ArrowRight" ${active.combatants.length?'':'disabled'}>Next Turn</button></div></div>`;
  }
  function logMarkup(active){return `<ol class="deck-v357-log">${active.log.slice(-12).reverse().map(entry=>`<li><time>${esc(new Date(entry.at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}))}</time> ${esc(entry.type.replaceAll('.',' '))}</li>`).join('')||'<li>No actions logged yet.</li>'}</ol>`;}
  function patchEncounter(root,active,current,next,index,snapshot,action){
    const roster=root.querySelector('.deck-v327-init-list'),prior=renderedEncounter;
    if(!roster||prior?.id!==active.id)return false;
    const nodes=new Map([...roster.querySelectorAll(':scope>[data-combatant]')].map(node=>[node.dataset.combatant,node]));
    const previousRows=new Map(prior.combatants.map(row=>[row.id,row]));
    const reordered=active.combatants.some((row,i)=>prior.combatants[i]?.id!==row.id);
    const positions=reordered&&window.DeckNavigation?.motionDuration('local')?
      new Map([...nodes].map(([id,node])=>[id,node.getBoundingClientRect().top])):null;
    if(active.combatants.length)roster.querySelector(':scope>.deck-v327-empty')?.remove();
    active.combatants.forEach((row,i)=>{
      const previous=previousRows.get(row.id);
      let node=nodes.get(row.id);
      nodes.delete(row.id);
      const currentChanged=(row.id===prior.activeCombatantId)!==(row.id===active.activeCombatantId);
      if(!node||JSON.stringify(previous)!==JSON.stringify(row)){
        const fragment=document.createElement('template');
        fragment.innerHTML=rowMarkup(row,active.activeCombatantId);
        const replacement=fragment.content.firstElementChild;
        node?.replaceWith(replacement);
        node=replacement;
        const fill=node.querySelector('.deck-combatant-hp-track > span');
        if(previous&&fill&&hpFraction(previous)!==hpFraction(row)&&window.DeckNavigation?.motionDuration('local')){
          fill.animate?.([{transform:`scaleX(${hpFraction(previous)})`},{transform:`scaleX(${hpFraction(row)})`}],{duration:150,easing:'ease-out'});
        }
      }
      if(currentChanged){
        const selected=row.id===active.activeCombatantId;
        node.classList.toggle('is-current',selected);
        if(selected)node.setAttribute('aria-current','step');
        else node.removeAttribute('aria-current');
        node.setAttribute('aria-label',row.name+(selected?' — current turn':''));
      }
      if(roster.children[i]!==node)roster.insertBefore(node,roster.children[i]||null);
    });
    for(const node of nodes.values())node.remove();
    const count=root.querySelector('[data-session-section="setup"] span');
    count.textContent=`${active.combatants.length} combatant${active.combatants.length===1?'':'s'}`;
    root.querySelector('[data-action="clear"]').disabled=!active.combatants.length;
    if(action==='combatant.add'&&pendingRenderPolicy?.discardDrafts?.includes('add'))root.querySelector('[data-add-form]').reset();
    const turn=root.querySelector('.deck-v327-order-bar'),markup=turnMarkup(active,current,next,index);
    const nextTurn=document.createElement('template');
    nextTurn.innerHTML=markup;
    if(!turn.isEqualNode(nextTurn.content.firstElementChild))turn.replaceWith(nextTurn.content);
    root.querySelector('.deck-v357-log').outerHTML=logMarkup(active);
    restoreUi(root,snapshot);
    presentTurn(root,prior,active,action);
    if(positions)for(const row of roster.children){
      const previous=positions.get(row.dataset.combatant);
      if(previous===undefined)continue;
      const offset=previous-row.getBoundingClientRect().top;
      if(Math.abs(offset)>1)row.animate?.([{translate:`0 ${offset}px`},{translate:'0 0'}],{duration:180,easing:'ease-out'});
    }
    return true;
  }
  function render(event){
    const host=ensure(),root=document.getElementById('deckV327InitiativeRoot');if(!host||!root)return;const view=session.getView(),policy=event?.type==='deck:session-change'?(pendingRenderPolicy||{}):{},snapshot=captureUi(root,policy);const visible=document.body.dataset.v204Page==='character'&&window.DeckCharacter?.getLibrary()?.mode==='session';if(!visible){
      ++viewRequest;
      host.querySelector('[data-session-view="initiative"]').removeAttribute('aria-busy');
    }host.hidden=!visible;host.inert=!visible;host.setAttribute('aria-hidden',String(!visible));root.hidden=!visible||view!=='initiative';root.inert=root.hidden;root.setAttribute('aria-hidden',String(root.hidden));window.DeckCharacterWorkspaceV202?.syncPanels?.();host.querySelectorAll('[data-session-view]').forEach(button=>{const selected=button.dataset.sessionView===view;button.classList.toggle('is-active',selected);button.setAttribute('aria-pressed',String(selected));});if(root.hidden){renderedEncounter=null;return;}
    const state=session.getState();if(!state.initialized){root.innerHTML='<div class="deck-v327-init-panel"><div class="deck-v327-empty">Open Initiative to load your saved encounters.</div></div>';return}
    const active=state.encounters.find(row=>row.id===state.activeId)||state.encounters[0],current=active.combatants.find(row=>row.id===active.activeCombatantId),index=Math.max(0,active.combatants.findIndex(row=>row.id===active.activeCombatantId)),next=active.combatants.length>1?active.combatants[(index+1)%active.combatants.length]:null,library=characters();
    const action=event?.detail?.action||'';
    if(event?.type==='deck:session-change'&&/^(?:turn\.|order\.|combatant\.(?:add|update|damage|heal|temp)$)/.test(action)&&patchEncounter(root,active,current,next,index,snapshot,action)){
      renderedEncounter=active;return;
    }
    if(renderedEncounter?.id===active.id&&JSON.stringify(renderedEncounter)===JSON.stringify(active)&&event?.type==='deck:runtime-character-render')return;
    const prior=renderedEncounter;
    const reordered=prior?.id===active.id&&active.combatants.some((row,index)=>prior.combatants[index]?.id!==row.id);
    const positions=reordered&&snapshot?.scrollY!=null&&window.DeckNavigation?.motionDuration('local')?
      new Map([...root.querySelectorAll('[data-combatant]')].filter(node=>{
        const box=node.getBoundingClientRect();
        return box.height&&box.bottom>0&&box.top<innerHeight;
      }).map(node=>[node.dataset.combatant,node.getBoundingClientRect().top])):null;
    renderedEncounter=active;
    root.innerHTML=`${turnMarkup(active,current,next,index)}<section class="deck-v327-init-panel deck-v327-setup-panel"><details ${active.combatants.length?'':'open'}><summary data-session-section="setup">Encounter setup <span>${active.combatants.length} combatant${active.combatants.length===1?'':'s'}</span></summary><div class="deck-session-setup-body"><div class="deck-v327-init-top"><div class="deck-v327-init-actions"><select class="deck-v327-init-select" data-encounter aria-label="Saved encounter">${state.encounters.map(row=>`<option value="${esc(row.id)}" ${row.id===active.id?'selected':''}>${esc(row.name)}</option>`).join('')}</select><button type="button" class="deck-v327-init-button" data-action="new">New encounter</button><button type="button" class="deck-v327-init-button is-danger" data-action="delete" aria-label="Delete encounter">×</button></div><label class="deck-v327-init-field"><span>Encounter name</span><input class="deck-v327-init-input" maxlength="80" data-encounter-name value="${esc(active.name)}"></label></div><form class="deck-v327-add-grid" data-add-form><label class="deck-v327-init-field"><span>Name</span><input class="deck-v327-init-input" name="name" maxlength="80" required autocomplete="off" placeholder="Goblin"></label><label class="deck-v327-init-field"><span>Bonus</span><input class="deck-v327-init-input" name="bonus" type="number" inputmode="numeric" placeholder="+2"></label><label class="deck-v327-init-field"><span>Initiative</span><input class="deck-v327-init-input" name="initiative" type="number" inputmode="numeric" placeholder="—"></label><label class="deck-v327-init-field"><span>HP</span><input class="deck-v327-init-input" name="hp" type="number" inputmode="numeric" min="0" placeholder="—"></label><label class="deck-v327-init-field"><span>AC</span><input class="deck-v327-init-input" name="ac" type="number" inputmode="numeric" min="0" placeholder="—"></label><button class="deck-v327-init-button is-primary deck-v327-add-submit" type="submit">Add combatant</button></form>${library.length?`<div class="deck-v327-library-add"><label class="deck-v327-init-field"><span>Character Library</span><select class="deck-v327-init-select" data-character>${library.map(row=>`<option value="${esc(row.id)}">${esc(row.character?.name||'Unnamed Character')}</option>`).join('')}</select></label><button type="button" class="deck-v327-init-button" data-action="add-character">Add linked</button></div>`:''}<div class="deck-v327-init-actions deck-v327-management-actions"><button type="button" class="deck-v327-init-button" data-action="roll">Roll Missing & Sort</button><button type="button" class="deck-v327-init-button" data-action="reroll">Reroll All</button><button type="button" class="deck-v327-init-button" data-action="sort">Sort</button><button type="button" class="deck-v327-init-button is-danger" data-action="clear" ${active.combatants.length?'':'disabled'}>Clear</button></div></div></details></section><section class="deck-v327-init-panel deck-v327-roster-panel"><h3 class="deck-v327-panel-title">Combatants</h3><div class="deck-v327-init-list">${active.combatants.length?active.combatants.map(row=>rowMarkup(row,active.activeCombatantId)).join(''):'<div class="deck-v327-empty">Add a combatant or a linked character. Initiative, HP and AC remain directly editable.</div>'}</div></section><section class="deck-v327-init-panel deck-v357-support"><details><summary data-session-section="support">Templates, encounter notes & action log</summary><p class="deck-session-shortcuts">Shortcuts: → next turn · ← previous turn · U undo. Available outside controls and dialogs.</p><div class="deck-v357-template-row"><input class="deck-v327-init-input" data-template-name maxlength="80" placeholder="Template name"><button type="button" class="deck-v327-init-button" data-action="save-template">Save current</button></div>${state.templates.length?`<div class="deck-v357-template-row"><select class="deck-v327-init-select" data-template>${state.templates.map(row=>`<option value="${esc(row.id)}">${esc(row.name)}</option>`).join('')}</select><button type="button" class="deck-v327-init-button" data-action="use-template">Start</button><button type="button" class="deck-v327-init-button is-danger" data-action="delete-template">Delete</button></div>`:''}<textarea class="deck-v327-init-input deck-v357-notes" data-encounter-notes maxlength="1000" placeholder="Encounter notes">${esc(active.notes)}</textarea>${logMarkup(active)}</details></section>`;restoreUi(root,snapshot);
    syncTurnMarker(root);
    if(positions?.size)for(const row of root.querySelectorAll('[data-combatant]')){
      const old=positions.get(row.dataset.combatant);
      if(old===undefined)continue;
      const offset=old-row.getBoundingClientRect().top;
      if(Math.abs(offset)>1)row.animate?.([{translate:`0 ${offset}px`},{translate:'0 0'}],{duration:180,easing:'ease-out'});
    }
  }
  async function run(task,message,policy={}){if(busy)return;busy=true;pendingRenderPolicy=policy;const prior=session.getRecoveryStatus?.().revision??0;feedback('Saving…');try{await task();const status=session.getRecoveryStatus?.();if(status&&status.revision!==prior&&status.degraded){feedback('Saved · recovery copy unavailable','warning');toast('Action saved. The local recovery copy could not be updated; do not repeat the action.')}else{feedback('Saved','saved');if(message)toast(message)}}catch(error){console.error('[Deck] Session action failed',error);feedback('Save failed','error');toast(error.message||'Session action could not be completed.')}finally{pendingRenderPolicy=null;busy=false}}
  async function setView(view,{animate=false}={}){
    const next=view==='initiative'?'initiative':'character',request=++viewRequest;
    const scope=()=>[document.body.dataset.v204Page,window.DeckCharacter?.getLibrary()?.mode||document.body.dataset.v202CharacterMode,window.DeckCharacter?.getActiveId?.()||''].join('|'),origin=scope(),current=()=>request===viewRequest&&scope()===origin;
    // Keep the current sheet visible until the saved encounter is ready. A newer
    // request cancels this pending switch without creating another view state.
    const button=document.querySelector('[data-session-view="initiative"]');
    if(next==='initiative'&&!session.getState().initialized){
      button?.setAttribute('aria-busy','true');
      try{await session.initialize()}catch(error){
        if(current())toast(error.message||'Initiative could not be loaded.');
        return false;
      }finally{if(current())button?.removeAttribute('aria-busy');}
    }else button?.removeAttribute('aria-busy');
    if(!current())return false;
    if(next===session.getView()){if(animate)window.DeckNavigation?.clearTransitionState?.();feedback(next==='initiative'?'Ready':'','saved');return true}
    const commit=()=>{if(!current())return false;window.DeckNavigation?.beforeSubviewChange?.('session-view',session.getView(),next,{history:false});if(!session.setView(next)){feedback('Save failed','error');return false}window.DeckNavigation?.restoreContext?.();window.DeckNavigation?.afterLocationChange?.();feedback(next==='initiative'?'Ready':'','saved');return true};
    return animate?window.DeckNavigation.switchSubview(commit,next==='initiative'?'#deckV327InitiativeRoot':'#deckV125SessionSheet',{direction:next==='initiative'?1:-1}):commit();
  }
  async function click(event){const view=event.target.closest?.('[data-session-view]');if(view){event.preventDefault();await setView(view.dataset.sessionView,{animate:true});return}const button=event.target.closest?.('[data-action]');if(!button||!button.closest('#deckV327SessionWorkspace'))return;event.preventDefault();if(busy)return;const action=button.dataset.action,row=button.closest('[data-combatant]'),id=row?.dataset.combatant;
    if(action==='current'){const active=session.getActive(),target=document.getElementById(`deck-session-combatant-${encodeURIComponent(active?.activeCombatantId||'')}`);if(target){target.scrollIntoView?.({block:'center',behavior:'instant'});target.focus?.({preventScroll:true});}return;}
    if(action==='new')return run(()=>session.commands.create(),'',{discardAllDrafts:true});if(action==='delete'){if(!confirm('Delete this encounter? A recovery snapshot will be created first.'))return;return run(()=>session.commands.removeEncounter(),'',{discardAllDrafts:true})}if(action==='clear'){if(!confirm('Clear every combatant from this encounter?'))return;return run(()=>session.commands.clear())}
    if(action==='roll'||action==='reroll'||action==='sort')return run(()=>session.commands.order(action==='roll'?'roll-missing':action));if(action==='undo')return run(()=>session.commands.undo(),'Last encounter action undone.');if(action==='next'||action==='previous')return run(()=>session.commands.move(action==='next'?1:-1),'',{followTurn:true});if(action==='add-character'){const source=document.querySelector('[data-character]')?.value;return run(()=>session.commands.add({sourceCharacterId:source}))}
    if(action==='remove'){if(!confirm('Remove this combatant from the encounter?'))return;return run(()=>session.commands.removeCombatant(id))}if(['damage','heal','temp'].includes(action)){const amount=row.querySelector('[data-hp-amount]')?.value;if(!finite(amount)||Number(amount)<=0)return toast('Enter a positive HP amount.');return run(()=>session.commands.hp(id,action,amount))}if(action==='unlink')return run(()=>session.commands.link(id,'unlink'),'Combatant is now an independent snapshot.');if(action==='refresh-link')return run(()=>session.commands.link(id,'refresh'),'Linked values refreshed from Character.');if(action==='open-character'){
      try{
        const source=session.getActive()?.combatants.find(item=>item.id===id)?.sourceCharacterId;
        if(!source||window.DeckCharacter?.select?.(source)!==true)throw new Error('Linked Character could not be opened. Check that it is available and retry after saving pending Character edits.');
      }catch(error){feedback('Character could not be opened','error');toast(error.message||'Linked Character could not be opened.');return false}
      return setView('character',{animate:true});
    }
    if(action==='condition-remove'||action==='condition-advance')return run(()=>session.commands.condition(id,{action:action==='condition-remove'?'remove':'advance',effectId:button.dataset.effect}));if(action==='concentration-end')return run(()=>session.commands.concentration(id,{action:'end'}));if(action==='save-template'){const name=document.querySelector('[data-template-name]')?.value;return run(()=>session.commands.saveTemplate(name),'Encounter template saved.',{discardDrafts:['template-name']})}if(action==='use-template'){const template=document.querySelector('[data-template]')?.value;return run(()=>session.commands.useTemplate(template),'',{discardAllDrafts:true})}if(action==='delete-template'){if(!confirm('Delete this encounter template?'))return;const template=document.querySelector('[data-template]')?.value;return run(()=>session.commands.removeTemplate(template))}}
  async function submit(event){
    const form=event.target;
    if(!form.closest?.('#deckV327InitiativeRoot'))return;
    event.preventDefault();
    const data=new FormData(form);
    if(form.matches('[data-add-form]')){
      const name=String(data.get('name')||'').trim();
      const numericInputs=[...form.querySelectorAll('input[type="number"]')];
      if(!name||numericInputs.some(input=>!input.validity.valid)){
        feedback(!name?'Enter a combatant name.':'Check the numeric fields.','error');
        return;
      }
      const initiative=data.get('initiative'),hp=Number(data.get('hp'));
      return run(()=>session.commands.add({name,initiative:finite(initiative)?Number(initiative):null,
        initiativeBonus:Number(data.get('bonus')),currentHp:hp,maxHp:hp,armorClass:Number(data.get('ac'))}),
        'Combatant added.',{discardDrafts:['add']});
    }
    const row=form.closest('[data-combatant]');
    if(!row)return;
    const payload={name:data.get('name'),remaining:data.get('remaining'),event:data.get('event')};
    const kind=form.matches('[data-condition-form]')?'condition':'concentration';
    return run(()=>kind==='condition'?session.commands.condition(row.dataset.combatant,payload):session.commands.concentration(row.dataset.combatant,payload),
      '',{discardDrafts:[`${kind}:${row.dataset.combatant}`]});
  }
  async function change(event){if(!event.target.closest?.('#deckV327SessionWorkspace'))return;if(event.target.matches('[data-encounter]'))return run(()=>session.commands.select(event.target.value),'',{discardAllDrafts:true});if(event.target.matches('[data-encounter-name]'))return run(()=>session.commands.rename(event.target.value));if(event.target.matches('[data-encounter-notes]'))return run(()=>session.commands.notes(event.target.value));const field=event.target.closest('[data-field]'),row=field?.closest('[data-combatant]');if(field&&row)return run(()=>session.commands.update(row.dataset.combatant,{[field.dataset.field]:field.dataset.field==='name'||field.dataset.field==='notes'?field.value:(finite(field.value)?Number(field.value):null)}))}
  function keydown(event){
    if(document.body.dataset.v204Page!=='character'||window.DeckCharacter?.getLibrary()?.mode!=='session'||session.getView()!=='initiative'||event.defaultPrevented||event.repeat||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||window.DeckOverlays?.top?.())return;
    const interactive='input,textarea,select,button,a,summary,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="combobox"],[role="slider"],[role="dialog"],dialog';
    if(event.target?.matches?.(interactive)||event.target?.closest?.(interactive))return;
    if(event.key==='ArrowRight'){event.preventDefault();run(()=>session.commands.move(1),'',{followTurn:true})}else if(event.key==='ArrowLeft'){event.preventDefault();run(()=>session.commands.move(-1),'',{followTurn:true})}else if(event.key?.toLowerCase()==='u'){event.preventDefault();run(()=>session.commands.undo())}
  }

  function install(){ensure();session.setView(session.getView());document.addEventListener('click',click,{capture:true,signal});document.addEventListener('submit',submit,{capture:true,signal});document.addEventListener('change',change,{capture:true,signal});document.addEventListener('keydown',keydown,{signal});window.addEventListener('deck:navigation-change',render,{signal});window.addEventListener('deck:session-change',render,{signal});window.addEventListener('deck:session-ready',render,{signal});window.addEventListener('deck:session-view',render,{signal});window.addEventListener('deck:runtime-character-render',render,{signal});document.getElementById('navSession')?.addEventListener('click',()=>setView('character'),{signal});render();window.DeckInitiativeV327=Object.freeze({open:()=>{try{setActivePage('character');window.DeckCharacterWorkspaceV202?.setMode?.('session')}catch(_){}return setView('initiative')},render,save:()=>Promise.resolve(true),getActive:session.getActive,getEncounters:session.getEncounters,rollAndSort:()=>session.commands.order('roll-missing'),importRecovery:session.importState,exportState:session.exportState,getVersion:()=>VERSION})}
  window.DeckLifecycle.register('session-workspace',{init:install,destroy(){controller.abort();turnObserver?.disconnect()}});
})();
