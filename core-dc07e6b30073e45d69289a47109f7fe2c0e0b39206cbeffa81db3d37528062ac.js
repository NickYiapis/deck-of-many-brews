const featAbilityList=new Intl.ListFormat('en',{type:'disjunction'});
const FEAT_ABILITY_NAMES={strength:'STR',dexterity:'DEX',constitution:'CON',intelligence:'INT',wisdom:'WIS',charisma:'CHA'};
const FEAT_ABILITIES=Object.values(FEAT_ABILITY_NAMES);
const featAbilityPattern=new RegExp('\\b('+[...Object.keys(FEAT_ABILITY_NAMES),...FEAT_ABILITIES].join('|')+')\\b','gi');
function parseFeatAbilityIncrease(text,category){
  const source=String(text||'');
  if(/^Origin Feats?$/i.test(category||''))return {increase:null,remaining:source};
  const lines=source.split('\n');
  for(const [index,raw] of lines.entries()){
    const bullet=raw.match(/^[•●-]\s*/)?.[0]||'';
    const line=raw.slice(bullet.length).trim();
    const split=line.match(/^Increase one ability score by 2, or two scores by 1 each\b/i);
    const short=line.match(/^((?:(?:STR|DEX|CON|INT|WIS|CHA)\b(?:[,\s]+| or )*)+|One ability )\+([12])\b/i);
    const plain=line.match(/^Increase (?:your|one|its) (.+?) by ([12])\b/i);
    if(!split&&!short&&!plain)continue;
    const target=short?.[1]||plain?.[1]||'';
    const abilities=[...new Set([...target.matchAll(featAbilityPattern)].map(([,name])=>FEAT_ABILITY_NAMES[name.toLowerCase()]||name.toUpperCase()))];
    if(!abilities.length&&!split&&!/\b(?:ability(?: score)?|score)\b/i.test(target))continue;
    const clause=(split||short||plain)[0];
    const tail=line.slice(clause.length);
    const cap=tail.match(/^(?:\s*\(max(?:imum)?\s+(?:of\s+)?(\d+)\)|,?\s*(?:to|up to) a maximum of (\d+))/i);
    const remaining=tail.slice(cap?.[0].length||0).replace(/^[\s.;,]+/,'').replace(/^and\s+/i,'');
    if(remaining)lines[index]=bullet+remaining.charAt(0).toUpperCase()+remaining.slice(1);
    else lines.splice(index,1);
    const scores=abilities.length?featAbilityList.format(abilities):'one ability of your choice';
    const label=split?'+2 to one ability or +1 to two abilities':'+'+(short?.[2]||plain[2])+(abilities.length?' ':' to ')+scores;
    return {increase:{label,cap:Number(cap?.[1]||cap?.[2]||20),abilities:abilities.length?abilities:FEAT_ABILITIES},remaining:lines.join('\n')};
  }
  return {increase:null,remaining:source};
}
function formatFeatAbilityIncrease(value){
  return escapeHTML(value).replace(/(\+\d+ )?\b(STR|DEX|CON|INT|WIS|CHA)\b/g,
    (match,amount,ability)=>'<span class="deck-feat-ability" data-ability-card="'+ability.toLowerCase()+'">'+match+'</span>');
}
function featAbilityBadge(increase){
  return increase?'<small class="deck-feat-ability-badge"><span>'+formatFeatAbilityIncrease(increase.label)+'</span></small>':'';
}
function featAbilitySection(increase){
  return increase?'<section class="deck-feat-benefit"><h4>Ability Score Increase</h4><p>'+
    formatFeatAbilityIncrease(increase.label)+' up to '+increase.cap+'.</p></section>':'';
}
function featBenefitMarkup(name,lines){
  return '<section class="deck-feat-benefit"><h4>'+escapeHTML(name)+'</h4>'+lines+'</section>';
}
// Feat grades use official version IDs and stable Buffed IDs.
let featPowerData;
const featTiers=['S','A','B','C','D','F'];
function featPower(id){
  featPowerData??=JSON.parse(document.getElementById('deckDndFeatData').textContent).ratings||{};
  return Object.hasOwn(featPowerData,id)?featPowerData[id]:null;
}
function featPowerBadge(id){
  const row=featPower(id);
  if(!row)return '';
  const label='Feat tier '+row.tier+(row.review?' · Provisional':'');
  return '<span class="deck-spell-power" data-spell-tier="'+row.tier+'" data-feat-tier="'+row.tier+'" title="'+escapeHTML(label)+'" aria-label="'+escapeHTML(label)+'">'+row.tier+(row.review?'*':'')+'</span>';
}
function featPowerNote(id){
  const row=featPower(id);
  return row?'<section class="deck-dnd-feat-source"><h4>Feat rating '+row.tier+
    (row.review?' · Provisional':'')+'</h4><p>'+escapeHTML(row.reason)+'</p></section>':'';
}
function characterRecommendations(){return window.DeckApp.service('recommendations');}
function characterCatalogueContext(){
  const character=window.DeckCharacter,record=character.getActive();
  return record?.className?characterRecommendations().profile(record,character.progression,character.preparedSpells()):null;
}
function recommendationFocusButtons(goal){
  return Object.entries(characterRecommendations().roles).map(([key,label])=>
    `<button type="button" data-deck-recommend-focus="${key}" aria-pressed="${goal===key}">${label}</button>`).join('');
}
function syncRecommendationFocus(panel,goal){
  for(const button of panel.querySelectorAll('[data-deck-recommend-focus]'))
    button.setAttribute('aria-pressed',String(button.dataset.deckRecommendFocus===goal));
}
function characterCatalogueControl(input,getFilter,render,{favoritesLabel='spells'}={}){
  const toolbar=document.createElement('div');
  toolbar.className='deck-character-tools';
  toolbar.setAttribute('role','group');
  toolbar.setAttribute('aria-label','Catalogue shortcuts');
  toolbar.innerHTML='<button type="button" class="deck-character-filter">For My Build</button><button type="button" class="deck-character-recommend">Top Picks<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>';
  const [character,recommend]=toolbar.children;
  const choices=document.createElement('div');
  choices.className='deck-recommend-choices';
  choices.id=input.id+'RecommendationFocus';
  choices.setAttribute('role','group');
  choices.setAttribute('aria-label','Recommendation focus');
  choices.innerHTML=recommendationFocusButtons('auto');
  recommend.setAttribute('aria-controls',choices.id);
  let resultsFrame=0;
  const refresh=()=>{
    const top=window.scrollY;
    sync();
    if(resultsFrame)cancelAnimationFrame(resultsFrame);
    resultsFrame=requestAnimationFrame(()=>{
      resultsFrame=0;
      if(!toolbar.isConnected||toolbar.closest('[hidden],[inert]'))return;
      render();
      if(window.scrollY!==top)window.scrollTo({top,behavior:'instant'});
    });
  };
  character.addEventListener('click',()=>{
    const filter=getFilter();
    filter.character=character.getAttribute('aria-pressed')!=='true';
    filter.recommendation='';
    refresh();
  });
  recommend.addEventListener('click',()=>{const filter=getFilter();filter.recommendation=filter.recommendation?'':'auto';refresh();});
  choices.addEventListener('click',event=>{
    const button=event.target.closest('[data-deck-recommend-focus]');
    if(!button||getFilter().recommendation===button.dataset.deckRecommendFocus)return;
    getFilter().recommendation=button.dataset.deckRecommendFocus;
    refresh();
  });
  const star=document.createElement('button');
  star.type='button';
  star.className='deck-character-favorites';
  star.innerHTML=favoriteStarMarkup();
  star.setAttribute('aria-label',`Show favorite ${favoritesLabel}`);
  star.title='Favorites';
  toolbar.append(star);
  star.addEventListener('click',()=>{const filter=getFilter();filter.favorites=!filter.favorites;refresh();});
  (input.closest('.deck-cover-search')||input.closest('label')).after(toolbar,choices);
  function sync(){
    const filter=getFilter(),hasCharacter=Boolean(window.DeckCharacter.getActive()?.className);
    const active=hasCharacter&&Boolean(filter.recommendation);
    character.setAttribute('aria-pressed',String(hasCharacter&&Boolean(filter.character)&&!active));
    character.disabled=!hasCharacter;
    recommend.disabled=!hasCharacter;
    recommend.setAttribute('aria-expanded',String(active));
    recommend.setAttribute('aria-pressed',String(active));
    choices.hidden=!active;
    syncRecommendationFocus(choices,filter.recommendation);
    star.setAttribute('aria-pressed',String(Boolean(filter.favorites)));
  }
  return Object.freeze({sync});
}
function cataloguePicks(entries,kind,goal,context,{spellOverrides=null}={}){
  if(!context||!goal)return null;
  const ids=new Set(entries.map(item=>item.id)),library=window.DeckLibrary;
  const official=library.service('dnd-spells').list();
  return new Map(characterRecommendations().rank({
    record:context.record,context,kind,goal,limit:12,
    spells:spellOverrides?official.map(item=>spellOverrides.get(item.id)||item):official,
    feats:kind==='feat'?entries:[],accepts:id=>ids.has(id)
  }).map((item,index)=>[item.id,index]));
}
function characterFeatStatus(value,context){
  if(!context)return '';
  const eligibility=window.DeckApp.service('recommendations').featEligibility(value,context);
  if(eligibility.missing.length)return 'Prerequisites not met';
  if(eligibility.unknown.length)return 'Check '+eligibility.unknown.join(', ');
  return /^(?:none(?: listed)?|[-—])?$/i.test(String(value.prerequisite||'').trim())?'No prerequisites listed':'Prerequisites met';
}

