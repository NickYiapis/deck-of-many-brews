
(()=>{
  'use strict';
  const VERSION=window.DeckRelease.version;

  const library=window.DeckLibrary;
  const persistence=window.DeckPersistence;
  const GEAR_SECTION_KEY='deck-v307-gear-section';
  const GEAR_INIT_KEY='deck-v307-gear-tiers-initialized';
  const LEGACY_GEAR_SECTION_KEYS=Object.freeze(['deck-v306-gear-section']);
  const LEGACY_GEAR_INIT_KEYS=Object.freeze(['deck-v306-gear-tiers-initialized']);
  const ALL_TIERS=Object.freeze(['1','2','3']);

  const baseMobileFilters=window.DeckMobileFiltersV270;
  const openGearByView=new Map();
  const gearToggle='[data-v307-gear-toggle]';
  let gearSectionCache='';
  let filterPage='';
  let filterOpener=null;
  let expandedCategory='';
  let filterClosing=false;

  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const roman=value=>Number(value)===1?'I':Number(value)===2?'II':'III';
  const currentPage=()=>String(document.body?.dataset.v204Page||document.body?.dataset.v109Page||'home');
  const reducedMotion=()=>Boolean(
    matchMedia('(prefers-reduced-motion:reduce)').matches||
    document.documentElement.dataset.deckMotionMode==='none'||
    document.documentElement.dataset.deckReducedMotion==='true'||
    document.documentElement.dataset.deckLowPower==='true'||
    document.documentElement.classList.contains('deck-v327-auto-economy')
  );

  function gearTypes(){try{return gearActiveTypes instanceof Set?gearActiveTypes:null}catch(_){return null}}
  function gearTiers(){try{return gearActiveTiers instanceof Set?gearActiveTiers:null}catch(_){return null}}
  const GEAR_VIEWS=Object.freeze(['armor','weapons','rules']);
  function browseSection(){
    if(GEAR_VIEWS.includes(gearSectionCache))return gearSectionCache;
    try{
      const saved=persistence.readText(GEAR_SECTION_KEY)||LEGACY_GEAR_SECTION_KEYS.map(key=>persistence.readText(key)).find(Boolean);
      if(GEAR_VIEWS.includes(saved)){
        gearSectionCache=saved;
        persistence.writeText(GEAR_SECTION_KEY,saved,{source:'library.gear-section'});
        return saved;
      }
    }catch(_){}
    const types=gearTypes();
    gearSectionCache=types?.has('Weapon')?'weapons':'armor';
    return gearSectionCache;
  }
  function currentGearSection(){
    return browseSection();
  }
  function selectedTiers(){
    const source=gearTiers();
    const selected=new Set();
    source?.forEach(value=>{const key=String(value);if(ALL_TIERS.includes(key))selected.add(key)});
    return selected;
  }
  function writeTierSelection(selected){
    const tiers=gearTiers();
    if(!tiers)return;
    tiers.clear();
    selected.forEach(value=>tiers.add(String(value)));
  }
  function normalizeGearType(section){
    if(section==='rules')return;
    const types=gearTypes();
    if(!types)return;
    const required=section==='weapons'?'Weapon':'Armor';
    if(types.size===1&&types.has(required))return;
    types.clear();
    types.add(required);
  }
  function renderGearRulesInline(){
    const cards=document.getElementById('gearCards');
    const info=document.getElementById('gearResultsInfo');
    if(!cards)return;
    const categories=['cost','dc','time'].map(category=>{
      try{return renderGearDialogCategory(getGearRuleCategory(category));}catch(_){return ''}
    }).join('');
    cards.className='gear-cards deck-v307-gear-lists deck-v307-gear-rules';
    cards.innerHTML='<section class="gear-dialog-calculations-all deck-v307-gear-rules-content" aria-label="Upgrade cost, crafting DC, and crafting time tables">'+categories+'</section>';
    if(info)info.textContent='Upgrade rules reference';
  }
  function setGearSection(section,shouldRender=true){
    const next=GEAR_VIEWS.includes(section)?section:'armor';
    const prior=currentGearSection();
    if(shouldRender&&next!==prior)window.DeckNavigation?.beforeSubviewChange?.('gear-section',prior,next);
    gearSectionCache=next;
    persistence.writeText(GEAR_SECTION_KEY,next,{source:'library.gear-section'});
    document.body.dataset.deckGearView=next;
    document.body.dataset.v307GearSection=next;
    normalizeGearType(next);
    if(shouldRender){
      try{renderGear?.()}catch(_){}
      if(next!==prior){window.DeckNavigation?.restoreContext?.();window.DeckNavigation?.afterLocationChange();}
    }
  }
  function toggleGearTier(value){
    const key=String(value);
    const selected=selectedTiers();
    if(selected.has(key))selected.delete(key);
    else selected.add(key);
    writeTierSelection(selected);
    try{renderGear?.()}catch(_){}
    window.DeckNavigation?.feedback?.('gear');
  }
  function syncGearChrome(){
    const page=document.getElementById('gearPage');
    if(!page)return;
    const toolbar=page.querySelector('.gear-toolbar');
    if(!toolbar)return;
    let tabs=document.getElementById('deckGearTabs');
    if(!tabs){
      tabs=document.getElementById('deckGearTabs');
    }
    if(!tabs){
      tabs=document.createElement('div');
      tabs.id='deckGearTabs';
      toolbar.insertAdjacentElement('afterend',tabs);
    }
    if(tabs.previousElementSibling!==toolbar)toolbar.insertAdjacentElement('afterend',tabs);
    tabs.className='deck-v307-gear-tabs';
    tabs.setAttribute('data-deck-subview-tabs','');
    tabs.setAttribute('role','group');
    tabs.setAttribute('aria-label','Gear content');
    tabs.dataset.v307Ready='true';
    const existingViews=[...tabs.querySelectorAll(':scope>[data-v307-gear-view]')].map(button=>button.dataset.v307GearView);
    const controlsAreCurrent=existingViews.length===GEAR_VIEWS.length&&GEAR_VIEWS.every((view,index)=>existingViews[index]===view);
    if(!controlsAreCurrent){
      tabs.innerHTML=GEAR_VIEWS.map(view=>
        '<button type="button" class="deck-v307-gear-tab" data-v307-gear-view="'+view+'" aria-pressed="false">'+(view==='armor'?'Armor':view==='weapons'?'Weapons':'Upgrade Rules')+'</button>'
      ).join('');
    }
    const section=currentGearSection();
    document.body.dataset.v307GearSection=section;
    tabs.dataset.v307GearView=section;
    normalizeGearType(section);
    tabs.querySelectorAll('[data-v307-gear-view]').forEach(button=>{
      const active=button.dataset.v307GearView===section;
      button.classList.toggle('is-active',active);
      button.setAttribute('aria-pressed',String(active));
    });
    const favorite=document.getElementById('gearFavoritesToggle');
    const controls=page.querySelector('.gear-control-row');
    if(favorite&&controls&&favorite.parentElement!==controls)controls.append(favorite);
    if(controls)controls.hidden=section==='rules';
    if(favorite)favorite.hidden=section==='rules';
    document.getElementById('deckV307GearTierBar')?.remove();
  }
  function gearItemById(id){
    try{return gearUpgrades.find(item=>String(item.id)===String(id))||null}catch(_){return null}
  }
  function renderGearEntry(item){
    const row=document.createElement('article');
    const isWeapon=String(item.type||'').toLowerCase()==='weapon';
    row.className='deck-v212-list-item deck-v214-transform-list-item deck-v212-list-item--gear deck-v307-gear-entry deck-v354-disclosure deck-v329-disclosure deck-v354-has-favorite deck-v329-has-favorite '+(isWeapon?'deck-v307-gear-entry--weapon':'deck-v307-gear-entry--armor');
    row.dataset.v307GearId=String(item.id);
    row.style.setProperty('--deck-v203-accent',isWeapon?'#b989ff':'#72d8ff');
    row.innerHTML=window.DeckComponents.cards.disclosure({kind:'gear',icon:deckEntryIconSlotMarkupV341('gear',item.id,'deck-entry-icon-slot--gear'),title:esc(item.name),metadata:'<span class="deck-entry-meta"><small class="deck-v307-gear-tier-tag">Tier '+roman(item.tier)+'</small><small>'+esc(item.type+' upgrade')+'</small></span>',favorite:createFavoriteButton('gear',item.id,item.name),summaryClass:'deck-v307-gear-summary',toggleAttributes:'data-v307-gear-toggle="'+esc(item.id)+'" aria-expanded="false"'})+
      '<div class="deck-v212-list-expanded deck-v214-transform-expanded"><div class="deck-v219-inline-motion-shell" data-v307-gear-shell></div></div>';
    const open=openGearByView.get(currentGearSection())===String(item.id);
    if(open)hydrateGearEntry(row,item);
    window.DeckComponents.cards.setDisclosure(row,open,gearToggle,item.name);
    window.DeckDmRichV307?.decorateEntry?.('gear',item,row,{overlay:true,compact:true});
    return row;
  }
  function hydrateGearEntry(row,item){
    const shell=row?.querySelector('[data-v307-gear-shell]');
    if(!shell||shell.childElementCount)return;
    const full=document.createElement('div');
    full.className='deck-v212-inline-full-entry deck-v214-transformed-card';
    let card=null;
    try{card=renderGearCard(item,{embedded:true})}catch(_){try{card=window.renderGearCard?.(item,{embedded:true})}catch(__){}}
    if(card){
      card.classList.add('is-expanded');
      full.append(card);
      const close=document.createElement('button');
      close.type='button';
      close.className='deck-v214-inline-collapse';
      close.dataset.v307GearCollapse=String(item.id);
      close.setAttribute('aria-label','Collapse '+String(item.name||'upgrade'));
      close.title='Collapse';
      close.textContent='×';
      close.onclick=event=>{
        event.preventDefault();
        event.stopPropagation();
        closeGearEntry(row);
      };
      full.prepend(close);
    }else full.innerHTML='<p class="muted">This upgrade could not be displayed.</p>';
    shell.replaceChildren(full);
  }
  function closeGearEntry(row){
    if(!row)return;
    const id=row.dataset.v307GearId,view=currentGearSection();
    window.DeckComponents.cards.setDisclosure(row,false,gearToggle,gearItemById(id)?.name);
    if(openGearByView.get(view)===id)openGearByView.delete(view);
  }
  function toggleGearEntry(id,button){
    const row=button?.closest?.('[data-v307-gear-id]');
    if(!row)return;
    if(row.classList.contains('is-open')){closeGearEntry(row);return;}
    document.querySelectorAll('#gearCards .deck-v307-gear-entry.is-open').forEach(closeGearEntry);
    const item=gearItemById(id);
    if(!item)return;
    openGearByView.set(currentGearSection(),id);
    hydrateGearEntry(row,item);
    window.DeckComponents.cards.setDisclosure(row,true,gearToggle,item.name);
  }
  function renderGearUpgradesV307(){
    const cards=document.getElementById('gearCards');
    const info=document.getElementById('gearResultsInfo');
    if(!cards||!info)return;
    const section=browseSection();
    syncGearChrome();
    notifyRendered('gear');
    if(section==='rules'){renderGearRulesInline();return;}
    normalizeGearType(section);
    let filtered=[];
    try{filtered=gearUpgrades.filter(item=>gearMatchesFilters(item))}catch(_){}
    let sectionTotal=0;
    try{const required=section==='weapons'?'Weapon':'Armor';sectionTotal=gearUpgrades.filter(item=>String(DeckTaxonomyV200.meta('gear',item)?.type||item.type||'')===required).length}catch(_){sectionTotal=gearUpgrades.length}
    info.textContent=filtered.length+' of '+sectionTotal+' '+(section==='weapons'?'weapon':'armor')+' upgrades shown';
    renderResultSummary('gear',{resultCount:filtered.length,totalCount:sectionTotal,noun:(section==='weapons'?'weapon':'armor')+' upgrades'});
    cards.className='gear-cards deck-v307-gear-lists';
    const entries=document.createDocumentFragment();
    ALL_TIERS.forEach(value=>{
      const tier=Number(value);
      const items=filtered.filter(item=>Number(item.tier)===tier);
      if(!items.length)return;
      let ordered=items;
      try{ordered=DeckTaxonomyV200.sort('gear',items,taxonomySortModesV200.gear,item=>isFavorite('gear',item.id))}catch(_){}
      const block=document.createElement('section');
      block.className='deck-v307-gear-tier-section';
      block.innerHTML=
        '<header class="deck-v307-gear-tier-heading"><h3>Tier '+roman(tier)+'</h3><span>'+
        items.length+' '+(items.length===1?'upgrade':'upgrades')+'</span></header>'+
        '<div class="gear-card-grid deck-v307-gear-entry-list"></div>';
      const list=block.querySelector('.deck-v307-gear-entry-list');
      ordered.forEach(item=>list.append(renderGearEntry(item)));
      bindFavoriteButtons(list);
      entries.append(block);
    });
    if(filtered.length)cards.replaceChildren(entries);
    else{
      cards.innerHTML=emptyMarkup('gear',(section==='weapons'?'weapon':'armor')+' upgrades')||'<div class="empty-state panel"><h3>No upgrades found</h3><p>Try enabling another tier or changing the current search.</p></div>';
    }
  }

  let advancedFiltersOpen=false;
  const powerCategory={id:'spell-power',title:'Spell Power',type:'spell-power'};
  const spellCategory=(id,title,facet,advanced=false)=>({id,title,facet,advanced,type:'catalogue'});
  const spellProperties=spellCategory('dnd-properties','Spell Properties','features');
  const spellMechanics=[
    spellCategory('dnd-actions','Casting Time','actions'),
    spellCategory('dnd-damage','Damage Types','damageTypes'),
    spellCategory('dnd-saves','Saving Throws','saveAbilities')
  ];
  const advancedSpellCategories=[
    spellCategory('dnd-components','Components','components',true),
    spellCategory('dnd-edition','Rules Edition','editions',true),
    spellCategory('dnd-book','Source Books','sourceBooks',true)
  ];
  const filterPages=Object.freeze({
    'dnd-spells':{title:'D&D Spells',categories:[
      spellCategory('dnd-level','Levels','levels'),
      spellCategory('dnd-class','Class List','classes'),
      spellProperties,...spellMechanics,powerCategory,
      spellCategory('dnd-school','Spell School','schools',true),...advancedSpellCategories
    ]},
    'dnd-feats':{title:'D&D Feats',categories:[
      {id:'dnd-feat-role',title:'What it helps with',type:'catalogue',facet:'roles'},
      {id:'dnd-feat-type',title:'Feat Type',type:'catalogue',facet:'categories'},
      {id:'dnd-feat-power',title:'Feat rating',type:'catalogue',facet:'featTiers'},
      {id:'dnd-feat-ability',title:'Ability Score Increase',type:'catalogue',facet:'abilityIncreases'},
      {id:'dnd-feat-edition',title:'Rules Edition',type:'catalogue',facet:'editions'},
      {id:'dnd-feat-book',title:'Source Book',type:'catalogue',facet:'sources'},
      {id:'dnd-feat-action',title:'Action / Rest',type:'catalogue',facet:'actions'},
      {id:'dnd-feat-damage',title:'Damage Type',type:'catalogue',facet:'damageTypes'},
      {id:'dnd-feat-save',title:'Saving Throw / Check',type:'catalogue',facet:'saveAbilities'},
      {id:'dnd-feat-favorites',title:'Favorites',type:'catalogue',facet:'favorites'}
    ]},
    spells:{title:'Spells',categories:[
      {id:'level',title:'Levels',type:'picker',picker:'spellLevelPicker'},
      {id:'class',title:'Class List',type:'picker',picker:'spellClassPicker'},
      spellProperties,...spellMechanics,powerCategory,
      {id:'school',title:'Spell School',type:'picker',picker:'spellSchoolPicker',facet:'school',advanced:true},...advancedSpellCategories
    ]},
    weapons:{title:'Weapons',categories:[
      {id:'category',title:'Weapon Category',type:'picker',picker:'weaponCategoryPicker'},
      {id:'role',title:'Combat Role',type:'picker',picker:'weaponTraitPicker'},
      {id:'damage',title:'Damage Type',type:'picker',picker:'weaponDamagePicker'}
    ]},
    gear:{title:'Gear',categories:[
      {id:'gear-type',title:'Armor / Weapons',type:'gear-type'},
      {id:'gear-tier',title:'Tiers',type:'gear-tier'}
    ]},
    conditions:{title:'Conditions',categories:[
      {id:'condition-type',title:'Condition Type',type:'condition',facet:'type'},
      {id:'condition-element',title:'Element',type:'condition',facet:'element'},
      {id:'condition-rule',title:'Rule Hook',type:'condition',facet:'mechanic'}
    ]},
    feats:{title:'Buffed Feats',categories:[
      {id:'feat-power',title:'Feat rating',type:'feat',facet:'featTiers'},
      {id:'feat-ability',title:'Ability Score Increase',type:'feat',facet:'abilityIncreases'},
      {id:'feat-category',title:'Category',type:'feat',facet:'category'},
      {id:'feat-ancestry',title:'Ancestry',type:'feat',facet:'ancestry'},
      {id:'feat-favorites',title:'Favorites',type:'feat',facet:'favorites'}
    ]},
    war:{title:'War Tactics',categories:[
      {id:'war-level',title:'Level',type:'war-level'},
      {id:'war-tier',title:'Tier',type:'war',attr:'data-v154-war-tier'}
    ]}
  });
  function optionGrid(content,count){
    return '<div class="deck-v261-option-grid'+(count<=6?' is-three':'')+'">'+content+'</div>';
  }
  function pickerState(pickerId){
    const options=[...document.querySelectorAll('#'+CSS.escape(pickerId)+' .multi-picker__menu .multi-picker__option')];
    const selected=options.filter(option=>option.classList.contains('is-selected')||option.getAttribute('aria-selected')==='true');
    return {options,selected};
  }
  function pickerSummary(pickerId){
    const state=pickerState(pickerId);
    if(!state.selected.length)return'All';
    if(state.selected.length===1)return state.selected[0].querySelector('span')?.textContent?.trim()||state.selected[0].textContent.trim();
    return state.selected.length+' selected';
  }
  function pickerContent(category){
    const state=pickerState(category.picker);
    return optionGrid(state.options.map((option,index)=>{
      const active=option.classList.contains('is-selected')||option.getAttribute('aria-selected')==='true';
      const text=option.querySelector('span')?.textContent?.trim()||option.textContent?.trim()||'Option';
      const count=option.querySelector('em,b')?.textContent?.trim()||'';
      return '<button type="button" class="deck-v261-option '+(active?'is-active':'')+'" data-v307-picker="'+esc(category.picker)+'" data-v307-index="'+index+'" aria-pressed="'+String(active)+'" '+(option.disabled?'disabled':'')+'><span>'+esc(text)+'</span>'+(count?'<b>'+esc(count)+'</b>':'')+'</button>';
    }).join(''),state.options.length);
  }
  function conditionSet(facet){
    try{
      if(facet==='type')return conditionActiveRoles;
      if(facet==='element')return conditionActiveElements;
      return conditionActiveMechanics;
    }catch(_){return new Set()}
  }
  function conditionOptions(facet){
    try{return DeckTaxonomyV200.facetOptions('condition',taxonomyItemsV200('condition'),facet)}catch(_){return[]}
  }
  function conditionSummary(facet){
    const set=conditionSet(facet);
    if(!set?.size)return'All';
    if(set.size===1)return String([...set][0]);
    return set.size+' selected';
  }
  function conditionContent(category){
    const set=conditionSet(category.facet);
    const options=conditionOptions(category.facet);
    const all='<button type="button" class="deck-v261-option" data-v307-condition="'+esc(category.facet)+'" data-v307-value="__all__" aria-pressed="false"><span>All</span></button>';
    const rest=options.map(value=>{
      const active=Boolean(set?.has(value));
      return '<button type="button" class="deck-v261-option '+(active?'is-active':'')+'" data-v307-condition="'+esc(category.facet)+'" data-v307-value="'+esc(value)+'" aria-pressed="'+String(active)+'"><span>'+esc(value)+'</span></button>';
    }).join('');
    return optionGrid(all+rest,options.length+1);
  }
  function gearTypeSummary(){return browseSection()==='weapons'?'Weapons':'Armor'}
  function gearTypeContent(){
    const active=browseSection();
    return optionGrid(['armor','weapons'].map(value=>
      '<button type="button" class="deck-v261-option '+(active===value?'is-active':'')+'" data-v307-filter-gear-section="'+value+'" aria-pressed="'+String(active===value)+'"><span>'+(value==='armor'?'Armor':'Weapons')+'</span></button>'
    ).join(''),2);
  }
  function gearTierSummary(){
    const set=selectedTiers();
    if(!set.size)return'All';
    if(set.size===ALL_TIERS.length)return'3 selected';
    return [...set].map(value=>'Tier '+roman(value)).join(', ');
  }
  function gearTierContent(){
    const selected=selectedTiers();
    return optionGrid(ALL_TIERS.map(value=>
      '<button type="button" class="deck-v261-option '+(selected.has(value)?'is-active':'')+'" data-v307-filter-gear-tier="'+value+'" aria-pressed="'+String(selected.has(value))+'"><span>Tier '+roman(value)+'</span></button>'
    ).join(''),3);
  }
  function warButtons(attr){
    const root=document.getElementById('deckV152WarFilters');
    return root?[...root.querySelectorAll('['+attr+']')]:[];
  }
  function warSummary(category){
    if(category.type==='war-level'){
      const level=window.DeckBrowseModesV327?.getWarLevel?.()||Math.max(1,Math.min(20,Number(state?.level)||1));
      return 'Level '+level;
    }
    if(category.attr==='data-v154-war-mode'){
      const mode=String(state?.warContentMode||'all');
      return mode==='paths'?'Paths':mode==='tactics'?'Tactics':'All';
    }
    if(category.attr==='data-v154-war-tier'){
      const selected=window.DeckBrowseModesV327?.getWarTiers?.()||[...new Set((Array.isArray(state?.warTierFilters)?state.warTierFilters:[]).map(String).filter(value=>ALL_TIERS.includes(value)))];
      if(!selected.length)return'All';
      if(selected.length===1)return'Tier '+roman(selected[0]);
      return selected.length+' selected';
    }
    const active=warButtons(category.attr).filter(button=>button.classList.contains('is-active')||button.getAttribute('aria-pressed')==='true');
    if(!active.length)return'All';
    if(active.length===1)return active[0].querySelector('span')?.textContent?.trim()||active[0].textContent.trim();
    return active.length+' selected';
  }
  function warContent(category){
    if(category.type==='war-level'){
      const selected=String(window.DeckBrowseModesV327?.getWarLevel?.()||Math.max(1,Math.min(20,Number(state?.level)||1)));
      return optionGrid(Array.from({length:20},(_,index)=>String(index+1)).map(value=>
        '<button type="button" class="deck-v261-option '+(value===selected?'is-active':'')+'" data-v327-filter-war-level="'+value+'" aria-pressed="'+String(value===selected)+'"><span>Level '+value+'</span></button>'
      ).join(''),20);
    }
    if(category.attr==='data-v154-war-mode'){
      const mode=String(state?.warContentMode||'all');
      return optionGrid(['paths','tactics'].map(value=>'<button type="button" class="deck-v261-option '+(mode===value?'is-active':'')+'" data-v327-filter-war-mode="'+value+'" aria-pressed="'+String(mode===value)+'"><span>'+(value==='paths'?'Paths':'Tactics')+'</span></button>').join(''),2);
    }
    if(category.attr==='data-v154-war-tier'){
      const selected=new Set(window.DeckBrowseModesV327?.getWarTiers?.()||(Array.isArray(state?.warTierFilters)?state.warTierFilters:[]).map(String));
      return optionGrid(ALL_TIERS.map(value=>'<button type="button" class="deck-v261-option '+(selected.has(value)?'is-active':'')+'" data-v327-filter-war-tier="'+value+'" aria-pressed="'+String(selected.has(value))+'"><span>Tier '+roman(value)+'</span></button>').join(''),3);
    }
    const buttons=warButtons(category.attr);
    return optionGrid(buttons.map(button=>{
      const active=button.classList.contains('is-active')||button.getAttribute('aria-pressed')==='true';
      const value=button.getAttribute(category.attr)||'';
      const label=button.querySelector('span')?.textContent?.trim()||button.textContent.trim();
      const count=button.querySelector('b')?.textContent?.trim()||'';
      return '<button type="button" class="deck-v261-option '+(active?'is-active':'')+'" data-v307-war-attr="'+esc(category.attr)+'" data-v307-war-value="'+esc(value)+'" aria-pressed="'+String(active)+'" '+(button.getAttribute('aria-disabled')==='true'?'disabled':'')+'><span>'+esc(label)+'</span>'+(count?'<b>'+esc(count)+'</b>':'')+'</button>';
    }).join(''),buttons.length);
  }
  function featContent(category){
    const facet=category.facet,api=window.DeckFeats;
    const selected=new Set(api?.filterValues?.(facet)||[]),favorites=api?.isFavoritesOnly?.();
    const options=api?.filterOptions?.(facet)||[];
    return optionGrid(options.map(value=>{
      const active=facet==='favorites'?favorites:selected.has(value);
      return '<button type="button" class="deck-v261-option '+(active?'is-active':'')+'" data-v307-feat-facet="'+esc(facet)+'" data-v307-feat-value="'+esc(value)+'" aria-pressed="'+String(Boolean(active))+'"><span>'+esc(value)+'</span></button>';
    }).join(''),options.length);
  }
  function catalogueContent(category){
    const api=library.service(filterPage),facet=category.facet,selected=new Set(api.filterValues(facet));
    const options=api.filterOptions(facet);
    const all=facet==='favorites'?'':`<button type="button" class="deck-v261-option ${!selected.size?'is-active':''}" data-dnd-filter-facet="${esc(facet)}" data-dnd-filter-value="__all__" aria-pressed="${!selected.size}"><span>${facet==='editions'?'Both':'All'}</span></button>`;
    return optionGrid(all+options.map(value=>`<button type="button" class="deck-v261-option ${selected.has(value)?'is-active':''}" data-dnd-filter-facet="${esc(facet)}" data-dnd-filter-value="${esc(value)}" aria-pressed="${selected.has(value)}"><span>${esc(api.optionLabel(facet,value))}</span></button>`).join(''),options.length+1)+(facet==='editions'?'<p class="deck-power-note">2014 is 5e. 2024 is 5.5e.</p>':facet==='sourceBooks'?'<p class="deck-power-note">Matches any selected book.</p>':'');
  }
  const spellTools=()=>window.DeckApp.service('spellTools');
  function powerContent(){
    const tool=spellTools(),state=library.filters.capture(filterPage);
    const option=(value,label,active)=>`<button type="button" class="deck-v261-option ${active?'is-active':''}" data-spell-power-filter="${value}" aria-pressed="${active}"><span>${label}</span></button>`;
    return optionGrid(option('sort','Sort strongest first',state.powerSort)+option('all','All tiers',!state.powerTiers.length)+tool.letters.map(tier=>option(tier,`${tier} · ${tool.labels[tier]}`,state.powerTiers.includes(tier))).join(''),tool.letters.length+2)+
      '<p class="deck-power-note">Ratings use the 2024 rules where available and the latest reviewed legacy rules for legacy-only spells. Buff cards share the official spell’s rating.</p>';
  }
  function categorySummary(category){
    if(category.type==='spell-power'){
      const {powerSort,powerTiers}=library.filters.capture(filterPage);
      return [powerSort?'Ranked':'',powerTiers.join(', ')].filter(Boolean).join(' · ')||'All tiers';
    }
    if(category.type==='catalogue')return library.service(filterPage).filterSummary(category.facet);
    if(category.type==='feat')return window.DeckFeats?.filterSummary?.(category.facet)||'All';
    if(category.type==='picker')return pickerSummary(category.picker);
    if(category.type==='condition')return conditionSummary(category.facet);
    if(category.type==='gear-type')return gearTypeSummary();
    if(category.type==='gear-tier')return gearTierSummary();
    if(category.type==='war'||category.type==='war-level')return warSummary(category);
    return'';
  }
  function categoryContent(category){
    if(category.type==='spell-power')return powerContent();
    if(category.type==='catalogue')return catalogueContent(category);
    if(category.type==='feat')return featContent(category);
    if(category.type==='picker')return pickerContent(category);
    if(category.type==='condition')return conditionContent(category);
    if(category.type==='gear-type')return gearTypeContent();
    if(category.type==='gear-tier')return gearTierContent();
    if(category.type==='war'||category.type==='war-level')return warContent(category);
    return'';
  }
  function renderFilterCategory(category){
    const section=document.createElement('section');
    section.className='deck-v307-filter-section';
    section.innerHTML='<button type="button" class="deck-v307-filter-category" data-v307-filter-category="'+esc(category.id)+'" aria-expanded="false">'+
      '<span>'+esc(category.title)+'</span><small></small><i class="deck-v307-filter-chevron" aria-hidden="true"></i></button>';
    return section;
  }
  function updateFilterOptions(host,category){
    const next=document.createElement('template');
    next.innerHTML=categoryContent(category);
    const optionSelector='button.deck-v261-option';
    const current=[...host.querySelectorAll(optionSelector)],updated=[...next.content.querySelectorAll(optionSelector)];
    const sameOption=(a,b)=>Object.keys(a.dataset).length===Object.keys(b.dataset).length&&
      Object.entries(a.dataset).every(([key,value])=>b.dataset[key]===value);
    if(!current.length||current.length!==updated.length||!current.every((button,index)=>sameOption(button,updated[index]))){
      const focused=document.activeElement,hasFocus=host.contains(focused);
      host.replaceChildren(next.content);
      if(hasFocus){
        const replacement=updated.find(button=>!button.disabled&&sameOption(focused,button));
        (replacement||host.closest('section')?.firstElementChild)?.focus({preventScroll:true});
      }
      return;
    }
    current.forEach((button,index)=>{
      const option=updated[index],pressed=option.getAttribute('aria-pressed');
      if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
      button.classList.toggle('is-active',option.classList.contains('is-active'));
      if(button.disabled!==option.disabled)button.disabled=option.disabled;
      if(button.innerHTML!==option.innerHTML)button.innerHTML=option.innerHTML;
    });
  }
  function syncFilterCategory(section,category){
    const button=section.firstElementChild,summary=categorySummary(category);
    if(button.querySelector('small').textContent!==summary)button.querySelector('small').textContent=summary;
    const open=expandedCategory===category.id;
    let options=section.querySelector('.deck-v307-filter-options');
    if(button.getAttribute('aria-expanded')!==String(open))button.setAttribute('aria-expanded',String(open));
    if(!open){
      if(!options)return;
      if(reducedMotion()||!section.closest('dialog[open]')){options.remove();return;}
      if(options.inert)return;
      options.inert=true;
      options.classList.add('is-collapsing');
      window.DeckDisclosureMotionV327.settle(options,()=>{if(options.inert)options.remove()});
      return;
    }
    if(!options){
      options=document.createElement('div');
      options.className='deck-v307-filter-options';
      options.innerHTML='<div class="deck-v307-filter-options-inner"></div>';
      section.append(options);
    }
    if(options.inert){
      window.DeckDisclosureMotionV327.cancel(options);
      options.inert=false;
      options.classList.remove('is-collapsing');
    }
    updateFilterOptions(options.firstElementChild,category);
  }
  let filterDrag=null,filterSettle=null;
  function filterOffset(dialog){return parseFloat(getComputedStyle(dialog).translate.split(' ')[1])||0;}
  function resetFilterDrag(dialog){
    filterDrag=null;
    filterSettle?.cancel();
    filterSettle=null;
    dialog.removeAttribute('data-filter-dragging');
    dialog.style.removeProperty('--deck-filter-offset');
  }
  function bindFilterDrag(dialog){
    const header=dialog.querySelector('.deck-v261-sheet-head');
    function end(event){
      const drag=filterDrag;
      if(!drag||drag.id!==event.pointerId)return;
      filterDrag=null;
      if(!drag.moved)return;
      const offset=filterOffset(dialog);
      const elapsed=Math.max(1,event.timeStamp-drag.started);
      if(event.type==='pointerup'&&(offset>=Math.min(96,dialog.offsetHeight*.24)||(offset>=28&&offset/elapsed>.65))){
        closeFilters(offset);
        return;
      }
      resetFilterDrag(dialog);
      const duration=window.DeckNavigation.motionDuration('sheet');
      if(duration&&offset)filterSettle=dialog.animate(
        [{translate:`0 ${offset}px`},{translate:'0 0'}],{duration:Math.min(200,duration),easing:'cubic-bezier(.2,.8,.2,1)'});
    }
    header.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0||filterClosing||event.target.closest('button,input,select,a'))return;
      filterDrag={id:event.pointerId,x:event.clientX,y:event.clientY,started:event.timeStamp,moved:false,base:0};
      header.setPointerCapture(event.pointerId);
    });
    header.addEventListener('pointermove',event=>{
      const drag=filterDrag;
      if(!drag||drag.id!==event.pointerId)return;
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
      if(!drag.moved){
        if(Math.max(Math.abs(dx),Math.abs(dy))<6)return;
        if(dy<=0||Math.abs(dx)>Math.abs(dy)){filterDrag=null;return;}
        drag.base=filterOffset(dialog);
        filterSettle?.cancel();
        filterSettle=null;
        dialog.setAttribute('data-filter-dragging','');
        drag.moved=true;
      }
      dialog.style.setProperty('--deck-filter-offset',`${Math.max(0,drag.base+dy)}px`);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(type,end);
  }
  function ensureFilterDialog(){
    let dialog=document.getElementById('deckV261CompendiumSheet');
    if(!dialog){
      dialog=document.createElement('dialog');
      dialog.id='deckV261CompendiumSheet';
      dialog.setAttribute('aria-labelledby','deckV261SheetTitle');
      document.body.append(dialog);
    }
    if(dialog.dataset.v307Ready!=='true'){
      dialog.dataset.v307Ready='true';
      dialog.innerHTML=
        '<header class="deck-v261-sheet-head"><span class="deck-filter-grip" aria-hidden="true"></span><div><strong id="deckV261SheetTitle">Filters</strong><span data-filter-active-count role="status" aria-atomic="true">0 active</span></div><button type="button" class="deck-filter-clear" data-v307-clear>Clear all</button><button type="button" data-v270-close aria-label="Close filters">×</button></header>'+
        '<div class="deck-v261-sheet-body" id="deckV261SheetBody"></div>'+
        '<footer class="deck-v261-sheet-foot"><button type="button" data-dnd-filter-more hidden aria-expanded="false">More</button><button type="button" data-v270-close>Done</button></footer>';
      bindFilterDrag(dialog);
      dialog.addEventListener('click',filterClick);
      dialog.addEventListener('change',filterChange);
      dialog.addEventListener('close',()=>{
        resetFilterDrag(dialog);
        const restore=filterOpener;
        window.DeckOverlays?.cancelMotion?.(dialog);
        filterPage='';
        filterOpener=null;
        expandedCategory='';
        filterClosing=false;
        dialog.classList.remove('deck-v288-is-closing');
        if(!window.DeckOverlays?.open)requestAnimationFrame(()=>restore?.isConnected&&restore.focus({preventScroll:true}));
        window.dispatchEvent(new CustomEvent('deck:v270-filters-close'));
      });
      dialog.addEventListener('cancel',event=>{event.preventDefault();closeFilters()});
    }
    return dialog;
  }
  function renderFilters(){
    const config=filterPages[filterPage];
    if(!config)return;
    const dialog=ensureFilterDialog();
    const title=dialog.querySelector('#deckV261SheetTitle');
    if(title.textContent!==config.title+' Filters')title.textContent=config.title+' Filters';
    const descriptors=filterDescriptors(filterPage),count=descriptors.length;
    const counter=dialog.querySelector('[data-filter-active-count]');
    if(counter.textContent!==`${count} active`)counter.textContent=`${count} active`;
    dialog.querySelector('[data-v307-clear]').hidden=!count;
    counter.hidden=!count;
    const advanced=config.categories.some(category=>category.advanced),more=dialog.querySelector('[data-dnd-filter-more]');
    more.hidden=!advanced;more.setAttribute('aria-expanded',String(advancedFiltersOpen));
    const advancedFacets=new Set(config.categories.filter(category=>category.advanced).map(category=>category.facet));
    const activeAdvanced=advanced?descriptors.filter(item=>advancedFacets.has(item.key)).length:0;
    more.textContent=(advancedFiltersOpen?'Less':'More')+(activeAdvanced?' ('+activeAdvanced+')':'');
    const categories=config.categories.filter(category=>(!category.advanced||advancedFiltersOpen));
    const host=dialog.querySelector('#deckV261SheetBody');
    const sections=new Map([...host.children].map(section=>[section.firstElementChild.dataset.v307FilterCategory,section]));
    categories.forEach((category,index)=>{
      const section=sections.get(category.id)||renderFilterCategory(category);
      sections.delete(category.id);
      if(host.children[index]!==section)host.insertBefore(section,host.children[index]||null);
      syncFilterCategory(section,category);
    });
    sections.forEach(section=>section.remove());
    window.dispatchEvent(new CustomEvent('deck:v270-filters-render',{detail:{page:filterPage,count}}));
  }
  let filterRenderFrame=0;
  function queueFilterRender(){
    if(filterRenderFrame)return;
    filterRenderFrame=requestAnimationFrame(()=>{filterRenderFrame=0;renderFilters();});
  }
  function openFilters(name,source){
    if((!filterPages[name]))return;
    filterPage=name;advancedFiltersOpen=false;
    filterOpener=source||document.activeElement;
    expandedCategory='';
    const dialog=ensureFilterDialog();
    window.DeckOverlays?.cancelMotion?.(dialog);
    resetFilterDrag(dialog);
    filterClosing=false;
    dialog.classList.remove('deck-v288-is-closing');
    renderFilters();
    if(!window.DeckOverlays?.open?.(dialog,{kind:'filters',opener:filterOpener,initialFocus:dialog.querySelector('[data-v270-close]'),close:()=>closeFilters()}))if(!dialog.open)dialog.showModal();
  }
  function closeFilters(offset){
    const dialog=document.getElementById('deckV261CompendiumSheet');
    if(!dialog?.open||filterClosing)return;
    const start=typeof offset==='number'?offset:filterOffset(dialog);
    resetFilterDrag(dialog);
    if(reducedMotion()||!window.DeckNavigation.motionDuration('sheet')){dialog.close();return;}
    filterClosing=true;
    dialog.style.setProperty('--deck-filter-offset',`${start}px`);
    dialog.classList.add('deck-v288-is-closing');
    const finish=()=>{if(dialog.open&&dialog.classList.contains('deck-v288-is-closing'))dialog.close();else filterClosing=false};
    if(window.DeckOverlays?.afterMotion)window.DeckOverlays.afterMotion(dialog,finish);else finish();
  }
  function toggleFilterCategory(next){
    expandedCategory=expandedCategory===next?'':next;
    renderFilters();
  }
  function renderNamedPage(name){
    try{
      if(name==='dnd-spells')library.service('dnd-spells').render();
      else if(name==='dnd-feats')library.service('dnd-feats').render();
      else if(name==='spells')renderSpells?.();
      else if(name==='weapons')renderWeapons?.();
      else if(name==='gear')renderGear?.();
      else if(name==='conditions')renderConditions?.();
      else if(name==='war')renderTree?.();
      else if(name==='feats')window.DeckFeats?.render?.();
    }catch(_){}
  }
  function values(source){try{return source instanceof Set?[...source].map(String):[]}catch(_){return[]}}
  function filterDescriptors(name){
    const descriptors=[];
    const add=(key,value,label,group='')=>descriptors.push({key,value:String(value??''),label:String(label),group:String(group)});
    try{
      if(name==='dnd-spells')return library.service('dnd-spells').descriptors();
      if(name==='dnd-feats')return library.service('dnd-feats').descriptors();
      if(name==='feats')return window.DeckFeats?.descriptors?.()||[];
      if(name==='spells'){
        const query=document.getElementById('spellSearchInput')?.value.trim();if(query)add('query','',query,'Search');
        if(spellFavoritesOnly)add('favorites','true','Favorites','View');
        if(compendiumSpellFilter.recommendation)add('recommendation','', 'Top Picks','View');
        else if(compendiumSpellFilter.character)add('character','', 'For My Build','View');
        values(spellActiveLevels).forEach(value=>add('level',value,value,'Level'));
        values(spellActiveSchools).forEach(value=>add('school',value,value,'School'));
        values(spellActiveClasses).forEach(value=>add('class',value,value,'Class'));
        descriptors.push(...compendiumSpellFacetDescriptors(),...spellTools().descriptors(library.filters.capture('spells')));
      }else if(name==='weapons'){
        const query=document.getElementById('weaponSearchInput')?.value.trim();if(query)add('query','',query,'Search');
        if(weaponFavoritesOnly)add('favorites','true','Favorites','View');
        values(weaponActiveCategories).forEach(value=>add('category',value,value,'Category'));
        values(weaponActiveTraits).forEach(value=>add('role',value,value,'Role'));
        values(weaponActiveDamageTypes).forEach(value=>add('damage',value,value,'Damage'));
      }else if(name==='gear'){
        const query=document.getElementById('gearSearchInput')?.value.trim();if(query)add('query','',query,'Search');
        if(gearFavoritesOnly)add('favorites','true','Favorites','View');
        values(gearTiers()).forEach(value=>add('tier',value,roman(value),'Tier'));
      }else if(name==='conditions'){
        const query=document.getElementById('conditionSearchInput')?.value.trim();if(query)add('query','',query,'Search');
        if(conditionFavoritesOnly)add('favorites','true','Favorites','View');
        values(conditionActiveRoles).forEach(value=>add('type',value,value,'Type'));
        values(conditionActiveElements).forEach(value=>add('element',value,value,'Element'));
        values(conditionActiveMechanics).forEach(value=>add('mechanic',value,value,'Rule'));
      }else if(name==='war'){
        const query=document.getElementById('searchInput')?.value.trim();if(query)add('query','',query,'Search');
        if(selectedOnlyFilter)add('selected','true','Chosen','View');
        if(tacticFavoritesOnly)add('favorites','true','Favorites','View');
        values(activeFilters).forEach(value=>{let label=value;try{label=categories.find(item=>String(item.id)===value)?.label||value}catch(_){}add('type',value,label,'Type')});
        const mode=window.DeckBrowseModesV327?.getWarMode?.()||String(state?.warContentMode||'all');if(mode!=='all')add('mode',mode,mode==='paths'?'Paths':'Tactics','Show');
        const tiers=window.DeckBrowseModesV327?.getWarTiers?.()||(Array.isArray(state?.warTierFilters)?state.warTierFilters.map(String):[]);tiers.forEach(value=>add('tier',value,roman(value),'Tier'));
      }
    }catch(_){}
    return descriptors;
  }
  function renderResultSummary(name,{resultCount=0,totalCount=null,noun='results'}={}){
    const id={spells:'spellResultsInfo',weapons:'weaponResultsInfo',gear:'gearResultsInfo',conditions:'conditionResultsInfo',war:'warResultsInfo',feats:'featResultsInfo','dnd-spells':'dndSpellResultsInfo','dnd-feats':'dndFeatResultsInfo'}[name];
    const host=document.getElementById(id);if(!host)return;
    host.classList.add('deck-filter-summary-host');
    host.innerHTML=window.DeckComponents?.filters?.summary?.({page:name,shown:resultCount,total:totalCount,noun,active:filterDescriptors(name)})||'';
  }
  function emptyMarkup(name,noun){
    return window.DeckComponents?.filters?.empty?.({page:name,noun,active:filterDescriptors(name).length>0})||'';
  }
  function removeFilter(name,key,value){
    try{
      if(name==='dnd-spells'){library.service('dnd-spells').removeFilter(key,value);renderFilters();return;}
      if(name==='dnd-feats'){library.service('dnd-feats').removeFilter(key,value);renderFilters();return;}
      if(name==='feats'){window.DeckFeats?.removeFilter?.(key,value);renderFilters();return;}
      if(key==='query'){
        const id={spells:'spellSearchInput',weapons:'weaponSearchInput',gear:'gearSearchInput',conditions:'conditionSearchInput',war:'searchInput'}[name];const input=document.getElementById(id);if(input)input.value='';
      }else if(key==='favorites'){
        if(name==='spells')spellFavoritesOnly=false;else if(name==='weapons')weaponFavoritesOnly=false;else if(name==='gear')gearFavoritesOnly=false;else if(name==='conditions')conditionFavoritesOnly=false;else if(name==='war')tacticFavoritesOnly=false;
      }else if(name==='spells'){
        if(key==='powerSort')spellPowerSort=false;
        else if(key==='powerTiers')spellPowerTiers.delete(value);
        else if(key==='recommendation')compendiumSpellFilter.recommendation='';
        else if(key==='character')compendiumSpellFilter.character=false;
        else if(Object.hasOwn(compendiumSpellFacetLabels,key))compendiumSpellFilter.facets[key]=compendiumSpellFilter.facets[key].filter(term=>term!==value);
        else ({level:spellActiveLevels,school:spellActiveSchools,class:spellActiveClasses})[key]?.delete(value);
      }
      else if(name==='weapons')({category:weaponActiveCategories,role:weaponActiveTraits,damage:weaponActiveDamageTypes})[key]?.delete(value);
      else if(name==='gear'&&key==='tier')gearTiers()?.delete(value);
      else if(name==='conditions')({type:conditionActiveRoles,element:conditionActiveElements,mechanic:conditionActiveMechanics})[key]?.delete(value);
      else if(name==='war'){
        if(key==='selected')selectedOnlyFilter=false;
        else if(key==='type')activeFilters.delete(value);
        else if(key==='mode'&&window.DeckBrowseModesV327?.setWarMode){window.DeckBrowseModesV327.setWarMode(value);renderFilters();return}
        else if(key==='tier'&&window.DeckBrowseModesV327?.toggleWarTier){window.DeckBrowseModesV327.toggleWarTier(value);renderFilters();return}
      }
    }catch(_){}
    renderNamedPage(name);renderFilters();
  }
  function clearFilters(name){
    try{
      if(name==='dnd-spells'){library.service('dnd-spells').clearFilters();renderFilters();return;}
      if(name==='dnd-feats'){library.service('dnd-feats').clearFilters();renderFilters();return;}
      if(name==='feats'){window.DeckFeats?.clearFilters?.();renderFilters();return;}
      if(name==='spells'){
        library.filters.apply('spells',{});
        renderFilters();
        return;
      }else if(name==='weapons'){
        document.getElementById('weaponSearchInput').value='';
        weaponFavoritesOnly=false;
        weaponActiveCategories.clear();weaponActiveTraits.clear();weaponActiveDamageTypes.clear();
      }else if(name==='gear'){
        document.getElementById('gearSearchInput').value='';
        gearFavoritesOnly=false;
        gearTiers()?.clear();
        normalizeGearType(browseSection());
      }else if(name==='conditions'){
        document.getElementById('conditionSearchInput').value='';
        conditionFavoritesOnly=false;
        conditionActiveRoles.clear();conditionActiveElements.clear();conditionActiveMechanics.clear();
      }else if(name==='war'){
        const input=document.getElementById('searchInput');if(input)input.value='';
        selectedOnlyFilter=false;tacticFavoritesOnly=false;activeFilters.clear();
        if(window.DeckBrowseModesV327?.clearWarFilters){window.DeckBrowseModesV327.clearWarFilters();renderFilters();return}
        state.warContentMode='all';state.warTierFilters=[];state.warTiers=[];
        try{save?.()}catch(_){}
        try{renderCategoryFilters?.()}catch(_){}
      }
    }catch(_){}
    renderNamedPage(name);
    renderFilters();
  }
  function getActiveCount(name){
    try{return filterDescriptors(name).length}catch(_){}
    try{return baseMobileFilters?.getActiveCount?.(name)||0}catch(_){return 0}
  }
  let catalogueResultsFrame=0;
  function applyCatalogueFilters(change){
    const name=filterPage;
    change({renderNow:false});
    renderFilters();
    if(catalogueResultsFrame)cancelAnimationFrame(catalogueResultsFrame);
    catalogueResultsFrame=requestAnimationFrame(()=>{
      catalogueResultsFrame=0;
      if(currentPage()!==name)return;
      const results=name==='dnd-spells'?'#dndSpellCards':name==='dnd-feats'?'#dndFeatCards':'#spellCards';
      window.DeckNavigation.updateVisibleResults(()=>renderNamedPage(name),document.querySelector(results));
    });
  }
  function filterClick(event){
    if(event.target===event.currentTarget){closeFilters();return}
    const more=event.target.closest('[data-dnd-filter-more]');
    if(more){advancedFiltersOpen=!advancedFiltersOpen;if(!advancedFiltersOpen&&filterPages[filterPage]?.categories.some(category=>category.advanced&&category.id===expandedCategory))expandedCategory='';renderFilters();return;}
    const category=event.target.closest('[data-v307-filter-category]');
    if(category){
      const next=category.dataset.v307FilterCategory;
      toggleFilterCategory(next);
      return;
    }
    const power=event.target.closest('[data-spell-power-filter]');
    if(power){
      const criteria=spellTools().toggle(library.filters.capture(filterPage),power.dataset.spellPowerFilter);
      applyCatalogueFilters(options=>library.filters.apply(filterPage,criteria,options));
      return;
    }
    const catalogue=event.target.closest('[data-dnd-filter-facet]');
    if(catalogue){
      const {dndFilterFacet:facet,dndFilterValue:value}=catalogue.dataset;
      applyCatalogueFilters(options=>library.service(filterPage).toggleFilter(facet,value,options));
      return;
    }
    const feat=event.target.closest('[data-v307-feat-facet]');
    if(feat){window.DeckFeats?.toggleFilter?.(feat.dataset.v307FeatFacet,feat.dataset.v307FeatValue);queueFilterRender();return;}
    const picker=event.target.closest('[data-v307-picker]');
    if(picker){
      const options=document.querySelectorAll('#'+CSS.escape(picker.dataset.v307Picker)+' .multi-picker__menu .multi-picker__option');
      options[Number(picker.dataset.v307Index)]?.click();
      queueFilterRender();
      return;
    }
    const condition=event.target.closest('[data-v307-condition]');
    if(condition){
      const set=conditionSet(condition.dataset.v307Condition);
      const value=condition.dataset.v307Value;
      if(value==='__all__')set.clear();
      else if(set.size===0)set.add(value);
      else if(set.has(value))set.delete(value);
      else set.add(value);
      renderConditions?.();
      queueFilterRender();
      return;
    }
    const gearSection=event.target.closest('[data-v307-filter-gear-section]');
    if(gearSection){setGearSection(gearSection.dataset.v307FilterGearSection,true);queueFilterRender();return}
    const gearTier=event.target.closest('[data-v307-filter-gear-tier]');
    if(gearTier){toggleGearTier(gearTier.dataset.v307FilterGearTier);queueFilterRender();return}
    const warMode=event.target.closest('[data-v327-filter-war-mode]');
    if(warMode){
      const next=warMode.dataset.v327FilterWarMode;
      if(window.DeckBrowseModesV327?.setWarMode){window.DeckBrowseModesV327.setWarMode(next);queueFilterRender();return}
      state.warContentMode=state.warContentMode===next?'all':next;
      try{save?.()}catch(_){}
      renderTree?.();queueFilterRender();return;
    }
    const warTier=event.target.closest('[data-v327-filter-war-tier]');
    if(warTier){
      if(window.DeckBrowseModesV327?.toggleWarTier){window.DeckBrowseModesV327.toggleWarTier(warTier.dataset.v327FilterWarTier);queueFilterRender();return}
      const selected=new Set((Array.isArray(state?.warTierFilters)?state.warTierFilters:[]).map(String));
      const key=warTier.dataset.v327FilterWarTier;
      if(selected.has(key))selected.delete(key);else selected.add(key);
      state.warTierFilters=[...selected].sort();state.warTiers=state.warTierFilters.slice();
      try{save?.()}catch(_){}
      renderTree?.();queueFilterRender();return;
    }
    const warLevel=event.target.closest('[data-v327-filter-war-level]');
    if(warLevel){
      window.DeckBrowseModesV327?.setWarLevel?.(warLevel.dataset.v327FilterWarLevel);
      queueFilterRender();
      return;
    }
    const war=event.target.closest('[data-v307-war-attr]');
    if(war){
      document.querySelector('#deckV152WarFilters ['+war.dataset.v307WarAttr+'="'+CSS.escape(war.dataset.v307WarValue)+'"]')?.click();
      queueFilterRender();
      return;
    }
    const clear=event.target.closest('[data-v307-clear]');
    if(clear){if(clear.getAttribute('aria-disabled')!=='true')clearFilters(filterPage);return}
    if(event.target.closest('[data-v270-close]')){event.preventDefault();closeFilters()}
  }
  function filterChange(event){
    const level=event.target.closest('[data-v307-war-level]');
    if(level){
      document.querySelector('#deckV152WarFilters [data-v193-war-level-option="'+CSS.escape(level.value)+'"]')?.click();
      queueFilterRender();
    }
  }
  function notifyRendered(name){
    if(filterPage===name&&document.getElementById('deckV261CompendiumSheet')?.open)queueFilterRender();
  }
  function syncConditionsFilterButton(){
    const button=document.getElementById('deckV263FloatingFilters');
    if(!button||false||currentPage()!=='conditions')return;
    button.hidden=false;
    const count=getActiveCount('conditions');
    const badge=button.querySelector('b');
    if(badge)badge.textContent=count?String(count):'';
    button.setAttribute('aria-label',count?'Open filters, '+count+' active':'Open filters');
    button.setAttribute('aria-expanded',String(Boolean(document.getElementById('deckV261CompendiumSheet')?.open)));
    if(!button.style.left){
      const trigger=document.querySelector('#deckV204BottomNav [data-v204-destination="compendium"]');
      const rect=trigger?.getBoundingClientRect();
      button.style.left=Math.round(rect?.width?rect.left+rect.width/2:innerWidth*.7)+'px';
    }
  }
  function scheduleConditionsFilterButton(){
    requestAnimationFrame(()=>requestAnimationFrame(syncConditionsFilterButton));
  }
  function installOwners(){
    try{
      renderGearUpgrades=renderGearUpgradesV307;
      window.renderGearUpgrades=renderGearUpgradesV307;
    }catch(_){window.renderGearUpgrades=renderGearUpgradesV307}
    library.renderers.after('conditions','filter-chrome',()=>{notifyRendered('conditions');scheduleConditionsFilterButton()});
  }
  function initializeGear(){
    try{
      const initialized=persistence.readText(GEAR_INIT_KEY)==='true'||LEGACY_GEAR_INIT_KEYS.some(key=>persistence.readText(key)==='true');
      if(!initialized){
        gearTiers()?.clear();
      }
      persistence.writeText(GEAR_INIT_KEY,'true',{source:'library.gear-init'});
    }catch(_){}
    const initialSection=browseSection();
    setGearSection(initialSection,false);
    if(activePage==='gear')renderGear();
  }
  function onDocumentClick(event){
    const remove=event.target.closest?.('[data-deck-filter-remove][data-deck-filter-page]');
    if(remove){
      event.preventDefault();if(remove.disabled)return;remove.disabled=true;
      const name=remove.dataset.deckFilterPage,key=remove.dataset.deckFilterRemove,value=remove.dataset.deckFilterValue||'',restoreFocus=document.activeElement===remove;
      removeFilter(name,key,value);
      if(restoreFocus&&document.activeElement===document.body){
        (document.querySelector('[data-deck-filter-reset="'+name+'"]')||document.getElementById('deckV263FloatingFilters'))?.focus({preventScroll:true});
      }
      return;
    }
    const reset=event.target.closest?.('[data-deck-filter-reset]');
    if(reset){event.preventDefault();clearFilters(reset.dataset.deckFilterReset);document.getElementById('deckV263FloatingFilters')?.focus({preventScroll:true});try{showToast?.('Filters cleared.')}catch(_){}return}
    if(event.target.closest?.('#deckV263FloatingFilters')&&currentPage()==='conditions'){
      event.preventDefault();
      openFilters('conditions',event.target.closest('#deckV263FloatingFilters'));
    }
  }
  function onWindowGearClick(event){
    const summary=event.target.closest?.('#gearCards [data-v307-gear-toggle]');
    if(summary){
      event.preventDefault();
      event.stopImmediatePropagation();
      toggleGearEntry(summary.dataset.v307GearToggle,summary);
      return;
    }
    const viewButton=event.target.closest?.('#deckGearTabs [data-v307-gear-view]');
    const tierButton=event.target.closest?.('#deckV307GearTierBar [data-v307-gear-tier]');
    if(!viewButton&&!tierButton)return;
    event.preventDefault();
    event.stopPropagation();
    if(viewButton){
      const next=viewButton.dataset.v307GearView;
      const previous=currentGearSection();
      if(next!==previous)window.DeckNavigation.switchSubview(()=>setGearSection(next,true),
        '#gearCards,#gearResultsInfo',{direction:Math.sign(GEAR_VIEWS.indexOf(next)-GEAR_VIEWS.indexOf(previous))});
    }
    else toggleGearTier(tierButton.dataset.v307GearTier);
  }
  const filterApi=Object.freeze({
    open:openFilters,
    close:closeFilters,
    render:renderFilters,
    renderResultSummary,
    emptyMarkup,
    removeFilter,
    clearFilters,
    getActiveFilters:name=>filterDescriptors(name).map(item=>({...item})),
    getActiveCount,
    notifyRendered,
    getVersion:()=>VERSION
  });
  function boot(){

    installOwners();
    ensureFilterDialog();
    window.DeckMobileFiltersV307=filterApi;
    window.DeckFilterPopoverV314=Object.freeze({get element(){return document.getElementById('deckV261CompendiumSheet')},open:openFilters,close:closeFilters,isOpen:()=>Boolean(document.getElementById('deckV261CompendiumSheet')?.open),getVersion:()=>VERSION});
    window.DeckGearDisclosureV327=Object.freeze({toggle:toggleGearEntry,close:closeGearEntry,warm:(row,id)=>{const item=gearItemById(id||row?.dataset.v307GearId);if(item)hydrateGearEntry(row,item)}});
    window.DeckMobileFiltersV270=filterApi;
    window.DeckMobileCompendiumV261=Object.assign({},window.DeckMobileCompendiumV261||{},{
      openFilters:(name,source)=>openFilters(name,source),
      openOptions:(name,source)=>openFilters(name,source),
      getActiveCount,
      getVersion:()=>VERSION
    });
    initializeGear();
    scheduleConditionsFilterButton();
    window.addEventListener('click',onWindowGearClick,true);
    document.addEventListener('click',onDocumentClick,true);
    window.addEventListener('deck:navigation-change',scheduleConditionsFilterButton,{passive:true});
    window.addEventListener('deck:v270-filters-render',scheduleConditionsFilterButton,{passive:true});
    window.addEventListener('deck:v270-filters-close',scheduleConditionsFilterButton,{passive:true});
    window.addEventListener('pageshow',()=>{scheduleConditionsFilterButton()},{passive:true});
    ;
    window.DeckSimplificationV307=Object.freeze({
      sync:()=>{syncGearChrome();scheduleConditionsFilterButton()},
      setGearSection,getGearSection:currentGearSection,
      toggleGearTier,
      openFilters,
      getVersion:()=>VERSION
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
