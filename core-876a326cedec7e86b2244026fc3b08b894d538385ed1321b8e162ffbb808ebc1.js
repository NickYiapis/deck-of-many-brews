
(()=>{
  'use strict';
  const VERSION=window.DeckRelease.version;
  
  const library=window.DeckLibrary;
  const authoring=library?.service?.('authoring')||window.DeckAuthoring;
  const documents=window.DeckRichDocuments;
  const STORE_KEY='homebrewCompendiumDmRichEdits.v1';
  const SUPPORTED_KINDS=new Set(['tactic','spell','gear','weapon','condition','feat','rule']);
  const FORMAT_SELECTOR=[
    '.deck-v307-mark',
    '.deck-v307-tone--red',
    '.deck-v307-tone--blue',
    '.deck-v307-tone--green',
    '.deck-v307-tone--purple',
    '.deck-v307-tone--gold',
    '.deck-v314-tone',
    '.deck-v307-glow',
    '.spell-damage',
    '.spell-condition',
    '.spell-range-highlight',
    '.spell-duration-highlight',
    '.spell-save-highlight',
    'strong',
    'b',
    'em',
    'i'
  ].join(',');
  const TONE_SELECTOR=[
    '.deck-v307-mark',
    '.deck-v307-tone--red',
    '.deck-v307-tone--blue',
    '.deck-v307-tone--green',
    '.deck-v307-tone--purple',
    '.deck-v307-tone--gold',
    '.deck-v314-tone',
    '.spell-damage',
    '.spell-condition',
    '.spell-range-highlight',
    '.spell-duration-highlight',
    '.spell-save-highlight'
  ].join(',');
  const state={active:null,dirty:false,activeEditor:null,recoveryRequired:false,recoveryPayload:null,autosaveTimer:0,returnFocus:null,undo:[],redo:[],historyTimer:0,richCache:{}};
  let richEdits=loadRichEdits();
  let panel=null;
  const mediaURLs=new Map();
  async function mediaURL(id){if(mediaURLs.has(id))return mediaURLs.get(id);try{const blob=await authoring?.getMediaBlob?.(id);if(!blob||!authoring.mediaList().some(row=>row.id===id))return null;if(mediaURLs.has(id))return mediaURLs.get(id);const url=URL.createObjectURL(blob);mediaURLs.set(id,url);return url;}catch(_){return null;}}
  function forgetMediaURL(id){const url=mediaURLs.get(id);if(url)URL.revokeObjectURL(url);mediaURLs.delete(id);}
  const mediaOptions=()=>`<option value="">No local image</option>${(authoring?.mediaList?.()||[]).map(row=>`<option value="${escapeHTML(row.id)}">${escapeHTML(row.name)} · ${escapeHTML(row.alt)}</option>`).join('')}`;
  function mediaMarkup(){const slots=Object.entries(authoring?.presentationSlots||{}).map(([slot,type])=>`<option value="${escapeHTML(slot)}">${escapeHTML(slot.replaceAll('.',' · '))} (${type})</option>`).join('');return `<div class="deck-v397-media-tools" aria-label="Local media library"><p>Images stay on this device and are included in downloaded app backups.</p><label>Import image (PNG, JPEG, WebP or GIF; 2 MB max)<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-v397-media-file></label><label>Alt text<input type="text" maxlength="300" data-v397-media-alt placeholder="Describe the image"></label><label>Caption<input type="text" maxlength="1000" data-v397-media-caption placeholder="Optional caption"></label><button type="button" data-v397-media-action="add">Add to library</button><label>Selected image<select data-v397-media-select>${mediaOptions()}</select></label><div data-v397-media-preview></div><small data-v397-media-usage aria-live="polite"></small><div class="deck-v397-media-actions"><button type="button" data-v397-media-action="here">Use selected image on this entry only</button><button type="button" data-v397-media-action="everywhere">Replace this entry's current image everywhere</button><button type="button" data-v397-media-action="delete">Delete unused selected image</button></div><details class="deck-v406-placement-tools"><summary>Page and Home artwork</summary><label>Page or content placement<select data-v397-presentation-slot>${slots}</select></label><small data-v399-presentation-current></small><label>Replacement text<input type="text" maxlength="160" data-v397-presentation-text placeholder="Enter replacement text"></label><button type="button" data-v397-media-action="presentation">Save placement</button><button type="button" data-v397-media-action="presentation-reset">Remove replacement (restore default)</button></details><small data-v397-media-status role="status" aria-live="polite"></small></div>`;}

  const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,char=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[char]));
  const csv=value=>String(value||'').split(',').map(item=>item.trim()).filter(Boolean);
  const lines=value=>String(value||'').split(/\n+/).map(item=>item.trim()).filter(Boolean);
  const entryKey=(kind,id)=>`${kind}:${id}`;
  const own=(object,key)=>Object.prototype.hasOwnProperty.call(object||{},key);

  

  function allowedClass(name){
    return /^deck-v307-(?:mark|tone--(?:red|blue|green|purple|gold)|glow)$/.test(name)
      || /^deck-v314-tone(?:--(?:white|ivory|gray|red|coral|orange|gold|yellow|lime|green|teal|cyan|ice|blue|violet|purple|magenta|pink))?$/.test(name)
      || /^spell-damage(?:--[a-z0-9-]+|__(?:dice|type))?$/.test(name)
      || /^spell-condition(?:--[a-z0-9-]+)?$/.test(name)
      || /^spell-(?:range|duration|save)-highlight$/.test(name);
  }
  function sanitizeHTML(input){
    if(documents?.sanitize)return documents.sanitize(input);
    const template=document.createElement('template');
    template.innerHTML=String(input||'');
    const blocked=new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','IMG','VIDEO','AUDIO','FORM','INPUT','BUTTON','TEXTAREA','SELECT','OPTION','LINK','META']);
    const allowed=new Set(['P','BR','UL','OL','LI','STRONG','EM','SPAN']);
    const mapped={DIV:'P',B:'STRONG',I:'EM'};
    const cleanNode=node=>{
      if(node.nodeType===Node.TEXT_NODE)return document.createTextNode(node.nodeValue||'');
      if(node.nodeType!==Node.ELEMENT_NODE)return document.createDocumentFragment();
      if(blocked.has(node.tagName))return document.createDocumentFragment();
      const tag=mapped[node.tagName]||node.tagName;
      if(!allowed.has(tag)){
        const fragment=document.createDocumentFragment();
        [...node.childNodes].forEach(child=>fragment.append(cleanNode(child)));
        return fragment;
      }
      const output=document.createElement(tag.toLowerCase());
      if(tag==='SPAN'){
        const classes=[...node.classList].filter(allowedClass);
        if(!classes.length){
          const fragment=document.createDocumentFragment();
          [...node.childNodes].forEach(child=>fragment.append(cleanNode(child)));
          return fragment;
        }
        output.className=classes.join(' ');
      }
      [...node.childNodes].forEach(child=>output.append(cleanNode(child)));
      return output;
    };
    const clean=document.createElement('div');
    [...template.content.childNodes].forEach(node=>clean.append(cleanNode(node)));
    const html=clean.innerHTML.trim();
    return html||'<p><br></p>';
  }
  function loadRichEdits(){
    const raw=library.storage.readJson(STORE_KEY,{});
    const clean={};
    Object.entries(raw).slice(0,3000).forEach(([key,fields])=>{
      if(!/^(?:tactic|spell|gear|weapon|condition):[a-z0-9][a-z0-9-]*$/i.test(key)||!fields||typeof fields!=='object'||Array.isArray(fields))return;
      const next={};
      Object.entries(fields).slice(0,12).forEach(([field,html])=>{
        if(typeof html==='string'&&html.length<=250000)next[field]=sanitizeHTML(html);
      });
      if(Object.keys(next).length)clean[key]=next;
    });
    return clean;
  }
  function getHTML(kind,id,field){
    const canonical=authoring?.get?.(kind,id);
    if(canonical)return own(canonical.richFields,field)?canonical.richFields[field]:null;
    const record=richEdits[entryKey(kind,id)];
    return record&&own(record,field)?record[field]:null;
  }
  function renderHTML(kind,id,field,fallback=''){
    const saved=getHTML(kind,id,field);
    return saved===null?String(fallback||''):saved;
  }
  function rulesHTML(kind,id,field,fallback=''){
    const saved=getHTML(kind,id,field);
    if(saved===null)return String(fallback||'');
    const root=document.createElement('div');
    root.innerHTML=sanitizeHTML(saved);
    let blocks=[...root.querySelectorAll(':scope>ul>li,:scope>ol>li,:scope>li,:scope>p')];
    if(!blocks.length)blocks=[...root.children];
    if(!blocks.length)return `<li>${escapeHTML(root.textContent||'')}</li>`;
    return blocks.map(block=>`<li>${block.innerHTML}</li>`).join('');
  }

  const CONFIG={
    tactic:{
      label:'War Tactic',
      list:()=>typeof tactics!=='undefined'?tactics:[],
      find:id=>typeof tacticById!=='undefined'?tacticById[id]:null,
      plain:[
        {key:'name',label:'Name',wide:true},
        {key:'tags',label:'Action Tags',wide:true,value:(item,id)=>typeof tacticActionTags!=='undefined'?(tacticActionTags[id]||[]).join(', '):''}
      ],
      rich:[{key:'summary',label:'One-line Summary'},{key:'text',label:'Full Description'}]
    },
    spell:{
      label:'Spell',
      list:()=>typeof spellsRebalanced!=='undefined'?spellsRebalanced:[],
      find:id=>typeof spellsRebalanced!=='undefined'?spellsRebalanced.find(item=>item.id===id):null,
      plain:[
        {key:'name',label:'Name',wide:true},{key:'school',label:'School'},{key:'casting',label:'Casting'},
        {key:'range',label:'Range'},{key:'components',label:'Components'},{key:'duration',label:'Duration'},
        {key:'addedTo',label:'Added To Lists',value:item=>(item.addedTo||[]).join(', ')},
        {key:'classLists',label:'Class Lists',value:item=>(item.classLists||[]).join(', ')}
      ],
      rich:[{key:'description',label:'Full Rebalance Text'}]
    },
    gear:{
      label:'Gear Upgrade',
      list:()=>typeof gearUpgrades!=='undefined'?gearUpgrades:[],
      find:id=>typeof gearUpgrades!=='undefined'?gearUpgrades.find(item=>item.id===id):null,
      plain:[
        {key:'name',label:'Name',wide:true},{key:'type',label:'Type'},
        {key:'tier',label:'Tier',type:'number',min:1,max:3},
        {key:'tags',label:'Tags',wide:true,value:item=>(item.tags||[]).join(', ')}
      ],
      rich:[{key:'summary',label:'Summary'},{key:'text',label:'Rules Text'}]
    },
    weapon:{
      label:'Weapon',
      list:()=>typeof weaponsExpanded!=='undefined'?weaponsExpanded:[],
      find:id=>typeof weaponsExpanded!=='undefined'?weaponsExpanded.find(item=>item.id===id):null,
      plain:[
        {key:'name',label:'Name',wide:true},{key:'collection',label:'Collection'},{key:'category',label:'Category'},
        {key:'mode',label:'Mode'},{key:'weaponType',label:'Type'},{key:'cost',label:'Cost'},
        {key:'damage',label:'Damage'},{key:'damageType',label:'Damage Type'},{key:'range',label:'Range'},
        {key:'weight',label:'Weight'},{key:'properties',label:'Properties',wide:true,value:item=>(item.properties||[]).join(', ')},
        {key:'abilityName',label:'Ability Name',wide:true}
      ],
      rich:[{key:'abilityText',label:'Ability Text'}]
    },
    condition:{
      label:'Condition',
      list:()=>typeof conditionsExpanded!=='undefined'?conditionsExpanded:[],
      find:id=>typeof conditionsExpanded!=='undefined'?conditionsExpanded.find(item=>item.id===id):null,
      plain:[
        {key:'name',label:'Name',wide:true},{key:'category',label:'Category'},{key:'duration',label:'Duration'},
        {key:'elements',label:'Elements',value:item=>(item.elements||[]).join(', ')},
        {key:'roles',label:'Roles',value:item=>(item.roles||[]).join(', ')},
        {key:'mechanics',label:'Rule Hooks',value:item=>(item.mechanics||[]).join(', ')},
        {key:'tableHeaders',label:'Table Headers',wide:true,value:item=>(item.tableHeaders||[]).join(', ')},
        {key:'tableRows',label:'Table Rows',wide:true,value:item=>(item.table||[]).map(row=>row.join(' | ')).join('\n')}
      ],
      rich:[{key:'intro',label:'Intro'},{key:'summary',label:'Summary'},{key:'rules',label:'Rules'}]
    },
    feat:{
      label:'Feat',
      list:()=>window.deckFeats||[],
      find:id=>(window.deckFeats||[]).find(item=>item.id===id)||null,
      plain:[{key:'name',label:'Name',wide:true},{key:'category',label:'Section',wide:true},{key:'ancestry',label:'Ancestry',wide:true},{key:'prerequisite',label:'Prerequisite',wide:true}],
      rich:[{key:'intro',label:'Introductory Text'},{key:'description',label:'Benefits / Rules Text'}]
    },
    rule:{
      label:'Rule',
      list:()=>authoring?.list?.('rule')?.filter(entry=>!entry.hidden&&!entry.deletedAt).map(entry=>authoring.resolve('rule',entry.id)).filter(Boolean)||[],
      find:id=>authoring?.resolve?.('rule',String(id))||null,
      plain:[{key:'name',label:'Name',wide:true},{key:'category',label:'Category'},{key:'tags',label:'Tags',wide:true,value:item=>(item.tags||[]).join(', ')}],
      rich:[{key:'summary',label:'Summary'},{key:'text',label:'Rules Text'}]
    }
  };

  function itemFor(kind,id){return CONFIG[kind]?.find(String(id))||null;}
  function cardFor(kind,id){
    return document.querySelector(`[data-v307-dm-kind="${kind}"][data-v307-dm-id="${CSS.escape(String(id))}"]`);
  }
  function genericHighlighted(text){
    const source=String(text||'');
    const escaped=escapeHTML(source).replace(/\n/g,'<br>');
    try{return `<p>${typeof highlightGameTermsHTML==='function'?highlightGameTermsHTML(escaped):escaped}</p>`;}catch(_){return `<p>${escaped}</p>`;}
  }
  function defaultRichHTML(kind,id,field,item){
    const saved=getHTML(kind,id,field);
    if(saved!==null)return saved;
    const card=cardFor(kind,id);
    let target=null;
    if(kind==='tactic')target=field==='text'?card?.querySelector('.card__description'):card?.querySelector('.card__summary');
    if(kind==='spell'&&field==='description')target=card?.querySelector('.spell-full-text');
    if(kind==='gear'&&field==='text')target=card?.querySelector('.gear-text');
    if(kind==='weapon'&&field==='abilityText')target=card?.querySelector('.weapon-summary');
    if(kind==='condition'&&field==='intro')target=card?.querySelector('.condition-card__header p');
    if(kind==='condition'&&field==='summary')target=card?.querySelector('.condition-summary');
    if(kind==='condition'&&field==='rules')target=card?.querySelector('.condition-rule-list');
    if(target){
      if(kind==='weapon'){
        const clone=target.cloneNode(true);
        clone.querySelector(':scope>strong')?.remove();
        return sanitizeHTML(`<p>${clone.innerHTML.replace(/^\s*:\s*/,'')}</p>`);
      }
      if(kind==='condition'&&field==='rules'){
        return sanitizeHTML([...target.querySelectorAll(':scope>li')].map(node=>`<p>${node.innerHTML}</p>`).join(''));
      }
      return sanitizeHTML(target.innerHTML);
    }
    if(kind==='tactic'&&field==='text'){
      try{return sanitizeHTML(typeof highlightGameTermsHTML==='function'?highlightGameTermsHTML(item.text||''):item.text||'');}catch(_){return sanitizeHTML(item.text||'');}
    }
    if(kind==='spell'&&field==='description'){
      try{return sanitizeHTML(typeof spellDescriptionToHTML==='function'?spellDescriptionToHTML(item.description||''):genericHighlighted(item.description));}catch(_){return sanitizeHTML(genericHighlighted(item.description));}
    }
    if(kind==='condition'&&field==='rules')return sanitizeHTML((item.rules||[]).map(rule=>genericHighlighted(rule)).join(''));
    if(kind==='feat'&&field==='description')return sanitizeHTML(item.description?`<p>${escapeHTML(item.description)}</p>`:(item.benefits||[]).map(part=>`<h3>${escapeHTML(part.name)}.</h3><p>${escapeHTML(part.text)}</p>`).join(''));
    if(kind==='feat'&&field==='intro')return sanitizeHTML(item.intro?(item.introParagraphs||String(item.intro).split(/\n\n+/)).map(paragraph=>`<p>${escapeHTML(paragraph)}</p>`).join(''):'');
    return sanitizeHTML(genericHighlighted(item[field]||''));
  }

  function toolbarMarkup(field){
    const colors=[
      ['white','#ffffff','White'],['ivory','#fff0c9','Ivory'],['gray','#b9b5c2','Silver Gray'],
      ['red','#ff536b','Red'],['coral','#ff7858','Coral'],['orange','#ff9b58','Orange'],
      ['gold','#ffcc5b','Gold'],['yellow','#ffe58a','Yellow'],['lime','#a3e635','Lime'],
      ['green','#86df68','Green'],['teal','#37e2ce','Teal'],['cyan','#43ddff','Cyan'],
      ['ice','#9ee8ff','Ice Blue'],['blue','#63c8ff','Blue'],['violet','#a66cff','Violet'],
      ['purple','#b187ff','Purple'],['magenta','#dd9cff','Magenta'],['pink','#ff7b91','Pink']
    ];
    const palette=colors.map(([style,color,label])=>`<button type="button" class="deck-v314-color-choice" style="--deck-v307-toolbar-tone:${color}" data-v307-style="${style}" aria-label="${label}" title="${label}"><span class="deck-v307-swatch"></span><span>${label}</span></button>`).join('');
    return `<div class="deck-v307-format-toolbar" role="toolbar" aria-label="Formatting for ${escapeHTML(field)}" data-v307-toolbar="${escapeHTML(field)}">
      <div class="deck-v314-format-main">
      <button type="button" data-v307-command="undo" aria-label="Undo" title="Undo">↶</button>
      <button type="button" data-v307-command="redo" aria-label="Redo" title="Redo">↷</button>
      <span class="deck-v307-toolbar-separator" aria-hidden="true"></span>
      <button type="button" data-v307-command="bold" aria-label="Bold" title="Bold"><strong>B</strong></button>
      <button type="button" data-v307-command="italic" aria-label="Italic" title="Italic"><em>I</em></button>
      <button type="button" data-v396-command="underline" aria-label="Underline" title="Underline"><u>U</u></button>
      <button type="button" data-v396-command="strikeThrough" aria-label="Strikethrough" title="Strikethrough"><s>S</s></button>
      <button type="button" data-v396-action="heading" data-v396-value="h2" aria-label="Heading" title="Heading">H</button>
      <button type="button" data-v396-action="size" data-v396-value="lg" aria-label="Large text" title="Large text">A+</button>
      <button type="button" data-v307-command="insertUnorderedList" aria-label="Bulleted list" title="Bulleted list">• List</button>
      <button type="button" data-v307-command="insertOrderedList" aria-label="Numbered list" title="Numbered list">1. List</button>
      <button type="button" data-v396-action="checklist" aria-label="Checklist" title="Checklist">☑ List</button>
      <button type="button" data-v396-action="quote" aria-label="Quote" title="Quote">❝</button>
      <button type="button" data-v396-action="divider" aria-label="Divider" title="Divider">—</button>
      <button type="button" data-v396-action="table" aria-label="Insert table" title="Insert 2 by 2 table">▦</button>
      <span class="deck-v307-toolbar-separator" aria-hidden="true"></span>
      <button type="button" data-v307-style="auto" aria-label="Apply native automatic term styling" title="Style recognized damage, condition, and rules terms">Auto terms</button>
      <button type="button" data-v307-style="mark" aria-label="Toggle highlight" title="Toggle highlight">Highlight</button>
      <button type="button" class="deck-v314-color-toggle" data-v314-color-toggle aria-expanded="false">Color <span aria-hidden="true">▾</span></button>
      <button type="button" data-v307-style="glow" aria-label="Toggle glow" title="Toggle glow">Glow</button>
      <span class="deck-v307-toolbar-separator" aria-hidden="true"></span>
      <button type="button" data-v307-style="clear" aria-label="Remove formatting from selection" title="Remove formatting from selection">Clear style</button>
      <button type="button" data-v307-style="clear-field" aria-label="Remove all formatting from this field" title="Remove all formatting from this field">Plain field</button>
      <button type="button" data-v396-action="link" aria-label="Insert internal link" title="Link to a Deck entry">Link</button>
      <button type="button" data-v396-action="dice" aria-label="Insert dice expression" title="Insert dice expression">d20</button>
      <button type="button" data-v396-action="statblock" aria-label="Insert stat block" title="Insert stat block">Stat</button>
      </div>
      <div class="deck-v314-color-menu" data-v314-color-menu hidden>${palette}</div>
    </div>`;
  }
  function ensurePanel(){
    if(panel?.isConnected)return panel;
    panel=document.createElement('aside');
    panel.id='deckV307DmEditor';
    panel.hidden=true;
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-modal','true');
    panel.tabIndex=-1;
    panel.setAttribute('aria-labelledby','deckV307DmEditorTitle');
    panel.innerHTML=`<header class="deck-v307-editor-head">
      <div class="deck-v307-editor-title"><strong id="deckV307DmEditorTitle">Entry</strong></div>
      <button type="button" class="deck-v307-icon-button" data-v307-action="close" aria-label="Close editor" title="Close">×</button>
    </header><div class="deck-v307-editor-body"></div>`;
    document.body.append(panel);
    bindPanel();
    return panel;
  }
  function buildPanel(){
    const root=ensurePanel();
    const active=state.active;
    const config=active?CONFIG[active.kind]:null;
    const item=active?itemFor(active.kind,active.id):null;
    if(!config||!item){root.hidden=true;return;}
    root.style.setProperty('--deck-v307-editor-accent',{
      tactic:'#ff6c74',spell:'#ff7a50',gear:'#63c8ff',weapon:'#b78cff',condition:'#ff6b9f'
    }[active.kind]||'#9f8cff');
    root.querySelector('#deckV307DmEditorTitle').textContent=item.name||active.id;
    const draft=authoring?.getDraft?.(active.kind,active.id);
    const plainField=field=>{
      const value=draft?.fields&&own(draft.fields,field.key)?draft.fields[field.key]:(field.value?field.value(item,active.id):item[field.key]??'');
      const attributes=field.type==='number'?` type="number" min="${field.min}" max="${field.max}"`:' type="text"';
      return `<label class="deck-v307-field ${field.wide?'deck-v307-field--wide':''}"><span>${escapeHTML(field.label)}</span><input${attributes} value="${escapeHTML(value)}" data-v307-field="${escapeHTML(field.key)}" autocomplete="off"></label>`;
    };
    const richField=field=>{
      const html=draft?.richFields&&own(draft.richFields,field.key)?draft.richFields[field.key]:defaultRichHTML(active.kind,active.id,field.key,item);
      return `<section class="deck-v307-rich-field" data-v307-rich-field="${escapeHTML(field.key)}">
        <div class="deck-v307-rich-label-row"><span>${escapeHTML(field.label)}</span></div>
        ${toolbarMarkup(field.key)}
        <div class="deck-v307-editable" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${escapeHTML(field.label)}" spellcheck="true" data-v307-rich="${escapeHTML(field.key)}" data-placeholder="Write ${escapeHTML(field.label.toLowerCase())}…">${html}</div>
      </section>`;
    };
    const contentRich=new Set(['summary','intro','description','text']);
    const contentFields=config.plain.filter(field=>field.key==='name').map(plainField).join('')+
      config.rich.filter(field=>contentRich.has(field.key)).map(richField).join('');
    const mechanicsFields=config.plain.filter(field=>field.key!=='name').map(plainField).join('')+
      config.rich.filter(field=>!contentRich.has(field.key)).map(richField).join('');
    root.querySelector('.deck-v307-editor-body').innerHTML=`
    <details class="deck-v406-editor-section" data-v406-section="content" open><summary>Content</summary><div class="deck-v406-editor-section-body"><div class="deck-v307-fields">${contentFields}</div></div></details>
    <details class="deck-v406-editor-section" data-v406-section="mechanics"><summary>Mechanics</summary><div class="deck-v406-editor-section-body"><div class="deck-v307-fields">${mechanicsFields}</div></div></details>
    <details class="deck-v406-editor-section" data-v406-section="artwork"><summary>Artwork</summary><div class="deck-v406-editor-section-body">${mediaMarkup()}</div></details>`;
    syncPresentationEditor();
    root.querySelector('.deck-v307-editor-footer')?.remove();
    root.insertAdjacentHTML('beforeend',`<footer class="deck-v307-editor-footer">
      <span class="deck-v307-editor-status" id="deckV307DmEditorStatus" role="status" aria-live="polite" data-state="ready">Ready to edit</span>
      <button type="button" data-v307-action="retry-draft" hidden>Retry draft</button>
      <details class="deck-v398-editor-more"><summary aria-label="More editor actions">More</summary>
        <div class="deck-v398-editor-menu" role="group" aria-label="More editor actions">
          <button type="button" data-v307-action="new">New entry</button>
          <button type="button" data-v307-action="duplicate">Duplicate</button>
          <button type="button" data-v307-action="hide">Hide entry</button>
          <button type="button" data-v307-action="trash">Trash entry</button>
          <button type="button" data-v307-action="reset">Reset entry</button>
          <button type="button" data-v307-action="find">Find / Replace</button>
          <button type="button" data-v307-action="revisions">Revisions</button>
          <button type="button" data-v307-action="discard-draft">Discard draft</button>
          <button type="button" data-v307-action="download-recovery" hidden>Download recovery</button>
        </div>
      </details>
      <button type="button" data-v307-action="save">Apply</button>
    </footer>`);
    root.querySelector('.deck-v307-editor-body').insertAdjacentHTML('beforeend',`<section class="deck-v396-editor-tools" aria-label="Editing tools" hidden><div data-v396-find hidden><label>Find <input type="search" data-v396-find-text></label><label>Replace <input type="text" data-v396-replace-text></label><button type="button" data-v307-action="replace">Replace all</button><span data-v396-find-status aria-live="polite"></span></div><div data-v396-revisions hidden aria-live="polite"></div></section>`);
    root.hidden=false;
    state.dirty=Boolean(draft);
    state.undo=[];state.redo=[];state.richCache={};
    state.activeEditor=root.querySelector('[data-v307-rich]');
    root.querySelector('[data-v397-media-select]').value=currentMediaId(active.kind,active.id);
    renderMediaPreview();
    if(draft)setStatus(`Draft recovered · ${new Date(draft.savedAt).toLocaleString()}`,false,'draft');
    document.body.classList.add('deck-v307-dm-editor-open');
  }
  function setStatus(message,error=false,phase='ready'){
    const status=panel?.querySelector('#deckV307DmEditorStatus');
    if(!status)return;
    status.textContent=message;
    status.dataset.error=String(Boolean(error));
    status.dataset.state=error?'error':phase;
    const retry=panel.querySelector('[data-v307-action="retry-draft"]');
    if(retry&&phase!=='saving'){const focused=document.activeElement===retry;retry.hidden=phase!=='draft-failed';if(focused&&retry.hidden)panel.querySelector('[data-v307-action="save"]')?.focus({preventScroll:true});}
  }
  function currentMediaId(kind,id){return authoring?.get?.(kind,id)?.mediaId||'';}
  function mediaStatus(message){const target=panel?.querySelector('[data-v397-media-status]');if(target)target.textContent=message;}
  async function renderMediaPreview(){const choice=panel?.querySelector('[data-v397-media-select]')?.value,target=panel?.querySelector('[data-v397-media-preview]'),usage=panel?.querySelector('[data-v397-media-usage]');if(!target)return;target.replaceChildren();const media=authoring?.mediaList?.()||[],meta=media.find(row=>row.id===choice);if(usage){const uses=choice?authoring?.mediaUsage?.(choice)||[]:[];const placements=uses.filter(row=>row.type!=='revision');const bytes=media.reduce((sum,row)=>sum+(Number(row.size)||0),0);usage.textContent=(choice?`Used in ${placements.length} current placement(s) and ${uses.length-placements.length} saved revision(s). `:'Select an image to preview its placements. ')+`${(bytes/1048576).toFixed(1)} MB stored locally.`;}if(!meta)return;const url=await mediaURL(choice);if(!url||panel?.querySelector('[data-v397-media-select]')?.value!==choice)return;const img=document.createElement('img');img.src=url;img.alt=meta.alt;target.append(img);const caption=document.createElement('small');caption.textContent=meta.caption||meta.alt;target.append(caption);const detail=document.createElement('small');detail.textContent=`${(meta.size/1024).toFixed(0)} KB · ${meta.mime.replace('image/','').toUpperCase()}`;img.onload=()=>{detail.textContent+=` · ${img.naturalWidth} × ${img.naturalHeight}px`;};target.append(detail);}
  function refreshMediaSelect(selected){const select=panel?.querySelector('[data-v397-media-select]');if(!select)return;select.innerHTML=mediaOptions();select.value=selected||'';renderMediaPreview();}
  function syncPresentationEditor(){const slot=panel?.querySelector('[data-v397-presentation-slot]')?.value,type=authoring?.presentationSlots?.[slot],value=authoring?.presentation?.()?.[slot],input=panel?.querySelector('[data-v397-presentation-text]'),current=panel?.querySelector('[data-v399-presentation-current]');if(!slot||!input||!current)return;input.parentElement.hidden=type!=='text';input.value=type==='text'?value||'':'';current.textContent=value?`Current replacement: ${type==='image'?(authoring.mediaList().find(row=>row.id===value)?.name||'Missing image'):value}`:`Using built-in default. ${type==='image'?'Choose an image from the library.':'Enter replacement text.'}`;}
  async function handleMediaAction(action){
    const selected=panel?.querySelector('[data-v397-media-select]')?.value||'',active=state.active;
    if(!active)return;
    if((action==='here'||action==='everywhere')&&!preserveActiveDraft())return;
    try{
      let result;
      if(action==='add'){
        const file=panel.querySelector('[data-v397-media-file]')?.files?.[0];
        result=await authoring.addMedia(file,{alt:panel.querySelector('[data-v397-media-alt]')?.value,caption:panel.querySelector('[data-v397-media-caption]')?.value});
        if(result.ok)refreshMediaSelect(result.media.id);
      }else if(action==='here'){
        result=authoring.replaceMediaHere(active.kind,active.id,selected||null);
        if(result.ok)rerender(active.kind);
      }else if(action==='everywhere'){
        const prior=currentMediaId(active.kind,active.id);
        if(!prior||!selected||prior===selected){mediaStatus('Choose a different image to replace.');return;}
        const placements=authoring.mediaUsage(prior).filter(row=>row.type!=='revision');
        if(!window.confirm(`Replace ${placements.length} current placement(s)? Saved revisions keep the original image.`))return;
        result=authoring.replaceMediaEverywhere(prior,selected);
        if(result.ok)rerender(active.kind);
      }else if(action==='delete'){
        if(!selected)return;
        if(!window.confirm('Delete this unused local image? This cannot be undone.'))return;
        result=await authoring.deleteMedia(selected);
        if(result.ok){forgetMediaURL(selected);refreshMediaSelect('');}
      }else if(action==='presentation'||action==='presentation-reset'){
        const slot=panel.querySelector('[data-v397-presentation-slot]')?.value;
        const value=action==='presentation-reset'?null:authoring.presentationSlots[slot]==='text'?panel.querySelector('[data-v397-presentation-text]')?.value:selected;
        result=authoring.setPresentation(slot,value);
        if(result.ok){
          if(slot.startsWith('destination.'))window.DeckDualWorkspaceV264?.refreshPresentation?.();
          else if(slot==='session.background')window.DeckDualWorkspaceV264?.renderSession?.();
          if(slot.startsWith('page.')){window.DeckArcaneRuntimeV15?.sync?.();if(slot.startsWith('page.favorites.'))window.DeckFavorites?.render?.();}
          applyPresentation();syncPresentationEditor();
        }
      }
      if(result)mediaStatus(result.ok?{add:'Image added.',here:'This entry image updated.',everywhere:'Current placements updated.',delete:'Image deleted.',presentation:'Placement saved.','presentation-reset':'Built-in placement restored.'}[action]:
        result.errorCode==='alt-required'?'Add alt text before importing.':
        result.errorCode==='media-in-use'?`Image still used in ${result.usages.length} placement(s), including saved revisions.`:
        `Could not update media: ${result.errorCode}.`);
      if(result?.ok)renderMediaPreview();
    }catch(error){mediaStatus(`Media storage unavailable: ${error.message||error}`);}
  }
  function setDirty(){
    state.dirty=true;
    setStatus('Unsaved changes · Draft autosaves on this device.',false,'dirty');
    scheduleDraft();
  }
  function closestFormat(node,selector){
    const element=node?.nodeType===Node.ELEMENT_NODE?node:node?.parentElement;
    const match=element?.closest?.(selector);
    return match&&state.activeEditor?.contains(match)?match:null;
  }
  function unwrap(node){
    const parent=node?.parentNode;
    if(!parent)return;
    while(node.firstChild)parent.insertBefore(node.firstChild,node);
    node.remove();
    parent.normalize();
  }
  function removeClasses(node,names){
    if(!node)return;
    names.forEach(name=>node.classList.remove(name));
    if(!node.className.trim())unwrap(node);
  }
  function wrapSelection(range,classNames){
    const wrapper=document.createElement('span');
    wrapper.className=classNames.join(' ');
    if(range.collapsed)wrapper.append(document.createTextNode('\u200b'));
    else wrapper.append(range.extractContents());
    range.insertNode(wrapper);
    const selection=getSelection();
    const next=document.createRange();
    next.selectNodeContents(wrapper);
    if(range.collapsed)next.collapse(false);
    selection.removeAllRanges();
    selection.addRange(next);
    return wrapper;
  }
  function selectionFor(editor){
    const selection=getSelection();
    if(selection.rangeCount){
      const range=selection.getRangeAt(0);
      if(editor.contains(range.commonAncestorContainer))return {selection,range};
    }
    editor.focus({preventScroll:true});
    const range=document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
    return {selection,range};
  }
  function insertStyled(editor,className,groupSelector=''){
    state.activeEditor=editor;
    const {selection,range}=selectionFor(editor);
    const required=className.split(/\s+/).filter(Boolean);
    const current=closestFormat(selection.anchorNode,groupSelector||'.'+required.join('.'));
    if(current&&required.every(name=>current.classList.contains(name))){
      removeClasses(current,required);
      setDirty();
      return;
    }
    if(current&&groupSelector===TONE_SELECTOR){
      current.classList.remove(
        'deck-v307-mark','deck-v307-tone--red','deck-v307-tone--blue',
        'deck-v307-tone--green','deck-v307-tone--purple','deck-v307-tone--gold',
        'deck-v314-tone','deck-v314-tone--white','deck-v314-tone--ivory','deck-v314-tone--gray',
        'deck-v314-tone--red','deck-v314-tone--coral','deck-v314-tone--orange','deck-v314-tone--gold',
        'deck-v314-tone--yellow','deck-v314-tone--lime','deck-v314-tone--green','deck-v314-tone--teal',
        'deck-v314-tone--cyan','deck-v314-tone--ice','deck-v314-tone--blue','deck-v314-tone--violet',
        'deck-v314-tone--purple','deck-v314-tone--magenta','deck-v314-tone--pink'
      );
      current.classList.add(...required);
    }else{
      try{wrapSelection(range,required);}catch(_){
        const text=range.toString();
        const safeText=escapeHTML(text||'\u200b').replace(/\n/g,'<br>');
        document.execCommand('insertHTML',false,`<span class="${required.join(' ')}">${safeText}</span>`);
      }
    }
    setDirty();
  }
  function toggleGlow(editor){
    state.activeEditor=editor;
    const {selection,range}=selectionFor(editor);
    const glow=closestFormat(selection.anchorNode,'.deck-v307-glow');
    if(glow){
      removeClasses(glow,['deck-v307-glow']);
      setDirty();
      return;
    }
    const tone=closestFormat(selection.anchorNode,TONE_SELECTOR);
    if(tone){
      tone.classList.add('deck-v307-glow');
    }else{
      try{wrapSelection(range,['deck-v307-glow']);}catch(_){
        const text=range.toString();
        const safeText=escapeHTML(text||'\u200b').replace(/\n/g,'<br>');
        document.execCommand('insertHTML',false,`<span class="deck-v307-glow">${safeText}</span>`);
      }
    }
    setDirty();
  }
  function clearSelection(editor){
    state.activeEditor=editor;
    const {selection,range}=selectionFor(editor);
    try{document.execCommand('removeFormat',false,null);}catch(_){}
    const candidates=[...editor.querySelectorAll(FORMAT_SELECTOR)].filter(node=>{
      try{return range.collapsed?node.contains(selection.anchorNode):range.intersectsNode(node);}catch(_){return false;}
    });
    candidates.reverse().forEach(unwrap);
    setDirty();
  }
  function clearField(editor){
    [...editor.querySelectorAll(FORMAT_SELECTOR)].reverse().forEach(unwrap);
    setDirty();
  }
  function autoStyle(editor){
    state.activeEditor=editor;
    const {range}=selectionFor(editor);
    const text=range.toString();
    if(!text)return;
    let html=escapeHTML(text).replace(/\n/g,'<br>');
    try{if(typeof highlightGameTermsHTML==='function')html=highlightGameTermsHTML(html);}catch(_){}
    document.execCommand('insertHTML',false,sanitizeHTML(html));
    setDirty();
  }
  function updateToolbarState(){
    const editor=state.activeEditor;
    if(!editor||!panel?.contains(editor))return;
    const selection=getSelection();
    const anchor=selection?.anchorNode;
    panel.querySelectorAll('[data-v307-style]').forEach(button=>button.classList.remove('is-active'));
    const map={
      mark:'.deck-v307-mark',glow:'.deck-v307-glow',
      white:'.deck-v314-tone--white',ivory:'.deck-v314-tone--ivory',gray:'.deck-v314-tone--gray',
      red:':is(.deck-v314-tone--red,.deck-v307-tone--red)',coral:'.deck-v314-tone--coral',orange:'.deck-v314-tone--orange',
      gold:':is(.deck-v314-tone--gold,.deck-v307-tone--gold)',yellow:'.deck-v314-tone--yellow',lime:'.deck-v314-tone--lime',
      green:':is(.deck-v314-tone--green,.deck-v307-tone--green)',teal:'.deck-v314-tone--teal',cyan:'.deck-v314-tone--cyan',
      ice:'.deck-v314-tone--ice',blue:':is(.deck-v314-tone--blue,.deck-v307-tone--blue)',violet:'.deck-v314-tone--violet',
      purple:':is(.deck-v314-tone--purple,.deck-v307-tone--purple)',magenta:'.deck-v314-tone--magenta',pink:'.deck-v314-tone--pink'
    };
    Object.entries(map).forEach(([key,selector])=>{
      const button=panel.querySelector(`[data-v307-toolbar="${CSS.escape(editor.dataset.v307Rich)}"] [data-v307-style="${key}"]`);
      if(button&&closestFormat(anchor,selector))button.classList.add('is-active');
    });
  }
  function handleToolbar(button){
    const toolbar=button.closest('[data-v307-toolbar]');
    const editor=panel.querySelector(`[data-v307-rich="${CSS.escape(toolbar.dataset.v307Toolbar)}"]`);
    if(!editor)return;
    state.activeEditor=editor;
    if(button.hasAttribute('data-v314-color-toggle')){
      const menu=toolbar.querySelector('[data-v314-color-menu]');
      if(menu){
        menu.hidden=!menu.hidden;
        button.setAttribute('aria-expanded',String(!menu.hidden));
      }
      return;
    }
    const command=button.dataset.v307Command;
    if(command){
      captureHistory();
      selectionFor(editor);
      document.execCommand(command,false,null);
      setDirty();
      updateToolbarState();
      return;
    }
    const richCommand=button.dataset.v396Command;
    if(richCommand){captureHistory();selectionFor(editor);document.execCommand(richCommand,false,null);setDirty();updateToolbarState();return;}
    const richAction=button.dataset.v396Action;
    if(richAction){applyRichAction(editor,richAction,button.dataset.v396Value||'');updateToolbarState();return;}
    const style=button.dataset.v307Style;
    if(style==='auto')autoStyle(editor);
    else if(style==='clear')clearSelection(editor);
    else if(style==='clear-field')clearField(editor);
    else if(style==='glow')toggleGlow(editor);
    else {
      const classes={
        mark:'deck-v307-mark',
        white:'deck-v307-mark deck-v314-tone deck-v314-tone--white',
        ivory:'deck-v307-mark deck-v314-tone deck-v314-tone--ivory',
        gray:'deck-v307-mark deck-v314-tone deck-v314-tone--gray',
        red:'deck-v307-mark deck-v314-tone deck-v314-tone--red',
        coral:'deck-v307-mark deck-v314-tone deck-v314-tone--coral',
        orange:'deck-v307-mark deck-v314-tone deck-v314-tone--orange',
        gold:'deck-v307-mark deck-v314-tone deck-v314-tone--gold',
        yellow:'deck-v307-mark deck-v314-tone deck-v314-tone--yellow',
        lime:'deck-v307-mark deck-v314-tone deck-v314-tone--lime',
        green:'deck-v307-mark deck-v314-tone deck-v314-tone--green',
        teal:'deck-v307-mark deck-v314-tone deck-v314-tone--teal',
        cyan:'deck-v307-mark deck-v314-tone deck-v314-tone--cyan',
        ice:'deck-v307-mark deck-v314-tone deck-v314-tone--ice',
        blue:'deck-v307-mark deck-v314-tone deck-v314-tone--blue',
        violet:'deck-v307-mark deck-v314-tone deck-v314-tone--violet',
        purple:'deck-v307-mark deck-v314-tone deck-v314-tone--purple',
        magenta:'deck-v307-mark deck-v314-tone deck-v314-tone--magenta',
        pink:'deck-v307-mark deck-v314-tone deck-v314-tone--pink'
      }[style];
      if(classes)insertStyled(editor,classes,TONE_SELECTOR);
      const menu=toolbar.querySelector('[data-v314-color-menu]');
      if(menu&&!menu.hidden){
        menu.hidden=true;
        toolbar.querySelector('[data-v314-color-toggle]')?.setAttribute('aria-expanded','false');
      }
    }
    updateToolbarState();
  }
  function textFromEditor(editor){
    return String(editor?.innerText||'').replace(/\u200b/g,'').replace(/\r/g,'').replace(/\n{3,}/g,'\n\n').trim();
  }
  function plainValue(key){
    return panel?.querySelector(`[data-v307-field="${CSS.escape(key)}"]`)?.value?.trim()||'';
  }
  function richValues(config){
    const html={};
    const text={};
    const richDocuments={};
    config.rich.forEach(field=>{
      const editor=panel.querySelector(`[data-v307-rich="${CSS.escape(field.key)}"]`);
      const raw=editor?.innerHTML||'',cached=state.richCache[field.key];
      if(cached?.raw===raw){html[field.key]=cached.html;richDocuments[field.key]=cached.document;text[field.key]=cached.text;return;}
      html[field.key]=sanitizeHTML(raw);
      richDocuments[field.key]=documents?.fromHTML?.(html[field.key])||null;
      text[field.key]=documents?.plainText?.(richDocuments[field.key])||textFromEditor(editor);
      state.richCache[field.key]={raw,html:html[field.key],document:richDocuments[field.key],text:text[field.key]};
    });
    return {html,text,richDocuments};
  }
  function draftValues(){
    const active=state.active,config=active?CONFIG[active.kind]:null,item=active?itemFor(active.kind,active.id):null;
    if(!active||!config||!item)return null;
    const rich=richValues(config),edit=buildEdit(active.kind,active.id,item,rich.text);
    return edit?{edit,rich}:null;
  }
  function scheduleDraft(){
    clearTimeout(state.autosaveTimer);const active=state.active;
    state.autosaveTimer=setTimeout(()=>{state.autosaveTimer=0;if(state.active!==active||!state.dirty)return;preserveActiveDraft();},800);
  }
  function currentHistory(){
    if(!panel||!state.active)return;
    return {plain:[...panel.querySelectorAll('[data-v307-field]')].map(node=>[node.dataset.v307Field,node.value]),rich:[...panel.querySelectorAll('[data-v307-rich]')].map(node=>[node.dataset.v307Rich,node.innerHTML])};
  }
  function captureHistory(){
    const snapshot=currentHistory();if(!snapshot)return;
    const previous=state.undo.at(-1);if(previous&&JSON.stringify(previous)===JSON.stringify(snapshot))return;
    state.undo.push(snapshot);if(state.undo.length>60)state.undo.shift();state.redo=[];
  }
  function restoreHistory(snapshot){
    if(!snapshot||!panel)return false;
    snapshot.plain.forEach(([key,value])=>{const node=panel.querySelector(`[data-v307-field="${CSS.escape(key)}"]`);if(node)node.value=value;});
    snapshot.rich.forEach(([key,value])=>{const node=panel.querySelector(`[data-v307-rich="${CSS.escape(key)}"]`);if(node)node.innerHTML=sanitizeHTML(value);});setDirty();return true;
  }
  function editorUndo(){const prior=state.undo.pop(),current=currentHistory();if(!prior||!current)return false;state.redo.push(current);return restoreHistory(prior);}
  function editorRedo(){const next=state.redo.pop(),current=currentHistory();if(!next||!current)return false;state.undo.push(current);return restoreHistory(next);}
  function selectionText(editor){const {range}=selectionFor(editor);return range.toString().trim();}
  function insertHtml(editor,html){selectionFor(editor);document.execCommand('insertHTML',false,sanitizeHTML(html));setDirty();}
  function applyRichAction(editor,action,value=''){
    captureHistory();state.activeEditor=editor;
    if(action==='heading'){document.execCommand('formatBlock',false,value==='h2'?'h2':'p');}
    else if(action==='size'){insertStyled(editor,`deck-rich-size--${value||'lg'}`);return;}
    else if(action==='checklist')insertHtml(editor,'<ul data-deck-checklist="true"><li data-deck-checked="false">Checklist item</li></ul>');
    else if(action==='quote')insertHtml(editor,'<blockquote>Quoted text</blockquote>');
    else if(action==='divider')insertHtml(editor,'<hr>');
    else if(action==='table')insertHtml(editor,'<table><thead><tr><th>Heading</th><th>Heading</th></tr></thead><tbody><tr><td>Value</td><td>Value</td></tr></tbody></table>');
    else if(action==='dice'){const expression=window.prompt?.('Dice expression (for example 2d6 + 3):','1d20')||'';if(!/^[0-9dD+\-*/()\s]{1,80}$/.test(expression))return;insertHtml(editor,`<span class="deck-rich-dice" data-deck-dice="${escapeHTML(expression.trim())}">${escapeHTML(expression.trim())}</span>`);}
    else if(action==='statblock')insertHtml(editor,'<aside class="deck-rich-statblock" data-deck-statblock="true"><strong>Stat Block</strong><p>Armor Class: —</p><p>Hit Points: —</p><p>Speed: —</p></aside>');
    else if(action==='link'){const ref=window.prompt?.('Deck entry reference (example spell:fire-bolt):','')||'';if(!documents?.isSafeReference?.(ref)){setStatus('Links must reference an existing Deck kind and ID.',true);return;}const label=selectionText(editor)||ref;insertHtml(editor,`<a data-deck-ref="${escapeHTML(ref)}" href="#${escapeHTML(ref)}">${escapeHTML(label)}</a>`);}
    else return;
    setDirty();
  }
  function replaceAll(){
    const find=panel?.querySelector('[data-v396-find-text]')?.value||'',replacement=panel?.querySelector('[data-v396-replace-text]')?.value||'',status=panel?.querySelector('[data-v396-find-status]');
    if(!find){if(status)status.textContent='Enter text to find.';return false;}
    captureHistory();let matches=0;panel.querySelectorAll('[data-v307-rich]').forEach(editor=>{const walker=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);nodes.forEach(node=>{const count=node.nodeValue.split(find).length-1;if(count){node.nodeValue=node.nodeValue.split(find).join(replacement);matches+=count;}});});
    if(matches)setDirty();if(status)status.textContent=`${matches} replacement${matches===1?'':'s'}.`;return Boolean(matches);
  }
  function revisionChanges(previous,current,config){
    const labels=new Map([...(config?.plain||[]),...(config?.rich||[])].map(field=>[field.key,field.label]));
    const changes=[];
    for(const [key,rich] of Object.entries({fields:false,richFields:true})){
      const before=previous?.[key]||{},after=current?.[key]||{};
      for(const field of new Set([...Object.keys(before),...Object.keys(after)])){
        if(field==='id'||JSON.stringify(before[field])===JSON.stringify(after[field]))continue;
        const display=value=>{
          let text=typeof value==='string'?value:value==null?'':JSON.stringify(value);
          if(rich)text=text.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ');
          text=text.replace(/\s+/g,' ').trim();return escapeHTML(text.length>120?`${text.slice(0,117)}…`:text||'—');
        };
        changes.push({label:escapeHTML(labels.get(field)||field.replace(/([A-Z])/g,' $1')),before:display(before[field]),after:display(after[field])});
      }
    }
    return changes;
  }
  function renderRevisions(){
    const target=panel?.querySelector('[data-v396-revisions]');if(!target||!state.active)return;
    target.hidden=!target.hidden;if(target.hidden)return;
    const active=state.active,rows=authoring?.revisions?.(active.kind,active.id)||[];
    const current=authoring?.get?.(active.kind,active.id)||{fields:itemFor(active.kind,active.id)||{},richFields:{}};
    target.innerHTML=rows.length?`<strong>Saved revisions</strong><p>Compared with the applied entry. Your current draft is kept separately.</p>${rows.slice().reverse().map(row=>{
      const changes=revisionChanges(row.entry,current,CONFIG[active.kind]);
      return `<details class="deck-v415-revision"><summary><span>${escapeHTML(new Date(row.createdAt).toLocaleString())} · ${escapeHTML(row.reason)}</span><small>${changes.length} changed ${changes.length===1?'field':'fields'}</small></summary><div class="deck-v415-revision-body">${changes.length?`<ul>${changes.slice(0,10).map(change=>`<li><strong>${change.label}</strong><del>${change.before}</del><ins>${change.after}</ins></li>`).join('')}</ul>${changes.length>10?`<small>And ${changes.length-10} more fields.</small>`:''}`:'<p>No field differences from the applied entry.</p>'}<button type="button" data-v396-restore-revision="${escapeHTML(row.id)}">Restore this revision</button></div></details>`;
    }).join('')}`:'<span>No saved revisions yet.</span>';
  }
  const PLAIN_STORE_KEYS=Object.freeze({
    tactic:'warTacticsDmEdits.v1',spell:'homebrewCompendiumSpellEdits.v1',gear:'homebrewCompendiumGearEdits.v1',weapon:'homebrewCompendiumWeaponEdits.v1',condition:'homebrewCompendiumConditionEdits.v1'
  });
  const clone=value=>value==null?value:typeof structuredClone==='function'?structuredClone(value):JSON.parse(JSON.stringify(value));
  function editStore(kind){
    try{
      if(kind==='tactic')return typeof tacticEdits!=='undefined'?tacticEdits:null;
      if(kind==='spell')return typeof spellEdits!=='undefined'?spellEdits:null;
      if(kind==='gear')return typeof gearEdits!=='undefined'?gearEdits:null;
      if(kind==='weapon')return typeof weaponEdits!=='undefined'?weaponEdits:null;
      if(kind==='condition')return typeof conditionEdits!=='undefined'?conditionEdits:null;
    }catch(_){}
    return null;
  }
  function buildEdit(kind,id,item,richText){
    if(kind==='feat')return {name:plainValue('name')||item.name,category:plainValue('category')||'General Feats',ancestry:plainValue('ancestry'),prerequisite:plainValue('prerequisite'),intro:richText.intro,description:richText.description,nameOnly:!richText.description.trim()&&!richText.intro.trim()};
    if(kind==='rule')return {name:plainValue('name')||item.name||'Untitled Rule',category:plainValue('category'),tags:csv(plainValue('tags')),summary:richText.summary,text:richText.text};
    if(kind==='tactic'){
      const tags=csv(plainValue('tags'));
      return {
        name:plainValue('name')||item.name,
        summary:richText.summary,
        text:typeof plainTextToHTML==='function'?plainTextToHTML(richText.text):`<p>${escapeHTML(richText.text)}</p>`,
        tags
      };
    }
    if(kind==='spell'){
      return {
        name:plainValue('name')||item.name,school:plainValue('school')||item.school,
        casting:plainValue('casting'),range:plainValue('range'),components:plainValue('components'),
        duration:plainValue('duration'),addedTo:csv(plainValue('addedTo')),classLists:csv(plainValue('classLists')),
        description:richText.description,
        summary:richText.description.split(/\n+/).find(Boolean)||item.summary
      };
    }
    if(kind==='gear'){
      return {
        name:plainValue('name')||item.name,type:plainValue('type')||item.type,
        tier:Math.min(3,Math.max(1,Number(plainValue('tier')||item.tier||1))),
        tags:csv(plainValue('tags')),summary:richText.summary,text:richText.text
      };
    }
    if(kind==='weapon'){
      const properties=csv(plainValue('properties'));
      const edit={
        name:plainValue('name')||item.name,collection:plainValue('collection')||item.collection,
        category:plainValue('category')||item.category,mode:plainValue('mode')||item.mode,
        weaponType:plainValue('weaponType')||item.weaponType,cost:plainValue('cost'),
        damage:plainValue('damage'),damageType:plainValue('damageType')||item.damageType,
        range:plainValue('range'),weight:plainValue('weight'),properties,
        abilityName:plainValue('abilityName')||item.abilityName,abilityText:richText.abilityText
      };
      edit.traits=[...new Set([...properties,edit.abilityName].filter(Boolean))];
      return edit;
    }
    if(kind==='condition'){
      const tableRows=lines(plainValue('tableRows')).map(line=>line.split('|').map(cell=>cell.trim()).filter(Boolean)).filter(row=>row.length);
      const edit={
        name:plainValue('name')||item.name,category:plainValue('category')||item.category,
        duration:plainValue('duration'),elements:csv(plainValue('elements')),roles:csv(plainValue('roles')),
        mechanics:csv(plainValue('mechanics')),intro:richText.intro,summary:richText.summary,
        rules:lines(richText.rules),tableHeaders:csv(plainValue('tableHeaders')),
        table:tableRows.length?tableRows:null
      };
      if(!edit.tableHeaders.length)edit.tableHeaders=item.tableHeaders||[];
      return edit;
    }
    return null;
  }
  function restoreRaw(key,raw){
    try{
      return raw===null
        ?Boolean(library.storage.remove(key,{source:'library.homebrew.rollback'}))
        :Boolean(library.storage.writeText(key,raw,{source:'library.homebrew.rollback'}));
    }catch(_){return false;}
  }
  function result(ok,kind,id,errorCode=null,recoveryRequired=false){return Object.freeze({ok:Boolean(ok),kind:String(kind),id:String(id),errorCode,recoveryRequired:Boolean(recoveryRequired)});}
  function commitCandidate(kind,id,item,edit,richFields,{reset=false,richDocuments={}}={}){
    if(authoring){
      const committed=reset
        ?authoring.restoreOriginal(kind,id)
        :authoring.update(kind,id,edit,richFields,{richDocuments,reason:'save'});
      if(!committed?.ok)return result(false,kind,id,committed?.errorCode||'write-failed');
      richEdits=loadRichEdits();
      try{window.DeckApp?.events?.emit?.('library:homebrew-committed',{kind,id,reset:Boolean(reset),canonical:true});}catch(_){}
      return result(true,kind,id);
    }
    const plainKey=PLAIN_STORE_KEYS[kind],store=editStore(kind);
    if(!plainKey||!store||typeof store!=='object')return result(false,kind,id,'missing-store');
    const nextPlain=clone(store),nextRich=clone(richEdits),key=entryKey(kind,id);
    if(reset){delete nextPlain[id];delete nextRich[key];}
    else {nextPlain[id]=edit;nextRich[key]=richFields;}
    const previousPlain=library.storage.readText(plainKey),previousRich=library.storage.readText(STORE_KEY);
    let plainWritten=false,richWritten=false;
    try{
      plainWritten=Boolean(library.storage.writeJson(plainKey,nextPlain,'library.homebrew.commit'));
      if(!plainWritten)throw new Error('plain-write-failed');
      richWritten=Boolean(library.storage.writeJson(STORE_KEY,nextRich,'library.homebrew.commit'));
      if(!richWritten)throw new Error('rich-write-failed');
    }catch(error){
      const rollbackPlain=!plainWritten||restoreRaw(plainKey,previousPlain);
      const rollbackRich=!richWritten||restoreRaw(STORE_KEY,previousRich);
      const recoveryRequired=!rollbackPlain||!rollbackRich;
      console.error('[Deck v394] DM editor commit failed',error);
      return result(false,kind,id,recoveryRequired?'rollback-failed':'write-failed',recoveryRequired);
    }
    richEdits=nextRich;
    if(reset){delete store[id];}
    else {
      store[id]=edit;
      Object.assign(item,edit);
      if(kind==='tactic'&&typeof tacticActionTags!=='undefined')tacticActionTags[id]=edit.tags;
    }
    try{window.DeckApp?.events?.emit?.('library:homebrew-committed',{kind,id,reset:Boolean(reset)});}catch(_){}
    return result(true,kind,id);
  }
  function setRecoveryFailure(kind,id,edit,richFields,saveResult){
    state.recoveryRequired=Boolean(saveResult.recoveryRequired);
    state.recoveryPayload={type:'deck-dm-editor-recovery',version:1,createdAt:new Date().toISOString(),kind,id,edit,richFields,errorCode:saveResult.errorCode};
    const button=panel?.querySelector('[data-v307-action="download-recovery"]');
    if(button)button.hidden=!state.recoveryRequired;
    setStatus(state.recoveryRequired?'Storage recovery required. Download your editor recovery before discarding.':'Could not save. Your edits are still open and can be retried.',true);
  }
  function clearRecoveryFailure(){
    state.recoveryRequired=false;state.recoveryPayload=null;
    const button=panel?.querySelector('[data-v307-action="download-recovery"]');
    if(button)button.hidden=true;
  }
  function rerender(kind){
    const x=scrollX,y=scrollY;
    try{
      if(kind==='tactic'){
        if(typeof renderTree==='function')renderTree();else if(typeof render==='function')render();
      }else if(kind==='spell'&&typeof renderSpells==='function')renderSpells();
      else if(kind==='gear'&&typeof renderGear==='function')renderGear();
      else if(kind==='weapon'&&typeof renderWeapons==='function')renderWeapons();
      else if(kind==='condition'&&typeof renderConditions==='function')renderConditions();
      else if(kind==='rule')window.refreshCustomDmRulesV399?.();
      else if(kind==='feat')window.DeckFeats?.render?.();
    }catch(error){console.error(`[Deck v307] Could not refresh ${kind}`,error);}
    requestAnimationFrame(()=>window.scrollTo(x,y));
  }
  function preserveActiveDraft(){
    clearTimeout(state.autosaveTimer);state.autosaveTimer=0;
    if(!state.dirty)return true;
    const active=state.active;let saved;
    setStatus('Saving draft…',false,'saving');
    try{const values=draftValues();saved=active&&values&&authoring?.saveDraft?.(active.kind,active.id,values.edit,values.rich.html,values.rich.richDocuments)}catch(_){}
    if(saved?.ok){setStatus('Draft saved on this device · Apply changes to update the entry.',false,'draft');return true}
    setStatus('Draft save failed. Keep the editor open and retry.',true,'draft-failed');return false;
  }
  function saveActive({quiet=false}={}){
    const active=state.active;
    const config=active?CONFIG[active.kind]:null;
    const item=active?itemFor(active.kind,active.id):null;
    if(!config||!item)return false;
    const rich=richValues(config),edit=buildEdit(active.kind,active.id,item,rich.text);
    if(!edit)return false;
    setStatus('Saving changes…',false,'saving');
    const saveResult=commitCandidate(active.kind,active.id,item,edit,rich.html,{richDocuments:rich.richDocuments});
    if(!saveResult.ok){setRecoveryFailure(active.kind,active.id,edit,rich.html,saveResult);return false;}
    clearRecoveryFailure();
    clearTimeout(state.autosaveTimer);
    state.dirty=false;
    rerender(active.kind);
    panel.querySelector('#deckV307DmEditorTitle').textContent=itemFor(active.kind,active.id)?.name||active.id;
    setStatus(quiet?'Changes applied.':'Changes applied to entry.',false,'applied');
    if(!quiet&&typeof showToast==='function')showToast(`${item.name||config.label} updated.`);
    return true;
  }
  function openEditor(kind,id){
    if(!SUPPORTED_KINDS.has(kind)||!itemFor(kind,id))return false;
    if(!dmModeActive(kind)){
      if(typeof requestDmModeAccess==='function')requestDmModeAccess(()=>{setDmEditMode(true);openEditor(kind,id);});
      return false;
    }
    if(state.active&&!preserveActiveDraft())return false;
    ['dmEditDialog','spellEditDialog','gearEditDialog','weaponEditDialog','conditionEditDialog'].forEach(dialogId=>{
      const dialog=document.getElementById(dialogId);
      if(dialog?.open)try{dialog.close();}catch(_){}
    });
    if(!panel||panel.hidden)state.returnFocus=document.activeElement;
    state.active={kind,id:String(id)};
    buildPanel();
    panel.focus({preventScroll:true});
    return true;
  }
  function closeEditor(){
    if(state.dirty){
      if(!preserveActiveDraft())return false;
      if(!window.confirm('Close the DM editor? Your local draft will remain available when you reopen this entry.'))return false;
    }
    if(panel)panel.hidden=true;
    state.active=null;
    state.dirty=false;
    state.activeEditor=null;
    state.recoveryRequired=false;
    state.recoveryPayload=null;
    clearTimeout(state.autosaveTimer);
    document.body.classList.remove('deck-v307-dm-editor-open');
    if(state.returnFocus?.isConnected)state.returnFocus.focus({preventScroll:true});
    state.returnFocus=null;
    return true;
  }
  function downloadRecovery(){
    const payload=state.recoveryPayload;
    if(!payload)return false;
    try{
      if(typeof downloadJsonFile!=='function')throw new Error('Recovery download is unavailable');
      downloadJsonFile(`deck-dm-editor-recovery-${payload.kind}-${payload.id}.json`,payload);
      setStatus('Recovery file download started. Keep it before discarding these edits.');
      return true;
    }catch(error){console.error('[Deck v394] Could not download DM recovery',error);setStatus('Could not start the recovery download. Keep this editor open and retry saving.',true);return false;}
  }
  function resetEntry(){
    const active=state.active;
    const item=active?itemFor(active.kind,active.id):null;
    if(!active||!item||state.recoveryRequired||!window.confirm(`Restore ${item.name||'this entry'} to its built-in text and remove all DM formatting?`))return false;
    const resetResult=commitCandidate(active.kind,active.id,item,null,{}, {reset:true});
    if(!resetResult.ok){setRecoveryFailure(active.kind,active.id,null,{},resetResult);return false;}
    clearRecoveryFailure();
    window.location.reload();
    return true;
  }
  function defaultFields(kind){
    const name=`Untitled ${CONFIG[kind]?.label||'Entry'}`;
    if(kind==='tactic')return {name,tier:1,tags:[],summary:'',text:''};
    if(kind==='spell')return {name,school:'',casting:'',range:'',components:'',duration:'',addedTo:[],classLists:[],description:'',summary:''};
    if(kind==='gear')return {name,type:'',tier:1,tags:[],summary:'',text:''};
    if(kind==='weapon')return {name,collection:'Custom',category:'',mode:'',weaponType:'',cost:'',damage:'',damageType:'',range:'',weight:'',properties:[],traits:[],abilityName:'',abilityText:''};
    if(kind==='feat')return {name,category:'General Feats',ancestry:'',prerequisite:'',intro:'',benefits:[],description:'',nameOnly:false};
    if(kind==='condition')return {name,category:'Custom',duration:'',elements:[],roles:[],mechanics:[],intro:'',summary:'',rules:[],tableHeaders:[],table:null};
    return {name,category:'Custom',tags:[],summary:'',text:''};
  }
  function createEntry(kind){
    if(!authoring)return false;
    if(!preserveActiveDraft())return false;
    const created=authoring.create(kind,defaultFields(kind));
    if(!created.ok){setStatus(`Could not create entry (${created.errorCode||'storage error'}).`,true);return false;}
    rerender(kind);return openEditor(kind,created.entry.id);
  }
  function duplicateEntry(){
    const active=state.active;if(!active||!authoring)return false;
    if(!preserveActiveDraft())return false;
    const copied=authoring.duplicate(active.kind,active.id);
    if(!copied.ok){setStatus(`Could not duplicate entry (${copied.errorCode||'storage error'}).`,true);return false;}
    rerender(active.kind);return openEditor(active.kind,copied.entry.id);
  }
  function destructiveEntry(action){
    const active=state.active;if(!active||!authoring)return false;
    if(!preserveActiveDraft())return false;
    const dependencies=authoring.dependencies(active.kind,active.id);
    const warning=dependencies.length?`\n\nThis entry is referenced by ${dependencies.map(row=>row.label).slice(0,4).join(', ')}. Continue?`:'';
    if(!window.confirm(`${action==='hide'?'Hide':'Move to trash'} this entry?${warning}`))return false;
    let outcome=action==='hide'?authoring.hide(active.kind,active.id,{force:Boolean(dependencies.length)}):authoring.trash(active.kind,active.id,{force:Boolean(dependencies.length)});
    if(!outcome.ok){setStatus(outcome.errorCode==='has-dependencies'?'This entry still has references. Review them before removing it.':`Could not ${action} entry.`,true);return false;}
    rerender(active.kind);state.dirty=false;closeEditor();return true;
  }
  function bindPanel(){
    panel.addEventListener('pointerdown',event=>{
      if(event.target.closest('.deck-v307-format-toolbar button'))event.preventDefault();
    });
    panel.addEventListener('beforeinput',event=>{
      if(event.target.matches?.('[data-v307-field],[data-v307-rich]'))captureHistory();
    });
    panel.addEventListener('focusin',event=>{
      const editor=event.target.closest?.('[data-v307-rich]');
      if(editor){state.activeEditor=editor;updateToolbarState();}
    });
    panel.addEventListener('input',event=>{
      if(event.target.matches?.('[data-v307-field],[data-v307-rich]'))setDirty();
    });
    panel.addEventListener('change',event=>{if(event.target.matches?.('[data-v397-media-select]'))renderMediaPreview();if(event.target.matches?.('[data-v397-presentation-slot]'))syncPresentationEditor();});
    panel.addEventListener('paste',event=>{
      const editor=event.target.closest?.('[data-v307-rich]');
      if(!editor)return;
      event.preventDefault();
      captureHistory();
      const html=event.clipboardData?.getData('text/html')||'';
      const text=event.clipboardData?.getData('text/plain')||'';
      if(html)document.execCommand('insertHTML',false,sanitizeHTML(html));
      else document.execCommand('insertText',false,text);
      setDirty();
    });
    panel.addEventListener('click',event=>{
      const more=panel.querySelector('.deck-v398-editor-more');
      if(more?.open&&!event.target.closest?.('.deck-v398-editor-more'))more.open=false;
      const mediaAction=event.target.closest?.('[data-v397-media-action]')?.dataset.v397MediaAction;
      if(mediaAction){handleMediaAction(mediaAction);return;}
      const toolbarButton=event.target.closest?.('.deck-v307-format-toolbar button');
      if(toolbarButton){handleToolbar(toolbarButton);return;}
      const action=event.target.closest?.('[data-v307-action]')?.dataset.v307Action;
      if(action)panel.querySelector('.deck-v398-editor-more')?.removeAttribute('open');
      if(action==='save')saveActive();
      if(action==='retry-draft')preserveActiveDraft();
      if(action==='close')closeEditor();
      if(action==='reset')resetEntry();
      if(action==='new')createEntry(state.active?.kind);
      if(action==='duplicate')duplicateEntry();
      if(action==='hide')destructiveEntry('hide');
      if(action==='trash')destructiveEntry('trash');
      if(action==='download-recovery')downloadRecovery();
      if(action==='find'){const target=panel.querySelector('[data-v396-find]');if(target){target.hidden=!target.hidden;target.closest('.deck-v396-editor-tools').hidden=target.hidden&&panel.querySelector('[data-v396-revisions]').hidden;if(!target.hidden)target.scrollIntoView({block:'nearest'});}}
      if(action==='replace')replaceAll();
      if(action==='revisions'){renderRevisions();const tools=panel.querySelector('.deck-v396-editor-tools');tools.hidden=panel.querySelector('[data-v396-find]').hidden&&panel.querySelector('[data-v396-revisions]').hidden;if(!tools.hidden)tools.scrollIntoView({block:'nearest'});}
      if(action==='discard-draft'&&state.active){authoring?.discardDraft?.(state.active.kind,state.active.id);state.dirty=false;buildPanel();}
    });
    panel.addEventListener('keydown',event=>{
      if(event.key==='Tab'){
        const controls=[...panel.querySelectorAll('button,input,select,textarea,summary,[contenteditable="true"],a[href],[tabindex="0"]')].filter(node=>!node.disabled&&!node.closest('[hidden]')&&node.getClientRects().length);
        const first=controls[0],last=controls.at(-1);
        if(first&&((event.shiftKey&&(document.activeElement===first||document.activeElement===panel))||(!event.shiftKey&&(document.activeElement===last||document.activeElement===panel)))){
          event.preventDefault();(event.shiftKey?last:first).focus({preventScroll:true});
        }
      }
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){
        event.preventDefault();
        saveActive();
      }else if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){
        event.preventDefault();if(event.shiftKey)editorRedo();else editorUndo();
      }else if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='y'){
        event.preventDefault();editorRedo();
      }else if(event.key==='Escape'){
        event.preventDefault();
        const menu=panel.querySelector('.deck-v398-editor-more');
        if(menu?.open)menu.open=false;else closeEditor();
      }
    });
    document.addEventListener('selectionchange',()=>{
      if(document.activeElement?.closest?.('#deckV307DmEditor'))updateToolbarState();
    });
    panel.addEventListener('click',event=>{
      const revision=event.target.closest?.('[data-v396-restore-revision]')?.dataset.v396RestoreRevision;
      if(!revision||!state.active)return;
      const retained=authoring?.revisions?.(state.active.kind,state.active.id)?.find(row=>row.id===revision);
      if(!retained)return;
      if(!window.confirm('Restore this saved revision? Current unsaved edits will be applied first and kept in revision history.'))return;
      if(state.dirty&&!saveActive({quiet:true}))return;
      const restored=authoring?.restoreRevision?.(state.active.kind,state.active.id,revision,retained);
      if(!restored?.ok){setStatus('Could not restore that revision.',true);return;}
      rerender(state.active.kind);buildPanel();setStatus('Revision restored.');
    });
  }

  function makeRendererEditButton(kind,item,compact=false){
    const button=document.createElement('button');
    button.type='button';
    button.className=`deck-v315-renderer-edit ${kind}-edit-button${compact?' deck-v307-inline-edit-button':''}`;
    button.textContent='Edit';
    button.setAttribute('aria-label',`Edit ${item?.name||kind}`);
    button.addEventListener('click',event=>{
      event.preventDefault();
      event.stopPropagation();
      openEditor(kind,String(item.id));
    });
    return button;
  }
  function decorateRendererEntry(kind,item,container,{overlay=false,compact=false}={}){
    if(!container||!item)return container;
    container.dataset.v307DmKind=kind;
    container.dataset.v307DmId=String(item.id);
    const imageId=currentMediaId(kind,item.id),meta=authoring?.mediaList?.().find(row=>row.id===imageId);
    if(meta&&!container.querySelector(':scope > .deck-v397-entry-art')){
      const figure=document.createElement('figure');figure.className='deck-v397-entry-art';
      const img=document.createElement('img');img.alt=meta.alt;img.loading='lazy';figure.append(img);
      if(meta.caption){const caption=document.createElement('figcaption');caption.textContent=meta.caption;figure.append(caption);}
      container.prepend(figure);mediaURL(imageId).then(url=>{if(url&&figure.isConnected)img.src=url;});
    }
    const existing=container.querySelector(':scope .dm-edit-card-button,:scope .spell-edit-button,:scope .gear-edit-button,:scope .weapon-edit-button,:scope .condition-edit-button,:scope .deck-v307-inline-edit-button,:scope .deck-v315-renderer-edit');
    if(!dmModeActive(kind)||existing)return container;
    const button=makeRendererEditButton(kind,item,compact);
    if(overlay)button.classList.add('deck-v315-renderer-edit--overlay');
    if(overlay||compact){
      container.append(button);
    }else{
      let actions=container.querySelector(':scope>.dm-card-actions,:scope>.deck-v307-inline-dm-actions');
      if(!actions){actions=document.createElement('div');actions.className='deck-v307-inline-dm-actions';container.append(actions)}
      actions.append(button);
    }
    return container;
  }
  function decorateCard(kind,item,card){
    if(!card||!item)return card;
    card.dataset.v307DmKind=kind;
    card.dataset.v307DmId=String(item.id);
    if(kind==='tactic'){
      const savedText=getHTML(kind,item.id,'text');
      const savedSummary=getHTML(kind,item.id,'summary');
      let description=card.querySelector('.card__description');
      const summary=card.querySelector('.card__summary');
      if(savedText!==null){
        if(!description&&summary){
          description=document.createElement('div');
          description.id=summary.id;
          description.className='card__description';
          summary.replaceWith(description);
        }
        if(description)description.innerHTML=savedText;
      }else if(savedSummary!==null&&summary)summary.innerHTML=savedSummary;
    }
    if(kind==='spell'){
      const target=card.querySelector('.spell-full-text');
      const saved=getHTML(kind,item.id,'description');
      if(target&&saved!==null)target.innerHTML=saved;
    }
    if(kind==='gear'){
      const target=card.querySelector('.gear-text');
      const saved=getHTML(kind,item.id,'text');
      if(target&&saved!==null)target.innerHTML=saved;
    }
    if(kind==='weapon'){
      let target=card.querySelector('.weapon-summary');
      const saved=getHTML(kind,item.id,'abilityText');
      if(target&&saved!==null){
        if(target.tagName==='P'){
          const replacement=document.createElement('div');
          replacement.className=target.className;
          target.replaceWith(replacement);
          target=replacement;
        }
        target.innerHTML=`<strong>${escapeHTML(item.abilityName||'Weapon Ability')}:</strong> ${saved}`;
      }
    }
    if(kind==='condition'){
      const intro=card.querySelector('.condition-card__header p');
      const summary=card.querySelector('.condition-summary');
      const rules=card.querySelector('.condition-rule-list');
      const savedIntro=getHTML(kind,item.id,'intro');
      const savedSummary=getHTML(kind,item.id,'summary');
      const savedRules=getHTML(kind,item.id,'rules');
      if(intro&&savedIntro!==null)intro.innerHTML=savedIntro;
      if(summary&&savedSummary!==null)summary.innerHTML=savedSummary;
      if(rules&&savedRules!==null)rules.innerHTML=rulesHTML(kind,item.id,'rules','');
    }
    return decorateRendererEntry(kind,item,card);
  }
  function installCardHooks(){
    try{
      const base=renderCard;
      const renderer=library.renderers.adoptCard('tactic',base);library.renderers.afterCard('tactic','homebrew',({args,result})=>decorateCard('tactic',args[0],result));renderCard=renderer;window.renderCard=renderer;
    }catch(_){}
    try{
      const base=renderSpellCard;
      const renderer=library.renderers.adoptCard('spell',base);library.renderers.afterCard('spell','homebrew',({args,result})=>decorateCard('spell',args[0],result));renderSpellCard=renderer;window.renderSpellCard=renderer;
    }catch(_){}
    try{
      const base=renderGearCard;
      const renderer=library.renderers.adoptCard('gear',base);library.renderers.afterCard('gear','homebrew',({args,result})=>decorateCard('gear',args[0],result));renderGearCard=renderer;window.renderGearCard=renderer;
    }catch(_){}
    try{
      const base=renderWeaponCard;
      const renderer=library.renderers.adoptCard('weapon',base);library.renderers.afterCard('weapon','homebrew',({args,result})=>decorateCard('weapon',args[0],result));renderWeaponCard=renderer;window.renderWeaponCard=renderer;
    }catch(_){}
    try{
      const base=renderConditionCard;
      const renderer=library.renderers.adoptCard('condition',base);library.renderers.afterCard('condition','homebrew',({args,result})=>decorateCard('condition',args[0],result));renderConditionCard=renderer;window.renderConditionCard=renderer;
    }catch(_){}
  }
  function dmModeActive(kind){
    return SUPPORTED_KINDS.has(kind)&&typeof dmEditMode!=='undefined'&&dmEditMode;
  }
  function ensureRulesAuthoringLauncher(){
    const host=document.getElementById('deckV260MobileHomeDashboard')||document.getElementById('homePage')||document.querySelector('.home-page');
    if(!host)return;
    const existing=host.querySelector('[data-v396-rules-launcher]');
    if(existing){existing.hidden=!dmModeActive('rule');return;}
    const button=document.createElement('button');button.type='button';button.className='deck-v396-rules-authoring-launcher';button.dataset.v396RulesLauncher='true';button.textContent='DM Rules';button.setAttribute('aria-label','Create or edit custom Rules in DM mode');
    button.hidden=!dmModeActive('rule');button.addEventListener('click',()=>{const records=authoring?.list?.('rule')||[];const first=records.find(record=>!record.hidden&&!record.deletedAt);if(first)openEditor('rule',first.id);else createEntry('rule');});host.append(button);
  }
  function decorateCompactRows(kind,items,container){
    if(!['spell','gear','weapon','condition'].includes(kind)||!container)return;
    const byId=new Map((items||[]).map(item=>[String(item.id),item]));
    container.querySelectorAll('[data-v212-inline-item]').forEach(row=>{
      const id=String(row.dataset.v212InlineItem||'');
      const item=byId.get(id);
      if(!item)return;
      row.dataset.v307DmKind=kind;
      row.dataset.v307DmId=id;
      if(!dmModeActive(kind)||row.querySelector('.deck-v307-inline-dm-actions'))return;
      const actions=document.createElement('div');
      actions.className='deck-v307-inline-dm-actions';
      actions.append(makeRendererEditButton(kind,item,true));
      row.querySelector('[data-v212-inline-body]')?.before(actions);
    });
  }
  function installCompactListWrapper(){
    const quick=window.DeckQuickViewV203;
    if(!quick?.renderList)return;
    const base=quick.renderList;
    const renderer=library.renderers.adopt('compact-list',base);
    library.renderers.after('compact-list','homebrew',({args})=>decorateCompactRows(args[0],args[1],args[2]));
    quick.renderList=renderer;
  }
  function installEditorOpeners(){
    const tactic=id=>openEditor('tactic',id);
    const spell=id=>openEditor('spell',id);
    const gear=id=>openEditor('gear',id);
    const weapon=id=>openEditor('weapon',id);
    const condition=id=>openEditor('condition',id);
    try{openDmEditDialog=tactic;}catch(_){}
    try{openSpellEditDialog=spell;}catch(_){}
    try{openGearEditDialog=gear;}catch(_){}
    try{openWeaponEditDialog=weapon;}catch(_){}
    try{openConditionEditDialog=condition;}catch(_){}
    Object.assign(window,{openDmEditDialog:tactic,openSpellEditDialog:spell,openGearEditDialog:gear,openWeaponEditDialog:weapon,openConditionEditDialog:condition});
  }
  function refreshCurrentPage(){
    try{
      const page=document.body?.dataset.v204Page||'';
      if(page==='war'&&typeof renderTree==='function')renderTree();
      if(page==='spells'&&typeof renderSpells==='function')renderSpells();
      if(page==='gear'&&typeof renderGear==='function')renderGear();
      if(page==='weapons'&&typeof renderWeapons==='function')renderWeapons();
      if(page==='conditions'&&typeof renderConditions==='function')renderConditions();
      if(page==='feats')window.DeckFeats?.render?.();
    }catch(error){console.error('[Deck v307] Initial DM editor refresh failed',error);}
  }
  const presentationDefaults=new WeakMap();
  function applyPresentation(){
    const slots=authoring?.presentation?.()||{},dashboard=document.getElementById('deckV260MobileHomeDashboard');
    if(!dashboard)return;
    for(const [slot,selector] of [['home.title','.deck-v261-home-heading strong'],['home.tagline','.deck-v261-home-heading span']]){
      const target=dashboard.querySelector(selector);if(!target)continue;
      if(!presentationDefaults.has(target))presentationDefaults.set(target,target.textContent);
      const text=slots[slot]||presentationDefaults.get(target);
      if(target.textContent!==text)target.textContent=text;
    }
    for(const slot of ['home.icon','home.illustration']){
      const id=slots[slot],meta=authoring?.mediaList?.().find(row=>row.id===id),name=slot.split('.')[1];
      let img=dashboard.querySelector(`[data-v397-presentation-art="${name}"]`);
      if(!meta){img?.remove();continue;}
      if(!img){img=document.createElement('img');img.dataset.v397PresentationArt=name;img.className=`deck-v397-home-${name}`;dashboard.querySelector('.deck-v261-home-heading')?.append(img);}
      if(img.dataset.mediaId!==id){img.dataset.mediaId=id;img.alt=meta.alt;mediaURL(id).then(url=>{if(url&&img.isConnected&&img.dataset.mediaId===id)img.src=url;});}
    }
    const background=slots['home.background'],meta=authoring?.mediaList?.().find(row=>row.id===background);
    if(!meta){dashboard.style.removeProperty('--deck-v397-background');dashboard.classList.remove('deck-v397-home-background');}
    else mediaURL(background).then(url=>{if(url&&dashboard.isConnected&&authoring.presentation()['home.background']===background){dashboard.style.setProperty('--deck-v397-background',`url("${url}")`);dashboard.classList.add('deck-v397-home-background');}});
    for(const [mode,rootId] of [['character','deckV273CharacterHome'],['compendium','deckV264CompendiumHome']]){
      const root=document.getElementById(rootId);if(!root)continue;
      const bgId=slots[`${mode}.background`],bgMeta=authoring?.mediaList?.().find(row=>row.id===bgId);
      if(!bgMeta){root.style.removeProperty('--deck-v397-background');root.classList.remove('deck-v397-home-background');}
      else mediaURL(bgId).then(url=>{if(url&&root.isConnected&&authoring.presentation()[`${mode}.background`]===bgId){root.style.setProperty('--deck-v397-background',`url("${url}")`);root.classList.add('deck-v397-home-background');}});
      root.querySelectorAll('[data-v275-character-destination],[data-v265-page]').forEach(button=>{
        const destination=button.dataset.v275CharacterDestination||button.dataset.v265Page;
        const title=button.querySelector('.deck-v275-front-card-copy strong,.deck-v265-compendium-home-copy strong');
        if(title){if(!presentationDefaults.has(title))presentationDefaults.set(title,title.textContent);const text=slots[`destination.${destination}.label`]||presentationDefaults.get(title);if(title.textContent!==text)title.textContent=text;}
        const icon=button.querySelector('.deck-v275-front-card-icon,.deck-v265-compendium-home-icon');if(!icon)return;
        const id=slots[`destination.${destination}.icon`],asset=authoring.mediaList().find(row=>row.id===id);
        let image=icon.querySelector('[data-v397-destination-icon]');
        if(!asset){image?.remove();icon.querySelectorAll(':scope > svg').forEach(svg=>svg.hidden=false);return;}
        if(!image){image=document.createElement('img');image.dataset.v397DestinationIcon='true';image.alt='';image.setAttribute('aria-hidden','true');icon.append(image);}
        icon.querySelectorAll(':scope > svg').forEach(svg=>svg.hidden=true);
        if(image.dataset.mediaId!==id){image.dataset.mediaId=id;mediaURL(id).then(url=>{if(url&&image.isConnected&&image.dataset.mediaId===id)image.src=url;});}
      });
    }
  }
  function initialize(){
    
    ensurePanel();
    installCardHooks();
    installCompactListWrapper();
    installEditorOpeners();
    refreshCurrentPage();
    ensureRulesAuthoringLauncher();
    applyPresentation();
    document.addEventListener('click',event=>{if(event.target.closest?.('#dmEditToggle,[data-v204-more-action="dm"],button[onclick*="DmEdit"]'))setTimeout(ensureRulesAuthoringLauncher,0);});
    document.addEventListener('click',event=>{
      if(!dmModeActive('rule'))return;
      if(event.target.closest?.('[data-v406-rule-create]')){event.preventDefault();createEntry('rule');return;}
      const edit=event.target.closest?.('[data-v406-rule-edit]');
      if(edit){event.preventDefault();openEditor('rule',edit.dataset.v406RuleEdit);}
    });
    window.addEventListener('deck:dm-mode-change',()=>{ensureRulesAuthoringLauncher();window.refreshCustomDmRulesV399?.();});
    
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});
  else initialize();
  const api=Object.freeze({
    getVersion:()=>VERSION,
    open:openEditor,
    close:closeEditor,
    save:()=>saveActive(),
    getHTML,
    render:renderHTML,
    renderRules:rulesHTML,
    sanitize:sanitizeHTML,
    decorateEntry:decorateRendererEntry,
    isDmModeActive:dmModeActive,
    isOpen:()=>Boolean(panel&&!panel.hidden),
    getActive:()=>state.active?Object.freeze({...state.active}):null
    ,create:kind=>createEntry(String(kind))
    ,duplicate:()=>duplicateEntry()
    ,hide:()=>destructiveEntry('hide')
    ,trash:()=>destructiveEntry('trash')
    ,restore:(kind,id)=>authoring?.restore?.(String(kind),String(id))||false
    ,dependencies:(kind,id)=>authoring?.dependencies?.(String(kind),String(id))||[]
    ,applyPresentation
    ,mediaURL
  });
  library.publish('homebrew',api);window.DeckHomebrew=api;window.DeckDmRichV307=api;
})();