(()=>{
  'use strict';
  /*
   * The v396 rich-document boundary.  Existing renderers still consume the
   * compatibility HTML stored by authoring.js, but every new edit is also
   * represented by this allowlisted document.  This gives later storage and
   * media work one stable contract without allowing arbitrary HTML/CSS.
   */
  const VERSION=1;
  const MAX_LENGTH=250000;
  const BLOCKS=new Set(['P','H1','H2','H3','H4','UL','OL','LI','BLOCKQUOTE','HR','TABLE','THEAD','TBODY','TR','TH','TD','ASIDE']);
  const INLINES=new Set(['BR','STRONG','EM','U','S','SPAN','A','CODE']);
  const allowedClass=value=>/^(?:deck-v307-(?:mark|glow|tone--(?:red|blue|green|purple|gold))|deck-v314-tone(?:--(?:white|ivory|gray|red|coral|orange|gold|yellow|lime|green|teal|cyan|ice|blue|violet|purple|magenta|pink))?|deck-rich-(?:size--(?:sm|md|lg|xl)|align--(?:left|center|right)|indent--[1-3]|checklist|checked|dice|statblock))$/.test(value);
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const safeRef=value=>/^(?:spell|condition|weapon|gear|tactic|feat|rule):[a-z][a-z0-9-]{2,95}$/i.test(String(value||''));
  const safeHref=value=>String(value||'').startsWith('#')&&String(value||'').length<=160;
  function elementNode(element){
    const tag=element.tagName;
    const mapped={B:'STRONG',I:'EM',DIV:'P',DEL:'S',STRIKE:'S'}[tag]||tag;
    if(!BLOCKS.has(mapped)&&!INLINES.has(mapped))return {type:'fragment',children:[...element.childNodes].map(node).filter(Boolean)};
    const attrs={};
    const classes=[...element.classList].filter(allowedClass);if(classes.length)attrs.className=classes.join(' ');
    if(mapped==='A'){
      const ref=element.getAttribute('data-deck-ref');
      if(safeRef(ref))attrs.ref=ref;
      else if(safeHref(element.getAttribute('href')))attrs.href=element.getAttribute('href');
      else return {type:'fragment',children:[...element.childNodes].map(node).filter(Boolean)};
    }
    if(mapped==='LI'&&element.parentElement?.matches('ul[data-deck-checklist]'))attrs.checked=element.getAttribute('data-deck-checked')==='true';
    if(mapped==='UL'&&element.hasAttribute('data-deck-checklist'))attrs.checklist=true;
    if(mapped==='SPAN'&&element.hasAttribute('data-deck-dice')){
      const expression=String(element.getAttribute('data-deck-dice')||'').trim();
      if(/^[0-9dD+\-*/()\s]{1,80}$/.test(expression))attrs.dice=expression;
    }
    if(mapped==='ASIDE'&&element.hasAttribute('data-deck-statblock'))attrs.statblock=true;
    return {type:mapped.toLowerCase(),attrs,children:[...element.childNodes].map(node).filter(Boolean)};
  }
  function node(value){
    if(value.nodeType===Node.TEXT_NODE)return {type:'text',text:String(value.nodeValue||'').slice(0,MAX_LENGTH)};
    if(value.nodeType!==Node.ELEMENT_NODE)return null;
    return elementNode(value);
  }
  function flatten(nodes){return nodes.flatMap(value=>value?.type==='fragment'?flatten(value.children||[]):value?[value]:[])}
  function validNode(value,depth=0){
    if(!value||typeof value!=='object'||depth>32)return null;
    if(value.type==='text')return {type:'text',text:String(value.text||'').slice(0,MAX_LENGTH)};
    const tag=String(value.type||'').toUpperCase();if(!BLOCKS.has(tag)&&!INLINES.has(tag))return null;
    const attrs=value.attrs&&typeof value.attrs==='object'?value.attrs:{};const clean={};
    if(typeof attrs.className==='string'){const classes=attrs.className.split(/\s+/).filter(allowedClass);if(classes.length)clean.className=classes.join(' ')}
    if(tag==='A'){if(safeRef(attrs.ref))clean.ref=attrs.ref;else if(safeHref(attrs.href))clean.href=attrs.href;else return {type:'fragment',children:(value.children||[]).map(child=>validNode(child,depth+1)).filter(Boolean)};}
    if(tag==='UL'&&attrs.checklist===true)clean.checklist=true;
    if(tag==='LI'&&attrs.checked===true)clean.checked=true;
    if(tag==='SPAN'&&/^[0-9dD+\-*/()\s]{1,80}$/.test(String(attrs.dice||'')))clean.dice=String(attrs.dice).trim();
    if(tag==='ASIDE'&&attrs.statblock===true)clean.statblock=true;
    return {type:tag.toLowerCase(),attrs:clean,children:flatten((Array.isArray(value.children)?value.children:[]).map(child=>validNode(child,depth+1)).filter(Boolean))};
  }
  function fromHTML(input){
    const template=document.createElement('template');template.innerHTML=String(input||'').slice(0,MAX_LENGTH);
    const nodes=flatten([...template.content.childNodes].map(node).filter(Boolean));
    return {schemaVersion:VERSION,type:'rich-document',nodes:nodes.length?nodes:[{type:'p',attrs:{},children:[{type:'br',attrs:{},children:[]}]}]};
  }
  function normalize(value){
    if(value&&typeof value==='object'&&Number(value.schemaVersion)===VERSION&&value.type==='rich-document'){
      const nodes=flatten((Array.isArray(value.nodes)?value.nodes:[]).map(node=>validNode(node)).filter(Boolean));
      return {schemaVersion:VERSION,type:'rich-document',nodes:nodes.length?nodes:[{type:'p',attrs:{},children:[{type:'br',attrs:{},children:[]}]}]};
    }
    return fromHTML(typeof value==='string'?value:'');
  }
  function htmlNode(value){
    if(value.type==='text')return esc(value.text);
    if(value.type==='fragment')return (value.children||[]).map(htmlNode).join('');
    const tag=value.type;const attrs=value.attrs||[];let properties='';
    if(attrs.className)properties+=` class="${esc(attrs.className)}"`;
    if(tag==='a')properties+=attrs.ref?` href="#${esc(attrs.ref)}" data-deck-ref="${esc(attrs.ref)}"`:` href="${esc(attrs.href)}"`;
    if(tag==='ul'&&attrs.checklist)properties+=' data-deck-checklist="true"';
    if(tag==='li'&&attrs.checked)properties+=' data-deck-checked="true"';
    if(tag==='span'&&attrs.dice)properties+=` data-deck-dice="${esc(attrs.dice)}"`;
    if(tag==='aside'&&attrs.statblock)properties+=' data-deck-statblock="true" role="note"';
    if(tag==='br'||tag==='hr')return `<${tag}${properties}>`;
    return `<${tag}${properties}>${(value.children||[]).map(htmlNode).join('')}</${tag}>`;
  }
  function toHTML(value){return normalize(value).nodes.map(htmlNode).join('')||'<p><br></p>';}
  function sanitize(input){return toHTML(fromHTML(input));}
  function plainText(value){
    const output=[];const walk=node=>{if(node.type==='text')output.push(node.text);else{(node.children||[]).forEach(walk);if(['p','h1','h2','h3','h4','li','blockquote','tr','hr','aside'].includes(node.type))output.push('\n');}};normalize(value).nodes.forEach(walk);return output.join('').replace(/\n{3,}/g,'\n\n').trim();
  }
  const api=Object.freeze({version:VERSION,fromHTML,normalize,toHTML,sanitize,plainText,isSafeReference:safeRef});
  window.DeckRichDocuments=api;
})();
(()=>{
  'use strict';
  // Built-in catalogue content. Stable IDs and exact authored mechanics; document layout markers omitted.
  const feats=[{"id":"athlete","name":"Athlete","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Strength, Dexterity, or Constitution score by 1, to a maximum of 20."},{"name":"Climb Speed","text":"You gain a Climb Speed equal to your Speed."},{"name":"Hop Up","text":"When you have the Prone condition, you can right yourself with only 5 feet of movement."},{"name":"Jumping","text":"You can make a running Long or High Jump after moving only 5 feet, and your jumping distance is doubled."}],"description":"","nameOnly":false},{"id":"charger","name":"Charger","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Strength or Dexterity score by 1, to a maximum of 20."},{"name":"Improved Dash","text":"When you take the Dash Action, your Speed increases by 10 feet for that action, and you can Dash as a Bonus Action a number of times equal to your proficiency bonus."},{"name":"Charge Attack","text":"If you move at least 10 feet toward a target immediately before hitting it with a melee attack roll as part of the Attack action, choose one of the following effects: gain a 1d8 bonus to the attack's damage roll, or push the target up to 10 feet away if it is no more than one size larger than you. You can use this benefit only once on each of your turns."}],"description":"","nameOnly":false},{"id":"crusher","name":"Crusher","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Strength or Constitution score by 1, to a maximum of 20."},{"name":"Push","text":"When you hit a creature with an attack that deals Bludgeoning damage, you can move it 5 feet to an unoccupied space if the target is no more than one size larger than you."},{"name":"Enhanced Critical","text":"When you score a Critical Hit that deals Bludgeoning damage, you add an extra die to the damage, and attack rolls against that creature have Advantage until the end of your next turn."}],"description":"","nameOnly":false},{"id":"durable","name":"Durable","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Constitution score by 1, to a maximum of 20."},{"name":"Defy Death","text":"You have Advantage on Death Saving Throws; you add your Con modifier to them, and any roll that totals 20 or higher is treated as a nat 20."},{"name":"Speedy Recovery","text":"As a Bonus Action, you can expend one or more of your Hit Point Dice, roll the die, and regain Hit Points equal to the roll. If you roll two dice, you can also add your Constitution modifier to the roll."}],"description":"","nameOnly":false},{"id":"heavy-armor-master","name":"Heavy Armor Master","category":"General Feats","ancestry":"","prerequisite":"Level 4+, Heavy Armor Training","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Constitution or Strength score by 1, to a maximum of 20."},{"name":"Improved Defence","text":"While wearing heavy armor you gain a +1 bonus to your AC."},{"name":"Damage Reduction","text":"When you're hit by an attack  while you're wearing Heavy armor, any Bludgeoning, Piercing, and Slashing damage dealt to you by that attack is reduced by an amount equal to your Proficiency Bonus."}],"description":"","nameOnly":false},{"id":"keen-mind","name":"Keen Mind","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Intelligence score by 1, to a maximum of 20."},{"name":"Lore Knowledge","text":"Choose two of the following skills: Arcana, History, Investigation, Nature, or Religion. You gain proficiency in one, and Expertise in the other."},{"name":"Quick Study","text":"You can take the Study Action as a Bonus Action."}],"description":"","nameOnly":false},{"id":"martial-weapon-training","name":"Martial Weapon Training","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Strength or Dexterity score by 1, to a maximum of 20."},{"name":"Weapon Proficiency","text":"You gain proficiency with Martial weapons."},{"name":"Mastery Property","text":"Your training with weapons allows you to use the mastery property of one kind of Simple or Martial weapon of your choice. Whenever you finish a Long Rest, you can change the kind of weapon to another eligible kind."}],"description":"","nameOnly":false},{"id":"observant","name":"Observant","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Intelligence or Wisdom score by 1, to a maximum of 20."},{"name":"Keen Observer","text":"Choose two of the following skills: Insight, Investigation, or Perception. You gain proficiency in one, and Expertise in the other."},{"name":"Quick Search","text":"You can take the Search Action as a Bonus Action."}],"description":"","nameOnly":false},{"id":"piercer","name":"Piercer","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Strength or Dexterity by 1, to a maximum of 20."},{"name":"Puncture","text":"Once per turn, when you hit a creature with an attack that deals Piercing damage, you can reroll the attack's damage dice and use the highest roll."},{"name":"Enhanced Critical","text":"When you score a Critical Hit that deals Piercing damage to a creature, you can roll one additional damage die when determining the extra Piercing damage the target takes."}],"description":"","nameOnly":false},{"id":"poisoner","name":"Poisoner","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Dexterity, Intelligence, Wisdom, or Charisma score by 1, to a maximum of 20."},{"name":"Potent Poison","text":"When you make a damage roll that deals Poison damage, it ignores Resistance to Poison damage and treats immunity as resistance."}],"description":"","nameOnly":false},{"id":"skill-expert","name":"Skill Expert","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase one ability score of your choice by 1, to a maximum of 20."},{"name":"Skill Proficiency","text":"You gain proficiency in two skills of your choice."},{"name":"Expertise","text":"Choose one skill in which you have proficiency but lack Expertise. You gain Expertise with that skill."}],"description":"","nameOnly":false},{"id":"skulker","name":"Skulker","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Dexterity score by 1, to a maximum of 20."},{"name":"Blindsight","text":"You have Blindsight with a range of 20 feet."},{"name":"Fog of War","text":"You exploit the distractions of battle, gaining Advantage on any Dexterity (Stealth) check you make as part of the Hide action during combat."},{"name":"Sniper","text":"If you make an attack roll while hidden and the roll misses, making the attack roll doesn't reveal your location. If it hits you roll your damage dice with advantage."}],"description":"","nameOnly":false},{"id":"slasher","name":"Slasher","category":"General Feats","ancestry":"","prerequisite":"","intro":"","benefits":[{"name":"Ability Score Increase","text":"Increase your Strength or Dexterity score by 1, to a maximum of 20."},{"name":"Hamstring","text":"Once per turn, when you hit a creature with an attack that deals Slashing damage, you can reduce the Speed of that creature by 20 feet until the start of your next turn."},{"name":"Enhanced Critical","text":"When you score a Critical Hit that deals Slashing damage to a creature, you deal the maximum amount of each die, and it has Disadvantage on attack rolls until the start of your next turn."}],"description":"","nameOnly":false},{"id":"dragon-fear","name":"Dragon Fear","category":"Racial Feats","ancestry":"","prerequisite":"Dragonborn","intro":"When angered, you can radiate menace. You gain the following benefits:","benefits":[{"name":"Ability Score Increase","text":"Increase your Strength, Constitution, or Charisma score by 1, to a maximum of 20."},{"name":"Terrifying Breath","text":"When you expend a use of your Breath Weapon trait, you can roar, forcing each creature hit to make a Wisdom save (DC 8 + your proficiency bonus + your Constitution modifier). On a failed save, a target becomes frightened of you for 1 minute. If the frightened target takes any damage, it can repeat the save, ending the effect on itself on a success."}],"description":"","nameOnly":false},{"id":"drow-high-magic","name":"Drow High Magic","category":"Racial Feats","ancestry":"","prerequisite":"Elf (drow)","intro":"You learn more of the magic typical of dark elves","benefits":[{"name":"Ability Score Increase","text":"Increase your Intelligence, Wisdom, or Charisma score by 1, to a maximum of 20."},{"name":"Drow Magic","text":"You learn the Detect Magic spell and can cast it at will, without a spell slot. You also learn Levitate and Dispel Magic, each of which you can cast once without a spell slot once per Short Rest."}],"description":"","nameOnly":false},{"id":"dwarven-fortitude","name":"Dwarven Fortitude","category":"Racial Feats","ancestry":"","prerequisite":"Dwarf","intro":"You have the blood of dwarf heroes flowing through your veins. You gain the following benefits:","benefits":[{"name":"Ability Score Increase","text":"Increase your Strength, Dexterity, or Constitution score by 1, to a maximum of 20."},{"name":"Dodge and Heal","text":"Whenever you take the Dodge action in combat, you can spend one Hit Die to heal yourself. Roll the dice, add your Constitution modifier to each roll, and regain Hit Points equal to the total (minimum of 1)."},{"name":"Restore","text":"When taking your first Short rest of the day, you gain additional hit dice equal to your proficiency bonus."}],"description":"","nameOnly":false},{"id":"fade-away","name":"Fade Away","category":"Racial Feats","ancestry":"","prerequisite":"Gnome","intro":"You have learned a magical trick for fading away when you suffer harm. You gain the following benefits:","benefits":[{"name":"Ability Score Increase","text":"Increase your Dexterity or Intelligence score by 1, to a maximum of 20."},{"name":"Cunning","text":"Immediately after you take damage, you can use a reaction to magically become invisible until the end of your next turn or until you deal damage or force someone to make a save. You can use this ability a number of times equal to your proficiency bonus per Short Rest."}],"description":"","nameOnly":false},{"id":"orcish-fury","name":"Orcish Fury","category":"Racial Feats","ancestry":"","prerequisite":"Half-orc","intro":"Your fury burns tirelessly. You gain the following benefits:","benefits":[{"name":"Ability Score Increase","text":"Increase your Strength or Constitution score by 1, up to a maximum of 20."},{"name":"Furious Strike","text":"When you hit with an attack, you can roll one of the damage dice an additional time and add it as extra damage. You can use this ability proficiency bonus times per short rest and regain a use when you roll initiative."},{"name":"Strike from the Grave","text":"Immediately after you use your Relentless Endurance trait, you can use your reaction to make one weapon attack."}],"description":"","nameOnly":false},{"id":"blind-warrior","name":"Blind Warrior","category":"Fighting Styles","ancestry":"","prerequisite":"","intro":"You have blindsight with a range in feet equal to 5 times your proficiency bonus. In that range, you can see invisible targets and anything that isn’t behind total cover or hidden from you.","benefits":[],"description":"","nameOnly":false},{"id":"great-weapon-fighting","name":"Great Weapon Fighting","category":"Fighting Styles","ancestry":"","prerequisite":"","intro":"When you roll damage for an attack you make with a Melee weapon that you are holding with two hands, you can reroll any 1 or 2 on a damage die once and must use the new roll.","benefits":[],"description":"","nameOnly":false},{"id":"unarmed-fighting","name":"Unarmed Fighting","category":"Fighting Styles","ancestry":"","prerequisite":"","intro":"When you hit with your Unarmed Strike and deal damage, you can deal Bludgeoning damage equal to 1d6 plus your Strength modifier instead of the normal damage of an Unarmed Strike. If you aren't holding any weapons or a Shield when you make the attack roll, the d6 becomes a d8.\n\nIf you already have an unarmed die it increases by one category.\n\nAt the start of each of your turns, you can deal 1d4 Bludgeoning damage to one creature Grappled by you.","benefits":[],"description":"","nameOnly":false,"introParagraphs":["When you hit with your Unarmed Strike and deal damage, you can deal Bludgeoning damage equal to 1d6 plus your Strength modifier instead of the normal damage of an Unarmed Strike. If you aren't holding any weapons or a Shield when you make the attack roll, the d6 becomes a d8.","If you already have an unarmed die it increases by one category.","At the start of each of your turns, you can deal 1d4 Bludgeoning damage to one creature Grappled by you."]}];
  window.deckFeats=feats;
  const groups=['General Feats','Racial Feats','Fighting Styles'];
  const browsing={category:new Set(),ancestry:new Set(),abilityIncreases:new Set(),featTiers:new Set(),open:new Set()};
  let favoritesOnly=false,query='';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const authoring=()=>window.DeckAuthoring;
  const terms=()=>window.DeckComponents?.terms;
  const rich=value=>terms()?.highlightHTML?.(value)||value;
  const plain=value=>terms()?.emphasizeRules?.(value)||esc(value);
  function abilityBenefit(item){
    return item.benefits?.find(benefit=>/^Ability Score Increase$/i.test(benefit.name));
  }
  const abilityIncrease=item=>parseFeatAbilityIncrease(abilityBenefit(item)?.text||item.description,item.category).increase;
  const buffedFeatPower=item=>!item.description&&window.DeckHomebrew?.getHTML?.('feat',item.id,'description')==null?featPower(item.id):null;
  function body(item){
    const savedIntro=window.DeckHomebrew?.getHTML?.('feat',item.id,'intro');
    const savedRules=window.DeckHomebrew?.getHTML?.('feat',item.id,'description');
    const intro=savedIntro!==null&&savedIntro!==undefined?rich(window.DeckRichDocuments?.sanitize?.(savedIntro)||''):item.intro?(item.introParagraphs||String(item.intro).split(/\n\n+/)).map(paragraph=>`<p>${plain(paragraph)}</p>`).join(''):'';
    const abilityPart=abilityBenefit(item);
    const parsed=parseFeatAbilityIncrease(abilityPart?.text||item.description,item.category);
    const renderBenefit=({name,text})=>{
      const {readingModes,ruleSentences,rulesList,rulesText}=terms();
      const sentences=ruleSentences(text);
      let simple=sentences.length>1?rulesList(sentences):'';
      if(item.id==='charger'&&name==='Charge Attack'){
        const charge=text.match(/^(If .+?), choose one of the following effects: (gain a .+?), or (push .+?\.)( You can use this benefit .+)$/);
        if(charge){
          const [,trigger,damage,push,limit]=charge;
          simple='<p>'+plain(limit.trim())+' '+plain(trigger.replace(/^If you /,'You must ')+'.')+'</p>'+
            '<p><strong>Choose one</strong></p>'+rulesList([damage,push].map(option=>option.charAt(0).toUpperCase()+option.slice(1).replace(/\.?$/,'.')));
        }
      }
      if(item.id==='athlete'&&name==='Jumping'&&text==='You can make a running Long or High Jump after moving only 5 feet, and your jumping distance is doubled.'){
        simple=rulesList(['Make a running Long Jump or High Jump after moving just 5 feet.','Double your jumping distance.']);
      }
      const heading=item.id==='athlete'&&name==='Jumping'?'Running jumps':name;
      return featBenefitMarkup(heading,readingModes(rulesText(text),simple));
    };
    let rules;
    if(savedRules!==null&&savedRules!==undefined){
      rules=rich(window.DeckRichDocuments?.sanitize?.(savedRules)||'');
    }else if(item.description){
      rules=featAbilitySection(parsed.increase)+terms().rulesText(parsed.remaining,{benefits:true});
    }else{
      rules=(item.benefits||[]).map(part=>part===abilityPart&&parsed.increase
        ?featAbilitySection(parsed.increase)+(parsed.remaining?terms().rulesText(parsed.remaining):'')
        :renderBenefit(part)).join('');
    }
    const prerequisite=item.prerequisite?`<p class="deck-feat-prerequisite"><strong>Prerequisite</strong> ${plain(item.prerequisite)}</p>`:'';
    return prerequisite+(intro+rules||'<p class="deck-feat-reference">Custom rules needed. This Buffed feat has no supplied mechanics.</p>')+(buffedFeatPower(item)?featPowerNote(item.id):'');
  }
  function toggle(row,force){
    const open=browsing.open;
    const opening=force===undefined?!row.classList.contains('is-open'):Boolean(force);
    open.delete(row.id);
    if(opening){open.add(row.id);while(open.size>200)open.delete(open.values().next().value);}
    window.DeckComponents.cards.setDisclosure(row,opening,'[data-v212-inline-toggle]',row.dataset.featName);
  }
  function card(item){
    const article=document.createElement('article');article.className='deck-feat-card deck-v214-transform-list-item deck-v329-disclosure deck-v329-has-favorite';article.id=`deck-feat-${item.id}`;article.dataset.featName=item.name;article.dataset.v307DmKind='feat';article.dataset.v307DmId=item.id;
    const category=item.category||'General Feats';
    const favorite=typeof createFavoriteButton==='function'?createFavoriteButton('feat',item.id,item.name):'';
    const label=category==='Fighting Styles'?'Fighting Style':category==='Racial Feats'?'Racial':category==='General Feats'?'General':category;
    const header=window.DeckComponents.cards.disclosure({kind:'feat',icon:deckEntryIconSlotMarkupV341('feat',item.id,'deck-canonical-icon-slot--feat'),title:window.DeckSearchMatching.highlight(item.name,query),titleBadge:buffedFeatPower(item)?featPowerBadge(item.id):'',metadata:`<span class="deck-entry-meta deck-v212-list-pills"><small>${esc(label)}</small>${featAbilityBadge(abilityIncrease(item))}</span>`,favorite,summaryClass:'deck-feat-summary',toggleAttributes:`data-v212-inline-toggle aria-expanded="false" aria-label="Expand ${esc(item.name)}" aria-controls="deck-feat-body-${esc(item.id)}"`});
    article.innerHTML=header+`<div class="deck-v214-transform-expanded deck-feat-expanded" id="deck-feat-body-${esc(item.id)}" aria-hidden="true" inert><div class="deck-v219-inline-motion-shell"><div class="deck-v214-transformed-card deck-feat-body">${body(item)}</div></div></div>`;
    article.querySelector('[data-v212-inline-toggle]').addEventListener('click',()=>toggle(article));
    if(typeof dmEditMode!=='undefined'&&dmEditMode){const edit=document.createElement('button');edit.type='button';edit.className='deck-v315-renderer-edit';edit.textContent='Edit';edit.setAttribute('aria-label',`Edit ${item.name}`);edit.addEventListener('click',()=>window.DeckHomebrew?.open?.('feat',item.id));article.append(edit);}
    const imageId=authoring()?.get?.('feat',item.id)?.mediaId,meta=authoring()?.mediaList?.().find(row=>row.id===imageId);if(meta){const figure=document.createElement('figure');figure.className='deck-v397-entry-art';const img=document.createElement('img');img.alt=meta.alt;img.loading='lazy';figure.append(img);if(meta.caption){const caption=document.createElement('figcaption');caption.textContent=meta.caption;figure.append(caption);}article.querySelector('.deck-feat-body').prepend(figure);window.DeckHomebrew?.mediaURL?.(imageId)?.then(url=>{if(url&&figure.isConnected)img.src=url;});}
    return article;
  }
  function descriptors(){
    const result=[];
    if(query.trim())result.push({key:'query',value:'',label:query.trim(),group:'Search'});
    if(favoritesOnly)result.push({key:'favorites',value:'true',label:'Favorites',group:'View'});
    browsing.category.forEach(value=>result.push({key:'category',value,label:value,group:'Category'}));
    browsing.ancestry.forEach(value=>result.push({key:'ancestry',value,label:value,group:'Ancestry'}));
    browsing.abilityIncreases.forEach(value=>result.push({key:'abilityIncreases',value,label:value,group:'Ability Score Increase'}));
    browsing.featTiers.forEach(value=>result.push({key:'featTiers',value,label:'Tier '+value,group:'Feat rating'}));
    return result;
  }
  function categories(){return [...groups,...[...new Set(feats.map(item=>item.category||'General Feats'))].filter(value=>!groups.includes(value)).sort((a,b)=>a.localeCompare(b))];}
  function ancestryOf(item){return item.ancestry||item.category==='Racial Feats'&&item.prerequisite||'';}
  function filterOptions(facet){
    if(facet==='category')return categories();
    if(facet==='ancestry')return [...new Set(feats.map(ancestryOf).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
    if(facet==='featTiers')return featTiers;
    if(facet==='abilityIncreases')return FEAT_ABILITIES;
    return ['Favorites'];
  }
  function filterValues(facet){return browsing[facet]||new Set();}
  function filterSummary(facet){if(facet==='favorites')return favoritesOnly?'Favorites':'All';const values=filterValues(facet);return values.size===0?'All':values.size===1?[...values][0]:values.size+' selected';}
  function toggleFilter(facet,value){if(facet==='favorites')favoritesOnly=!favoritesOnly;else{const values=filterValues(facet);if(values.has(value))values.delete(value);else values.add(value);}render();}
  function removeFilter(key,value){if(key==='query'){query='';const input=document.getElementById('featSearchInput');if(input)input.value='';}else if(key==='favorites')favoritesOnly=false;else filterValues(key).delete(value);render();}
  function clearFilters(){clearFiltersSilently();render();}
  function ensure(){
    let page=document.getElementById('featsPage');if(page)return page;page=document.createElement('section');page.id='featsPage';page.className='site-page page-theme deck-feats-page';page.hidden=true;page.inert=true;page.setAttribute('aria-hidden','true');page.setAttribute('aria-label','Buffed Feats');
    page.innerHTML='<div class="deck-feats-layout"><header class="arcane-v5-page-masthead" data-arcane-v5-masthead="feats"><span class="arcane-v5-page-masthead-copy"><span class="deck-headline-row"><strong role="heading" aria-level="2">Buffed Feats</strong></span></span></header><label class="search-field"><span>Search feats</span><input id="featSearchInput" type="search" autocomplete="off" placeholder="Name, benefit, or ancestry" aria-label="Search feats on this page"></label><div id="featResultsInfo"></div><main id="featCards" class="deck-feat-groups"></main></div>';
    document.getElementById('gearPage')?.insertAdjacentElement('afterend',page);
    page.querySelector('#featSearchInput').addEventListener('input',event=>{query=event.target.value;render();});
    return page;
  }
  function normalize(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/<[^>]*>/g,' ').replace(/[^a-z0-9]+/g,' ').trim();}
  function searchable(item){return normalize([item.name,item.category,item.ancestry,item.prerequisite,item.intro,item.description,...(item.benefits||[]).flatMap(part=>[part.name,part.text])].join(' '));}
  function matches(item){return(!browsing.featTiers.size||browsing.featTiers.has(buffedFeatPower(item)?.tier))&&(!favoritesOnly||typeof isFavorite==='function'&&isFavorite('feat',item.id))&&(!browsing.category.size||browsing.category.has(item.category||'General Feats'))&&(!browsing.ancestry.size||browsing.ancestry.has(ancestryOf(item)))&&(!browsing.abilityIncreases.size||abilityIncrease(item)?.abilities.some(ability=>browsing.abilityIncreases.has(ability)))&&(!query||(window.DeckSearch?.matchesEntry?window.DeckSearch.matchesEntry('feat',item.id,query):window.DeckSearchMatching.matches(item.name,query,[item.category,item.ancestry].join(' '),searchable(item))));}
  function render({focusId=''}={}){
    const page=ensure(),container=page.querySelector('#featCards');
    const slots=authoring()?.presentation?.()||{},title=slots['page.feats.title']||'Buffed Feats';
    page.querySelector('.arcane-v5-page-masthead strong').textContent=title;page.setAttribute('aria-label',title);
    if(focusId&&feats.some(item=>item.id===focusId))clearFiltersSilently();
    const open=browsing.open;if(focusId)open.add(`deck-feat-${focusId}`);
    const candidates=feats,entries=candidates.filter(matches).sort((a,b)=>window.DeckSearchMatching.score(b.name,query)-window.DeckSearchMatching.score(a.name,query)||a.name.localeCompare(b.name));
    window.DeckMobileFiltersV307?.renderResultSummary?.('feats',{resultCount:entries.length,totalCount:candidates.length,noun:'feats'});
    container.replaceChildren();if(typeof dmEditMode!=='undefined'&&dmEditMode){const tools=document.createElement('div');tools.className='deck-feat-tools';const add=document.createElement('button');add.type='button';add.textContent='New Feat';add.addEventListener('click',()=>window.DeckHomebrew?.create?.('feat'));tools.append(add);const hidden=authoring()?.list?.('feat',{includeHidden:true,includeDeleted:true}).filter(entry=>entry.hidden||entry.deletedAt)||[];if(hidden.length){const drawer=document.createElement('details');drawer.innerHTML=`<summary>Hidden and trashed feats (${hidden.length})</summary>`;for(const entry of hidden){const restore=document.createElement('button');restore.type='button';restore.textContent=`Restore ${entry.fields?.name||entry.id}`;restore.addEventListener('click',()=>{const result=authoring()?.restore?.('feat',entry.id);if(result?.ok)render();});drawer.append(restore);}tools.append(drawer);}container.append(tools);}
    for(const group of categories()){const subset=entries.filter(item=>(item.category||'General Feats')===group);if(!subset.length)continue;const section=document.createElement('section');section.className='deck-feat-group';const heading=document.createElement('h3');heading.textContent=group;section.append(heading);subset.forEach(item=>section.append(card(item)));container.append(section);}
    if(!entries.length)container.insertAdjacentHTML('beforeend',window.DeckMobileFiltersV307?.emptyMarkup?.('feats','feats')||'<p class="deck-feat-empty">No matching feats.</p>');
    for(const row of container.querySelectorAll('.deck-feat-card')){
      if(open.has(row.id))window.DeckComponents.cards.setDisclosure(row,true,'[data-v212-inline-toggle]',row.dataset.featName);
    }
    if(typeof bindFavoriteButtons==='function')bindFavoriteButtons(container);
    if(focusId){const target=document.getElementById(`deck-feat-${focusId}`);target?.scrollIntoView?.({block:'start'});target?.querySelector('[data-v212-inline-toggle]')?.focus?.({preventScroll:true});}
    window.DeckMobileFiltersV307?.notifyRendered?.('feats');
  }
  function clearFiltersSilently(){favoritesOnly=false;browsing.category.clear();browsing.ancestry.clear();browsing.abilityIncreases.clear();browsing.featTiers.clear();query='';const input=document.getElementById('featSearchInput');if(input)input.value='';}
  function focus(id){if(!ensure().classList.contains('is-active'))return false;render({focusId:id});return true;}
  window.DeckFeats=Object.freeze({list:()=>feats,render,ensure,focus,body,filterOptions,filterValues:facet=>[...filterValues(facet)],filterSummary,toggleFilter,descriptors,removeFilter,clearFilters,isFavoritesOnly:()=>favoritesOnly});
  // The route owner renders cards on first entry. Keep the search and filter hosts available.
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ensure,{once:true});else ensure();
  window.addEventListener('deck:dm-mode-change',()=>{if(document.getElementById('featsPage')?.classList.contains('is-active'))render();});
  window.DeckApp?.events?.subscribe?.('library:authoring-committed',detail=>{if(detail?.entries?.some?.(key=>key.startsWith('feat:'))&&document.getElementById('featsPage')?.classList.contains('is-active'))queueMicrotask(render);});
})();
(()=>{
  'use strict';
  const VERSION=window.DeckRelease.version;
  const library=window.DeckLibrary;if(!library)return;
  const documents=window.DeckRichDocuments||null;
  const STORE_KEY='deckOfManyBrews.authoringContent.v1';
  const SCHEMA_VERSION=3,REVISION_LIMIT=30,DRAFT_LIMIT=80;
  const MEDIA_DB='deckOfManyBrews.authoringMedia.v1',MEDIA_LIMIT=64,MEDIA_BYTES=2*1024*1024;
  const MEDIA_MIMES=new Set(['image/png','image/jpeg','image/webp','image/gif']);
  const DESTINATIONS=['character','session','spells','conditions','weapons','gear','war','feats'];
  // Only existing editorial content is listed. Gameplay values, source labels and controls are excluded.
  const PAGE_MASTHEADS=['character','session','spells','conditions','weapons','gear','war','feats','favorites'];
  const PRESENTATION=Object.freeze({'home.title':'text','home.tagline':'text','home.icon':'image','home.illustration':'image','home.background':'image','character.background':'image','session.background':'image','compendium.background':'image',...Object.fromEntries(DESTINATIONS.flatMap(id=>[[`destination.${id}.label`,'text'],[`destination.${id}.description`,'text'],[`destination.${id}.icon`,'image']])),...Object.fromEntries(PAGE_MASTHEADS.flatMap(id=>[[`page.${id}.title`,'text'],[`page.${id}.subtitle`,'text'],[`page.${id}.icon`,'image']]))});
  const KINDS=Object.freeze(['spell','condition','weapon','gear','tactic','feat','rule']);
  const LEGACY=Object.freeze({spell:'homebrewCompendiumSpellEdits.v1',condition:'homebrewCompendiumConditionEdits.v1',weapon:'homebrewCompendiumWeaponEdits.v1',gear:'homebrewCompendiumGearEdits.v1',tactic:'warTacticsDmEdits.v1',rich:'homebrewCompendiumDmRichEdits.v1'});
  const clone=value=>value==null?value:typeof structuredClone==='function'?structuredClone(value):JSON.parse(JSON.stringify(value));
  const own=(object,key)=>Object.prototype.hasOwnProperty.call(object||{},key);
  const now=()=>new Date().toISOString(),keyOf=(kind,id)=>`${kind}:${id}`;
  const validKind=kind=>KINDS.includes(String(kind));
  const validId=id=>/^[a-z][a-z0-9-]{2,95}$/i.test(String(id||''));
  const read=(key,fallback)=>library.storage.readJson(key,clone(fallback));
  const write=value=>Boolean(library.storage.writeJson(STORE_KEY,value,'library.authoring'));
  const documentFor=html=>documents?.fromHTML?.(html)||{schemaVersion:1,type:'rich-document',html:String(html||'')};
  function validDocuments(value){
    if(!value||typeof value!=='object'||Array.isArray(value))return {};
    const out={};Object.entries(value).slice(0,16).forEach(([field,doc])=>{if(!/^[a-z][a-z0-9]{0,63}$/i.test(field))return;out[field]=documents?.normalize?.(doc)||documentFor(typeof doc==='string'?doc:doc?.html||'');});return out;
  }
  function listFor(kind){try{if(kind==='spell')return spellsRebalanced;if(kind==='condition')return conditionsExpanded;if(kind==='weapon')return weaponsExpanded;if(kind==='gear')return gearUpgrades;if(kind==='tactic')return tactics;if(kind==='feat')return window.deckFeats;if(kind==='rule')return rules;}catch(_){}return [];}
  const rules=[];const lists=Object.freeze(Object.fromEntries(KINDS.map(kind=>[kind,listFor(kind)])));const initialBuiltIns=new Map();
  KINDS.filter(kind=>kind!=='rule').forEach(kind=>(lists[kind]||[]).forEach(item=>{if(item?.id)initialBuiltIns.set(keyOf(kind,item.id),clone(item));}));
  function emptyStore(){return {schemaVersion:SCHEMA_VERSION,release:VERSION,createdAt:now(),updatedAt:now(),migration:{state:'new',legacyKeys:Object.values(LEGACY),completedAt:null},entries:{},drafts:{},revisions:{},media:{},presentation:{}};}
  const mediaId=id=>/^media-[a-z0-9-]{12,80}$/.test(String(id||''));
  function mediaMeta(value){if(!value||!mediaId(value.id)||!MEDIA_MIMES.has(value.mime)||!Number.isInteger(value.size)||value.size<1||value.size>MEDIA_BYTES)return null;const alt=String(value.alt||'').trim().slice(0,300);if(!alt)return null;return {id:String(value.id),name:String(value.name||'image').slice(0,160),mime:value.mime,size:value.size,alt,caption:String(value.caption||'').slice(0,1000),createdAt:String(value.createdAt||now())};}
  function presentationValue(slot,value){const type=PRESENTATION[slot];if(type==='text'&&typeof value==='string'&&value.trim()&&value.length<=160)return value.trim();if(type==='image'&&mediaId(value))return String(value);return null;}
  function normalRecord(record,storeCreated){
    if(!record||typeof record!=='object'||!validKind(record.kind)||!validId(record.id))return null;
    const richFields=record.richFields&&typeof record.richFields==='object'&&!Array.isArray(record.richFields)?clone(record.richFields):{};
    const supplied=validDocuments(record.richDocuments);const richDocuments={...supplied};Object.entries(richFields).forEach(([field,html])=>{if(!own(richDocuments,field)&&typeof html==='string')richDocuments[field]=documentFor(html);});
    return {schemaVersion:SCHEMA_VERSION,kind:String(record.kind),id:String(record.id),origin:record.origin==='custom'?'custom':'built-in',baseRevision:String(record.baseRevision||'v394'),revision:Math.max(1,Number(record.revision)||1),fields:record.fields&&typeof record.fields==='object'&&!Array.isArray(record.fields)?clone(record.fields):{},richFields,richDocuments,mediaId:mediaId(record.mediaId)?String(record.mediaId):null,hidden:Boolean(record.hidden),deletedAt:record.deletedAt?String(record.deletedAt):null,createdAt:String(record.createdAt||storeCreated),updatedAt:String(record.updatedAt||storeCreated)};
  }
  function validDraft(key,draft){
    if(!/^(?:spell|condition|weapon|gear|tactic|feat|rule):[a-z][a-z0-9-]{2,95}$/i.test(key)||!draft||typeof draft!=='object')return null;
    const [kind,id]=key.split(':');return {kind,id,fields:draft.fields&&typeof draft.fields==='object'&&!Array.isArray(draft.fields)?clone(draft.fields):{},richFields:draft.richFields&&typeof draft.richFields==='object'&&!Array.isArray(draft.richFields)?clone(draft.richFields):{},richDocuments:validDocuments(draft.richDocuments),savedAt:String(draft.savedAt||now())};
  }
  function validEnvelope(value){
    if(!value||typeof value!=='object'||Array.isArray(value)||!value.entries||typeof value.entries!=='object'||Array.isArray(value.entries)||![1,2,SCHEMA_VERSION].includes(Number(value.schemaVersion)))return null;
    const out=emptyStore();out.createdAt=String(value.createdAt||out.createdAt);out.updatedAt=String(value.updatedAt||out.updatedAt);out.migration={...out.migration,...(value.migration&&typeof value.migration==='object'?value.migration:{})};
    Object.entries(value.entries).forEach(([recordKey,record])=>{const next=normalRecord(record,out.createdAt);if(next&&recordKey===keyOf(next.kind,next.id))out.entries[recordKey]=next;});
    Object.entries(value.drafts&&typeof value.drafts==='object'?value.drafts:{}).slice(0,DRAFT_LIMIT).forEach(([key,draft])=>{const next=validDraft(key,draft);if(next)out.drafts[key]=next;});
    Object.entries(value.revisions&&typeof value.revisions==='object'?value.revisions:{}).forEach(([key,rows])=>{if(!/^\w+:[\w-]+$/.test(key)||!Array.isArray(rows))return;out.revisions[key]=rows.slice(-REVISION_LIMIT).map(row=>row&&typeof row==='object'?{id:String(row.id||''),createdAt:String(row.createdAt||out.createdAt),reason:String(row.reason||'save'),entry:normalRecord(row.entry,out.createdAt)}:null).filter(row=>row.entry);});
    Object.entries(value.media&&typeof value.media==='object'&&!Array.isArray(value.media)?value.media:{}).slice(0,MEDIA_LIMIT).forEach(([id,item])=>{const meta=mediaMeta(item);if(meta&&id===meta.id)out.media[id]=meta;});
    Object.entries(value.presentation&&typeof value.presentation==='object'&&!Array.isArray(value.presentation)?value.presentation:{}).forEach(([slot,item])=>{const accepted=presentationValue(slot,item);if(accepted!==null)out.presentation[slot]=accepted;});
    return out;
  }
  function legacyEntries(){const entries={},rich=read(LEGACY.rich,{});KINDS.filter(kind=>LEGACY[kind]).forEach(kind=>{const edits=read(LEGACY[kind],{});const ids=new Set([...Object.keys(edits&&typeof edits==='object'?edits:{}),...Object.keys(rich&&typeof rich==='object'?rich:{}).filter(key=>key.startsWith(`${kind}:`)).map(key=>key.slice(kind.length+1))]);ids.forEach(id=>{const fields=edits?.[id]||{},richFields=rich[keyOf(kind,id)]||{};if(!validId(id)||!initialBuiltIns.has(keyOf(kind,id))||!fields||typeof fields!=='object'||Array.isArray(fields)||!richFields||typeof richFields!=='object'||Array.isArray(richFields))return;entries[keyOf(kind,id)]={schemaVersion:SCHEMA_VERSION,kind,id,origin:'built-in',baseRevision:'v394',revision:1,fields:clone(fields),richFields:clone(richFields),richDocuments:Object.fromEntries(Object.entries(richFields).map(([field,html])=>[field,documentFor(html)])),hidden:false,deletedAt:null,createdAt:now(),updatedAt:now()};});});return entries;}
  function loadStore(){const raw=read(STORE_KEY,null),current=validEnvelope(raw);if(current){if(Number(raw?.schemaVersion)!==SCHEMA_VERSION)write(current);return current;}const migrated=emptyStore();migrated.entries=legacyEntries();migrated.migration={state:'completed',legacyKeys:Object.values(LEGACY),completedAt:now(),source:'v394-v395'};if(!write(migrated))return null;return migrated;}
  const tabs=window.DeckApp?.service?.('tabs');
  let store=loadStore();if(!store){store=emptyStore();store.entries=legacyEntries();store.migration={state:'pending-write',legacyKeys:Object.values(LEGACY),completedAt:null,source:'v394-v395'};}
  if(tabs)tabs.ready.then(allowed=>{if(allowed){const refreshed=loadStore();if(refreshed){store=refreshed;Object.values(store.entries).forEach(applyRecord);}}});
  const record=(kind,id)=>store.entries[keyOf(kind,id)]||null;
  function removeFromList(kind,id){const list=lists[kind];if(!Array.isArray(list))return;const index=list.findIndex(item=>String(item?.id)===String(id));if(index>=0)list.splice(index,1);if(kind==='tactic')try{delete tacticById[id];}catch(_){}}
  function addToList(kind,item){const list=lists[kind];if(!Array.isArray(list)||!item)return;removeFromList(kind,item.id);list.push(item);if(kind==='tactic')try{tacticById[item.id]=item;}catch(_){}}
  const baseItem=(kind,id)=>clone(initialBuiltIns.get(keyOf(kind,id))||null);
  const resolved=(kind,id)=>(lists[kind]||[]).find(row=>String(row?.id)===String(id))||null;
  function applyRecord(entry){if(!entry)return;if(entry.hidden||entry.deletedAt){removeFromList(entry.kind,entry.id);return;}const base=entry.origin==='custom'?{}:baseItem(entry.kind,entry.id);if(entry.origin==='built-in'&&!base)return;const item={...base,...clone(entry.fields),id:entry.id};addToList(entry.kind,item);if(entry.kind==='tactic'&&Array.isArray(entry.fields.tags))try{tacticActionTags[entry.id]=clone(entry.fields.tags);}catch(_){}}
  Object.values(store.entries).forEach(applyRecord);
  function save(next,changed=[],{publish=true}={}){const checked=validEnvelope(next);if(!checked)return {ok:false,errorCode:'invalid-store'};checked.updatedAt=now();checked.release=VERSION;if(!write(checked))return {ok:false,errorCode:'write-failed'};store=checked;if(publish){for(const key of changed){const entry=store.entries[key];if(entry){applyRecord(entry);continue;}const original=initialBuiltIns.get(key);if(original)addToList(key.slice(0,key.indexOf(':')),clone(original));}try{window.DeckApp?.events?.emit?.('library:authoring-committed',{entries:changed.length?changed:Object.keys(store.entries)});}catch(_){}}return {ok:true};}
  function uniqueId(kind){const random=typeof window.crypto?.randomUUID==='function'?window.crypto.randomUUID().replace(/-/g,''):`${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;const id=`custom-${kind}-${random.slice(0,20)}`;return record(kind,id)||resolved(kind,id)?uniqueId(kind):id;}
  function revision(next,key,prior,reason){if(!prior)return;const rows=Array.isArray(next.revisions[key])?next.revisions[key]:[];rows.push({id:`rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`,createdAt:now(),reason,entry:clone(prior)});next.revisions[key]=rows.slice(-REVISION_LIMIT);}
  function create(kind,fields={},options={}){kind=String(kind);if(!validKind(kind))return {ok:false,errorCode:'unsupported-kind'};const id=options.id===undefined?uniqueId(kind):String(options.id);if(!validId(id)||record(kind,id)||resolved(kind,id))return {ok:false,errorCode:'id-collision'};const richFields=clone(options.richFields||{});const entry={schemaVersion:SCHEMA_VERSION,kind,id,origin:'custom',baseRevision:VERSION,revision:1,fields:{...clone(fields),id},richFields,richDocuments:validDocuments(options.richDocuments||Object.fromEntries(Object.entries(richFields).map(([field,html])=>[field,documentFor(html)]))),mediaId:null,hidden:false,deletedAt:null,createdAt:now(),updatedAt:now()};const next=clone(store);next.entries[keyOf(kind,id)]=entry;const saved=save(next,[keyOf(kind,id)]);if(!saved.ok)return saved;return {ok:true,entry:clone(entry)};}
  function duplicate(kind,id,options={}){const source=resolved(kind,id);if(!source)return {ok:false,errorCode:'missing-entry'};const sourceRecord=record(kind,id);const fields=clone(source);delete fields.__deckAuthoringHidden;fields.name=options.name||`${source.name||'Untitled'} Copy`;delete fields.id;const result=create(kind,fields,{id:options.id,richFields:sourceRecord?.richFields||{},richDocuments:sourceRecord?.richDocuments||{}});if(result.ok&&sourceRecord?.mediaId)return replaceMediaHere(kind,result.entry.id,sourceRecord.mediaId);return result;}
  function update(kind,id,fields={},richFields,options={}){kind=String(kind);id=String(id);const item=resolved(kind,id),current=record(kind,id);if(!validKind(kind)||(!item&&current?.origin!=='custom'))return {ok:false,errorCode:'missing-entry'};const origin=current?.origin||'built-in',key=keyOf(kind,id);const nextRich=richFields===undefined?clone(current?.richFields||{}):clone(richFields||{});const entry={...(current||{}),schemaVersion:SCHEMA_VERSION,kind,id,origin,baseRevision:current?.baseRevision||'v394',revision:(Number(current?.revision)||0)+1,fields:{...(current?.fields||{}),...clone(fields),id},richFields:nextRich,richDocuments:validDocuments(options.richDocuments||current?.richDocuments||Object.fromEntries(Object.entries(nextRich).map(([field,html])=>[field,documentFor(html)]))),hidden:false,deletedAt:null,createdAt:current?.createdAt||now(),updatedAt:now()};const next=clone(store);revision(next,key,current,options.reason||'save');next.entries[key]=entry;delete next.drafts[key];const saved=save(next,[key]);if(!saved.ok)return saved;return {ok:true,entry:clone(entry)};}
  function dependencies(kind,id){const target=String(id),hits=[],favorite=read('homebrewCompendiumFavorites.v1',{});Object.values(favorite&&typeof favorite==='object'?favorite:{}).forEach(value=>{if(String(value?.type)===String(kind)&&String(value?.id)===target)hits.push({type:'favorite',id:value.id,label:value.label||target});});if(kind==='tactic'){(lists.tactic||[]).forEach(item=>{const text=JSON.stringify(item||{});if(item.id!==target&&text.includes(target))hits.push({type:'tactic-reference',id:item.id,label:item.name||item.id});});try{Object.entries(pathDefinitions||{}).forEach(([path,value])=>{if((value?.tacticIds||[]).map(String).includes(target))hits.push({type:'war-path',id:path,label:value.label||path});});}catch(_){}}return Object.freeze(hits);}
  function changeVisibility(kind,id,operation,{force=false}={}){const current=record(kind,id),item=resolved(kind,id);if(!current&&!item)return {ok:false,errorCode:'missing-entry'};const deps=dependencies(kind,id);if((operation==='trash'||operation==='hide')&&deps.length&&!force)return {ok:false,errorCode:'has-dependencies',dependencies:deps};const origin=current?.origin||'built-in',key=keyOf(kind,id),entry={...(current||{}),schemaVersion:SCHEMA_VERSION,kind:String(kind),id:String(id),origin,baseRevision:current?.baseRevision||'v394',revision:(Number(current?.revision)||0)+1,fields:clone(current?.fields||{}),richFields:clone(current?.richFields||{}),richDocuments:clone(current?.richDocuments||{}),hidden:operation==='hide'||operation==='trash',deletedAt:operation==='trash'?now():null,createdAt:current?.createdAt||now(),updatedAt:now()};if(operation==='restore'){entry.hidden=false;entry.deletedAt=null;}const next=clone(store);revision(next,key,current,operation);next.entries[key]=entry;const saved=save(next,[key]);if(!saved.ok)return saved;return {ok:true,entry:clone(entry),dependencies:deps};}
  function restoreOriginal(kind,id){const current=record(kind,id);if(!current||current.origin!=='built-in')return {ok:false,errorCode:'not-built-in'};const key=keyOf(kind,id),next=clone(store);revision(next,key,current,'restore-original');delete next.entries[key];delete next.drafts[key];const saved=save(next,[key]);if(!saved.ok)return saved;const legacyKey=LEGACY[kind];if(legacyKey){const values=read(legacyKey,{});if(own(values,id)){delete values[id];library.storage.writeJson(legacyKey,values,'library.authoring.restore-original');}}const rich=read(LEGACY.rich,{});if(own(rich,key)){delete rich[key];library.storage.writeJson(LEGACY.rich,rich,'library.authoring.restore-original');}if(kind==='feat')return {ok:true,reloadRequired:false};return {ok:true,reloadRequired:true};}
  function saveDraft(kind,id,fields={},richFields={},richDocuments={}){kind=String(kind);id=String(id);if(!validKind(kind)||!validId(id)||(!record(kind,id)&&!resolved(kind,id)))return {ok:false,errorCode:'missing-entry'};const key=keyOf(kind,id),next=clone(store);next.drafts[key]={kind,id,fields:clone(fields),richFields:clone(richFields),richDocuments:validDocuments(richDocuments),savedAt:now()};const saved=save(next,[key],{publish:false});return saved.ok?{ok:true,draft:clone(next.drafts[key])}:saved;}
  function getDraft(kind,id){const draft=store.drafts[keyOf(kind,id)];return draft?clone(draft):null;}
  function discardDraft(kind,id){const key=keyOf(kind,id);if(!own(store.drafts,key))return {ok:true};const next=clone(store);delete next.drafts[key];return save(next,[key],{publish:false});}
  function revisions(kind,id){return clone(store.revisions[keyOf(kind,id)]||[]);}
  function restoreRevision(kind,id,revisionId,retained=null){const key=keyOf(kind,id),row=(store.revisions[key]||[]).find(value=>value.id===String(revisionId))||(retained?.id===String(revisionId)?retained:null);if(!row?.entry||row.entry.kind!==kind||row.entry.id!==id)return {ok:false,errorCode:'missing-revision'};const current=record(kind,id),next=clone(store),entry=normalRecord(row.entry,now());if(!entry)return {ok:false,errorCode:'invalid-revision'};entry.revision=(Number(current?.revision)||0)+1;entry.updatedAt=now();revision(next,key,current,'restore-revision');next.entries[key]=entry;delete next.drafts[key];const saved=save(next,[key]);if(!saved.ok)return saved;return {ok:true,entry:clone(entry)};}
  function list(kind,{includeHidden=false,includeDeleted=false}={}){return Object.values(store.entries).filter(entry=>entry.kind===kind&&(includeHidden||!entry.hidden)&&(includeDeleted||!entry.deletedAt)).map(clone);}
  function rich(kind,id){return clone(record(kind,id)?.richFields||{});}function richDocument(kind,id,field){return clone(record(kind,id)?.richDocuments?.[field]||null);}
  function mediaList(){return clone(Object.values(store.media));}
  function mediaUsage(id){const uses=[];Object.values(store.entries).forEach(entry=>{if(entry.mediaId===id)uses.push({type:'entry',kind:entry.kind,id:entry.id});});Object.entries(store.presentation).forEach(([slot,value])=>{if(value===id)uses.push({type:'presentation',slot});});Object.entries(store.revisions).forEach(([key,rows])=>rows.forEach(row=>{if(row.entry?.mediaId===id)uses.push({type:'revision',key,id:row.id});}));return clone(uses);}
  function openMediaDB(){return new Promise((resolve,reject)=>{if(!window.indexedDB){reject(new Error('indexeddb-unavailable'));return;}const request=window.indexedDB.open(MEDIA_DB,1);request.onupgradeneeded=()=>{try{window.DeckPersistence?.assertWritable();}catch(error){request.transaction?.abort();reject(error);return;}if(!request.result.objectStoreNames.contains('assets'))request.result.createObjectStore('assets');};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('indexeddb-open-failed'));request.onblocked=()=>reject(new Error('indexeddb-blocked'));});}
  async function mediaTransaction(mode,operation){const db=await openMediaDB();try{return await new Promise((resolve,reject)=>{if(mode==='readwrite')window.DeckPersistence?.assertWritable();const tx=db.transaction('assets',mode);if(mode==='readwrite')window.DeckPersistence?.guardTransaction(tx);const assets=tx.objectStore('assets');let result;try{result=operation(assets,tx);}catch(error){tx.abort();reject(error);return;}tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error||new Error('indexeddb-write-failed'));tx.onabort=()=>reject(tx.error||new Error('indexeddb-aborted'));});}finally{db.close();}}
  async function getMediaBlob(id){if(!mediaId(id))return null;let request;await mediaTransaction('readonly',assets=>{request=assets.get(id);});return request.result||null;}
  async function putMedia(id,blob){return mediaTransaction('readwrite',assets=>assets.put(blob,id));}
  async function removeMedia(id){return mediaTransaction('readwrite',assets=>assets.delete(id));}
  function validImageBytes(bytes,mime){if(mime==='image/png')return bytes.length>=24&&[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n);if(mime==='image/jpeg')return bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217;if(mime==='image/gif')return bytes.length>=13&&String.fromCharCode(...bytes.slice(0,6)).match(/^GIF8[79]a$/);if(mime==='image/webp')return bytes.length>=16&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';return false;}
  async function checkedBlob(blob,mime){if(!blob||!MEDIA_MIMES.has(mime)||blob.size<1||blob.size>MEDIA_BYTES||!validImageBytes(new Uint8Array(await blob.arrayBuffer()),mime))return false;if(typeof window.createImageBitmap==='function'){try{const image=await window.createImageBitmap(blob);const okay=image.width>0&&image.height>0&&image.width<=4096&&image.height<=4096&&image.width*image.height<=16000000;image.close();return okay;}catch(_){return false;}}return true;}
  async function addMedia(file,{alt='',caption=''}={}){let id;do{id=`media-${typeof window.crypto?.randomUUID==='function'?window.crypto.randomUUID():`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;}while(store.media[id]);const meta=mediaMeta({id,name:file?.name||'image',mime:file?.type,size:file?.size,alt,caption});if(!meta)return {ok:false,errorCode:!String(alt).trim()?'alt-required':'invalid-image'};if(Object.keys(store.media).length>=MEDIA_LIMIT)return {ok:false,errorCode:'media-limit'};try{if(!await checkedBlob(file,meta.mime))return {ok:false,errorCode:'invalid-image'};await putMedia(id,file);const next=clone(store);next.media[id]=meta;const saved=save(next,[],{publish:false});if(!saved.ok){await removeMedia(id);return saved;}return {ok:true,media:clone(meta)};}catch(error){return {ok:false,errorCode:'media-storage-failed',error:String(error)};}}
  function replaceMediaHere(kind,id,newId){const old=record(kind,id),item=resolved(kind,id);if(!validKind(kind)||!validId(id)||(!old&&!item))return {ok:false,errorCode:'missing-entry'};if(newId!==null&&!store.media[newId])return {ok:false,errorCode:'missing-media'};const key=keyOf(kind,id),next=clone(store),entry=normalRecord(old||{kind,id,origin:'built-in',fields:{}},now());revision(next,key,old,'replace-media');entry.mediaId=newId;entry.revision=(Number(old?.revision)||0)+1;entry.updatedAt=now();next.entries[key]=entry;const result=save(next,[key]);return result.ok?{ok:true,entry:clone(entry)}:result;}
  function replaceMediaEverywhere(oldId,newId){if(!store.media[oldId]||!store.media[newId])return {ok:false,errorCode:'missing-media'};if(oldId===newId)return {ok:true,replaced:0};const next=clone(store),changed=[];Object.entries(next.entries).forEach(([key,entry])=>{if(entry.mediaId!==oldId)return;revision(next,key,entry,'replace-media-everywhere');entry.mediaId=newId;entry.revision++;entry.updatedAt=now();changed.push(key);});Object.keys(next.presentation).forEach(slot=>{if(next.presentation[slot]===oldId){next.presentation[slot]=newId;changed.push(`presentation:${slot}`);}});const result=save(next,changed);return result.ok?{ok:true,replaced:changed.length}:result;}
  async function deleteMedia(id){if(!store.media[id])return {ok:false,errorCode:'missing-media'};const uses=mediaUsage(id);if(uses.length)return {ok:false,errorCode:'media-in-use',usages:uses};try{const prior=await getMediaBlob(id);await removeMedia(id);const next=clone(store);delete next.media[id];const saved=save(next,[],{publish:false});if(!saved.ok){if(prior)await putMedia(id,prior);return saved;}return {ok:true};}catch(error){return {ok:false,errorCode:'media-storage-failed',error:String(error)};}}
  function presentation(){return clone(store.presentation);}
  function setPresentation(slot,value){if(!Object.prototype.hasOwnProperty.call(PRESENTATION,slot))return {ok:false,errorCode:'protected-slot'};if(value===null){const next=clone(store);delete next.presentation[slot];return save(next,[`presentation:${slot}`]);}const accepted=presentationValue(slot,value);if(accepted===null||PRESENTATION[slot]==='image'&&!store.media[accepted])return {ok:false,errorCode:'invalid-presentation'};const next=clone(store);next.presentation[slot]=accepted;return save(next,[`presentation:${slot}`]);}
  function toBase64(bytes){let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(binary);}
  function fromBase64(data){if(typeof data!=='string'||!data.length||data.length>Math.ceil(MEDIA_BYTES/3)*4+4||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(data))throw new Error('invalid-media-base64');const binary=atob(data),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return bytes;}
  async function exportMedia(){const assets=[];for(const meta of mediaList()){const blob=await getMediaBlob(meta.id);if(!blob||blob.size!==meta.size||!await checkedBlob(blob,meta.mime))throw new Error(`media-missing-or-corrupt:${meta.id}`);assets.push({...meta,data:toBase64(new Uint8Array(await blob.arrayBuffer()))});}return {schemaVersion:1,assets};}
  async function validateMedia(payload){
    if(Number(payload?.schemaVersion)!==1||!Array.isArray(payload.assets)||payload.assets.length>MEDIA_LIMIT)throw new Error('invalid-media-backup');
    const assets=[],ids=new Set();
    for(const row of payload.assets){const meta=mediaMeta(row);if(!meta||ids.has(meta.id))throw new Error('invalid-media-metadata');ids.add(meta.id);const bytes=fromBase64(row.data),blob=new Blob([bytes],{type:meta.mime});if(bytes.length!==meta.size||!await checkedBlob(blob,meta.mime))throw new Error('invalid-media-bytes');assets.push({meta,blob});}
    return assets;
  }
  async function validateMediaReferences(content,payload){
    const assets=payload?await validateMedia(payload):null,metas=content?.media||{};
    if(!metas||typeof metas!=='object'||Array.isArray(metas)||Object.keys(metas).length>MEDIA_LIMIT)throw new Error('invalid-media-metadata');
    const available=assets?new Map(assets.map(row=>[row.meta.id,row])):null;
    for(const [id,row] of Object.entries(metas)){
      const meta=mediaMeta(row);if(!meta||meta.id!==id)throw new Error('invalid-media-metadata');
      if(available){const found=available.get(id);if(!found||found.meta.mime!==meta.mime||found.meta.size!==meta.size)throw new Error(`Backup image is missing or inconsistent: ${id}`);}
      else{const blob=await getMediaBlob(id);if(!blob||blob.size!==meta.size||!await checkedBlob(blob,meta.mime))throw new Error(`This local snapshot needs an image that is no longer on this device: ${id}. Import a full backup file instead.`);}
    }
    const check=id=>{if(id!=null&&id!==''&&(!mediaId(id)||!own(metas,id)))throw new Error(`Image reference has no matching metadata: ${id}`);};
    Object.values(content?.entries||{}).forEach(row=>check(row?.mediaId));
    Object.values(content?.revisions||{}).forEach(rows=>(Array.isArray(rows)?rows:[]).forEach(row=>check(row?.entry?.mediaId)));
    Object.values(content?.presentation||{}).forEach(value=>{if(typeof value==='string'&&value.startsWith('media-'))check(value);});
    return true;
  }
  async function importMedia(payload,{replace=false}={}){
    const assets=await validateMedia(payload);if(!assets.length&&!replace)return {ok:true,imported:0};
    await mediaTransaction('readwrite',object=>{if(replace)object.clear();assets.forEach(({meta,blob})=>object.put(blob,meta.id));});return {ok:true,imported:assets.length};
  }
  // A restore journal records only IDs it will touch, including unreferenced
  // colliding bytes. Rollback must never clear unrelated or orphaned images.
  async function snapshotMedia(ids){
    if(ids===undefined)return exportMedia();
    const assets=[];for(const id of new Set(ids)){if(!mediaId(id))throw new Error('invalid-media-id');assets.push({id,blob:await getMediaBlob(id)});}
    return {schemaVersion:2,assets};
  }
  async function restoreMedia(payload){
    if(Number(payload?.schemaVersion)!==2)return importMedia(payload,{replace:true});
    if(!Array.isArray(payload.assets)||payload.assets.length>MEDIA_LIMIT)throw new Error('invalid-media-recovery');
    const ids=new Set();for(const row of payload.assets){if(!mediaId(row?.id)||ids.has(row.id)||(row.blob!==null&&!(row.blob instanceof Blob)))throw new Error('invalid-media-recovery');ids.add(row.id);}
    await mediaTransaction('readwrite',object=>payload.assets.forEach(({id,blob})=>blob===null?object.delete(id):object.put(blob,id)));return {ok:true};
  }

  const api=Object.freeze({version:VERSION,schemaVersion:SCHEMA_VERSION,key:STORE_KEY,kinds:KINDS,create,duplicate,update,hide:(kind,id,options)=>changeVisibility(kind,id,'hide',options),trash:(kind,id,options)=>changeVisibility(kind,id,'trash',options),restore:(kind,id)=>changeVisibility(kind,id,'restore'),restoreOriginal,dependencies,get:(kind,id)=>{const value=record(kind,id);return value?clone(value):null;},list,resolve:resolved,rich,richDocument,saveDraft,getDraft,discardDraft,revisions,restoreRevision,isCustom:(kind,id)=>record(kind,id)?.origin==='custom',isEdited:(kind,id)=>Boolean(record(kind,id)),export:()=>clone(store),migration:()=>clone(store.migration),mediaList,mediaUsage,getMediaBlob,addMedia,replaceMediaHere,replaceMediaEverywhere,deleteMedia,presentation,presentationSlots:PRESENTATION,setPresentation,exportMedia,validateMedia,validateMediaReferences,importMedia,snapshotMedia,restoreMedia});
  library.publish('authoring',api);window.DeckAuthoring=api;window.deckAuthoringRules=rules;
})();
(()=>{
  'use strict';
  const library=window.DeckLibrary;if(!library)return;
  const authoring=library.service?.('authoring')||window.DeckAuthoring;
  const edited=(kind,id)=>{try{
    if(authoring?.isEdited?.(kind,id))return true;
    if(kind==='spell')return Boolean(spellEdits?.[id]);
    if(kind==='gear')return Boolean(gearEdits?.[id]);
    if(kind==='weapon')return Boolean(weaponEdits?.[id]);
    if(kind==='condition')return Boolean(conditionEdits?.[id]);
    if(kind==='tactic')return Boolean(tacticEdits?.[id]);
  }catch(_){}return false};
  const metadata=kind=>item=>{try{return window.DeckTaxonomyV200?.meta?.(kind,item)||null}catch(_){return null}};
  const definitions=[
    ['spell','spells',()=>spellsRebalanced,metadata('spell')],
    ['condition','conditions',()=>conditionsExpanded.filter(item=>item.category!=='Official'),metadata('condition')],
    ['weapon','weapons',()=>weaponsExpanded,metadata('weapon')],
    ['gear','gear',()=>gearUpgrades,metadata('gear')],
    ['tactic','war',()=>tactics,metadata('tactic')],
    ['feat','feats',()=>window.deckFeats,metadata('feat')],
    ['rule','rules',()=>Array.isArray(window.deckAuthoringRules)?window.deckAuthoringRules:[],item=>Object.freeze({id:String(item.id||''),kind:'rule',name:String(item.name||''),category:String(item.category||'Custom')} )],
    ['war-path','war',()=>pathDefinitions,item=>Object.freeze({id:String(item.id),kind:'war-path',name:String(item.label||item.id),tacticIds:Object.freeze([...(item.tacticIds||[])])})],
    ['feature','character',()=>Array.isArray(window.DECK_CLASS_FEATURE_CATALOG_V234)?window.DECK_CLASS_FEATURE_CATALOG_V234:[],item=>Object.freeze({id:String(item.__id||''),kind:'feature',name:String(item.name||''),level:Number(item.level)||null,rulesVersion:String(item.edition||'')}),item=>String(item.__id||'')]
  ];
  for(const [type,page,list,getMetadata,getId] of definitions)library.content.register(type,{page,list,id:getId,metadata:getMetadata,homebrew:item=>edited(type,item.id??item.__id)});
  const rendererBindings=[
    ['spells',()=>typeof renderSpells==='function'?renderSpells:null],
    ['conditions',()=>typeof renderConditions==='function'?renderConditions:null],
    ['weapons',()=>typeof renderWeapons==='function'?renderWeapons:null],
    ['gear',()=>typeof renderGear==='function'?renderGear:null],
    ['war',()=>typeof renderTree==='function'?renderTree:null]
  ];
  for(const [name,getRenderer] of rendererBindings){
    const renderer=getRenderer();if(!renderer)continue;
    const owned=library.renderers.adopt(name,renderer);
    if(name!=='war')window['render'+name[0].toUpperCase()+name.slice(1)]=owned;
  }
  window.DeckContent=library.content;
})();
(()=>{
  'use strict';
  function catalogueQuery(scope,type,list,toVariant){
    const makeRecord=(id,value)=>({id,title:value.name.replace(/’/g,"'"),type,scope,variants:[toVariant(value)]});
    let source,records,ids,lastQuery,matches;
    function hit(value,query){
      if(!query)return null;
      const items=list();
      if(source!==items){
        source=items;
        ids=new WeakMap();
        // Source order breaks equal search scores. Integer keys enumerate 2014 first.
        records=items.flatMap(item=>[item.versions['2024'],item.versions['2014']].filter(Boolean).map(value=>{
          const id=item.id+':'+value.edition;
          ids.set(value,id);
          return makeRecord(id,value);
        }));
        lastQuery=undefined;
      }
      const core=window.DeckSmartSearchCore;
      const id=ids.get(value);
      // The public spell predicate also accepts a caller-supplied edition.
      if(id===undefined)return core.search([makeRecord(value.name,value)],query,{scope,limit:1}).items[0];
      if(query!==lastQuery){
        const {items}=core.search(records,query,{scope,limit:records.length});
        matches=new Map(items.map((item,rank)=>[item.id,{...item,catalogueRank:rank}]));
        lastQuery=query;
      }
      return matches.get(id);
    }
    const matchesQuery=(value,query)=>!query||Boolean(hit(value,query));
    matchesQuery.hit=hit;
    return matchesQuery;
  }
  function titlePriority(hit){
    if(hit?._score>=9500)return 2;
    return hit?._matchReasons?.some(reason=>reason==='Name match'||reason==='Similar name')?1:0;
  }
  function compareQueryHits(left,right){
    return titlePriority(right)-titlePriority(left)||(left?.catalogueRank??Infinity)-(right?.catalogueRank??Infinity)||(right?._score||0)-(left?._score||0);
  }
  function bestMatchingVersion(values,eligible,hit){
    let best;
    for(const value of values.filter(Boolean))if(eligible(value)&&(!best||compareQueryHits(hit(value),hit(best))<0))best=value;
    return best;
  }
  function appendCatalogueRows(host,entries,start,end,{hit,section,makeCard,inJump}){
    const fragment=document.createDocumentFragment(),rows=entries.slice(start,end);
    const separate=entries.length&&hit&&!inJump&&titlePriority(hit(entries[0]));
    let previous=start&&!inJump&&section?section(entries[start-1]):null;
    let secondary=host.querySelector('[data-catalogue-secondary]');
    for(const item of rows){
      const label=section?.(item);
      if(label&&label.key!==previous?.key){
        const heading=document.createElement('h3');
        heading.className=label.className;
        heading.innerHTML=label.markup;
        fragment.append(heading);
        previous=label;
      }
      const node=makeCard(item);
      if(separate&&!titlePriority(hit(item))){
        if(!secondary){
          secondary=document.createElement('details');
          secondary.dataset.catalogueSecondary='';
          secondary.className='deck-dnd-source-details';
          const summary=document.createElement('summary');
          summary.textContent='Also mentioned in';
          secondary.append(summary);
          fragment.append(secondary);
        }
        secondary.append(node);
      }else fragment.append(node);
      if(typeof bindFavoriteButtons==='function')bindFavoriteButtons(node);
    }
    host.append(fragment);
  }
  function showExcludedTitle(host,items,query,included,restrictions,apply){
    const normalize=window.DeckSmartSearchCore.normal;
    const name=normalize(query);
    if(!name)return;
    const exact=items.find(item=>normalize(item.name)===name);
    if(!exact||included.some(item=>item.id===exact.id))return;
    const restriction=restrictions(exact);
    if(!restriction)return;
    const notice=document.createElement('p');
    notice.className='deck-dnd-source-details';
    notice.textContent=exact.name+' is outside your '+restriction.label+' filter. ';
    const button=document.createElement('button');
    button.type='button';
    button.className='button button--ghost';
    button.textContent='Clear '+restriction.label+' filter';
    button.addEventListener('click',()=>apply(restriction.key));
    notice.append(button);
    host.prepend(notice);
  }
  function toggleCatalogueFacet(page,facet,value,options){
    const library=window.DeckLibrary,criteria=library.filters.capture(page);
    if(facet==='favorites')criteria.favorites=!criteria.favorites;
    else if(value==='__all__')criteria[facet]=[];
    else if(criteria[facet].includes(value))criteria[facet]=criteria[facet].filter(option=>option!==value);
    else criteria[facet]=[...criteria[facet],value];
    return library.filters.apply(page,criteria,options);
  }
  function cataloguePaging({batch,noun,hostId,moreSelector,disclose,openCards,append,render}){
    let limit=batch,entries=[],start=0,end=0,jump=null,host,controls,more,lastInputKey=null;
    const isTarget=id=>jump?.item.id===id;
    function setOpen(id,open){
      if(isTarget(id))jump.open=open;
      else if(open)openCards.add(id);
      else openCards.delete(id);
    }
    function reveal(id,{scroll=true}={}){
      const row=document.getElementById('deck-'+id);
      if(!row)return false;
      const group=row.closest('[data-catalogue-secondary]');
      if(group&&scroll)group.open=true;
      if(scroll){
        row.scrollIntoView({block:'start',behavior:'instant'});
        if(isTarget(id))requestAnimationFrame(async()=>{
          await Promise.allSettled([...host.getAnimations(),...row.getAnimations()].map(animation=>animation.finished));
          if(row.isConnected&&isTarget(id)&&!row.closest('[hidden],[inert]'))window.DeckNavigation?.markDestination(row);
        });
      }
      if(group&&!group.open)group.querySelector('summary').focus({preventScroll:true});
      else row.querySelector(disclose)?.focus({preventScroll:true});
      return true;
    }
    function updateControls(){
      more.hidden=end>=entries.length;
      more.textContent=jump?'Next '+noun:`Show more ${noun} (${end} of ${entries.length} loaded)`;
      controls.hidden=!jump;
      if(jump){
        controls.querySelector('[data-catalogue-return]').textContent=jump.returnToSource?'Back':'Back to list';
        controls.querySelector('[data-catalogue-previous]').hidden=start===0;
        controls.querySelector('[data-catalogue-range]').textContent=
          jump.outside?'Search result outside your filters':`${start+1}–${end} of ${entries.length}`;
      }
    }
    function move(direction){
      if(!jump)return;
      jump.start=start+direction*batch;
      render();
      const target=entries.slice(start,end).find(item=>isTarget(item.id))||entries[start];
      if(target)reveal(target.id);
    }
    function endJump({restore=false,rebuild=restore}={}){
      if(!jump)return false;
      const {context,disclosures,anchor}=jump;
      jump=null;
      openCards.clear();
      for(const id of disclosures)openCards.add(id);
      if(!rebuild)return true;
      const change=()=>{
        render();
        if(!restore)return;
        const row=anchor&&document.getElementById(anchor.id);
        const scrollY=row?window.scrollY+row.getBoundingClientRect().top-anchor.top:context?.scrollY;
        window.DeckNavigation?.restoreContext(context&&{...context,scrollY},{focus:true});
      };
      if(restore)window.DeckNavigation.switchSubview(change,'#'+hostId,{direction:-1});
      else change();
      return true;
    }
    function mount(page){
      host=page.querySelector('#'+hostId);
      more=page.querySelector(moreSelector);
      controls=document.createElement('div');
      controls.className='deck-catalogue-jump-controls';
      controls.hidden=true;
      controls.innerHTML=`<button type="button" class="button button--ghost" data-catalogue-return>Back to list</button><button type="button" class="button button--ghost" data-catalogue-previous>Previous ${noun}</button><small data-catalogue-range role="status"></small>`;
      host.before(controls);
      controls.querySelector('[data-catalogue-return]').addEventListener('click',()=>window.DeckNavigation.back());
      controls.querySelector('[data-catalogue-previous]').addEventListener('click',()=>move(-1));
      more.addEventListener('click',()=>{
        if(jump){move(1);return;}
        const previousEnd=end;
        limit+=batch;
        end=Math.min(limit,entries.length);
        append(entries,previousEnd,end);
        updateControls();
        if(entries[previousEnd])reveal(entries[previousEnd].id,{scroll:false});
      });
    }
    function draw(filtered,compare,retainId,matchesEdition,{revisit=false,inputKey=null}={}){
      const resultCount=filtered.length;
      if(jump){
        const included=filtered.some(item=>isTarget(item.id));
        jump.outside=!included||!matchesEdition(jump.item.versions[jump.edition]);
        if(!included)filtered.push(jump.item);
      }
      const ordered=filtered.sort(compare);
      const canRetain=revisit&&inputKey!==null&&inputKey===lastInputKey&&!jump&&!retainId&&host.firstElementChild&&
        start===0&&end===Math.min(limit,ordered.length)&&entries.length===ordered.length&&
        entries.every((item,index)=>item===ordered[index]);
      entries=ordered;
      lastInputKey=jump?null:inputKey;
      if(canRetain)return {resultCount,hasCards:true};
      const anchor=retainId||(jump?.start===null?jump.item.id:'');
      const index=anchor?entries.findIndex(item=>item.id===anchor):-1;
      if(jump){
        if(index>=0)jump.start=Math.floor(index/batch)*batch;
        start=Math.max(0,Math.min(jump.start||0,Math.floor((entries.length-1)/batch)*batch));
        jump.start=start;
        end=Math.min(start+batch,entries.length);
      }else{
        if(index>=0)limit=Math.max(limit,index+1);
        start=0;
        end=Math.min(limit,entries.length);
      }
      host.replaceChildren();
      append(entries,start,end);
      updateControls();
      return {resultCount,hasCards:entries.length>0};
    }
    function focus(item,edition,returnToSource){
      const context=jump?.context??window.DeckNavigation.captureContext();
      const row=!jump&&[...host.children].find(node=>node.id&&node.getBoundingClientRect().bottom>0);
      const anchor=jump?.anchor||(row?{id:row.id,top:row.getBoundingClientRect().top}:null);
      jump={item,edition,returnToSource:jump?.returnToSource??returnToSource,context,anchor,
        disclosures:jump?.disclosures??[...openCards],start:null,open:true,outside:false};
      return window.DeckNavigation.switchSubview(()=>{
        render();
        return reveal(item.id);
      },'#'+hostId,{direction:1});
    }
    return {
      mount,draw,focus,endJump,isTarget,setOpen,
      getJump:()=>jump?{context:jump.context,returnToSource:jump.returnToSource}:null,
      reset:()=>{jump=null;limit=batch;},
      isOpen:id=>isTarget(id)?jump.open:openCards.has(id),
      editionFor:id=>isTarget(id)?jump.edition:null,
      chooseEdition:(id,edition)=>{if(isTarget(id))jump.edition=edition;},
    };
  }
(()=>{
  'use strict';
  const library=window.DeckLibrary,components=window.DeckComponents;
  if(!library||!components)return;
  const PAGE='dnd-spells',TYPE='dnd-spell',BATCH=40;
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const normal=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const rich=value=>components.terms.highlightText(value,{preserveText:true});
  let data=null,queryTimer=0;
  let filter={...library.filters.defaults[PAGE]};
  const editions=new Map(),openCards=new Set(),facetCache=new WeakMap();
  const power=()=>window.DeckApp.service('spellTools');
  const paging=cataloguePaging({batch:BATCH,noun:'spells',hostId:'dndSpellCards',moreSelector:'[data-dnd-more]',disclose:'[data-dnd-disclose]',openCards,append:appendCards,render});
  function dataset(){
    if(!data){
      data=JSON.parse(document.getElementById('deckDndSpellData').textContent);
    }
    return data;
  }
  const list=()=>dataset().spells;
  const sourceBookIDs=value=>(value.publications||[]).map(p=>p.bookId);
  const sourceBookTitle=id=>dataset().sourceBooks.find(book=>book.id===id)?.title||'Not verified';
  const sourceBookNames=value=>sourceBookIDs(value).map(sourceBookTitle);
  const subclassBooks={PHB:'PHB 2014',XPHB:'PHB 2024',XGE:'Xanathar’s Guide',TCE:'Tasha’s Cauldron',SCAG:'Sword Coast Adventurer’s Guide',PSA:'Plane Shift: Amonkhet',FRHoF:'Heroes of Faerûn',EFA:'Forge of the Artificer',AU:'Arcana Unleashed',WoW:'World of Warcraft',EGW:'Explorer’s Guide to Wildemount',DMG:'Dungeon Master’s Guide',DSotDQ:'Shadow of the Dragon Queen',VRGR:'Van Richten’s Guide',BGG:'Glory of the Giants',FTD:'Fizban’s Treasury'};
  const reviewNotice=value=>value.reviewStatus?`<p class="deck-rules-review" role="note">${value.reviewStatus==='CONFLICT'?'Some rules are unresolved; see source review.':value.descriptionStatus==='mechanical-summary'?'Source review available below.':'Summary completeness needs review.'}</p>`:'';
  function reviewDisclosure(value){return value.reviewNotes?.length?`<section class="deck-rules-review"><strong>Source review</strong><ul>${value.reviewNotes.map(note=>`<li>${esc(note)}</li>`).join('')}</ul></section>`:'';}
  function publicationsMarkup(value){return `<p><strong>Source books:</strong> ${esc(sourceBookNames(value).join('; ')||'Not verified')}. These associations do not establish original publication or every reprint.</p>`;}

  // Explicit comparison editions do not assert the origin of revised mechanics.
  const revisedReferences=Object.freeze({
    'burning-hands-l1':['dnd-burninghands','2024'], 'compelled-duel-l1':['dnd-compelledduel','2024'],
    'color-spray-l1':['dnd-colorspray','2024'], 'ensnaring-strike-l1':['dnd-ensnaringstrike','2024'],
    'hail-of-thorns-l1':['dnd-hailofthorns','2024'], 'inflict-wounds-l1':['dnd-inflictwounds','2024'],
    'ray-of-sickness-l1':['dnd-rayofsickness','2024'], 'crusader-s-mantle-l2':['dnd-crusadersmantle','2024'],
    'elemental-weapon-l2':['dnd-elementalweapon','2024'], 'enhance-ability-l2':['dnd-enhanceability','2024'],
    'find-traps-l2':['dnd-findtraps','2024'], 'flaming-sphere-l2':['dnd-flamingsphere','2024'],
    'lightning-arrow-l3':['dnd-lightningarrow','2024'], 'stinking-cloud-l3':['dnd-stinkingcloud','2024'],
    'stoneskin-l3':['dnd-stoneskin','2024'], 'vampiric-touch-l3':['dnd-vampirictouch','2024'],
    'wind-wall-l3':['dnd-windwall','2024'], 'control-water-l4':['dnd-controlwater','2024'],
    'evard-s-black-tentacle-l4':['dnd-blacktentacles','2024'], 'fount-of-moonlight-l4':['dnd-fountofmoonlight','2024'],
    'grasping-vine-l4':['dnd-graspingvine','2024'], 'cloudkill-l5':['dnd-cloudkill','2024'],
    'insect-plague-l5':['dnd-insectplague','2024'], 'jallarzi-s-storm-of-radiance-l5':['dnd-jallarzisstormofradiance','2024'],
    'tree-stride-l5':['dnd-treestride','2024'], 'wall-of-stone-l5':['dnd-wallofstone','2024'],
    'yolande-s-regal-presence-l5':['dnd-yolandesregalpresence','2024'], 'circle-of-death-l6':['dnd-circleofdeath','2024'],
    'disintegrate-l6':['dnd-disintegrate','2024'], 'flesh-to-stone-l6':['dnd-fleshtostone','2024'],
    'otto-s-irresistible-dance-l6':['dnd-irresistibledance','2024'], 'true-seeing-l6':['dnd-trueseeing','2024'],
    'wall-of-ice-l6':['dnd-wallofice','2024'], 'delayed-blast-fireball-l7':['dnd-delayedblastfireball','2024'],
    'fire-storm-l7':['dnd-firestorm','2024'], 'mordenkainen-s-sword-l7':['dnd-arcanesword','2024'],
    'prismatic-spray-l7':['dnd-prismaticspray','2024'], 'incendiary-cloud-l8':['dnd-incendiarycloud','2024'],
    'sunburst-l8':['dnd-sunburst','2024'], 'weird-l9':['dnd-weird','2024']
  });
  const buffByOfficial=new Map(Object.entries(revisedReferences).map(([id,[official]])=>[official,id]));
  function buff(item){const id=buffByOfficial.get(item.id);return id?library.content.get('spell',id):null;}
  const findVariant=id=>referencesIndex().versions.get(String(id))||null;
  const itemForVariant=id=>referencesIndex().ids.get(String(id))||null;
  const buffTraits=value=>({...value,
    concentration:value.concentration??/concentration/i.test([value.duration,...(value.tags||[])].join(' ')),
    ritual:value.ritual??(value.tags||[]).some(tag=>/^ritual$/i.test(tag))});
  const referenceName=value=>normal(value).replace(/\s/g,'');
  let referenceIndex=null;
  function referencesIndex(){
    if(referenceIndex)return referenceIndex;
    const ids=new Map(),versions=new Map(),names=new Map();
    const add=(name,item)=>{const key=referenceName(name);if(!key)return;const found=names.get(key)||new Set();found.add(item);names.set(key,found);};
    list().forEach(item=>{ids.set(item.id,item);add(item.name,item);Object.values(item.versions).forEach(value=>{ids.set(value.id,item);versions.set(value.id,value);add(value.name,item);value.catalogue.forEach(source=>add(source.name,item));});});
    const tentacles=ids.get('dnd-blacktentacles');if(tentacles)add('Evard’s Black Tentacle',tentacles);
    referenceIndex={ids,versions,names};return referenceIndex;
  }
  function counterpart(entry){const mapped=entry&&revisedReferences[entry.id];return mapped?referencesIndex().ids.get(mapped[0])?.versions[mapped[1]]||null:null;}
  function resolveReference({id='',kind='',name='',edition='',rulesVersion='',text=''}={}){
    // A saved content identity precedes a matching official name.
    if(id&&kind==='spell'){const saved=library.content.get('spell',id);if(saved)return {kind:'buffed',name:saved.name,value:buffTraits(saved),text:saved.description||saved.summary||text};}
    const index=referencesIndex(),selected=String(edition||index.versions.get(String(id))?.edition||rulesVersion||'2024');
    const byName=index.names.get(referenceName(name)),item=id?index.ids.get(String(id)):byName?.size===1?[...byName][0]:null;
    const value=item?.versions[selected]||(!edition&&!rulesVersion&&!index.versions.has(String(id))?item?.versions['2014']:null);
    if(value)return {kind:'normal',name:value.name,edition:value.edition,value,catalogueId:item.id,availableEditions:Object.keys(item.versions)};
    return {kind:'custom',catalogueId:item?.id||'',availableEditions:Object.keys(item?.versions||{}),name:String(name||'Saved spell'),edition:selected,text:String(text||name||''),reason:item?'No reference is supplied for this saved edition.':'No canonical reference is mapped for this saved entry.'};
  }
  const version=item=>item.versions[editions.get(item.id)]||item.versions['2024']||item.versions['2014'];
  const label=edition=>String(edition);
  const levelLabel=value=>Number(value)===0?'Cantrip':'Level '+value;
  const DAMAGE_TYPES=['Acid','Bludgeoning','Cold','Fire','Force','Lightning','Necrotic','Piercing','Poison','Psychic','Radiant','Slashing','Thunder'];
  const SAVE_NAMES={Strength:'STR',Dexterity:'DEX',Constitution:'CON',Intelligence:'INT',Wisdom:'WIS',Charisma:'CHA'};
  // Fixed, non-global matchers have no lastIndex state to leak between spells.
  // Reuse the exact existing rules; facetCache remains the only derived cache.
  const DAMAGE_MATCHERS=DAMAGE_TYPES.map(type=>({type,word:new RegExp('\\b'+type+'\\b','i'),damage:new RegExp('\\b'+type+'\\s+damage\\b','i')}));
  const SAVE_MATCHERS=Object.entries(SAVE_NAMES).map(([name,key])=>{
    const ability='(?:'+name+'|'+key+')';
    return {key,affirmative:new RegExp('\\b(?:makes?|must|can|may|repeats?|succeeds?|fails?|failed)\\b[^.!?\\n]{0,140}\\b'+ability+' (?:saving throws?|saves?)\\b','i'),mention:new RegExp('\\b'+ability+' (?:saving throws?|saves?)\\b','i')};
  });
  const COMPONENT_MATCHERS=['V','S','M'].map(letter=>({letter,pattern:new RegExp('(?:^|[,\\s])'+letter+'(?:$|[,\\s*])')}));
  function spellFacets(value){
    if(facetCache.has(value))return facetCache.get(value);
    const casting=String(value.casting||'').trim(),components=String(value.components||'').split('(')[0];
    const actions=[];
    if(/^(?:1\s+)?bonus\s+action\b/i.test(casting))actions.push('Bonus Action');
    else if(/^(?:1\s+)?reaction\b/i.test(casting))actions.push('Reaction');
    else if(/^(?:1\s+)?action\b/i.test(casting))actions.push('Action');
    else actions.push(casting?'Other':'unknown');
    const damage=new Set(),saves=new Set();
    if(value.descriptionStatus==='external-reference'){
      // Catalogue primary effects are evidence; missing/truncated fields are
      // unknown, not a statement that the spell causes no damage or saves.
      const effect=String(value.effect||'');
      DAMAGE_MATCHERS.forEach(match=>{if(match.word.test(effect))damage.add(match.type);});
      if(!damage.size||effect.includes('...'))damage.add('unknown');
      const save=String(value.attackSave||'').match(/\b(STR|DEX|CON|INT|WIS|CHA)\s+Save\b/i);
      if(save)saves.add(save[1].toUpperCase());else saves.add('unknown');
    }else{
      const text=String(value.description||'').replace(/\s+/g,' ');
      const summaryClauses=value.descriptionStatus==='mechanical-summary'?text.split(/[.!?;]/):null;
      // Only affirmative damage clauses count, excluding resistance/immunity
      // lists. Keep every explicitly stated type in a clause or damage choice.
      const clauses=text.match(/\b(?:takes?|taking|deals?|dealing|suffers?|inflicts?)\b[^.!?\n]{0,260}/gi)||[];
      clauses.push(...(text.match(/\b(?:Failed|Successful) Save:\s*[^.!?]{0,260}/gi)||[]));
      clauses.push(...(text.match(/\b(?:save|failure|success):\s*[^.!?]{0,260}/gi)||[]));
      if(value.descriptionStatus==='mechanical-summary')clauses.push(...(text.match(/\b(?:hit|damage|attack):[^.!?]{0,180}/gi)||[]));
      clauses.forEach(clause=>DAMAGE_MATCHERS.forEach(match=>{if(match.damage.test(clause))damage.add(match.type);}));
      if(/\b(?:takes?|taking|deals?|dealing)\b[^.!?\n]{0,160}(?:damage of (?:the |your )?(?:chosen|selected) type|\d+d\d+ (?:of|damage of) (?:the |that |your |chosen )?type)/i.test(text)){
        const choices=text.match(/(?:damage type|one of the following(?: damage)? types|(?:choose|select)(?=\s+(?:Acid|Bludgeoning|Cold|Fire|Force|Lightning|Necrotic|Piercing|Poison|Psychic|Radiant|Slashing|Thunder)\b))[^.!?\n]{0,180}/gi)||[];
        choices.forEach(clause=>DAMAGE_MATCHERS.forEach(match=>{if(match.word.test(clause))damage.add(match.type);}));
      }
      for(const match of SAVE_MATCHERS){
        if(!match.mention.test(text))continue;
        const concise=summaryClauses&&summaryClauses.some(clause=>match.mention.test(clause)&&!/(?:advantage|disadvantage|bonus|proficiency|penalty) (?:on|to|in)\b/i.test(clause));
        if(summaryClauses?concise:match.affirmative.test(text))saves.add(match.key);
      }
      if(!damage.size)damage.add(!text||/\bdamage\b/i.test(text)?'unknown':'none');
      if(!saves.size){
        const mentions=(summaryClauses||text.split(/[.!?;]/)).filter(clause=>/\b(?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma|STR|DEX|CON|INT|WIS|CHA) (?:saving throws?|saves?)\b/i.test(clause));
        const onlyBonuses=mentions.length&&mentions.every(clause=>/(?:advantage|disadvantage|bonus|proficiency|penalty) (?:on|to|in)\b/i.test(clause));
        saves.add(!text||/\b(?:saving throws?|saves?)\b/i.test(text)&&!onlyBonuses?'unknown':'none');
      }
    }
    const healing=/\b(?:regains?|restore[sd]?)\b[^.!?]{0,100}\bhit points\b/i.test(String(value.description||'').replace(/\s+/g,' '));
    const result={healing:value.searchFacets?.healing??healing,components:COMPONENT_MATCHERS.filter(match=>match.pattern.test(components)).map(match=>match.letter),actions,damageTypes:value.searchFacets?.damageTypes||[...damage],saveAbilities:value.searchFacets?.saveAbilities||[...saves]};
    if(!result.components.length)result.components.push('unknown');
    facetCache.set(value,result);return result;
  }
  function advancedMatches(value,criteria=filter){
    const facets=['components','actions','damageTypes','saveAbilities'];
    if(!facets.some(key=>criteria[key]?.length)&&typeof criteria.healing!=='boolean')return true;
    const metadata=spellFacets(value);
    return facets.every(key=>!criteria[key]?.length||criteria[key].some(term=>metadata[key].includes(term)))&&
      (typeof criteria.healing!=='boolean'||metadata.healing===criteria.healing);
  }
  const matchesQuery=catalogueQuery(PAGE,TYPE,list,value=>({...value,body:value.description,facets:spellFacets(value)}));
  // Shared by the page and assistant; never changes page filter state.
  function matchesCriteria(value,criteria={}){
    return(!criteria.levels?.length||criteria.levels.includes(String(value.level)))&&
      (!criteria.schools?.length||criteria.schools.includes(value.school))&&
      (!criteria.classes?.length||value.classes.some(name=>criteria.classes.includes(name)))&&
      (!criteria.editions?.length||criteria.editions.includes(value.edition))&&
      (!criteria.sourceBooks?.length||sourceBookIDs(value).some(id=>criteria.sourceBooks.includes(id)))&&
      (criteria.features||[]).every(feature=>feature==='Concentration'?value.concentration:feature==='Ritual'?value.ritual:true)&&
      (typeof criteria.concentration!=='boolean'||Boolean(value.concentration)===criteria.concentration)&&
      (typeof criteria.ritual!=='boolean'||Boolean(value.ritual)===criteria.ritual)&&
      advancedMatches(value,criteria)&&matchesQuery(value,criteria.query);
  }
  let characterControls,characterContext;
  function preparation(value){return characterContext&&value.edition===characterContext.record.rulesVersion?characterContext.prepared.get(characterContext.rules.legacyKey(value.name,value.level)):undefined;}
  function versionMatches(value,{ignorePower=false,criteria=filter}={}){
    if(!value)return false;
    if(characterContext){
      const {record}=characterContext;
      if(value.edition!==record.rulesVersion||!characterRecommendations().spellAvailable({id:itemForVariant(value.id)?.id,versions:{[value.edition]:value}},characterContext))return false;
    }
    return matchesCriteria(value,criteria)&&(ignorePower||power().matches(value,criteria.powerTiers));
  }
  function buffMatches(item,value){
    if(!power().matches(value,filter.powerTiers))return false;
    if(characterContext&&!Object.values(item.versions).some(version=>versionMatches(version,{ignorePower:true})))return false;
    const traits=buffTraits(value);
    return matchesCriteria({...traits,classes:traits.classLists||[],
      publications:counterpart(value)?.publications},{...filter,editions:[]});
  }
  function buffVisible(item){
    if((paging.editionFor(item.id)||editions.get(item.id))!=='buffed')return null;
    const value=buff(item);
    return value&&(paging.isTarget(item.id)||!filter.editions.length&&buffMatches(item,value))?value:null;
  }
  function matches(item){return(!filter.favorites||typeof isFavorite==='function'&&isFavorite(TYPE,item.id))&&
    (Object.values(item.versions).some(value=>versionMatches(value))||Boolean(buffVisible(item)));}
  function shownVersion(item){
    const targetEdition=paging.editionFor(item.id);
    if(targetEdition&&item.versions[targetEdition])return item.versions[targetEdition];
    const current=version(item);
    if(versionMatches(current)&&(!filter.query||editions.has(item.id)||titlePriority(spellHit(current))>0))return current;
    return bestMatchingVersion([current,...Object.values(item.versions)],versionMatches,spellHit)||current;
  }
  const spellHit=value=>matchesQuery.hit(value,filter.query);
  const displayed=item=>buffVisible(item)||shownVersion(item);
  const descriptions=text=>components.terms.rulesText(text);
  function referenceMarkup(value){
    if(value.descriptionStatus==='mechanical-summary'){
      const sources=[value.descriptionSource,...(value.extraSources||[])].filter(source=>source?.url);
      return `<details class="deck-dnd-source-details"><summary>Source &amp; rules summary</summary><p>Original mechanical summary for <strong>${esc(label(value.edition))}</strong>${value.source?` · ${esc(value.source)}`:''}. This summary is included offline; the source links are optional references.</p>${publicationsMarkup(value)}${reviewDisclosure(value)}${sources.map(source=>`<p><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.name||'Rules reference')}</a></p>`).join('')}${value.url?`<a href="${esc(value.url)}" target="_blank" rel="noopener noreferrer">Official catalogue entry</a>`:''}</details>`;
    }
    if(value.descriptionStatus==='external-reference')return `<details class="deck-dnd-source-details"><summary>Source &amp; catalogue references</summary><p>Spell details use the supplied official catalogue metadata for <strong>${esc(value.source||label(value.edition))}</strong>. The full description is available from ${esc(value.descriptionSource.name)}.</p>${publicationsMarkup(value)}<a href="${esc(value.url)}" target="_blank" rel="noopener noreferrer">Official catalogue entry</a></details>`;
    const sources=value.catalogue.map(source=>`<section class="deck-dnd-catalogue-reference"><h5>${esc(source.name)}</h5>${source.name!==value.name?`<p>Catalogue name linked to the licensed <strong>${esc(value.name)}</strong> rules on this card. Its book wording is not supplied.</p>`:''}<dl>${[['Level',levelLabel(source.level)],['School',source.school],['Source',source.source],['Books',source.books],['Casting time',source.casting],['Range / area',source.range],['Components',source.components],['Materials',source.materials??'Not supplied'],['Reaction condition',source.reaction??'Not supplied'],['Duration',source.duration],['Concentration',source.concentration?'Yes':'No'],['Ritual',source.ritual?'Yes':'No'],['Attack / save',source.attackSave??'Not supplied'],['Effect',source.effect??'Not supplied'],['Public class labels',(source.classes||[]).join(', ')||'Not supplied']].map(([name,text])=>`<div><dt>${esc(name)}</dt><dd>${esc(text||'Not supplied')}</dd></div>`).join('')}</dl><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">Official catalogue entry</a></section>`).join('');
    return `<details class="deck-dnd-source-details"><summary>Source &amp; catalogue references</summary><p>Rules and spell details use <strong>${esc(value.source)}</strong>, page ${esc(value.page)}. Public catalogue labels are kept separately; they can differ from this licensed version.</p><a href="${esc(value.url)}#page=${Number(value.page)}" target="_blank" rel="noopener noreferrer">Open source PDF</a>${publicationsMarkup(value)}${reviewDisclosure(value)}${sources}${window.DeckReferences.sourceAttributionMarkup(value)}</details>`;
  }
  function statsMarkup(value){
    const abbreviateTime=text=>text.replace(/\b(\d+)[ -]+minutes?\b\.?/gi,'$1 Min.')
      .replace(/\b(\d+)[ -]+(hours?|rounds?|days?)\b/gi,(_,amount,unit)=>`${amount} ${unit[0].toUpperCase()+unit.slice(1).toLowerCase()}`);
    const casting=String(value.casting||'').trim(), ritual=Boolean(value.ritual)||/\bor ritual\s*$/i.test(casting);
    const castingTime=casting.replace(/\s+or ritual\s*$/i,'').replace(/\s+\*$/,'');
    const castingParts=castingTime.match(/^(?:1\s+)?((?:(?:Bonus|Free) )?Action|Reaction)\b(?:,?\s+((?:which|taken|when|immediately|in response)\s+.+))?$/i);
    const action=castingParts?castingParts[1].toLowerCase().replace(/\b\w/g,letter=>letter.toUpperCase()):abbreviateTime(castingTime.replace(/^1 action\b/i,'Action'));
    const trigger=castingParts?.[2]||value.reaction;
    const range=String(value.range||'').trim().replace(/\b(\d[\d,]*)\s+feet\b\.?/gi,'$1 ft.');
    const fullDuration=String(value.duration||'').trim();
    const duration=abbreviateTime(fullDuration.replace(/^concentration,?\s+/i,'').replace(/^up to\b/i,'Up to'));
    const components=String(value.components||'').trim().replace(/^components?:\s*/i,'');
    const materialParts=components.match(/^([VSMR](?:[\s,]+[VSMR])*)\s*(?:\*|\(([\s\S]*)\))?$/);
    const componentLetters=materialParts?.[1].split(/[\s,]+/);
    const componentNames={V:'Verbal',S:'Somatic',M:'Material',R:'Royalty'};
    const componentMarkup=componentLetters?componentLetters.map(letter=>`<abbr title="${componentNames[letter]}">${letter}</abbr>`).join(', '):rich(components||'Not supplied');
    const materials=value.materials||materialParts?.[2]||'';
    const hasCost=text=>/(?:\d[\d,.]*\+?\s*(?:[gscpe]p|gold pieces?)\b|\bconsum(?:es?|ed|ing)\b)/i.test(text);
    const stat=(key,text,title)=>`<span data-spell-stat="${key}" title="${esc(title)}">${esc(text||'Not supplied')}</span>`;
    const flag=(letter,label)=>`<abbr class="deck-spell-stat-flag" title="${label}">${letter}</abbr>`;
    return `<div class="deck-dnd-spell-stats">
      <div class="deck-spell-stat-row">${stat('casting',action,'Casting time: '+(casting||'Not supplied'))}${stat('range',range,'Range')}${value.concentration?flag('C','Concentration'):''}${ritual?flag('R','Ritual'):''}</div>
      <div class="deck-spell-stat-row">${stat('duration',duration,'Duration: '+(fullDuration||'Not supplied'))}<span data-spell-stat="components"${!componentLetters&&hasCost(components)?' class="spell-material-cost"':''}>${componentMarkup}</span>${materials?`<span class="deck-spell-stat-requirement${hasCost(materials)?' spell-material-cost':''}" data-spell-stat="materials">${rich(materials)}</span>`:''}</div>
      ${trigger?`<div class="deck-spell-stat-requirement" data-spell-stat="reaction">${rich(trigger.replace(/^\w/,letter=>letter.toUpperCase()))}</div>`:''}
    </div>`;
  }
  function body(value){
    const richBuff=value.edition?null:window.DeckHomebrew?.getHTML('spell',value.id,'description');
    const statBlock=richBuff?null:DeckSpellStatBlocks.render(value);
    const external=value.descriptionStatus==='external-reference';
    const externalFacts=external?[[value.area,'Area'],[value.attackSave,'Attack / save'],[value.effect,'Effect']]
      .filter(([text])=>text).map(([text,name])=>`<p><strong>${name}:</strong> ${rich(text)}</p>`).join(''):'';
    const rules=external?`<section class="deck-dnd-external-description"><h4>Spell description</h4><p>Full rules text is not included offline. This reference includes the supplied catalogue metadata; its full description is available on the linked page.</p>${externalFacts}<a class="button button--ghost" href="${esc(value.descriptionSource.url)}" target="_blank" rel="noopener noreferrer">Read ${esc(label(value.edition))} description · ${esc(value.descriptionSource.name)}</a><small>Opening this source requires an internet connection.</small></section>`:`<div class="spell-description deck-dnd-description">${statBlock||DeckSpellPresentation.simplify(value,{richHTML:richBuff??null})}</div>`;
    const originalRules=statBlock?`<details class="deck-dnd-source-details"><summary>Original spell text</summary><div class="spell-description deck-dnd-description">${descriptions(DeckSpellPresentation.splitRules(value).body)}</div></details>`:'';
    const optional=value.optionalClasses||[];
    const classList=(value.classes||value.classLists||[]).filter(name=>!optional.includes(name));
    const restricted=value.restrictedLists||[];
    const access=`<p class="deck-dnd-class-lists"><strong>Class spell lists:</strong> ${esc(classList.join(', ')||'None listed')}</p>`+
      (optional.length?`<p class="deck-dnd-class-lists"><strong>Optional class lists:</strong> ${esc(optional.join(', '))} (Tasha’s Cauldron of Everything)</p>`:'')+
      (value.settingClasses?.length?`<p class="deck-dnd-class-lists"><strong>World of Warcraft class lists:</strong> ${esc(value.settingClasses.join(', '))}</p>`:'')+
      (restricted.length?`<p class="deck-dnd-class-lists"><strong>Other reported access:</strong> ${esc(restricted.join(', '))}</p>`:'')+
      (value.subclasses?.length?`<details class="deck-dnd-source-details"><summary>Subclass access (${value.subclasses.length})</summary><p>Access can depend on a subclass feature, an eligible spell choice, or an option within the subclass.</p><ul>${value.subclasses.map(row=>`<li><strong>${esc(row.class)} · ${esc(row.name)}</strong>${row.options?.length?' · '+esc(row.options.join(', ')):''} <small>· ${esc(subclassBooks[row.source]||row.source)}</small></li>`).join('')}</ul></details>`:'');
    const added=value.addedTo?.length?`<p class="deck-dnd-class-lists"><strong>Added:</strong> ${esc(value.addedTo.join(', '))}</p>`:'';
    const review=value.edition?reviewNotice(value):power().rating(value)?.review;
    return `${statsMarkup(value.edition?value:buffTraits(value))}${rules}${originalRules}${access}${added}${value.edition?review:review?`<p class="deck-dnd-class-lists"><strong>Power rating review:</strong> ${esc(review)}</p>`:''}${value.edition?referenceMarkup(value):''}`;
  }
  function levelIconMarkup(level=null){const key=level===null?'page-dnd-spells':'spell-level-'+level,frame=level===null?'arcane-v5-page-medallion':'deck-dnd-divider-icon';return `<span class="${frame} deck-dnd-level-icon" aria-hidden="true">${level===null&&typeof getDeckFantasyIconSvg==='function'?getDeckFantasyIconSvg(key):typeof characterInlineIcon==='function'?characterInlineIcon(key):''}</span>`;}
  function metadata(value){
    return `<span class="deck-entry-meta deck-v212-list-pills"><small>${esc(levelLabel(value.level))}</small><small class="deck-spell-school">${esc(value.school)}</small></span>`;
  }
  function updateAccent(row,value){
    // Same school palette as the Compendium's canonical semantic card owner.
    const accent=window.DeckQuickViewV203?.accent?.('spell',value)||'#b99cff';
    row.style.setProperty('--deck-v203-accent',accent);
  }
  function warmCard(row,value,edit){
    const host=row.querySelector('.deck-dnd-spell-body');
    if(host.dataset.referenceId===value.id)return;
    host.innerHTML=body(value);
    if(edit){
      const button=document.createElement('button');
      button.type='button';button.className='button button--ghost spell-edit-button';
      button.textContent=value.edition?'Edit Buffed Spell':'Edit Spell';
      button.addEventListener('click',edit);
      host.append(button);
    }
    if(!value.edition)window.DeckHomebrew?.decorateEntry('spell',value,host);
    host.dataset.referenceId=value.id;
  }
  function updateCard(row,value,controls,{badge=true,title=esc(value.name),toggleSelector,edit}={}){
    row.querySelector('.deck-entry-title').innerHTML=title+(badge?power().badge(value):'');
    row.querySelector('.deck-entry-meta').outerHTML=metadata(value);
    row.querySelector('[data-deck-card-part="title-actions"]').innerHTML=controls;
    const add=row.querySelector('[data-spell-add]');
    add.dataset.spellAdd=value.edition?'official':'compendium';
    add.dataset.spellAddId=value.id;
    add.setAttribute('aria-label','Add '+value.name+' to Character');
    add.title='Add '+value.name+' to Character';
    updateAccent(row,value);
    const open=row.classList.contains('is-open');
    if(open)warmCard(row,value,edit);
    components.cards.setDisclosure(row,open,toggleSelector,value.name);
    row.querySelector('.deck-dnd-edition-status').textContent=`Showing ${value.edition?label(value.edition):'Buffed'} for ${value.name}.`;
  }
  function createSpellCard(value,{id,favoriteId,kind,artId,controls='',badge=true,title=esc(value.name),open=false,toggleAttribute,toggleSelector,edit}){
    const row=document.createElement('article');
    row.id=id;
    row.className='deck-dnd-spell-card deck-v214-transform-list-item deck-v329-disclosure deck-v329-has-favorite';
    updateAccent(row,value);
    row.innerHTML=components.cards.disclosure({
      kind:'spell',icon:artId?deckEntryIconSlotMarkupV341('spell',artId):'',title,
      titleBadge:badge?power().badge(value):'',leading:power().plus(value.edition?'official':'compendium',value.id,value.name),
      titleActions:controls,titleActionsExpandedOnly:true,expanded:open,metadata:metadata(value),
      favorite:createFavoriteButton(kind,favoriteId,value.name),
      toggleAttributes:`${toggleAttribute} aria-expanded="${open}" aria-controls="${id}-body" aria-label="${open?'Collapse':'Expand'} ${esc(value.name)}"`
    })+`<div class="deck-v214-transform-expanded" id="${id}-body" aria-hidden="${!open}"${open?'':' inert'}><div class="deck-v219-inline-motion-shell"><div class="deck-v214-transformed-card deck-dnd-spell-body"></div></div></div><span class="sr-only deck-dnd-edition-status" role="status" aria-live="polite"></span>`;
    if(open){
      warmCard(row,value,edit);
      components.cards.setDisclosure(row,true,toggleSelector,value.name);
    }
    return row;
  }
  function toggle(row,item,force){
    const opening=force===undefined?!paging.isOpen(item.id):Boolean(force);
    if(opening)warmCard(row,displayed(item));
    paging.setOpen(item.id,opening);
    components.cards.setDisclosure(row,opening,'[data-dnd-disclose]',item.name);
  }
  function editionControls(item,official){
    const revised=buff(item);
    if(revised)return components.cards.spellVersions({
      variants:[...Object.values(item.versions),revised],selected:displayed(item),
      isAvailable:value=>paging.isTarget(item.id)||(value.edition?versionMatches(value):buffMatches(item,value))
    });
    const next=Object.values(item.versions).find(value=>value.edition!==official.edition);
    return components.cards.spellVersions({name:item.name,edition:official.edition,next:next?.edition,
      canSwitch:!next||versionMatches(next)||paging.isTarget(item.id)});
  }
  function refreshVariant(row,item,previous,selector){
    const official=shownVersion(item),value=buffVisible(item)||official;
    const body=row.querySelector('.deck-dnd-spell-body');
    const scrollTop=row.getBoundingClientRect().top;
    if(previous.level!==value.level||power().enabled(filter)){
      render({retainId:item.id});
      const replacement=document.getElementById('deck-'+item.id);
      if(replacement){window.scrollBy({top:replacement.getBoundingClientRect().top-scrollTop,behavior:'instant'});replacement.querySelector(selector)?.focus({preventScroll:true});window.DeckNavigation?.feedbackNode?.(replacement.querySelector('.deck-dnd-spell-body'),'edition');}
      return;
    }
    updateCard(row,value,editionControls(item,official),{title:window.DeckSearchMatching.highlight(value.name,filter.query),toggleSelector:'[data-dnd-disclose]'});
    row.querySelector(selector)?.focus({preventScroll:true});
    window.DeckNavigation?.feedbackNode?.(body,'edition');
  }
  function selectVariant(row,item,control){
    if(control.closest('[data-deck-expanded-only]')?.inert)return;
    const status=row.querySelector('.deck-dnd-edition-status');
    if(control.getAttribute('aria-disabled')==='true'){
      status.textContent='This version does not match the active filters.';
      return;
    }
    const previous=displayed(item),id=control.dataset.buffSpellVariant;
    const next=id?[...Object.values(item.versions),buff(item)].find(value=>value?.id===id)
      :Object.values(item.versions).find(value=>value.edition!==previous.edition);
    if(!next||next.id===previous.id)return;
    const selection=next.edition||'buffed';
    editions.set(item.id,selection);
    paging.chooseEdition(item.id,selection);
    refreshVariant(row,item,previous,id?`[data-buff-spell-variant="${CSS.escape(id)}"]`:'[data-spell-edition-cycle]');
  }
  function card(item){
    const official=shownVersion(item),value=buffVisible(item)||official;
    const row=createSpellCard(value,{
      id:'deck-'+item.id,favoriteId:item.id,kind:TYPE,
      title:window.DeckSearchMatching.highlight(value.name,filter.query),
      controls:editionControls(item,official),open:paging.isOpen(item.id),
      toggleAttribute:'data-dnd-disclose',toggleSelector:'[data-dnd-disclose]'
    });
    row.dataset.dndSpellId=item.id;
    row.querySelectorAll('[data-dnd-disclose]').forEach(button=>button.addEventListener('click',()=>toggle(row,item)));
    row.querySelector('[data-deck-card-part="title-actions"]').addEventListener('click',event=>{
      const control=event.target.closest('button');
      if(control?.matches('[data-spell-edition-cycle],[data-buff-spell-variant]'))selectVariant(row,item,control);
    });
    return row;
  }
  function descriptors(){
    const result=[];
    if(filter.query.trim())result.push({key:'query',value:'',label:filter.query.trim(),group:'Search'});
    if(filter.favorites)result.push({key:'favorites',value:'true',label:'Favorites',group:'View'});
    if(filter.character&&!filter.recommendation)result.push({key:'character',value:'true',label:'For My Build',group:'View'});
    if(filter.recommendation)result.push({key:'recommendation',value:'true',label:'Top Picks',group:'View'});
    for(const [key,title] of [['levels','Level'],['schools','School'],['classes','Class'],['features','Property'],['editions','Edition'],['sourceBooks','Source book'],['components','Component'],['actions','Casting time'],['damageTypes','Damage'],['saveAbilities','Saving throw']])filter[key].forEach(value=>result.push({key,value,label:optionLabel(key,value),group:title}));
    return result.concat(power().descriptors(filter));
  }
  function filterOptions(facet){
    if(facet==='sourceBooks')return [...new Set(list().flatMap(item=>Object.values(item.versions).flatMap(sourceBookIDs)))].sort((a,b)=>sourceBookTitle(a).localeCompare(sourceBookTitle(b)));
    if(facet==='levels')return Array.from({length:10},(_,index)=>String(index));
    if(facet==='components')return ['V','S','M','unknown'];
    if(facet==='actions')return ['Action','Bonus Action','Reaction','Other','unknown'];
    if(facet==='damageTypes')return [...DAMAGE_TYPES,'none','unknown'];
    if(facet==='saveAbilities')return ['STR','DEX','CON','INT','WIS','CHA','none','unknown'];
    if(facet==='features')return ['Concentration','Ritual'];
    if(facet==='editions')return ['2014','2024'];
    if(facet==='favorites')return ['Favorites'];
    return [...new Set(list().flatMap(item=>Object.values(item.versions).flatMap(value=>facet==='classes'?value.classes:[value.school])))].sort();
  }
  const optionLabel=(facet,value)=>facet==='sourceBooks'?sourceBookTitle(value):value==='unknown'?'Not supplied / incomplete':value==='none'?'None':facet==='components'?({V:'Verbal (V)',S:'Somatic (S)',M:'Material (M)'}[value]||value):facet==='levels'?levelLabel(value):facet==='editions'?label(value):value;
  function filterSummary(facet){const values=facet==='favorites'?(filter.favorites?['Favorites']:[]):filter[facet];return!values.length?'All':values.length===1?optionLabel(facet,values[0]):values.length+' selected';}
  function toggleFilter(facet,value,options){return toggleCatalogueFacet(PAGE,facet,value,options);}
  function removeFilter(key,value){if(key==='query'){filter.query='';const input=document.getElementById('dndSpellSearchInput');if(input)input.value='';}else if(key==='favorites')filter.favorites=false;else if(key==='character')filter.character=false;else if(key==='recommendation')filter.recommendation='';else if(key==='powerSort')filter.powerSort=false;else if(Array.isArray(filter[key]))filter[key]=filter[key].filter(item=>item!==value);paging.reset();render();}
  function clearFilters(){filter=library.filters.normalize(PAGE,library.filters.defaults[PAGE]);const input=document.getElementById('dndSpellSearchInput');if(input)input.value='';paging.reset();render();}
  function ensure(){
    let page=document.getElementById('dndSpellsPage');if(page)return page;
    page=document.createElement('section');page.id='dndSpellsPage';page.className='site-page page-theme deck-dnd-spells-page';page.hidden=true;page.inert=true;page.setAttribute('aria-hidden','true');page.setAttribute('aria-label','D&D Spells');
    page.innerHTML='<div class="deck-dnd-spells-layout"><header class="arcane-v5-page-masthead">'+levelIconMarkup()+'<span class="arcane-v5-page-masthead-copy"><span class="deck-headline-row"><strong role="heading" aria-level="2">D&amp;D Spells</strong></span></span></header><div class="deck-dnd-spell-controls"><label class="search-field"><span class="sr-only">Search spells</span><span class="deck-dnd-search-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/></svg></span><input type="search" id="dndSpellSearchInput" autocomplete="off" placeholder="Search spells" aria-label="Search D&D spells"></label></div><div id="dndSpellResultsInfo"></div><main id="dndSpellCards" class="deck-dnd-spell-list"></main><button type="button" class="button button--ghost deck-dnd-load-more" data-dnd-more hidden>Show more spells</button><details class="deck-dnd-credits"><summary>Editions, spell sources &amp; credits</summary><p>2014 uses 5e, and 2024 uses 5.5e. The edition switch updates the entire spell card. When you select both editions in Filters, any matching edition can appear.</p><p>This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC, available at <a href="https://dnd.wizards.com/resources/systems-reference-document" target="_blank" rel="noopener noreferrer">D&amp;D Systems Reference Document</a>, and material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noopener noreferrer">D&amp;D Beyond SRD</a>. Both are licensed under the <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener noreferrer">Creative Commons Attribution 4.0 International License</a>. Layout and semantic highlighting have been added. SRD descriptions are included offline. Additional book spells include original mechanical summaries for offline use, with edition-specific reference links. Summaries describe the rules in new wording; they are distinct from the licensed SRD text. SRD 5.1 is a frozen source rather than a promise of current book errata.</p></details></div>';
    document.getElementById('characterPage').insertAdjacentElement('afterend',page);
    const input=page.querySelector('#dndSpellSearchInput');input.value=filter.query;
    characterControls=characterCatalogueControl(input,()=>filter,()=>{paging.reset();render()});
    input.addEventListener('input',()=>{filter.query=input.value;paging.reset();if(queryTimer)clearTimeout(queryTimer);queryTimer=setTimeout(()=>{queryTimer=0;render();},80);});
    paging.mount(page);
    return page;
  }
  function spellSortKey(item){
    const spell=displayed(item);
    return {spell,hit:filter.query?spellHit(spell):null};
  }
  function compareSpells(a,b,key=spellSortKey,rankByPower=power().enabled(filter)){
    const left=key(a),right=key(b);
    const titleOrder=titlePriority(right.hit)-titlePriority(left.hit);
    const powerOrder=rankByPower?power().compare(left.spell,right.spell):0;
    return titleOrder||
      (filter.query?(rankByPower&&titlePriority(left.hit)!==2?powerOrder:0)||compareQueryHits(left.hit,right.hit):powerOrder||Number(left.spell.level)-Number(right.spell.level))||
      a.name.localeCompare(b.name)||a.id.localeCompare(b.id);
  }
  function appendCards(entries,start,end){
    appendCatalogueRows(document.getElementById('dndSpellCards'),entries,start,end,{
      hit:filter.query?item=>spellHit(displayed(item)):null,
      section:!filter.query&&!filter.recommendation&&!power().enabled(filter)?item=>{
        const level=displayed(item).level;
        return {key:level,className:'deck-dnd-level-divider',markup:levelIconMarkup(level)+esc(levelLabel(level))};
      }:null,
      makeCard:card,inJump:Boolean(paging.getJump())
    });
  }
  function render({retainId='',revisit=false}={}){
    const page=ensure();
    characterContext=(filter.character||filter.recommendation)?characterCatalogueContext():null;
    characterControls.sync();
    let matching=list().filter(matches);
    const picks=cataloguePicks(matching,'spell',filter.recommendation,characterContext);
    if(picks)matching=matching.filter(item=>picks.has(item.id));
    const order=new Map(),rankByPower=power().enabled(filter);
    function sortKey(item){
      let key=order.get(item);
      if(!key){
        key=spellSortKey(item);
        order.set(item,key);
      }
      return key;
    }
    function compare(a,b){
      const recommended=picks?(picks.get(a.id)??Infinity)-(picks.get(b.id)??Infinity):0;
      return (filter.query?compareSpells(a,b,sortKey,rankByPower)||recommended:recommended||compareSpells(a,b,sortKey,rankByPower));
    }
    const {resultCount,hasCards}=paging.draw(matching,compare,retainId,versionMatches,{
      revisit,inputKey:!filter.query&&!characterContext?JSON.stringify(filter):null
    });
    if(!paging.getJump())library.filters.persist(PAGE);
    window.DeckMobileFiltersV307?.renderResultSummary(PAGE,{resultCount,totalCount:list().length,noun:'spells'});
    if(!hasCards)page.querySelector('#dndSpellCards').innerHTML=window.DeckMobileFiltersV307?.emptyMarkup(PAGE,'spells')||'<p>No matching spells.</p>';
    if(filter.query&&rankByPower&&hasCards&&!paging.getJump()){
      const orderNote=document.createElement('small');
      orderNote.textContent='Exact names first. Other results in each group are sorted by power.';
      page.querySelector('#dndSpellCards').prepend(orderNote);
    }
    if(filter.query&&!paging.getJump())showExcludedTitle(page.querySelector('#dndSpellCards'),list(),filter.query,matching,item=>{
      if(filter.favorites&&!isFavorite(TYPE,item.id))return null;
      for(const [key,label] of [['editions','edition'],['classes','class'],['levels','level'],['schools','school'],['sourceBooks','source book'],['features','property'],['powerTiers','power tier']]){
        if(filter[key]?.length&&Object.values(item.versions).some(value=>versionMatches(value,{criteria:{...filter,[key]:[]}})))return {key,label};
      }
      return null;
    },key=>library.filters.apply(PAGE,{...filter,[key]:[]}));
    window.DeckMobileFiltersV307?.notifyRendered(PAGE);
  }
  function focus(id,edition,{returnToSource=false}={}){
    const item=list().find(value=>value.id===id);
    if(!item||!ensure().classList.contains('is-active'))return false;
    clearTimeout(queryTimer);
    return paging.focus(item,item.versions[edition]||edition==='buffed'&&buff(item)?edition:shownVersion(item).edition,returnToSource);
  }
  function refreshCharacter(){if(filter.character||filter.recommendation)render();else characterControls?.sync();}
  const api=Object.freeze({ensure,render,refreshCharacter,list,focus,getJump:paging.getJump,endJump:paging.endJump,getCoverage:()=>dataset().coverage,version,levelIconMarkup,metadata,descriptions,statsMarkup,body,label,levelLabel,counterpart,createSpellCard,updateCard,warmCard,findVariant,itemForVariant,resolveReference,sourceBooks:()=>dataset().sourceBooks,sourceBookIDs,sourceBookTitle,sourceBookNames,spellFacets,matchesCriteria,compareSpells,shownVersion,versionMatches,matches,filterOptions,optionLabel,filterSummary,filterValues:facet=>facet==='favorites'?(filter.favorites?['Favorites']:[]):[...filter[facet]],toggleFilter,descriptors,removeFilter,clearFilters,isFavoritesOnly:()=>filter.favorites});
  library.publish(PAGE,api);
  library.content.register(TYPE,{page:PAGE,list,metadata:item=>({kind:TYPE,name:item.name,editions:Object.keys(item.versions)})});
  library.filters.register(PAGE,{capture:()=>filter,apply:value=>{filter=value;paging.reset();const input=document.getElementById('dndSpellSearchInput');if(input)input.value=filter.query;},render:()=>{if(document.getElementById('dndSpellsPage')?.classList.contains('is-active'))render();}});
  const saved=library.storage.readJson(library.storage.keys.filters,{});
  filter=library.filters.normalize(PAGE,saved[PAGE]||library.filters.defaults[PAGE]);
})();
(()=>{
  'use strict';
  const library=window.DeckLibrary,components=window.DeckComponents;
  if(!library||!components)return;
  const PAGE='dnd-feats',TYPE='dnd-feat',BATCH=40;
  const GROUPS=['Origin Feats','General Feats','Fighting Styles','Epic Boons'];
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const label=value=>String(value);
  const rich=value=>components.terms.highlightText(value,{preserveText:true});
  const mechanics=value=>components.terms.rulesText(value,{benefits:true});
  const populated=value=>value&&!value.startsWith('Not explicitly specified');
  const data=JSON.parse(document.getElementById('deckDndFeatData').textContent),items=data.feats;
  let filter={...library.filters.defaults[PAGE]},timer=0;
  const editions=new Map(),openCards=new Set();
  const paging=cataloguePaging({batch:BATCH,noun:'feats',hostId:'dndFeatCards',moreSelector:'[data-dnd-feat-more]',disclose:'[data-dnd-feat-disclose]',openCards,append,render});
  const matchesQuery=catalogueQuery(PAGE,TYPE,()=>items,value=>({...value,body:[value.mechanics,value.category,...value.roles].join(' '),facets:{}}));
  let characterControls,characterContext;
  function matchesVersion(value,criteria=filter){
    if(!value)return false;
    if(criteria.featTiers.length&&!criteria.featTiers.includes(featPower(value.id)?.tier))return false;
    if(criteria.abilityIncreases.length&&!abilityData(value).increase?.abilities.some(ability=>criteria.abilityIncreases.includes(ability)))return false;
    if(characterContext&&(value.edition!==characterContext.record.rulesVersion||!characterRecommendations().featAvailable(value,characterContext)))return false;
    return (!criteria.editions.length||criteria.editions.includes(value.edition))&&
      (!criteria.roles.length||criteria.roles.some(role=>value.roles.includes(role)))&&
      (!criteria.categories.length||criteria.categories.includes(value.category))&&
      (!criteria.sources.length||criteria.sources.includes(value.source))&&
      (!criteria.actions.length||criteria.actions.some(action=>value.actions.toLowerCase().includes(action.toLowerCase())))&&
      (!criteria.damageTypes.length||criteria.damageTypes.some(type=>value.damage.includes(type)))&&
      (!criteria.saveAbilities.length||criteria.saveAbilities.some(ability=>value.saves.includes(ability)))&&
      matchesQuery(value,criteria.query);
  }
  function matches(item){return(!filter.favorites||typeof isFavorite==='function'&&isFavorite(TYPE,item.id))&&Object.values(item.versions).some(value=>matchesVersion(value));}
  function shown(item){
    const targetEdition=paging.editionFor(item.id);
    if(targetEdition&&item.versions[targetEdition])return item.versions[targetEdition];
    const chosen=item.versions[editions.get(item.id)];
    if(chosen&&matchesVersion(chosen))return chosen;
    return bestMatchingVersion([item.versions['2024'],item.versions['2014']],matchesVersion,featHit)||item.versions['2024']||item.versions['2014'];
  }
  function groupOf(value){return value.category==='Origin Feat'?GROUPS[0]:value.category==='Fighting Style Feat'?GROUPS[2]:value.category==='Epic Boon Feat'?GROUPS[3]:GROUPS[1];}
  const featHit=value=>matchesQuery.hit(value,filter.query);
  function compareFeats(a,b){
    const left=shown(a),right=shown(b);
    return (filter.query?compareQueryHits(featHit(left),featHit(right)):GROUPS.indexOf(groupOf(left))-GROUPS.indexOf(groupOf(right)))||
      a.name.localeCompare(b.name)||a.id.localeCompare(b.id);
  }
  const abilityCache=new WeakMap();
  function abilityData(value){
    if(!abilityCache.has(value))abilityCache.set(value,parseFeatAbilityIncrease(value.mechanics,value.category));
    return abilityCache.get(value);
  }
  function metadata(value){
    return '<span class="deck-entry-meta deck-v212-list-pills"><small>'+esc(value.category.replace(' Feat',''))+'</small>'+
      featAbilityBadge(abilityData(value).increase)+'</span>';
  }
  function featBenefits(value,text){
    const lines=String(text||'').trim().split(/\n+/);
    if(!lines.every(line=>/^[•●-]\s/.test(line)))return mechanics(text);
    const {readingModes,ruleSentences,rulesList,emphasizeRules}=components.terms;
    const benefits=lines.map(line=>line.replace(/^[•●-]\s+/,''));
    const prose=content=>'<p>'+emphasizeRules(content)+'</p>';
    const section=(heading,content)=>featBenefitMarkup(heading,prose(content));
    let normal,simple;
    if(value.id==='5-5e-charger'){
      const [dash,charge]=benefits;
      const [trigger,options]=charge.split(': ');
      const [damage,push]=options.split(' or ');
      normal=section('Improved Dash',dash)+section('Charge Attack',charge);
      simple=section('Dash',dash)+featBenefitMarkup('Charge Attack',prose(trigger+'.')+
        '<p><strong>Choose one</strong></p>'+rulesList([damage,push].map(option=>option.charAt(0).toUpperCase()+option.slice(1).replace(/\.?$/,'.'))));
    }else if(value.id==='5e-charger'){
      normal=section('Dash and bonus action',benefits[0])+section('Charge Attack',benefits[1]);
      simple=section('Dash and bonus action',benefits[0])+section('Move 10 feet straight first',benefits[1]);
    }else if(value.id==='5-5e-athlete'){
      const [climb,agility]=benefits;
      const [stand,jump]=agility.split(' and make ');
      normal=section('Climb Speed',climb)+section('Stand from Prone',stand+'.')+section('Running jumps','Make '+jump);
      simple=featBenefitMarkup('Movement',rulesList([climb,stand+'.','Make '+jump]));
    }else if(value.id==='5e-athlete'){
      const [stand,movement]=benefits;
      const [climb,jump]=ruleSentences(movement);
      normal=section('Stand from Prone',stand)+section('Climb',climb)+section('Running jumps',jump);
      simple=featBenefitMarkup('Movement',rulesList([stand,climb,jump]));
    }else{
      const groups=[];
      for(const benefit of benefits){
        const heading=/^(?:as a |use your )?reaction\b/i.test(benefit)?'Reaction':
          /^(?:as a |use your )?bonus action\b/i.test(benefit)?'Bonus action':
          /^(?:as an |use your )?action\b/i.test(benefit)?'Action':'Benefits';
        if(groups.at(-1)?.heading!==heading)groups.push({heading,entries:[]});
        groups.at(-1).entries.push(benefit);
      }
      return groups.map(({heading,entries})=>featBenefitMarkup(heading,readingModes(
        entries.map(prose).join(''),rulesList(entries.flatMap(ruleSentences))))).join('');
    }
    return readingModes(normal,simple);
  }
  function prerequisiteDetails(value){
    const context=filter.character?characterContext:null;
    if(!context)return '';
    const eligibility=characterRecommendations().featEligibility(value,context);
    return Object.entries({Met:eligibility.met,'Missing':eligibility.missing,'Check manually':eligibility.unknown})
      .filter(([,clauses])=>clauses.length).map(([label,clauses])=>`<div><dt>${label}</dt><dd>${clauses.map(esc).join(' · ')}</dd></div>`).join('');
  }
  function body(value){
    const rows=[['Prerequisite',value.prerequisite],['Repeatable',value.repeatable==='Not listed'?'Not specified':value.repeatable],['Source',value.source]];
    const hints=[['Action / rest',value.actions],['Save / check',value.saves],['Damage types',value.damage]].filter(([,content])=>populated(content));
    return `<dl class="deck-dnd-feat-facts">${rows.map(([key,text])=>`<div><dt>${esc(key)}</dt><dd>${esc(text)}</dd></div>`).join('')}${prerequisiteDetails(value)}</dl><div class="deck-dnd-feat-mechanics">${featAbilitySection(abilityData(value).increase)}${featBenefits(value,abilityData(value).remaining)}</div>${featPowerNote(value.id)}${hints.length?`<dl class="deck-dnd-feat-hints">${hints.map(([key,text])=>`<div><dt>${esc(key)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl>`:''}<section class="deck-dnd-feat-source"><h4>Source reference</h4><p>${esc(value.source)} · ${esc(label(value.edition))}. The mechanical notes above are available offline.</p><p>${esc(value.status)}</p>${value.reviewNotes?.length?`<ul>${value.reviewNotes.map(note=>`<li>${esc(note)}</li>`).join('')}</ul>`:''}<a href="${esc(value.url)}" target="_blank" rel="noopener noreferrer">Open linked feat page (online)</a></section>`;
  }
  function warm(row,item){const value=shown(item),host=row.querySelector('.deck-dnd-feat-body');if(host.dataset.versionId===value.id)return;host.innerHTML=body(value);host.dataset.versionId=value.id;}
  function toggle(row,item){
    const opening=!paging.isOpen(item.id);
    if(opening)warm(row,item);
    paging.setOpen(item.id,opening);
    components.cards.setDisclosure(row,opening,'[data-dnd-feat-disclose]',item.name);
  }
  function switchEdition(row,item){
    const current=shown(item),other=current.edition==='2014'?'2024':'2014',next=item.versions[other];if(!next)return;
    if(!matchesVersion(next)){row.querySelector('.deck-dnd-feat-status').textContent='This edition does not match the active filters.';return;}
    editions.set(item.id,other);paging.chooseEdition(item.id,other);
    const top=row.getBoundingClientRect().top;render({retainId:item.id});
    const replacement=document.getElementById('deck-'+item.id);
    if(replacement){window.scrollBy({top:replacement.getBoundingClientRect().top-top,behavior:'instant'});replacement.querySelector('[data-dnd-feat-edition]')?.focus({preventScroll:true});replacement.querySelector('.deck-dnd-feat-status').textContent=`Showing ${label(other)} rules for ${item.name}.`;window.DeckNavigation?.feedbackNode?.(replacement.querySelector('.deck-dnd-feat-body'),'edition');}
  }
  function card(item){
    const value=shown(item);if(!paging.isTarget(item.id))editions.set(item.id,value.edition);
    const row=document.createElement('article');row.id='deck-'+item.id;row.dataset.dndFeatId=item.id;row.className='deck-dnd-feat-card deck-v214-transform-list-item deck-v329-disclosure deck-v329-has-favorite';
    const other=value.edition==='2014'?'2024':'2014';
    const control=item.versions[other]?`<button type="button" class="deck-spell-version-toggle" data-dnd-feat-edition ${matchesVersion(item.versions[other])?'':'aria-disabled="true"'} aria-label="${esc(item.name)}: ${label(value.edition)}. Switch to ${label(other)}">${label(value.edition)}</button>`:`<span class="deck-spell-version-toggle deck-dnd-feat-edition-label">${label(value.edition)}</span>`;
    row.innerHTML=components.cards.disclosure({kind:'feat',title:window.DeckSearchMatching.highlight(item.name,filter.query),titleBadge:featPowerBadge(value.id),titleActions:control,titleActionsExpandedOnly:true,metadata:metadata(value),favorite:typeof createFavoriteButton==='function'?createFavoriteButton(TYPE,item.id,item.name):'',toggleAttributes:`data-dnd-feat-disclose aria-expanded="false" aria-controls="deck-${item.id}-body" aria-label="Expand ${esc(item.name)}"`})+`<div class="deck-v214-transform-expanded" id="deck-${item.id}-body" aria-hidden="true" inert><div class="deck-v219-inline-motion-shell"><div class="deck-v214-transformed-card deck-dnd-feat-body"></div></div></div><span class="sr-only deck-dnd-feat-status" role="status" aria-live="polite"></span>`;
    row.querySelectorAll('[data-dnd-feat-disclose]').forEach(button=>button.addEventListener('click',()=>toggle(row,item)));
    row.querySelector('[data-dnd-feat-edition]')?.addEventListener('click',()=>switchEdition(row,item));
    if(paging.isOpen(item.id)){
      warm(row,item);
      components.cards.setDisclosure(row,true,'[data-dnd-feat-disclose]',item.name);
    }
    return row;
  }
  function descriptors(){
    const list=[];if(filter.query.trim())list.push({key:'query',value:'',label:filter.query.trim(),group:'Search'});
    if(filter.favorites)list.push({key:'favorites',value:'true',label:'Favorites',group:'View'});
    if(filter.character&&!filter.recommendation)list.push({key:'character',value:'true',label:'For My Build',group:'View'});
    if(filter.recommendation)list.push({key:'recommendation',value:'true',label:'Top Picks',group:'View'});
    for(const [key,title] of [['editions','Edition'],['roles','Role'],['categories','Feat type'],['featTiers','Feat rating'],['abilityIncreases','Ability Score Increase'],['sources','Book'],['actions','Action'],['damageTypes','Damage'],['saveAbilities','Save/check']])filter[key].forEach(value=>list.push({key,value,label:optionLabel(key,value),group:title}));
    return list;
  }
  function filterOptions(facet){
    if(facet==='favorites')return ['Favorites'];
    if(facet==='editions')return ['2014','2024'];
    if(facet==='roles')return data.roles;
    if(facet==='actions')return ['Reaction','Bonus action','Attack action','Short rest','Long rest'];
    if(facet==='damageTypes')return ['Acid','Bludgeoning','Cold','Fire','Force','Lightning','Necrotic','Piercing','Poison','Psychic','Radiant','Slashing','Thunder'];
    if(facet==='featTiers')return featTiers;
    if(facet==='abilityIncreases')return FEAT_ABILITIES;
    if(facet==='saveAbilities')return ['STR','DEX','CON','INT','WIS','CHA'];
    return [...new Set(items.flatMap(item=>Object.values(item.versions).map(value=>facet==='categories'?value.category:value.source)))].sort();
  }
  const optionLabel=(facet,value)=>facet==='editions'?label(value):value;
  function filterSummary(facet){const values=facet==='favorites'?(filter.favorites?['Favorites']:[]):filter[facet];return !values.length?'All':values.length===1?optionLabel(facet,values[0]):values.length+' selected';}
  function toggleFilter(facet,value,options){return toggleCatalogueFacet(PAGE,facet,value,options);}
  function removeFilter(key,value){if(key==='query'){filter.query='';const input=document.getElementById('dndFeatSearchInput');if(input)input.value='';}else if(key==='favorites')filter.favorites=false;else if(key==='character')filter.character=false;else if(key==='recommendation')filter.recommendation='';else if(Array.isArray(filter[key]))filter[key]=filter[key].filter(item=>item!==value);paging.reset();render();}
  function clearFilters(){filter=library.filters.normalize(PAGE,library.filters.defaults[PAGE]);const input=document.getElementById('dndFeatSearchInput');if(input)input.value='';paging.reset();render();}
  function ensure(){
    let page=document.getElementById('dndFeatsPage');if(page)return page;
    page=document.createElement('section');page.id='dndFeatsPage';page.className='site-page page-theme deck-dnd-feats-page';page.hidden=true;page.inert=true;page.setAttribute('aria-hidden','true');page.setAttribute('aria-label','D&D Feats');
    page.innerHTML='<div class="deck-dnd-feats-layout"><header class="arcane-v5-page-masthead"><span class="arcane-v5-page-masthead-copy"><span class="deck-headline-row"><strong role="heading" aria-level="2">D&amp;D Feats</strong></span></span></header><label class="search-field"><span class="sr-only">Search feats</span><span class="deck-dnd-search-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/></svg></span><input type="search" id="dndFeatSearchInput" autocomplete="off" placeholder="Search feats" aria-label="Search D&D feats"></label><div id="dndFeatResultsInfo"></div><main id="dndFeatCards" class="deck-dnd-feat-list"></main><button type="button" class="button button--ghost deck-dnd-feat-more" data-dnd-feat-more hidden>Show more feats</button><details class="deck-dnd-feat-credits"><summary>Editions and sources</summary><p>2014 uses 5e, and 2024 uses 5.5e. Select both editions in Filters to include both rulesets.</p><p>Original concise mechanical notes for 2014 and 2024 feats. Source links are optional and need internet access. Five 2024 Epic Boons have no rule text in the supplied source; they are identified on their cards. Refer to the named rulebook for full wording.</p></details></div>';
    document.getElementById('characterPage').insertAdjacentElement('afterend',page);
    const input=page.querySelector('#dndFeatSearchInput');input.value=filter.query;
    characterControls=characterCatalogueControl(input,()=>filter,()=>{paging.reset();render()},{favoritesLabel:'feats'});
    input.addEventListener('input',()=>{filter.query=input.value;paging.reset();clearTimeout(timer);timer=setTimeout(render,120);});
    paging.mount(page);
    return page;
  }
  function append(entries,start,end){
    appendCatalogueRows(document.getElementById('dndFeatCards'),entries,start,end,{
      hit:filter.query?item=>featHit(shown(item)):null,
      section:!filter.query&&!filter.recommendation?item=>{
        const group=groupOf(shown(item));
        return {key:group,className:'deck-dnd-feat-divider',markup:esc(group)};
      }:null,
      makeCard:card,inJump:Boolean(paging.getJump())
    });
  }
  function render({retainId=''}={}){
    const page=ensure();
    characterContext=(filter.character||filter.recommendation)?characterCatalogueContext():null;
    characterControls.sync();
    let matching=items.filter(matches);
    const picks=cataloguePicks(matching,'feat',filter.recommendation,characterContext);
    if(picks)matching=matching.filter(item=>picks.has(item.id));
    const compare=picks&&!filter.query?(a,b)=>(picks.get(a.id)??Infinity)-(picks.get(b.id)??Infinity)||compareFeats(a,b):compareFeats;
    const {resultCount,hasCards}=paging.draw(matching,compare,retainId,matchesVersion);
    if(!paging.getJump())library.filters.persist(PAGE);
    window.DeckMobileFiltersV307?.renderResultSummary(PAGE,{resultCount,totalCount:items.length,noun:'feats'});
    if(!hasCards)page.querySelector('#dndFeatCards').innerHTML=window.DeckMobileFiltersV307?.emptyMarkup(PAGE,'feats')||'<p>No matching feats.</p>';
    if(filter.query&&!paging.getJump())showExcludedTitle(page.querySelector('#dndFeatCards'),items,filter.query,matching,item=>{
      if(filter.favorites&&!isFavorite(TYPE,item.id))return null;
      for(const [key,label] of [['editions','edition'],['roles','role'],['categories','category'],['featTiers','feat rating'],['abilityIncreases','ability score increase'],['sources','source'],['actions','action'],['damageTypes','damage type'],['saveAbilities','save ability']]){
        if(filter[key]?.length&&Object.values(item.versions).some(value=>matchesVersion(value,{...filter,[key]:[]})))return {key,label};
      }
      return null;
    },key=>library.filters.apply(PAGE,{...filter,[key]:[]}));
    window.DeckMobileFiltersV307?.notifyRendered(PAGE);
  }
  function focus(id,edition,{returnToSource=false}={}){
    const item=items.find(value=>value.id===id);
    if(!item||!ensure().classList.contains('is-active'))return false;
    clearTimeout(timer);
    return paging.focus(item,item.versions[edition]?edition:shown(item).edition,returnToSource);
  }
  function refreshCharacter(){if(filter.character||filter.recommendation)render();else characterControls?.sync();}
  const api=Object.freeze({ensure,render,refreshCharacter,list:()=>items,focus,getJump:paging.getJump,endJump:paging.endJump,matchesVersion,shown,groupOf,compareFeats,mechanics,body,label,filterOptions,optionLabel,filterSummary,filterValues:facet=>facet==='favorites'?(filter.favorites?['Favorites']:[]):[...filter[facet]],toggleFilter,descriptors,removeFilter,clearFilters,isFavoritesOnly:()=>filter.favorites});
  library.publish(PAGE,api);
  library.content.register(TYPE,{page:PAGE,list:()=>items,metadata:item=>({kind:TYPE,name:item.name,editions:Object.keys(item.versions)})});
  library.filters.register(PAGE,{capture:()=>filter,apply:value=>{filter=value;paging.reset();const input=document.getElementById('dndFeatSearchInput');if(input)input.value=filter.query;},render:()=>{if(document.getElementById('dndFeatsPage')?.classList.contains('is-active'))render();}});
  const saved=library.storage.readJson(library.storage.keys.filters,{});filter=library.filters.normalize(PAGE,saved[PAGE]||library.filters.defaults[PAGE]);
})();
})();
(()=>{
  'use strict';
  const library=window.DeckLibrary;
  if(!library)return;
  const data=JSON.parse(document.getElementById('deckDndHelpData').textContent);
  let activeSection='01',activeCard='',edition='all',query='',timer=0;
  // Ordered card boundaries partition each category's original source blocks.
  const cardLayout={
    '01':[['Dice notation',4],['Ability checks',6],['Saving throws',7],['Attack rolls',8],['Initiative rolls',9],['Death saves',10],['Damage rolls and healing',11],['Target numbers',12],['Advantage and disadvantage',14],['Natural 1 and 20',15],['Check DCs',16]],
    '02':[['Six abilities',7],['Ability modifiers',8],['Proficiency Bonus',13]],
    '04':[['Initiative and rounds',1],['Surprise',4],['Your turn',9],['Attack action',11],['Dash',12],['Disengage',13],['Dodge',14],['Help action',15],['Hide',16],['Ready',17],['Search',18],['Cast a Spell and Magic',19],['Use an Object',20],['Improvise',21],['Opportunity attacks',22],['Grappling and shoving',25]],
    '05':[['Melee and ranged attacks',3],['Finesse weapons',4],['Unarmed attacks',5],['Spell attacks',6],['Weapon damage',7],['Critical hits',8],['Armor Class',12],['Cover',13],['Range and visibility',14]],
    '06':[['Hit Points',1],['Temporary Hit Points',2],['Damage types and resistance',5],['Dropping to 0 HP',6],['Death saving throws',12]],
    '07':[['How conditions work',1],['Blinded',2],['Charmed',3],['Deafened',4],['Exhaustion',7],['Frightened',8],['Grappled',11],['Incapacitated',13],['Invisible',16],['Paralyzed',17],['Petrified',20],['Poisoned',21],['Prone',22],['Restrained',23],['Stunned',26],['Unconscious',27]],
    '08':[['Reading a spell',1],['Spell attacks and save DC',2],['Spellcasting ability',3],['Slots, cantrips, and preparation',9],['Casting time',11],['Verbal components',12],['Somatic components',13],['Material components',14],['Rituals',15],['Multiple spells in one turn',18],['Concentration',24]],
    '09':[['Creating a character',6],['Level-up checklist',7],['Feats and Ability Score Improvements',11],['5.5e feat categories',12],['Feat prerequisites',13]],
    '10':[['Full casters',2],['Half casters',3],['One-third casters',4],['Warlock Pact Magic',5],['Supplement classes',6],['Multiclass levels',7],['Combining Spellcasting features',12],['Spell slot table',14]],
    '11':[['Movement and Speed',2],['Long jumps',3],['High jumps',4],['Falling',5],['Travel pace',6],['Light and detection',8],['Darkvision',9],['Hiding in 5e',10],['Hiding in 5.5e',11]],
    '12':[['Short Rests',1],['Long Rests',4],['Armor and shields',6],['Weapon properties',7],['Attunement',8],['Uses and charges',9],['Inspiration',10],['Loading',11]],
    '13':[['About official sources',1],['5e references',9],['5.5e references',18],['System Reference Documents',20]]
  };
  const hiddenCards=new Set(['Dice notation','Target numbers','Check DCs','Spell slot table']);
  const visibleSections=data.sections.filter(section=>section.id!=='03');
  const cardsBySection=new Map(visibleSections.map(section=>{
    const layout=cardLayout[section.id];
    if(!layout||layout.at(-1)?.[1]!==section.blocks.length||layout.some(([title,end],index)=>!title||end<=(layout[index-1]?.[1]||0)))throw Error('Incomplete Rules cards in '+section.id);
    return [section.id,layout.map(([title,end],index)=>({id:`${section.id}-${index+1}`,title,start:layout[index-1]?.[1]||0,end})).filter(card=>!hiddenCards.has(card.title))];
  }));
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  function emphasize(text){
    return window.DeckComponents?.terms?.highlightText(text,{preserveText:true})||esc(text);
  }
  function titleHTML(title){return window.DeckSearchMatching.highlight(title,query);}

  function linked(text){
    const re=/https:\/\/www\.dndbeyond\.com\/[^\s]+/g;let start=0,result='';
    for(const match of String(text).matchAll(re)){
      result+=emphasize(text.slice(start,match.index));
      const url=match[0].replace(/[.,;)]+$/,'');
      result+=`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Official reference ↗</a>`;
      result+=emphasize(match[0].slice(url.length));start=match.index+match[0].length;
    }
    return result+emphasize(text.slice(start));
  }
  function inline(text){
    const divider=text.indexOf(' | ');
    if(divider<0)return linked(text);
    const label=text.slice(0,divider),body=text.slice(divider+3),type=/^5(?:\.5)?e$/.test(label)?' deck-help-edition-label':'';
    return `<strong class="deck-help-lead${type}">${emphasize(label)}</strong><span>${linked(body)}</span>`;
  }
  function selectedCards(section,chosenEdition=edition,search=query){
    const term=norm(search);
    return cardsBySection.get(section.id).filter(card=>!term||window.DeckSearchMatching.matches(card.title,window.DeckSmartSearchCore.interpret(search).terms.join(' '))||window.DeckSearchMatching.matches(section.title,window.DeckSmartSearchCore.interpret(search).terms.join(' '))).map(card=>({
      ...card,blocks:section.blocks.slice(card.start,card.end).filter(block=>!block.edition||chosenEdition==='all'||chosenEdition===block.edition)
    })).filter(card=>card.blocks.length);
  }
  function selectedBlocks(section,chosenEdition=edition,search=query){return selectedCards(section,chosenEdition,search).flatMap(card=>card.blocks);}
  function cardBlocks(card){
    const [first,...rest]=card.blocks;if(!first)return [];
    if(norm(first.text)===norm(card.title)||['Which roll should I make?','Advantage, disadvantage, and natural rolls','Attack bonuses'].includes(first.text))return rest;
    const divider=first.text?.indexOf(' | ')??-1;
    const lead=norm(first.text?.slice(0,divider));
    if(divider>=0&&(lead===norm(card.title)||lead.replace(/s$/,'')===norm(card.title).replace(/s$/,'')||(card.blocks.length===1&&!/^5(?:\.5)?e$/.test(first.text.slice(0,divider)))))return [{...first,kind:'paragraph',text:first.text.slice(divider+3)},...rest];
    return card.blocks;
  }
  function table(block,pickLevel=false){
    const [header,...rows]=block.rows;
    const level=pickLevel?`<label class="deck-rules-level">Highlight level <select data-rules-slot-level><option value="">All levels</option>${rows.map(([value])=>`<option>${esc(value)}</option>`).join('')}</select></label>`:'';
    return level+`<div class="deck-help-table-scroll" tabindex="0" aria-label="Rules table; scroll horizontally for more columns"><table><thead><tr>${header.map(cell=>`<th scope="col">${esc(cell)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr${pickLevel?' data-rules-slot-row="'+esc(row[0])+'"':''}><th scope="row">${esc(row[0])}</th>${row.slice(1).map(cell=>`<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  const fullSlots=[[2],[3],[4,2],[4,3],[4,3,2],[4,3,3],[4,3,3,1],[4,3,3,2],[4,3,3,3,1],[4,3,3,3,2],[4,3,3,3,2,1],[4,3,3,3,2,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1,1],[4,3,3,3,3,1,1,1,1],[4,3,3,3,3,2,1,1,1],[4,3,3,3,3,2,2,1,1]];
  const thirdSlots=[[2],[3],[3],[3],[4,2],[4,2],[4,2],[4,3],[4,3],[4,3],[4,3,2],[4,3,2],[4,3,2],[4,3,3],[4,3,3],[4,3,3],[4,3,3,1],[4,3,3,1]];
  const pactSlots=[[1,1],[2,1],[2,2],[2,2],[2,3],[2,3],[2,4],[2,4],[2,5],[2,5],[3,5],[3,5],[3,5],[3,5],[3,5],[3,5],[4,5],[4,5],[4,5],[4,5]];
  function progression(card,chosenEdition=edition,pickLevel=false){
    if(!['Full casters','Half casters','One-third casters','Warlock Pact Magic'].includes(card.title))return '';
    if(card.title==='Full casters')return table({rows:[['Level','1','2','3','4','5','6','7','8','9'],...fullSlots.map((slots,i)=>[String(i+1),...Array.from({length:9},(_,j)=>String(slots[j]||'—'))]) ]},pickLevel);
    if(card.title==='Half casters')return (chosenEdition==='all'?['2014','2024']:[chosenEdition]).map(year=>{
      const rows=Array.from({length:20},(_,i)=>{const level=i+1,at=i===0?(year==='2014'?[]:[2]):fullSlots[Math.floor((level+1)/2)-1]||[];return [String(level),...Array.from({length:5},(_,j)=>String(at[j]||'—'))]});
      return `<h3>${year==='2014'?'5e':'5.5e'} half caster slots</h3>${table({rows:[['Level','1','2','3','4','5'],...rows]},pickLevel)}`;
    }).join('');
    if(card.title==='One-third casters')return table({rows:[['Level','1','2','3','4'],...thirdSlots.map((slots,i)=>[String(i+3),...Array.from({length:4},(_,j)=>String(slots[j]||'—'))]) ]},pickLevel);
    return table({rows:[['Level','Slots','Slot level'],...pactSlots.map((row,i)=>[String(i+1),...row.map(String)]) ]},pickLevel);
  }
  function deathOutcomes(){
    return table({rows:[['d20 result','Outcome'],['1','Two failures'],['2–9','One failure'],['10–19','One success'],['20','Regain 1 HP']]});
  }
  function specialMarkup(card){
    if(card.title==='Six abilities')return `<ul class="deck-help-list">${[
      'Strength (STR) | Physical power; for example, forcing open a stuck door.',
      'Dexterity (DEX) | Agility; for example, avoiding a trap.',
      'Constitution (CON) | Endurance; for example, maintaining concentration after taking damage.',
      'Intelligence (INT) | Reasoning and knowledge; for example, recalling an arcane clue.',
      'Wisdom (WIS) | Awareness and judgment; for example, spotting an ambush.',
      'Charisma (CHA) | Presence; for example, persuading a guard.'
    ].map(text=>`<li>${inline(text)}</li>`).join('')}</ul>`;
    if(card.title==='Ability modifiers')return `<p>Modifier = floor((score − 10) ÷ 2).</p>${table({rows:[['Score','Modifier'],['8–9','−1'],['10–11','+0'],['12–13','+1'],['14–15','+2'],['16–17','+3'],['18–19','+4'],['20–21','+5']]})}`;
    if(card.title==='Advantage and disadvantage')return `<ul class="deck-help-list"><li>${emphasize('Advantage: roll two d20s and use the higher result.')}</li><li>${emphasize('Disadvantage: roll two d20s and use the lower result.')}</li><li>${emphasize('Multiple sources do not add more dice. If both apply, roll one d20.')}</li></ul>`;
    if(card.title==='Melee and ranged attacks')return `<ul class="deck-help-list"><li>${emphasize('Melee weapon: add Strength modifier and Proficiency Bonus if proficient.')}</li><li>${emphasize('Ranged weapon: add Dexterity modifier and Proficiency Bonus if proficient.')}</li></ul>`;
    if(['Death saves','Death saving throws'].includes(card.title)){
      const outcomes=deathOutcomes();
      const rest=card.title==='Death saving throws'?cardBlocks(card).slice(1).filter(block=>!/^A natural 1 gives/.test(block.text)):[];
      return `<p>${emphasize('At the start of your turn at 0 HP while unstable, roll a d20. No ability modifier applies unless a rule says otherwise.')}</p>`+outcomes+blocksMarkup(rest);
    }
    if(card.title==='Concentration'){
      const steps=cardBlocks(card);
      return `<ol class="deck-help-steps">${steps.map(step=>`<li>${inline(step.text)}</li>`).join('')}</ol>`;
    }
    return '';
  }
  function cardContent(card,chosenEdition=edition){
    const blocks=cardBlocks(card);
    const {readingModes}=window.DeckComponents.terms;
    let content;
    if(['Death saves','Death saving throws'].includes(card.title)){
      const normal=blocksMarkup(blocks.map(block=>({...block,kind:'paragraph'})));
      content=readingModes(normal+(card.title==='Death saves'?deathOutcomes():''),specialMarkup(card));
    }else if(card.title==='Concentration'){
      const withEdition=blocks.map(block=>({...block,text:block.edition?
        (block.edition==='2014'?'5e':'5.5e')+' | '+block.text:block.text}));
      content=readingModes(blocksMarkup(withEdition.map(block=>({...block,kind:'paragraph'}))),
        `<ol class="deck-help-steps">${withEdition.map(block=>`<li>${inline(block.text)}</li>`).join('')}</ol>`);
    }else{
      content=specialMarkup(card)||blocksMarkup(blocks,{reading:true});
    }
    return content+progression(card,chosenEdition,true);
  }
  // Export the same authored view content and progression tables as bounded evidence,
  // without reading the DOM or maintaining another rules database.
  function evidenceText(card,chosenEdition){
    const plain=html=>String(html).replace(/<\/strong>/gi,': ').replace(/<\/(?:p|li|h[1-6]|tr)>/gi,'\n').replace(/<\/t[dh]>/gi,' | ').replace(/<[^>]*>/g,'').replace(/&(?:amp|lt|gt|quot|#39);/g,value=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[value])).trim();
    const tableText=plain(progression(card,chosenEdition));
    const content=specialMarkup(card)||blocksMarkup(cardBlocks(card));
    return [tableText,plain(content)].filter(Boolean).join('\n');
  }
  function blocksMarkup(blocks,{reading=false}={}){
    const {ruleSentences,readingModes}=window.DeckComponents.terms;
    let html='',inList=false;
    for(const block of blocks){
      if(block.kind==='paragraph'&&block.text.startsWith('Level-up checklist 1. ')){
        if(inList){html+='</ul>';inList=false;}
        const steps=block.text.replace(/^Level-up checklist\s*/,'').split(/(?:^|\s)[1-5]\.\s+/).filter(Boolean);
        html+=`<ol class="deck-help-steps">${steps.map(step=>`<li>${linked(step)}</li>`).join('')}</ol>`;continue;
      }
      if(block.kind==='bullet'){
        if(!inList){html+='<ul class="deck-help-list">';inList=true;}
        html+=`<li>${inline(block.text)}</li>`;continue;
      }
      if(inList){html+='</ul>';inList=false;}
      if(block.kind==='heading')html+=`<h3>${emphasize(block.text)}</h3>`;
      else if(block.kind==='table')html+=table(block);
      else {
        const paragraph=`<p>${inline(block.text)}</p>`;
        const divider=block.text.indexOf(' | ');
        const sentences=reading&&!block.text.includes('https://')?ruleSentences(block.text.slice(divider<0?0:divider+3)):[];
        const simple=sentences.length>1?`<ul class="deck-help-list">${sentences.map((sentence,index)=>`<li>${inline(index===0&&divider>=0?block.text.slice(0,divider+3)+sentence:sentence)}</li>`).join('')}</ul>`:'';
        html+=readingModes(paragraph,simple);
      }
    }
    return html+(inList?'</ul>':'');
  }
  function ensure(){
    let page=document.getElementById('dndHelpPage');if(page)return page;
    page=document.createElement('section');page.id='dndHelpPage';page.className='site-page page-theme deck-dnd-help-page';page.hidden=true;page.inert=true;page.setAttribute('aria-hidden','true');page.setAttribute('aria-label','Rules');
    const introSplit=data.introduction.indexOf('The Dungeon Master');
    const introFirst=introSplit<0?data.introduction:data.introduction.slice(0,introSplit).trim();
    const introSecond=introSplit<0?'':data.introduction.slice(introSplit).trim();
    page.innerHTML=`<div class="deck-help-layout"><header class="arcane-v5-page-masthead"><span class="arcane-v5-page-masthead-copy"><span class="deck-headline-row"><strong role="heading" aria-level="2">Rules</strong></span></span></header><div class="deck-help-controls"><label class="search-field"><span class="sr-only">Search rule card titles</span><span aria-hidden="true">⌕</span><input id="dndHelpSearchInput" type="search" autocomplete="off" placeholder="Search card titles: initiative, damage…" aria-label="Search rule card titles"></label><div class="deck-help-editions" data-deck-subview-tabs role="group" aria-label="Rules edition"><button type="button" data-help-edition="all" aria-pressed="true">Both</button><button type="button" data-help-edition="2014" aria-pressed="false">2014</button><button type="button" data-help-edition="2024" aria-pressed="false">2024</button></div><nav class="deck-help-category-menu" aria-label="Rule topics"><div class="deck-help-topic-picker"><select id="dndHelpJump" aria-label="Choose a rules category"></select>${window.DeckComponents.cards.chevron('deck-control-chevron')}</div></nav></div><p class="deck-help-result" role="status" aria-live="polite"></p><main class="deck-help-topics" id="dndHelpTopics"></main><details class="deck-help-intro"><summary>About these rules</summary><p>2014 uses 5e, and 2024 uses 5.5e.</p><p>${esc(introFirst)}</p>${introSecond?`<p>${esc(introSecond)}</p>`:''}</details></div>`;
    document.getElementById('characterPage').insertAdjacentElement('afterend',page);
    page.querySelector('#dndHelpSearchInput').addEventListener('input',event=>{query=event.target.value;clearTimeout(timer);timer=setTimeout(render,100);});
    page.querySelectorAll('[data-help-edition]').forEach(button=>button.addEventListener('click',()=>{
      if(edition===button.dataset.helpEdition)return;
      window.DeckNavigation.switchSubview(()=>{
        edition=button.dataset.helpEdition;
        render();
      },'#dndHelpTopics,.deck-help-result',{slide:false});
    }));
    page.querySelector('#dndHelpJump').addEventListener('change',event=>{activeSection=event.target.value;render();});
    page.querySelector('#dndHelpTopics').addEventListener('toggle',event=>{
      const card=event.target;
      if(!card.matches?.('.deck-help-card'))return;
      if(card.open){
        activeCard=card.dataset.helpCardId;
        const text=card.querySelector('.deck-help-content');
        if(text)window.DeckNavigation?.feedbackNode(text,'reader');
      }
      else if(activeCard===card.dataset.helpCardId)activeCard='';
    },true);
    return page;
  }
  function matchingSections(){return visibleSections.filter(section=>selectedCards(section).length);}
  function render(){
    const page=ensure(),host=page.querySelector('#dndHelpTopics'),matches=matchingSections();
    if(!matches.some(section=>section.id===activeSection))activeSection=matches[0]?.id||'';
    const index=matches.findIndex(section=>section.id===activeSection),section=matches[index];
    const picker=page.querySelector('#dndHelpJump');
    picker.innerHTML=matches.length?matches.map((item,i)=>`<option value="${item.id}">${esc(item.title)} · ${i+1}/${matches.length}</option>`).join(''):'<option value="">No matching topics</option>';
    picker.value=activeSection;picker.disabled=!matches.length;
    const cards=query.trim()?matches.flatMap(item=>selectedCards(item).map(card=>({...card,category:item.title}))).sort((a,b)=>window.DeckSearchMatching.score(b.title,query)-window.DeckSearchMatching.score(a.title,query)||a.title.localeCompare(b.title)):section?selectedCards(section):[];
    host.innerHTML=section?`<section class="deck-help-topic" id="deck-help-${section.id}" aria-labelledby="deck-help-title"><h2 class="sr-only" id="deck-help-title">${query.trim()?'Search results':esc(section.title)}</h2><div class="deck-help-card-list">${cards.map(card=>`<details class="deck-help-card" name="deck-help-rules" data-help-card-id="${card.id}"${card.id===activeCard?' open':''}><summary>${card.category?`<span>${titleHTML(card.title)}<br><small>${esc(card.category)}</small></span>`:titleHTML(card.title)}${window.DeckComponents.cards.chevron('deck-control-chevron')}</summary><div class="deck-help-content">${cardContent(card)}</div></details>`).join('')}</div></section>`:'<p class="deck-help-empty">No card titles match. Try a different name or edition.</p>';
    page.querySelectorAll('[data-help-edition]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.helpEdition===edition)));
    page.querySelector('.deck-help-result').textContent=query.trim()?`${cards.length} matching ${cards.length===1?'card':'cards'}`:`${cards.length} cards`;
  }
  document.addEventListener('change',event=>{
    const level=event.target.closest?.('[data-rules-slot-level]');
    if(!level)return;
    const table=level.parentElement.nextElementSibling;
    for(const row of table.querySelectorAll('[data-rules-slot-row]')){
      if(row.dataset.rulesSlotRow===level.value)row.setAttribute('aria-current','true');
      else row.removeAttribute('aria-current');
    }
  });
  // Pure Rules calculation from supplied inputs; never reads a character.
  function concentrationSave(damage,totalBonus,chosenEdition){
    if(!Number.isSafeInteger(damage)||damage<1||damage>1000000||!Number.isSafeInteger(totalBonus)||Math.abs(totalBonus)>100)return null;
    const raw=Math.max(10,Math.floor(damage/2)),dc=chosenEdition==='2024'?Math.min(30,raw):raw;
    return {dc,requiredRoll:Math.max(1,dc-totalBonus),damage,totalBonus};
  }
  library.publish('help',Object.freeze({concentrationSave,ensure,render,focus:(section,card,chosenEdition)=>{if(['2014','2024'].includes(chosenEdition))edition=chosenEdition;activeSection=section;activeCard=card;query='';ensure().querySelector('#dndHelpSearchInput').value='';render();},sections:()=>visibleSections,selectedCards,selectedBlocks,matchingSections,evidenceText,cardContent}));
})();

(function(){
  'use strict';
  const VERSION=window.DeckRelease.version;

  const library=window.DeckLibrary;
  const STORE=library.storage.keys.search;
  const SCOPES=[
    ['all','All'],['spells','Spells'],['dnd-spells','D&D Spells'],['dnd-feats','D&D Feats'],['conditions','Conditions'],['weapons','Weapons'],['gear','Gear'],
    ['tactics','War Tactics'],['feats','Feats'],['rules','Rules'],['character','Character']
  ];
  const SCOPE_LABEL=Object.fromEntries(SCOPES);
  const OPEN_MODES=[['read','Read here'],['page','Go to page']];
  // Non-global matchers are immutable and reusable across every index record.

  let state=loadState();
  let index=[];
  let searchRenderTimer=0;
  let searchOverlayBound=false;
  let resultLimit=28,lastRenderQuery='';

  function norm(value){try{return normalizeSearchText(String(value||''));}catch(_){return String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();}}
  function clean(value){
    const text=String(value||'');
    if(!/[<&\r\u0000]/.test(text))return text;
    return stripHTML(text);
  }
  function esc(value){try{return escapeHTML(String(value??''));}catch(_){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}}
  function unique(values){return [...new Set((values||[]).flat(Infinity).filter(Boolean).map(value=>String(value).trim()).filter(Boolean))];}
  function slug(value){return norm(value).replace(/\s+/g,'-')||'item';}
  function loadState(){
    const raw=library.storage.readJson(STORE,{});
    const saved=Array.isArray(raw.saved)?raw.saved.filter(row=>typeof row?.query==='string'&&SCOPES.some(([id])=>id===row.scope)).slice(0,12):[];
    return {scope:SCOPES.some(([id])=>id===raw.scope)?raw.scope:'all',openMode:raw.openMode==='read'?'read':'page',
      history:Array.isArray(raw.history)?raw.history.slice(0,20):[],saved};
  }
  function saveState(){return library.storage.writeJson(STORE,{scope:state.scope,openMode:state.openMode,history:state.history.slice(0,20),saved:state.saved},'library.search');}
  function recordHistory(query,scope=state.scope){const q=String(query||'').trim();if(!q)return;const key=`${norm(q)}|${scope}`;state.history=state.history.filter(row=>`${norm(row.query)}|${row.scope}`!==key);state.history.unshift({query:q,scope,at:new Date().toISOString()});state.history=state.history.slice(0,20);saveState();}
  function record(base){
    const title=String(base.title||''),meta=String(base.meta||'');
    const summary=clean(base.summary);
    return Object.freeze({...base,title,meta,summary,body:clean(base.body||summary),
      classNames:unique(base.classNames||[]),subclassNames:unique(base.subclassNames||[]),
      aliases:unique(base.aliases||[]),tags:unique(base.tags||[]),
      titleNorm:window.DeckSmartSearchCore.normal(title)});
  }
  function* taxonomyRecords(){
    const defs=[
      ['spell','spells','spell','spells',()=>library.content.list('spell'),item=>`Spell · Level ${item.level} · ${item.school}`,item=>item.summary||item.description,item=>({level:Number(item.level),school:item.school,classNames:item.classLists||[],page:'spells'})],
      ['condition','conditions','condition','conditions',()=>library.content.list('condition'),item=>`Condition · ${item.category} · ${item.duration||'Duration varies'}`,item=>item.summary||item.intro,item=>({page:'conditions'})],
      ['weapon','weapons','weapon','weapons',()=>library.content.list('weapon'),item=>`Weapon · ${item.category||item.weaponType||''} · ${item.damage||''}`,item=>item.abilityText||item.damage,item=>({page:'weapons'})],
      ['gear','gear','gear','gear',()=>library.content.list('gear'),item=>`Gear Upgrade · ${item.type||''} · Tier ${typeof romanTier==='function'?romanTier(item.tier):item.tier}`,item=>item.summary||item.text,item=>({tier:Number(item.tier)||null,page:'gear'})],
      ['tactic','tactics','tactic','war',()=>library.content.list('tactic'),item=>`War Tactic · ${tierInfo?.[item.tier]?.label||`Tier ${item.tier}`}`,item=>item.summary||clean(item.text),item=>({tier:Number(item.tier)||null,page:'war'})],
      ['feat','feats','feat','feats',()=>library.content.list('feat'),item=>`${item.category||'General Feats'}${item.ancestry?' · '+item.ancestry:''}`,item=>item.prerequisite||item.intro||item.benefits?.[0]?.text||'',item=>({page:'feats'})],
      ['rule','rules','rule','rules',()=>library.content.list('rule'),item=>`Rule · ${item.category||'Custom'}`,item=>item.summary||item.text,item=>({page:'rules'})]
    ];
    for(const [kind,scope,type,page,getItems,getMeta,getSummary,getExtra] of defs){
      for(const item of getItems()||[]){
        let tm={};try{tm=DeckTaxonomyV200?.meta?.(kind,item)||{};}catch(_){}
        yield record({type,scope,id:String(item.id),page,title:item.name,meta:getMeta(item),summary:getSummary(item),body:[item.description,item.text,item.rules,item.abilityText,item.intro,item.summary,item.prerequisite,item.ancestry,(item.description?[]:item.benefits||[]).map(part=>`${part.name} ${part.text}`)].flat().filter(Boolean).join(' '),aliases:item.aliases||tm.aliases||[],tags:tm.tags||[],properties:item.properties||[],actionEconomy:tm.actionEconomy||[],damageTypes:tm.damageTypes||[],...(kind==='spell'?{officialId:library.service('dnd-spells').itemForVariant(library.service('dnd-spells').counterpart(item)?.id)?.id,variants:[{edition:'app',level:Number(item.level),school:item.school,classes:item.classLists||[],body:clean(item.description||item.summary||''),range:item.range,duration:item.duration,concentration:typeof item.concentration==='boolean'?item.concentration:null,ritual:typeof item.ritual==='boolean'?item.ritual:null,get facets(){return library.service('dnd-spells').spellFacets(item)}}]}:{}),...(kind==='weapon'?{variants:[{edition:'app',body:clean(item.abilityText||''),properties:item.properties||[],facets:{weaponMode:/\bmelee\b/i.test(item.category||item.weaponType||'')?'melee':/\branged\b/i.test(item.category||item.weaponType||'')?'ranged':null,damageTypes:item.damageType?[item.damageType]:[],saveAbilities:[],actions:[],components:[]}}]}:{}),...getExtra(item)});
      }
    }
    const catalogue=library.service('dnd-spells');
    if(catalogue)for(const item of catalogue.list()){
      const versions=[item.versions['2024'],item.versions['2014']].filter(Boolean),value=versions[0];
      yield record({type:'dnd-spell',scope:'dnd-spells',id:item.id,page:'dnd-spells',title:item.name,meta:`D&D Spell · ${versions.map(value=>value.edition).join(' / ')} · Level ${value.level} · ${value.school}`,summary:value.description,body:versions.map(value=>value.description).join(' '),aliases:unique(versions.flatMap(value=>value.catalogue.map(source=>source.name))),classNames:unique(versions.flatMap(value=>value.classes)),school:value.school,level:value.level,tags:versions.map(value=>value.edition),variants:versions.map(value=>({edition:value.edition,level:value.level,school:value.school,classes:value.classes,body:value.description,reviewStatus:value.reviewStatus||'',sourceBooks:catalogue.sourceBookIDs(value),range:value.range,duration:value.duration,concentration:value.concentration,ritual:value.ritual,get facets(){return catalogue.spellFacets(value)}}))});
    }
    const featCatalogue=library.service('dnd-feats');
    if(featCatalogue)for(const item of featCatalogue.list()){
      const versions=Object.values(item.versions),value=item.versions['2024']||item.versions['2014'];
      yield record({type:'dnd-feat',scope:'dnd-feats',id:item.id,page:'dnd-feats',title:item.name,meta:`D&D Feat · ${versions.map(version=>version.edition).join(' / ')} · ${value.category}`,summary:value.mechanics,body:versions.map(version=>[version.mechanics,version.prerequisite,version.source,version.roles.join(' ')].join(' ')).join(' '),tags:unique(versions.flatMap(version=>[version.edition,version.category,...version.roles])),variants:versions.map(value=>({edition:value.edition,body:[value.mechanics,value.prerequisite,value.category,...value.roles].join(' '),facets:{}}))});
    }
    const help=library.service('help');
    if(help)for(const edition of ['2014','2024'])for(const section of help.sections())for(const card of help.selectedCards(section,edition,''))yield record({id:'help:'+card.id+':'+edition,type:'help-rule',scope:'rules',page:'help',title:card.title,sectionId:section.id,cardId:card.id,edition,meta:`Rules · ${section.title} · ${edition}`,body:help.evidenceText(card,edition),aliases:[section.title]});
  }
  function* classFeatureRecords(){
    const catalog=Array.isArray(window.DECK_CLASS_FEATURE_CATALOG_V234)?window.DECK_CLASS_FEATURE_CATALOG_V234:[];
    const classes=new Map(),subclasses=new Map();
    for(const [index,entry] of catalog.entries()){
      const id=String(entry.__id||`feature-${index}`),edition=String(entry.edition||''),klass=String(entry.className||''),sub=String(entry.subclass||'');
      yield record({type:'feature',scope:'features',id,page:'character',featureId:id,title:entry.name,meta:`${klass}${sub?` · ${sub}`:''} · Level ${entry.level} · ${edition} rules`,summary:entry.text,body:entry.text,classNames:[klass],subclassNames:sub?[sub]:[],level:Number(entry.level)||null,ruleset:edition,tags:[entry.textKind==='srd'?'SRD Full Rules Text':'Exact Mechanical Summary',entry.source]});
      const ck=`${edition}|${klass}`;if(!classes.has(ck))classes.set(ck,{edition,klass,features:[]});classes.get(ck).features.push(entry);
      if(sub){const sk=`${edition}|${klass}|${sub}`;if(!subclasses.has(sk))subclasses.set(sk,{edition,klass,sub,features:[]});subclasses.get(sk).features.push(entry);}
    }
    for(const group of classes.values())yield record({type:'class',scope:'classes',id:`class:${group.edition}:${slug(group.klass)}`,page:'character',title:group.klass,meta:`Class · ${group.edition} rules · ${group.features.length} features`,summary:`Browse ${group.features.length} ${group.edition} ${group.klass} class features.`,body:group.features.map(entry=>entry.name).join(' '),classNames:[group.klass],ruleset:group.edition,tags:['Class']});
    for(const group of subclasses.values())yield record({type:'subclass',scope:'subclasses',id:`subclass:${group.edition}:${slug(group.klass)}:${slug(group.sub)}`,page:'character',title:group.sub,meta:`${group.klass} Subclass · ${group.edition} rules · ${group.features.length} features`,summary:`Browse ${group.features.length} ${group.edition} ${group.sub} features.`,body:group.features.map(entry=>entry.name).join(' '),classNames:[group.klass],subclassNames:[group.sub],ruleset:group.edition,tags:['Subclass']});
  }
  function* searchRecords(){
    yield* taxonomyRecords();
    yield* classFeatureRecords();
  }
  let indexBuilder=null,indexIdle=0,indexBuildWaitingForBoot=false;
  const hasIdle=typeof requestIdleCallback==='function'&&typeof cancelIdleCallback==='function';
  function cancelIndexSlice(){
    if(!indexIdle)return;
    if(hasIdle)cancelIdleCallback(indexIdle);
    else clearTimeout(indexIdle);
    indexIdle=0;
  }
  function advanceIndex(deadline){
    indexBuilder??={source:searchRecords(),rows:[]};
    const started=performance.now();
    const builder=indexBuilder;
    do{
      const next=builder.source.next();
      if(next.done){
        index=builder.rows;
        indexBuilder=null;
        window.DeckSmartSearchCore.prepareTitleIndex(index);
        return true;
      }
      builder.rows.push(next.value);
    }while(!deadline||performance.now()-started<5&&deadline.timeRemaining()>1);
    return false;
  }
  // These records and their lookup table share the index invalidation boundary.
  let entryLookup=null;
  function getIndex(){
    if(!index.length){
      // A real query drains the same iterator and sees a complete index.
      cancelIndexSlice();
      advanceIndex(null);
    }
    return index;
  }
  function discardIndex(){
    entryLookup=null;
    cancelIndexSlice();
    indexBuilder?.source.return();
    indexBuilder=null;
    index=[];
  }
  function rebuildIndex(){discardIndex();return getIndex();}
  function invalidateIndex(){discardIndex();scheduleIndexBuild();}
  function scheduleIndexBuild(){
    if(index.length||indexIdle||document.hidden)return;
    if(document.documentElement.classList.contains('deck-v251-booting')){
      if(!indexBuildWaitingForBoot){
        indexBuildWaitingForBoot=true;
        document.addEventListener('deck:v251-boot-ready',()=>{
          indexBuildWaitingForBoot=false;
          scheduleIndexBuild();
        },{once:true});
      }
      return;
    }
    const run=deadline=>{
      indexIdle=0;
      if(document.hidden||index.length)return;
      if(!advanceIndex(deadline))scheduleIndexBuild();
    };
    indexIdle=hasIdle?requestIdleCallback(run):setTimeout(()=>run({timeRemaining:()=>5}),16);
  }
  const parse=raw=>window.DeckSmartSearchCore.interpret(raw);
  let focusOverride=null,characterContextRevision=0;
  function aiContext(raw){
    const request=recommendationRequest(raw,state.scope);
    return {scope:state.scope,goal:request?.goal,key:JSON.stringify([state.scope,request?.goal,characterContextRevision])};
  }
  function recommendationRequest(raw,scope){
    const value=norm(raw);
    if(!/\b(?:recommend\w*|suggest\w*|best|good picks?)\b|\b(?:which|what) (?:spells?|feats?).*\bshould i\b/.test(value))return null;
    if(!/\b(?:my character|my build|for me|for my (?:wizard|cleric|druid|sorcerer|barbarian|fighter|artificer|monk|bard|warlock|rogue|ranger|paladin)|i (?:take|pick|choose|prepare|learn)|^recommend (?:spells|feats) for my character)\b/.test(value))return null;
    const kind=/\bfeats?\b/.test(value)||scope==='dnd-feats'?'feat':'spell';
    const interests={healing:/\b(?:heal\w*|pick .{1,35} up|medic)\b/,control:/\b(?:control|restrain|slow|lock down)\b/,defense:/\b(?:defen[cs]e|surviv\w*|tank|keep .{0,15}concentration)\b/,offense:/\b(?:damage|offen[cs]e|ranged attacks?|melee)\b/,mobility:/\b(?:mobil\w*|movement|escape)\b/,utility:/\b(?:utility|exploration|rituals?)\b/,support:/\b(?:support|buff\w*)\b/};
    const goal=focusOverride?.query===value&&focusOverride.scope===scope?focusOverride.goal:Object.keys(interests).find(key=>interests[key].test(value))||'auto';
    const mechanical=raw.replace(/^recommend (?:healing|control|defen[cs]e|offen[cs]e|damage|mobility|utility|support) (spells?|feats?) /i,'recommend $1 ');
    return {kind,goal,criteria:window.DeckSmartSearchCore.interpret(mechanical)};
  }
  function recommend(request,rows,semantic,limit){
    const character=window.DeckCharacter,record=character.getActive(),recommendations=window.DeckApp.service('recommendations');
    const spell=library.service('dnd-spells'),feat=library.service('dnd-feats');
    const byId=new Map(rows.map(row=>[row.id,row]));
    const valid=(semantic||[]).filter(hit=>{
      const row=byId.get(hit.id);
      const version=row?.variants?.find(value=>value.edition===hit.edition);
      return version&&window.DeckSmartSearchCore.signature(row,version)===hit.signature;
    });
    const core=window.DeckSmartSearchCore;
    const accepts=id=>byId.get(id)?.variants?.some(version=>core.accepts(version,request.criteria)&&
      version.edition===(record?.rulesVersion==='2014'?'2014':'2024'));
    const ranked=recommendations.rank({record,progression:character.progression,prepared:character.preparedSpells(),
      spells:spell.list(),feats:feat.list(),...request,accepts,semantic:valid,limit});
    const items=ranked.flatMap(pick=>{
      const row=byId.get(pick.id),version=row?.variants?.find(value=>value.edition===pick.edition);
      return version?[{...row,body:version.body,edition:version.edition,_matchedEdition:version.edition,_matchReasons:pick.reasons}]:[];
    });
    return {items,total:items.length,recommendation:request,modelApplied:valid.length>0,record};
  }
  function semanticPlan(raw,scope,documents,goal){
    const request=recommendationRequest(raw,scope),rows=getIndex(),core=window.DeckSmartSearchCore;
    if(!request)return core.semanticRequests(rows,documents,raw,scope);
    if(goal)request.goal=goal;
    const result=recommend(request,rows,null,36);
    const choices=new Map(result.items.map(row=>[row.id,row]));
    const allowed=documents.flatMap((doc,i)=>{
      const row=choices.get(doc.id),variant=row?.variants?.find(value=>value.edition===doc.edition);
      return variant&&core.signature(row,variant)===doc.signature?[i]:[];
    });
    const focus=request.goal==='auto'?'reliable and versatile':request.goal;
    return [{query:`${focus} ${request.kind==='feat'?'feat abilities':'spell effects'} with practical benefits`,allowed}];
  }

  function search(raw,{scope=state.scope,limit=36,favoritesOnly=false,semantic=null}={}){
    const rows=favoritesOnly?getIndex().filter(item=>isFavorite(item.type,item.id)):getIndex();
    if(!String(raw).trim()&&favoritesOnly)return {query:parse(''),items:rows.slice(0,limit),total:rows.length};
    const request=!favoritesOnly&&recommendationRequest(raw,scope);
    if(request&&(scope==='all'||scope===(request.kind==='feat'?'dnd-feats':'dnd-spells')))return recommend(request,rows,semantic,Math.min(12,limit));
    return window.DeckSmartSearchCore.search(rows,String(raw).replace(/^(?:text|filter):\s*/i,''),{scope,limit,semantic});
  }
  function matchesEntry(type,id,raw){
    if(!entryLookup){
      const records=getIndex();
      entryLookup=new Map();
      for(const row of records){
        const key=row.type+':'+row.id;
        if(!entryLookup.has(key))entryLookup.set(key,{row});
      }
    }
    const entry=entryLookup.get(type+':'+id);
    if(!entry)return false;
    if(entry.query!==raw||entry.matched===undefined){
      // Retain the single-record vocabulary and edition semantics of this predicate.
      entry.records??=[entry.row];
      entry.matched=Boolean(window.DeckSmartSearchCore.search(entry.records,raw,{limit:1}).total);
      entry.query=raw;
    }
    return entry.matched;
  }
  function ensureChrome(){
    const panel=document.querySelector('#spotlightOverlay .spotlight-panel'),box=panel?.querySelector('.spotlight-search-box');if(!panel||!box)return null;
    if(!box.querySelector('.deck-search-field-actions')){
      box.querySelector('input').setAttribute('aria-label','Search the app');
      box.insertAdjacentHTML('beforeend','<span class="deck-search-field-actions"><button type="button" class="deck-search-save" data-deck-save-search aria-label="Save this search" aria-pressed="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.75 5.6 6.18.9-4.47 4.36 1.06 6.15L12 17.1l-5.52 2.91 1.06-6.15L3.07 9.5l6.18-.9L12 3Z"/></svg></button><button type="button" id="spotlightCloseButton" data-v247-search-close aria-label="Close global search" title="Close search"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></span>');
    }
    let recents=panel.querySelector('.deck-v407-search-recents');
    if(!recents){recents=document.createElement('div');recents.className='deck-v407-search-recents';recents.innerHTML='<strong data-v407-search-count>Recent searches</strong><button type="button" data-v247-clear-history>Clear history</button>';}
    let controls=document.getElementById('deckV247SearchControls');if(!controls){controls=document.createElement('div');controls.id='deckV247SearchControls';controls.className='deck-v247-search-controls';controls.innerHTML=`<div class="deck-v247-search-scopes" id="deckV247SearchScopes" role="tablist" aria-label="Search page"></div><div class="deck-search-open-mode" role="group" aria-labelledby="deckSearchModeLabel"><span id="deckSearchModeLabel">Open results</span><div class="deck-search-mode-choices">${OPEN_MODES.map(([mode,label])=>`<label><input type="radio" name="deck-search-open-mode" value="${mode}"${mode===state.openMode?' checked':''}><span>${label}</span></label>`).join('')}</div></div><span class="deck-v247-search-count" id="deckV247SearchCount" role="status" aria-live="polite">Ready</span>`;}
    const scopes=document.getElementById('deckV247SearchScopes');if(scopes&&!scopes.childElementCount)SCOPES.forEach(([id,label],index)=>{const button=document.createElement('button');button.type='button';button.className='deck-v247-scope';button.dataset.v247Scope=id;button.setAttribute('role','tab');button.title=`Alt+${index+1}`;button.textContent=label;scopes.append(button);});
    const results=document.getElementById('spotlightResults');
    let footer=panel.querySelector('.deck-v407-search-footer');if(!footer){footer=document.createElement('footer');footer.className='deck-v407-search-footer';footer.innerHTML='<span><kbd>↑</kbd><kbd>↓</kbd> Navigate <kbd>↵</kbd> Open <kbd>Esc</kbd> Close</span>';}
    const ai=window.DeckSearchAI?.controls?.();
    const order=[box,controls,recents,results,ai,footer].filter(Boolean);
    if(order.some((node,index)=>panel.children[index]!==node)){
      order.forEach((node,index)=>{if(panel.children[index]!==node)panel.insertBefore(node,panel.children[index]||null);});
    }
    syncScope();return controls;
  }
  function syncScope(){document.querySelectorAll('[data-v247-scope]').forEach(button=>{const active=button.dataset.v247Scope===state.scope;button.classList.toggle('is-active',active);button.setAttribute('aria-selected',String(active));});}
  function setScope(scope,{render=true}={}){
    if(!SCOPES.some(([id])=>id===scope))scope='all';
    if(scope!==state.scope)cancelSearchWork();
    state.scope=scope;saveState();syncScope();
    if(render){
      renderResults();
      const duration=window.DeckNavigation?.motionDuration('local');
      if(duration)document.getElementById('spotlightResults')?.animate?.([{opacity:.78},{opacity:1}],{duration:Math.min(duration,110),easing:'ease-out'});
    }
  }
  function status(result){const label=result?`${result.total} ${result.total===1?'result':'results'} · ${SCOPE_LABEL[state.scope]}`:`${SCOPE_LABEL[state.scope]} search`;const count=document.getElementById('deckV247SearchCount');if(count)count.textContent=label;const visible=document.querySelector('[data-v407-search-count]');if(visible)visible.textContent=result?label:'Recent searches';const clear=document.querySelector('[data-v247-clear-history]');if(clear)clear.hidden=Boolean(result)||!state.history.length;}
  function savedKey(query,scope){return `${norm(query)}|${scope}`;}
  function syncSavedButton(raw){
    const button=document.querySelector('[data-deck-save-search]');if(!button)return;
    const saved=state.saved.some(row=>savedKey(row.query,row.scope)===savedKey(raw,state.scope));
    const label=saved?'Remove saved search':'Save this search';
    button.hidden=!raw;
    button.setAttribute('aria-pressed',String(saved));button.setAttribute('aria-label',label);button.title=label;
  }
  function searchShortcuts(){
    const saved=state.saved.map(row=>`<button type="button" data-v247-query="${esc(row.query)}" data-v247-query-scope="${esc(row.scope)}">${esc(row.query)} <small>· ${esc(SCOPE_LABEL[row.scope])}</small></button>`).join('');
    return `<div class="deck-search-shortcuts">${saved?`<strong>Saved searches</strong><div class="deck-v407-search-chips">${saved}</div>`:''}
      <strong>For my character</strong><div class="deck-v407-search-chips"><button type="button" data-v247-query="Recommend spells for my character" data-v247-query-scope="dnd-spells">Recommend spells</button><button type="button" data-v247-query="Recommend feats for my character" data-v247-query-scope="dnd-feats">Recommend feats</button></div></div>`;
  }
  function emptyMarkup(){const recent=state.history.slice(0,4);return `<div class="deck-v407-search-idle">${searchShortcuts()}${recent.length?`<div class="deck-v407-search-chips">${recent.map(row=>`<button type="button" data-v247-query="${esc(row.query)}" data-v247-query-scope="${esc(row.scope)}">${esc(row.query)}</button>`).join('')}</div>`:'<p>Your recent searches will appear here.</p>'}</div>`;}
  function excerpt(item){
    const body=['2014','2024'].includes(item._matchedEdition)?item.body||item.summary:item.summary||item.body;
    const plain=clean(body).replace(/\s+/g,' ').trim();
    const limit=96;
    if(plain.length<=limit)return plain;
    const cut=plain.slice(0,limit+1).lastIndexOf(' ');
    return plain.slice(0,cut>0?cut:limit)+'…';
  }
  function isSearchOpen(){return document.getElementById('spotlightOverlay')?.dataset.deckSearchOpen==='true';}
  function cancelSearchWork(){
    clearTimeout(searchRenderTimer);
    searchRenderTimer=0;
    window.DeckSearchAI?.invalidate();
  }
  function renderResults(){
    if(!isSearchOpen()||document.hidden)return;
    ensureChrome();const input=document.getElementById('spotlightSearchInput'),container=document.getElementById('spotlightResults');if(!container)return;const raw=String(input?.value||'').trim();const focused=container.contains(document.activeElement)&&document.activeElement.dataset.v247Open;
    const priorFocus=container.querySelector('.deck-recommend-focus');
    const activeFocus=priorFocus?.contains(document.activeElement)?document.activeElement:null;
    const priorScroll=container.scrollTop;
    const priorVersions=new Map([...container.querySelectorAll('.deck-search-result-version')].map(select=>[select.closest('article').firstElementChild.dataset.v247Open,select.value]));
    container.replaceChildren();container.hidden=false;syncSavedButton(raw);
    const searchKey=raw+'|'+state.scope;
    const sameQuery=searchKey===lastRenderQuery;
    if(!sameQuery){resultLimit=28;lastRenderQuery=searchKey;container.scrollTop=0;}
    window.DeckSearchAI?.updateQuery(raw);
    if(raw&&!window.DeckReferences.isTextReady())window.DeckReferences.loadText();
    if(!raw){status(null);container.innerHTML=emptyMarkup();return;}
    const result=search(raw,{scope:state.scope,limit:Infinity,semantic:window.DeckSearchAI?.candidatesFor(raw)});status(result);
    if(result.recommendation){
      const {kind,goal}=result.recommendation, choices=window.DeckApp.service('recommendations').roles;
      const characterLabel=[result.record?.className,result.record?.subclass].filter(Boolean).join(' · ')||'No class selected';
      if(sameQuery&&priorFocus){
        priorFocus.querySelector('strong').textContent=characterLabel;
        priorFocus.querySelector('summary > span').textContent='Focus: '+choices[goal];
        syncRecommendationFocus(priorFocus,goal);
        container.append(priorFocus);
        activeFocus?.focus({preventScroll:true});
      }else container.insertAdjacentHTML('beforeend',`<details class="deck-recommend-focus" data-kind="${kind}"><summary><strong>${esc(characterLabel)}</strong><span>Focus: ${esc(choices[goal])}</span>${window.DeckComponents.cards.chevron('deck-control-chevron')}</summary><div class="deck-recommend-choices" role="group" aria-label="Recommendation focus">${recommendationFocusButtons(goal)}</div></details>`);
      if(!result.items.length){container.insertAdjacentHTML('beforeend','<p class="deck-v247-no-results">No new verified picks for this focus. Try All-around or check your character’s class and known spells.</p>');if(sameQuery)container.scrollTop=priorScroll;return;}
    }
    if(!result.items.length){container.innerHTML=`<div class="deck-v247-no-results"><strong>No matching ${esc(SCOPE_LABEL[state.scope].toLowerCase())}</strong>Try removing one mechanical property, switching scope, or using a broader synonym.</div>`;return;}
    const cards=document.createDocumentFragment();
    const index=getIndex();
    const core=window.DeckSmartSearchCore;
    const groups=new Map();
    for(const item of result.items){
      const canonical=item.type==='dnd-spell'?item.id:item.officialId;
      const key=canonical?'dnd-spell:'+canonical:item.type+':'+item.id;
      if(!groups.has(key))groups.set(key,{item,canonical});
    }
    status({...result,total:groups.size});
    for(const [key,{item,canonical}] of [...groups].slice(0,resultLimit)){
      const row=document.createElement('article');
      row.className=`deck-v247-result-row deck-v247-result-row--${item.type}`;
      const choices=[];
      if(canonical&&!result.recommendation){
        const eligible=index.filter(record=>(record.type==='dnd-spell'&&record.id===canonical||record.officialId===canonical)&&
          (state.scope==='all'||record.scope===state.scope));
        for(const record of eligible)for(const variant of record.variants){
          if(!core.accepts(variant,result.query))continue;
          choices.push({label:variant.edition==='app'?'Buffed':variant.edition,key:record.type+':'+record.id+':'+variant.edition,
            item:{...record,body:variant.body,edition:variant.edition,_matchedEdition:variant.edition,
              _matchReasons:record.id===item.id&&variant.edition===item._matchedEdition?item._matchReasons:[]}});
        }
      }
      const selected=(sameQuery&&choices.find(choice=>choice.key===priorVersions.get(key)))||
        choices.find(choice=>choice.item.id===item.id&&choice.item._matchedEdition===item._matchedEdition)||choices[0];
      function drawChoice(value){
        const preview=excerpt(value);
        const edition=value._matchedEdition==='app'&&value.officialId?'Buffed':value._matchedEdition;
        const labels=unique([value.meta.split(' · ')[0],edition,...(result.recommendation?value._matchReasons||[]:[value._matchReasons?.[0]])]);
        row.innerHTML=`<button type="button" class="spotlight-result" data-v247-open="${esc(key)}" aria-label="Open ${esc(value.title)}"><strong>${window.DeckSearchMatching.highlight(value.title,raw)}</strong>${preview?`<small>${esc(preview)}</small>`:''}<span class="deck-v247-result-badges">${labels.map(label=>`<span>${esc(label)}</span>`).join('')}</span>${window.DeckComponents.cards.chevron('deck-search-result-open')}</button>${value.type==='help-rule'?'':createFavoriteButton(value.type,value.id,value.title)}`;
        const button=row.firstElementChild;
        button.dataset.searchVersion=value.type+':'+value.id+':'+(value._matchedEdition||'');
        button.addEventListener('click',event=>openResult(value,event.currentTarget));
        bindFavoriteButtons(row);
        if(choices.length>1){
          const select=document.createElement('select');
          select.className='input deck-search-result-version';
          select.setAttribute('aria-label',value.title+' version');
          for(const choice of choices)select.add(new Option(choice.label,choice.key));
          select.value=button.dataset.searchVersion;
          select.addEventListener('change',()=>{
            const option=choices.find(choice=>choice.key===select.value);
            if(option){
              drawChoice(option.item);
              row.querySelector('select').focus({preventScroll:true});
            }
          });
          row.append(select);
        }
      }
      drawChoice(selected?.item||item);
      cards.append(row);
    }
    container.append(cards);
    if(sameQuery)container.scrollTop=priorScroll;
    if(focused)([...container.querySelectorAll('[data-v247-open]')].find(node=>node.dataset.v247Open===focused)||input)?.focus({preventScroll:true});
    if(groups.size>resultLimit){const more=document.createElement('button');more.type='button';more.className='button';more.textContent=`Show more (${resultLimit} of ${groups.size})`;more.addEventListener('click',()=>{resultLimit+=28;renderResults();});container.append(more);}
  }
  function scheduleResults(){
    clearTimeout(searchRenderTimer);
    const input=document.getElementById('spotlightSearchInput');
    const container=document.getElementById('spotlightResults'),raw=input.value.trim();
    window.DeckSearchAI?.updateQuery(raw);syncSavedButton(raw);
    if(raw&&index.length&&!recommendationRequest(raw,state.scope)&&container){
      const suggestions=window.DeckSmartSearchCore.suggestTitles(index,raw,state.scope);
      if(suggestions.length){
        container.replaceChildren(...suggestions.map(item=>{
          const button=document.createElement('button');
          button.type='button';button.className='spotlight-result deck-search-name-suggestion';
          button.textContent=item.title;button.dataset.v247Open=item.type+':'+item.id;
          button.addEventListener('click',()=>openResult(item,button));
          return button;
        }));
        container.hidden=false;
        container.scrollTop=0;
      }
    }
    searchRenderTimer=setTimeout(()=>{searchRenderTimer=0;renderResults();},100);
  }
  function flushResults(){
    if(searchRenderTimer){clearTimeout(searchRenderTimer);searchRenderTimer=0;}
    renderResults();
  }
  const catalogueTargets={
    war:['warTacticsPage','data-v307-war-toggle','.deck-v307-war-group'],
    spells:['spellsPage','data-v212-inline-item','.deck-v329-disclosure'],
    gear:['gearPage','data-v307-gear-id','.deck-v329-disclosure'],
    weapons:['weaponsPage','data-v212-inline-item','.deck-v329-disclosure'],
    conditions:['conditionsPage','data-v212-inline-item','.deck-v329-disclosure']
  };
  async function revealCard(row,control,page){
    if(!row)return false;
    // Let the open-card dimensions settle before anchoring the viewport.
    await new Promise(requestAnimationFrame);
    const animations=row.getAnimations?.({subtree:true})||[];
    await Promise.allSettled(animations.filter(animation=>
      Number.isFinite(animation.effect?.getComputedTiming?.().endTime)
    ).map(animation=>animation.finished));
    if(activePage!==page||!row.isConnected)return false;
    control?.focus({preventScroll:true});
    row.scrollIntoView({block:'start',behavior:'instant'});
    window.DeckNavigation?.markDestination(row);
    return true;
  }
  function locateCatalogueCard(item){
    const [pageId,attribute,rowSelector]=catalogueTargets[item.page];
    const page=document.getElementById(pageId);
    const selected=page?.querySelector(`[${attribute}="${CSS.escape(item.id)}"]`);
    if(selected){
      const row=selected.closest(rowSelector);
      const control=selected.matches('button')?selected:row?.querySelector('[data-v212-inline-toggle],[data-v307-gear-toggle]');
      return {row,control};
    }
    // Full card view (including DM mode) already renders the description.
    const favorite=page?.querySelector(`[data-favorite-id="${CSS.escape(item.id)}"]`);
    return favorite?{row:favorite.closest('.card,.spell-card,.condition-card,.weapon-card,.gear-card'),control:favorite}:null;
  }
  const classTypes=new Set(['class','subclass','feature']);
  function classSelection(item){
    return {className:item.classNames[0],subclass:item.subclassNames[0],edition:item.ruleset,featureId:item.featureId};
  }
  function ruleEdition(item){
    return ['2014','2024'].includes(item._matchedEdition)?item._matchedEdition:item.edition;
  }
  function previewContent(item){
    const entry=library.content.get(item.type,item.id);
    const type=item.type;
    if(type==='feature')return entry?window.DeckReferences.featureBody(entry):null;
    if(classTypes.has(type))return window.DeckReferences.catalogueBody(classSelection(item));
    if(type==='help-rule'){
      const help=library.service('help'),edition=ruleEdition(item);
      const section=help.sections().find(section=>section.id===item.sectionId);
      const card=section&&help.selectedCards(section,edition,'').find(card=>card.id===item.cardId);
      return card?`<div class="deck-help-content">${help.cardContent(card,edition)}</div>`:null;
    }
    if(!entry)return null;
    if(type==='dnd-spell'||type==='dnd-feat'){
      const service=library.service(item.page);
      const value=entry.versions[item._matchedEdition]||(type==='dnd-spell'?service.version(entry):service.shown(entry));
      return service.body(value);
    }
    if(type==='feat')return window.DeckFeats.body(entry);
    if(type==='rule')return library.service('custom-rules').body(entry);
    if(type==='tactic')return window.DeckWarDisclosuresV314.read(entry);
    if(type==='gear')return renderGearCard(entry,{embedded:true});
    return library.service('catalogue-reader').renderFull(type,entry,null,{embedded:true});
  }
  function readResult(item,opener){
    if(classTypes.has(item.type)&&!window.DeckReferences.isTextReady()){
      const start=window.DeckNavigation?.getLocation()?.page,searchWasOpen=isSearchOpen();
      window.DeckReferences.loadText().then(ready=>{
        if(ready&&window.DeckNavigation?.getLocation()?.page===start&&isSearchOpen()===searchWasOpen)
          readResult(item,opener);
        else if(!ready)window.DeckNotifications.show('Download the offline rules text to read this class reference.');
      });
      return true;
    }
    const content=previewContent(item);
    if(!content)return false;
    const mount=document.querySelector('#spotlightOverlay[data-deck-search-open="true"]')||document.body;
    const edition=['dnd-spell','dnd-feat'].includes(item.type)?item._matchedEdition:null;
    const meta=['2014','2024'].includes(edition)?`${item.meta.split(' · ')[0]} · ${edition} rules`:item.officialId?'Buffed Spell · Compendium':item.meta;
    const opened=window.DeckReferences.showReader({title:item.title,meta,content,opener,mount,readOnly:true});
    if(opened&&item.type==='rule')library.service('custom-rules').hydrateMedia(document.getElementById('deckSpellReference'));
    return opened;
  }
  async function navigateItem(item,searchOrigin){
    if(classTypes.has(item.type)&&!await window.DeckReferences.loadText())return false;
    const page=item.type==='rule'?'character':item.page;
    const catalogue=page==='dnd-spells'||page==='dnd-feats'?library.service(page):null;
    if(catalogue&&!catalogue.list().some(entry=>entry.id===item.id))return false;
    const source=activePage,returnToSource=source!==page||Boolean(searchOrigin);
    if(catalogue&&(returnToSource||searchOrigin)){
      // The closed Search overlay restores its opener on the next frame.
      await new Promise(requestAnimationFrame);
      if(activePage!==source)return false;
    }
    if(returnToSource)await window.DeckNavigation.navigate({page},{waitForFinish:true,searchOrigin});
    await new Promise(requestAnimationFrame);
    if(activePage!==page)return false;
    if(classTypes.has(item.type)){
      window.DeckCharacterWorkspaceV202.onSectionSelected('features');
      const section=window.DeckDualWorkspaceV264.showClassReference(classSelection(item));
      const row=item.featureId?section?.querySelector(`[data-v234-feature-id="${CSS.escape(item.featureId)}"]`):section;
      return revealCard(row,row?.querySelector(item.featureId?'summary':'[tabindex="-1"]'),page);
    }
    if(item.type==='rule'){
      window.DeckCharacterWorkspaceV202.onSectionSelected('rules');
      const row=document.querySelector(`#characterSheet [data-custom-rule-id="${CSS.escape(item.id)}"]`);
      if(row)row.open=true;
      return revealCard(row,row?.querySelector('summary'),page);
    }
    if(page==='feats'){
      window.DeckFeats.focus(item.id);
      const row=document.getElementById(`deck-feat-${item.id}`);
      window.DeckNavigation?.markDestination(row);
      return Boolean(row);
    }
    if(catalogue)return catalogue.focus(item.id,item._matchedEdition,{returnToSource});
    if(page==='help'){
      library.service('help').focus(item.sectionId,item.cardId,ruleEdition(item));
      const row=document.querySelector(`#dndHelpTopics [data-help-card-id="${CSS.escape(item.cardId)}"]`);
      return revealCard(row,row?.querySelector('summary'),page);
    }
    if(!catalogueTargets[page])return false;
    if(page==='spells'&&window.DeckBrowseModesV327.getSpellView()==='rules')window.DeckBrowseModesV327.setSpellView('spells');
    if(page==='gear'){
      const section=String(library.content.get(item.type,item.id)?.type).toLowerCase()==='weapon'?'weapons':'armor';
      if(window.DeckSimplificationV307.getGearSection()!==section)window.DeckSimplificationV307.setGearSection(section);
    }
    let found=locateCatalogueCard(item);
    if(!found?.row){
      if(page==='war')window.DeckBrowseModesV327.clearWarFilters();
      library.filters.apply(page,library.filters.defaults[page]);
      found=locateCatalogueCard(item);
    }
    if(found?.control?.getAttribute('aria-expanded')==='false')found.control.click();
    return revealCard(found?.row,found?.control,page);
  }
  async function openResult(item,opener){
    recordHistory(document.getElementById('spotlightSearchInput')?.value||item.title,state.scope);
    try{
      if(state.openMode==='read'){
        if(readResult(item,opener))return true;
      }else{
        const list=document.getElementById('spotlightResults'),input=document.getElementById('spotlightSearchInput');
        const searchOrigin=isSearchOpen()?{focus:focusOverride?.goal,query:input.value.slice(0,500),scope:state.scope,scroll:list.scrollTop,limit:resultLimit,key:opener?.dataset.v247Open||`${item.type}:${item.id}`,version:opener?.dataset.searchVersion,aiToken:window.DeckSearchAI?.retainForBack(input.value)}:null;
        closeSearch();
        if(await navigateItem(item,searchOrigin))return true;
        if(searchOrigin&&!isSearchOpen())restoreSearch(searchOrigin);
      }
    }catch(error){console.error('[DeckSearch] Could not open result',error);}
    window.DeckNotifications.show(`Could not open ${item.title}.`);
    return false;
  }
  function finishSearchClose(overlay){
    if(!overlay)return false;
    cancelSearchWork();
    if(typeof overlay.hidePopover==='function'&&overlay.matches?.(':popover-open'))try{overlay.hidePopover();}catch(_){}
    overlay.classList.remove('is-open');overlay.classList.add('hidden');overlay.hidden=true;document.body.classList.remove('is-spotlight-open');
    if(overlay.dataset.deckSearchOpen==='true'){overlay.dataset.deckSearchOpen='false';window.dispatchEvent(new CustomEvent('deck:search-close'));}
    return true;
  }
  function ensureSearchOverlay(){
    const overlay=document.getElementById('spotlightOverlay');if(!overlay)return null;
    overlay.dataset.deckSearchOwner='library';overlay.dataset.v314Popover='true';overlay.setAttribute('popover','auto');
    window.DeckOverlays?.register?.(overlay,{kind:'search',close:node=>finishSearchClose(node)});
    if(!searchOverlayBound){
      searchOverlayBound=true;
      overlay.addEventListener('beforetoggle',event=>{if(event.newState==='closed')cancelSearchWork();});
      overlay.addEventListener('toggle',event=>{if(event.newState==='closed'&&overlay.dataset.deckSearchOpen==='true')window.DeckOverlays?.close?.(overlay,{reason:'light-dismiss'});});
    }
    return overlay;
  }
  function closeSearch(){
    const overlay=document.getElementById('spotlightOverlay');if(!overlay)return false;
    if(window.DeckOverlays?.isOpen?.(overlay))return window.DeckOverlays.close(overlay,{reason:'search'});
    return finishSearchClose(overlay);
  }
  function restoreSearch(origin){
    openSearch({...origin,restore:true});
    const list=document.getElementById('spotlightResults');
    const target=[...list.querySelectorAll('[data-v247-open]')].find(node=>node.dataset.v247Open===origin.key);
    const select=target?.closest('article')?.querySelector('.deck-search-result-version');
    if(select&&origin.version&&[...select.options].some(option=>option.value===origin.version)){
      select.value=origin.version;
      select.dispatchEvent(new Event('change'));
    }
    const restored=[...list.querySelectorAll('[data-v247-open]')].find(node=>node.dataset.v247Open===origin.key);
    restored?.focus({preventScroll:true});
    list.scrollTop=origin.scroll;
  }
  function openSearch({query='',scope=null,restore=false,limit=28,aiToken=null,focus=null}={}){
    try{closeAllMultiPickers();}catch(_){}ensureChrome();if(scope)setScope(scope,{render:false});const overlay=ensureSearchOverlay(),input=document.getElementById('spotlightSearchInput');if(!overlay)return false;
    cancelSearchWork();
    focusOverride=restore&&focus?{query:norm(query),scope:state.scope,goal:focus}:null;
    window.DeckOverlays?.open?.(overlay,{kind:'search',opener:document.activeElement,initialFocus:restore?document.getElementById('spotlightCloseButton'):input});
    if(typeof overlay.showPopover==='function'&&!overlay.matches?.(':popover-open'))try{overlay.showPopover();}catch(_){}
    overlay.hidden=false;overlay.classList.remove('hidden');document.body.classList.add('is-spotlight-open');overlay.dataset.deckSearchOpen='true';if(input)input.value=query;if(restore){lastRenderQuery=query.trim()+'|'+state.scope;resultLimit=limit;if(aiToken)window.DeckSearchAI?.restoreForBack(aiToken,query);}renderResults();scheduleIndexBuild();window.dispatchEvent(new CustomEvent('deck:search-open'));return true;
  }
  function renderHome(){
    const container=document.getElementById('homeSearchResults'),input=document.getElementById('homeGlobalSearchInput');if(!container)return;const raw=String(input?.value||'').trim();try{renderHomeActiveFilters();}catch(_){}container.innerHTML='';
    if(!raw&&!homeFavoritesOnly){container.innerHTML='<p class="home-search-empty">Search names or mechanics across spells, conditions, weapons, gear, tactics, feats, classes, subclasses, and features.</p>';return;}
    const result=search(raw,{scope:'all',limit:36,favoritesOnly:Boolean(homeFavoritesOnly)});if(!result.items.length){container.innerHTML='<p class="home-search-empty">No matching entries found.</p>';return;}
    result.items.forEach(item=>{const card=document.createElement('article');card.className=`home-result-card home-result-card--${item.type}`;card.innerHTML=`<div><span>${esc(item.meta)}</span><strong>${esc(item.title)}</strong><p>${esc(excerpt(item))}</p></div><div class="home-result-actions">${createFavoriteButton(item.type,item.id,item.title)}<button class="button button--ghost home-result-open" type="button">Open</button></div>`;card.querySelector('.home-result-open')?.addEventListener('click',()=>{openResult(item,card.querySelector('.home-result-open'));});bindFavoriteButtons(card);container.append(card);});
  }
  function keyboard(event){
    const target=event.target,isTyping=target&&(['INPUT','TEXTAREA','SELECT'].includes(target.tagName)||target.isContentEditable);const open=document.body.classList.contains('is-spotlight-open');
    if(target?.closest?.('#deckSpellReference[open]'))return;
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();event.stopImmediatePropagation();openSearch();return;}
    if(event.key==='/'&&!isTyping&&!open){event.preventDefault();event.stopImmediatePropagation();openSearch();return;}
    if(open&&event.altKey&&/^[1-9]$/.test(event.key)){const entry=SCOPES[Number(event.key)-1];if(entry){event.preventDefault();event.stopImmediatePropagation();setScope(entry[0]);}return;}
    if(!open||target?.closest?.('.deck-search-open-mode, .deck-search-ai, .deck-recommend-focus, .deck-search-result-version'))return;const buttons=[...document.querySelectorAll('#spotlightResults .spotlight-result')];if(!buttons.length)return;const current=buttons.indexOf(document.activeElement);
    if(event.key==='ArrowDown'){event.preventDefault();event.stopImmediatePropagation();buttons[Math.min(buttons.length-1,current+1<0?0:current+1)].focus();}
    if(event.key==='ArrowUp'){event.preventDefault();event.stopImmediatePropagation();if(current<=0)document.getElementById('spotlightSearchInput')?.focus();else buttons[current-1].focus();}
  }
  function bind(){
    window.DeckApp.events.subscribe('library:reference-loaded',()=>{
      invalidateIndex();
      if(isSearchOpen())renderResults();
    });
    ensureChrome();
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){cancelSearchWork();cancelIndexSlice();}
      else if(isSearchOpen())renderResults();
      else scheduleIndexBuild();
    });
    document.getElementById('globalSearchButton')?.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();openSearch();},true);
    const input=document.getElementById('spotlightSearchInput');input?.addEventListener('input',event=>{event.stopImmediatePropagation();focusOverride=null;window.DeckSearchAI?.invalidate?.();scheduleResults();},true);input?.addEventListener('keydown',event=>{if(event.key==='Enter'){flushResults();const first=document.querySelector('#spotlightResults .spotlight-result');if(first){event.preventDefault();event.stopImmediatePropagation();first.click();}}else if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();closeSpotlightSearch();}},true);
    document.getElementById('homeGlobalSearchInput')?.addEventListener('input',event=>{event.stopImmediatePropagation();window.DeckCoreV199?.debounce?.('v247-home-smart-search',renderHome,45);},true);
    document.addEventListener('click',event=>{
      const focusChoice=event.target.closest?.('#spotlightResults [data-deck-recommend-focus]');
      if(focusChoice){
        event.preventDefault();event.stopImmediatePropagation();
        focusOverride={query:norm(input.value),scope:state.scope,goal:focusChoice.dataset.deckRecommendFocus};
        renderResults();return;
      }
      if(event.target.closest?.('[data-deck-save-search]')){
        const query=input.value.trim().slice(0,500),key=savedKey(query,state.scope);
        if(!query)return;
        const before=state.saved;
        const saved=before.filter(row=>savedKey(row.query,row.scope)!==key);
        if(saved.length===before.length){
          if(saved.length>=12){window.DeckNotifications.show('Remove a saved search before adding another.');return;}
          saved.unshift({query,scope:state.scope});
        }
        state.saved=saved;
        if(!saveState()){state.saved=before;window.DeckNotifications.show('Could not save the search.');}
        syncSavedButton(query);
        return;
      }
      if(event.target.closest?.('[data-v247-search-close]')){event.preventDefault();closeSearch();return;}const scope=event.target.closest?.('[data-v247-scope]');if(scope){event.preventDefault();setScope(scope.dataset.v247Scope);return;}const suggestion=event.target.closest?.('[data-v247-query]');if(suggestion){event.preventDefault();if(suggestion.dataset.v247QueryScope)setScope(suggestion.dataset.v247QueryScope,{render:false});const field=document.getElementById('spotlightSearchInput');if(field)field.value=suggestion.dataset.v247Query;renderResults();return;}if(event.target.closest?.('[data-v247-clear-history]')){event.preventDefault();state.history=[];saveState();renderResults();}},true);
    document.addEventListener('change',event=>{
      const toggle=event.target;
      if(!toggle.matches?.('#spotlightOverlay [name="deck-search-open-mode"]'))return;
      state.openMode=toggle.value==='read'?'read':'page';
      saveState();
    });
    document.addEventListener('keydown',keyboard,true);
  }

  function expose(){
    const api=Object.freeze({rebuildIndex,getIndex,matchesEntry,isIndexReady:()=>Boolean(index.length),getIndexSize:()=>index.length,parse,search,open:openSearch,close:closeSearch,isOpen:isSearchOpen,openResult,read:readResult,restore:restoreSearch,semanticPlan,aiContext,render:renderResults,setScope,getState:()=>JSON.parse(JSON.stringify(state)),clearHistory:()=>{state.history=[];saveState();},getVersion:()=>VERSION});
    library.publish('search',api);window.DeckSearch=api;window.DeckSmartSearchV247=api;window.DeckSearchPopoverV314=api;
    window.openSpotlightSearch=openSearch;window.closeSpotlightSearch=closeSearch;
    try{openSpotlightSearch=openSearch;closeSpotlightSearch=closeSearch;renderSpotlightResults=renderResults;openSpotlightResult=openResult;renderHomeSearch=renderHome;getGlobalSearchItems=getIndex;}catch(_){}
  }
  function boot(){
    expose();bind();scheduleIndexBuild();
    for(const event of ['selected','created','changed','archived','deleted']){
      window.DeckApp.events.subscribe('character:'+event,()=>{
        characterContextRevision++;
        if(isSearchOpen())renderResults();
        for(const page of ['dnd-spells','dnd-feats'])
          if(document.getElementById(page==='dnd-spells'?'dndSpellsPage':'dndFeatsPage')?.classList.contains('is-active'))
            library.service(page).refreshCharacter();
        if(document.getElementById('spellsPage')?.classList.contains('is-active'))refreshCompendiumSpellCharacter();
      });
    }
    // Homebrew publishes only after both legacy records have been durably
    // committed. Rebuild once per commit, never while the editor is typing.
    window.DeckApp?.events?.subscribe?.('library:homebrew-committed',()=>{
      invalidateIndex();
      if(document.body.classList.contains('is-spotlight-open'))renderResults();
      if(typeof activePage!=='undefined'&&activePage==='home')renderHome();
    });
    window.DeckApp?.events?.subscribe?.('library:authoring-committed',()=>{
      invalidateIndex();
      if(document.body.classList.contains('is-spotlight-open'))renderResults();
      if(typeof activePage!=='undefined'&&activePage==='home')renderHome();
    });
    if(typeof activePage!=='undefined'&&activePage==='home')renderHome();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
