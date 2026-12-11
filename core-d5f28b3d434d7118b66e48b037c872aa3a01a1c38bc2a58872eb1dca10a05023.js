
(function(){
  'use strict';
  
  
  const STORE='homebrewCompendiumUiPreferences.v1';
  const reducedMedia=window.matchMedia?.('(prefers-reduced-motion: reduce)')||{matches:false,addEventListener(){}};
  const PREFERENCE_SCHEMA_VERSION=3;
  const defaults=Object.freeze({
    schemaVersion:PREFERENCE_SCHEMA_VERSION,
    lowPower:false,
    largeText:false,
    highContrast:false,
    themePalette:'arcane-violet',
    accentIntensity:1,
    accentHue:255.44554455445544,
    accentSaturation:39.6078431372549,
    accentBrightness:100,
    surfaceContrast:'standard',
    glowIntensity:'standard',
    glassTransparency:'standard',
    backgroundAmbience:'standard',
    cardDensity:'comfortable',
    borderStrength:'standard',
    shapeStyle:'rounded',
    fontScale:1,
    lineHeight:'comfortable',
    rulesLayout:'comfortable',
    hideFlavorText:false,
    mechanicalSummaryFirst:false,
    autoExpandTables:false,
    rulesetBadges:true,
    motionMode:'full',
    reduceTransparency:false,
    reducedMotion:false,
    noGlow:false,
    dyslexiaSpacing:false,
    strongerFocus:false
  });
  const booleanSettings=new Set(['lowPower','largeText','highContrast','hideFlavorText','mechanicalSummaryFirst','autoExpandTables','rulesetBadges','reduceTransparency','reducedMotion','noGlow','dyslexiaSpacing','strongerFocus']);
  const toggleSettings=new Set(booleanSettings);
  const enumSettings=Object.freeze({
    themePalette:['arcane-violet'],
    surfaceContrast:['soft','standard','strong'],
    glowIntensity:['none','subtle','standard','strong'],
    glassTransparency:['opaque','reduced','standard','clear'],
    backgroundAmbience:['none','subtle','standard','strong'],
    cardDensity:['compact','comfortable','spacious'],
    borderStrength:['subtle','standard','strong'],
    shapeStyle:['rounded','compact'],
    lineHeight:['compact','comfortable','relaxed'],
    rulesLayout:['compact','comfortable'],
    motionMode:['full','restrained','none']
  });
  const numericSettings=Object.freeze({accentIntensity:[0,1.5],fontScale:[.85,1.35],accentHue:[0,360],accentSaturation:[0,100],accentBrightness:[0,100]});
  const paletteDefinitions=Object.freeze({
    'arcane-violet':{name:'Arcane Violet',primary:'#b49aff',secondary:'#78dbe8',tertiary:'#e8c979',neutral:'#aab2c2',background:'#111827',backgroundAlt:'#182338',surface:'#1a2639',surfaceStrong:'#213149',surfaceRaised:'#2a3b56',text:'#f7f5ff',muted:'#c4cad8',subtle:'#b8c2d4'}
  });
  let preferences=load();
  let dropdownUid=0;
  let preferenceDirty=false,previewFrame=0;
  const openers=new WeakMap();
  const anchoredDialogs=new WeakMap();
  const motion={fast:140,emphasized:260,accordionClose:300,accordionOpen:440,arrowClose:360,arrowOpen:500};
  const roots='.multi-picker,.level-picker,.build-slot-picker,.export-menu,.character-custom-select,[data-character-select],[data-v193-war-level-picker],[data-v200-war-sort-picker],.v89-tool-select';
  const triggerSelector='.multi-picker__button,.level-picker__button,.build-slot-picker__button,.export-menu__button,.character-custom-select__button,[data-character-select-toggle],[data-v193-war-level-toggle],[data-v200-war-sort-toggle],.v89-tool-select__button';
  const menuSelector='[role="listbox"],[role="menu"],.multi-picker__menu,.level-picker__menu,.build-slot-picker__menu,.export-menu__list,.character-custom-select__menu,.v89-tool-select__menu';
  const optionSelector='button[role="option"],button[role="menuitem"],[data-character-select-option],.multi-picker__option,.level-picker__option,.build-slot-picker__option,.export-menu__list button,.character-custom-select__option,.v89-tool-select__option';
  const iconPaths={
    close:'<path d="M6 6l12 12M18 6 6 18"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21h-4v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H3v-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V3h4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.1v4H21a1.7 1.7 0 0 0-1.6 1z"/>'
  };
  function themeCommitMotion(){
    const skip=preferences.lowPower||preferences.reducedMotion||preferences.motionMode==='none'||reducedMedia.matches||document.hidden||document.documentElement.classList?.contains?.('deck-v327-auto-economy');
    document.documentElement.style.setProperty('--deck-theme-color-motion',skip?'0ms':motion.fast+'ms');
  }
  function icon(name){return `<svg aria-hidden="true" viewBox="0 0 24 24">${iconPaths[name]||''}</svg>`;}
  function normalizePreferences(source){
    const input=source&&typeof source==='object'&&!Array.isArray(source)?source:{};
    const next={...defaults,...input,schemaVersion:PREFERENCE_SCHEMA_VERSION};
    booleanSettings.forEach(key=>{next[key]=typeof input[key]==='boolean'?input[key]:defaults[key];});
    Object.entries(enumSettings).forEach(([key,values])=>{next[key]=values.includes(input[key])?input[key]:defaults[key];});
    next.themePalette='arcane-violet';
    Object.entries(numericSettings).forEach(([key,[minimum,maximum]])=>{const value=Number(input[key]);next[key]=Number.isFinite(value)?Math.min(maximum,Math.max(minimum,value)):defaults[key];});
    return next;
  }
  function load(){
    try{
      const raw=localStorage.getItem(STORE);const parsed=raw?JSON.parse(raw):{};const normalized=normalizePreferences(parsed);
      if(!raw||JSON.stringify(parsed)!==JSON.stringify(normalized))localStorage.setItem(STORE,JSON.stringify(normalized));
      return normalized;
    }catch(_){return normalizePreferences({});}
  }
  function save(){try{localStorage.setItem(STORE,JSON.stringify(preferences));preferenceDirty=false;return true;}catch(_){preferenceDirty=true;return false;} }
  function cancelPreferencePreview(){if(previewFrame)cancelAnimationFrame(previewFrame);previewFrame=0;}
  function flushPreferences(){cancelPreferencePreview();if(!preferenceDirty)return true;const saved=save();themeCommitMotion();apply();return saved;}
  function setPreferences(patch){if(!patch||typeof patch!=='object'||Array.isArray(patch))return {...preferences};cancelPreferencePreview();preferences=normalizePreferences({...preferences,...patch});preferenceDirty=true;save();themeCommitMotion();apply();return {...preferences};}
  function resetPreferences(){cancelPreferencePreview();preferences=normalizePreferences({...defaults});preferenceDirty=true;save();apply();return {...preferences};}
  function previewPreferences(){
    document.documentElement.style.setProperty('--deck-theme-color-motion','0ms');
    if(previewFrame)return;
    previewFrame=requestAnimationFrame(()=>{
      previewFrame=0;
      document.querySelectorAll('[data-v240-setting-range]').forEach(range=>{const key=range.dataset.v240SettingRange;syncRangeProgress(range,key,preferences[key]);const output=document.querySelector(`[data-v240-setting-output="${key}"]`);if(output)output.textContent=settingOutput(key,preferences[key]);});
      document.documentElement.style.setProperty('--deck-pref-font-scale',String(preferences.fontScale));
      applyPalette(preferences.themePalette,preferences.accentIntensity);
    });
  }
  function prefersReducedMotion(){return Boolean(preferences.reducedMotion||preferences.motionMode==='none'||reducedMedia.matches);}
  function rectOf(node){if(!node?.isConnected||!node.getBoundingClientRect)return null;const rect=node.getBoundingClientRect();return rect.width&&rect.height?{left:rect.left,top:rect.top,width:rect.width,height:rect.height}:null;}
  function anchoredFrames(dialog,origin){
    const target=rectOf(dialog);if(!target||!origin)return null;
    const x=origin.left+origin.width/2-target.left-target.width/2;
    const y=origin.top+origin.height/2-target.top-target.height/2;
    const sx=Math.min(1,origin.width/target.width);
    const sy=Math.min(1,origin.height/target.height);
    return {opacity:.2,transform:`translate(${x}px,${y}px) scale(${sx},${sy})`};
  }
  function visibleOrigin(opener){
    if(!opener?.isConnected||opener.closest('[hidden],[inert],[aria-hidden="true"]')||getComputedStyle(opener).visibility==='hidden')return null;
    const rect=rectOf(opener);
    if(!rect||rect.left>=innerWidth||rect.top>=innerHeight||rect.left+rect.width<=0||rect.top+rect.height<=0)return null;
    return rect;
  }
  function animateAnchored(dialog,record,closing=false){
    if(closing&&record.closing)return;
    const incoming=record.animation;
    const current=incoming?{opacity:getComputedStyle(dialog).opacity,transform:getComputedStyle(dialog).transform}:null;
    const elapsed=incoming?.currentTime;
    incoming?.cancel();
    record.animation=null;
    record.closing=closing;
    dialog.toggleAttribute('data-v418-origin-closing',closing);
    const ms=window.DeckNavigation.motionDuration('sheet');
    if(!ms||typeof dialog.animate!=='function'){
      if(closing&&dialog.open)dialog.close();
      return;
    }
    const rest={opacity:1,transform:'none'};
    const origin=closing?(record.returnToVisibleOpener?visibleOrigin(record.opener):rectOf(record.opener)||record.origin):record.origin;
    const from=anchoredFrames(dialog,origin)||{opacity:0,transform:current?.transform||'none'};
    const frames=closing?[current||rest,from]:[from,rest];
    const duration=closing?(origin?(typeof elapsed==='number'?Math.max(45,Math.min(ms,elapsed)):ms):Math.min(ms,105)):ms;
    const animation=dialog.animate(frames,{duration,easing:closing?'cubic-bezier(.7,0,.84,0)':'cubic-bezier(.16,1,.3,1)',fill:'both'});
    record.animation=animation;
    const finish=()=>{
      if(record.animation!==animation)return;
      record.animation=null;
      if(closing&&dialog.open)dialog.close();
      animation.cancel();
    };
    animation.finished.then(finish,finish);
  }
  function openAnchoredDialog(dialog,opener,options={}){
    const origin=options.origin||rectOf(opener);
    prepareDialog(dialog);
    dialog.dataset.v418OriginDialog='true';
    const record={opener,origin,animation:null,closing:false,returnToVisibleOpener:options.returnToVisibleOpener};
    anchoredDialogs.set(dialog,record);
    if(!dialog.open)window.DeckOverlays.open(dialog,{kind:options.kind,opener,initialFocus:options.initialFocus,close:closeAnchoredDialog,restoreFocus:false});
    openers.set(dialog,options.restoreFocus||opener);
    animateAnchored(dialog,record);
  }
  function closeAnchoredDialog(dialog){
    if(!dialog?.open)return;
    const record=anchoredDialogs.get(dialog);
    if(record)animateAnchored(dialog,record,true);
    else dialog.close();
  }
  function clamp(value,min=0,max=1){return Math.min(max,Math.max(min,Number(value)||0));}
  function hexToRgb(hex){const value=String(hex||'').replace('#','');const full=value.length===3?[...value].map(char=>char+char).join(''):value;const number=parseInt(full,16);return Number.isFinite(number)?[(number>>16)&255,(number>>8)&255,number&255]:[0,0,0];}
  function rgbToHex(rgb){return `#${rgb.map(value=>Math.round(clamp(value,0,255)).toString(16).padStart(2,'0')).join('')}`;}
  function mixHex(from,to,amount){const a=hexToRgb(from),b=hexToRgb(to),t=clamp(amount);return rgbToHex(a.map((value,index)=>value+(b[index]-value)*t));}
  function rgba(hex,alpha){const [r,g,b]=hexToRgb(hex);return `rgba(${r},${g},${b},${clamp(alpha)})`;}
  function accentColor(color,palette,intensity){const value=clamp(intensity,0,1.5);let result=mixHex(palette.neutral,color,.38+.62*Math.min(value,1));if(value>1)result=mixHex(result,'#ffffff',(value-1)*.30);return result;}
  function hsvToHex(hue,saturation,brightness){
    const h=((Number(hue)||0)%360+360)%360/60,s=clamp(saturation,0,100)/100,v=clamp(brightness,0,100)/100;
    const c=v*s,x=c*(1-Math.abs(h%2-1)),m=v-c;
    const rgb=h<1?[c,x,0]:h<2?[x,c,0]:h<3?[0,c,x]:h<4?[0,x,c]:h<5?[x,0,c]:[c,0,x];
    return rgbToHex(rgb.map(value=>(value+m)*255));
  }
  function relativeLuminance(hex){return hexToRgb(hex).map(value=>{const c=value/255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);}
  function readableAccent(hex,surface){
    const background=relativeLuminance(surface);
    for(let amount=0;amount<=1.001;amount+=.025){const result=mixHex(hex,'#ffffff',amount);if((relativeLuminance(result)+.05)/(background+.05)>=4.5)return result;}
    return '#ffffff';
  }
  function settingOutput(key,value){return key==='accentHue'?`${Math.round(value)}°`:key==='accentSaturation'||key==='accentBrightness'?`${Math.round(value)}%`:`${Math.round(value*100)}%`;}
  function syncRangeProgress(input,key,value){
    const limits=numericSettings[key];if(!limits||!input.style?.setProperty)return;
    const progress=100*clamp((value-limits[0])/(limits[1]-limits[0]),0,1);
    input.style.setProperty('--deck-range-progress',`${progress}%`);
  }
  function syncAccentSwatch(raw){
    const swatch=document.querySelector('[data-v240-accent-swatch]');if(swatch){swatch.style.backgroundColor=raw;swatch.setAttribute('aria-label','Selected interface color '+raw);}
    const output=document.querySelector('[data-v240-accent-hex]');if(output)output.textContent=raw.toUpperCase();
  }
  function applyPalette(name=preferences.themePalette,intensity=preferences.accentIntensity,appearance=preferences){
    name='arcane-violet';
    const palette=paletteDefinitions[name];
    const raw=hsvToHex(appearance.accentHue,appearance.accentSaturation,appearance.accentBrightness);
    const value=clamp(intensity,0,1.5);
    const primary=readableAccent(accentColor(raw,palette,value),palette.surfaceRaised),secondary=accentColor(palette.secondary,palette,value),tertiary=accentColor(palette.tertiary,palette,value);
    const home=raw===palette.primary?'#2f1d4c':mixHex('#14131f',raw,.23);
    const root=document.documentElement;
    const vars={
      '--deck-ui-surface':mixHex('#11131f',raw,.035),'--deck-ui-surface-raised':mixHex('#1b1e2c',raw,.045),'--deck-ui-control-surface':mixHex('#10131e',raw,.055),'--deck-ui-selected-surface':mixHex('#222635',raw,.14),
      '--deck-palette-primary':raw,'--deck-ui-accent-raw':raw,'--deck-ui-accent-rgb':hexToRgb(primary).join(','),'--deck-ui-accent-text':primary,'--arc-focus':primary,'--arc-violet':primary,'--arc-home-glass':rgba(home,.88),'--deck-palette-secondary':palette.secondary,'--deck-palette-tertiary':palette.tertiary,
      '--deck-palette-primary-effective':primary,'--deck-palette-secondary-effective':secondary,'--deck-palette-tertiary-effective':tertiary,
      '--deck-palette-neutral':palette.neutral,'--deck-palette-background':palette.background,'--deck-palette-background-alt':palette.backgroundAlt,
      '--deck-palette-surface':palette.surface,'--deck-palette-surface-strong':palette.surfaceStrong,'--deck-palette-surface-raised':palette.surfaceRaised,
      '--deck-palette-text':palette.text,'--deck-palette-muted':palette.muted,'--deck-palette-subtle':palette.subtle
    };
    Object.entries(vars).forEach(([key,val])=>root.style.setProperty(key,val));
    root.dataset.deckThemePalette=name in paletteDefinitions?name:'arcane-violet';
    root.dataset.deckPaletteName=palette.name;
    syncAccentSwatch(raw);
    root.style.setProperty('--deck-pref-accent-intensity',String(value));
    root.style.setProperty('--deck-pref-accent-saturation',`${Math.round(72+value*28)}%`);
    const theme=document.querySelector('meta[name="theme-color"]');if(theme)theme.content=palette.background;
    const status=document.querySelector('meta[name="msapplication-navbutton-color"]');if(status)status.content=palette.background;
    return {name:root.dataset.deckThemePalette,label:palette.name,raw,primary,secondary,tertiary,background:palette.background};
  }
  function apply(){
    const html=document.documentElement;const effectiveReducedMotion=prefersReducedMotion();
    html.classList.toggle('deck-v205-low-power',Boolean(preferences.lowPower));
    html.classList.toggle('deck-v205-large-text',Boolean(preferences.largeText));
    html.classList.toggle('deck-v205-high-contrast',Boolean(preferences.highContrast));
    html.classList.toggle('deck-v205-reduced-motion',effectiveReducedMotion);
    html.classList.toggle('deck-v238-motion-restrained',preferences.motionMode==='restrained');
    html.classList.toggle('deck-v238-reduce-transparency',Boolean(preferences.reduceTransparency));
    html.classList.toggle('deck-v238-no-glow',Boolean(preferences.noGlow));
    html.classList.toggle('deck-v238-dyslexia-spacing',Boolean(preferences.dyslexiaSpacing));
    html.classList.toggle('deck-v238-stronger-focus',Boolean(preferences.strongerFocus));
    html.classList.toggle('deck-v240-hide-flavor',Boolean(preferences.hideFlavorText));
    html.classList.toggle('deck-v240-summary-first',Boolean(preferences.mechanicalSummaryFirst));
    html.classList.toggle('deck-v240-auto-tables',Boolean(preferences.autoExpandTables));
    html.classList.toggle('deck-v240-hide-ruleset-badges',!preferences.rulesetBadges);
    html.dataset.deckReducedMotion=effectiveReducedMotion?'true':'false';
    html.dataset.deckLowPower=preferences.lowPower?'true':'false';
    html.dataset.deckThemePalette=preferences.themePalette;
    html.dataset.deckAccentIntensity=String(preferences.accentIntensity);
    html.dataset.deckSurfaceContrast=preferences.surfaceContrast;
    html.dataset.deckGlowIntensity=preferences.glowIntensity;
    html.dataset.deckGlassTransparency=preferences.glassTransparency;
    html.dataset.deckBackgroundAmbience=preferences.backgroundAmbience;
    html.dataset.deckCardDensity=preferences.cardDensity;
    html.dataset.deckBorderStrength=preferences.borderStrength;
    html.dataset.deckShapeStyle=preferences.shapeStyle;
    html.dataset.deckFontScale=String(preferences.fontScale);
    html.dataset.deckLineHeight=preferences.lineHeight;
    html.dataset.deckRulesLayout=preferences.rulesLayout;
    html.dataset.deckMotionMode=preferences.motionMode;
    html.style.setProperty('--deck-pref-accent-intensity',String(preferences.accentIntensity));
    html.style.setProperty('--deck-pref-font-scale',String(preferences.fontScale));
    html.style.setProperty('--deck-pref-accent-saturation',`${Math.round(72+preferences.accentIntensity*28)}%`);
    applyPalette(preferences.themePalette,preferences.accentIntensity);
    applyReadingContentPreferences();
    renderSettings();
    window.dispatchEvent(new CustomEvent('deck:ui-preferences-changed',{detail:{...preferences,reducedMotion:effectiveReducedMotion,effectiveReducedMotion}}));
  }
  
  const labels=Object.freeze({
    themePalette:{'arcane-violet':'Arcane Violet'},
    surfaceContrast:{soft:'Soft',standard:'Standard',strong:'Strong'},
    glowIntensity:{none:'None',subtle:'Subtle',standard:'Standard',strong:'Strong'},
    glassTransparency:{opaque:'Opaque',reduced:'Reduced',standard:'Standard',clear:'Clear'},
    backgroundAmbience:{none:'None',subtle:'Subtle',standard:'Standard',strong:'Strong'},
    cardDensity:{compact:'Compact',comfortable:'Comfortable',spacious:'Spacious'},
    borderStrength:{subtle:'Subtle',standard:'Standard',strong:'Strong'},
    shapeStyle:{rounded:'Rounded',compact:'Compact'},
    lineHeight:{compact:'Compact',comfortable:'Comfortable',relaxed:'Relaxed'},
    rulesLayout:{compact:'Compact',comfortable:'Comfortable'},
    motionMode:{full:'Full',restrained:'Restrained',none:'None'}
  });
  function esc(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
  function switchMarkup(key,title,description){return `<button type="button" class="deck-v205-settings-row deck-v240-setting-switch" role="switch" data-v205-setting="${esc(key)}"><span class="deck-v205-settings-copy"><strong>${esc(title)}</strong><small>${esc(description)}</small></span><span class="deck-v205-switch" aria-hidden="true"><em></em></span></button>`;}
  function selectMarkup(key,title,description){const options=(enumSettings[key]||[]).map(value=>`<option value="${esc(value)}">${esc(labels[key]?.[value]||value)}</option>`).join('');return `<label class="deck-v240-setting-control"><span class="deck-v205-settings-copy"><strong>${esc(title)}</strong><small>${esc(description)}</small></span><select data-v240-setting-select="${esc(key)}" aria-label="${esc(title)}">${options}</select></label>`;}
  function rangeMarkup(key,title,description,min,max,step){return `<label class="deck-v240-setting-control deck-v240-setting-range"><span class="deck-v205-settings-copy"><strong>${esc(title)}</strong><small>${esc(description)}</small></span><span class="deck-v240-range-line"><input type="range" min="${min}" max="${max}" step="${step}" data-v240-setting-range="${esc(key)}" aria-label="${esc(title)}"><output data-v240-setting-output="${esc(key)}"></output></span></label>`;}
  function sectionMarkup(title,description,contents,open=true){return `<details class="deck-v240-settings-section" ${open?'open':''}><summary><span><strong>${esc(title)}</strong><small>${esc(description)}</small></span><span class="deck-v240-section-chevron" aria-hidden="true">⌄</span></summary><div class="deck-v240-settings-section-body">${contents}</div></details>`;}
  function applyReadingContentPreferences(){
    if(!preferences.autoExpandTables)return;
    document.querySelectorAll('details').forEach(detail=>{if(detail.querySelector('table')&&!detail.open)detail.open=true;});
  }
  function artworkOfflineMarkup(){
    const download=window.DeckRelease.hosted?`<div class="deck-artwork-offline-actions">
      <p class="deck-offline-summary" data-deck-offline-summary>Checking offline storage…</p>
      <button class="button" type="button" data-deck-download-reference>Download rules text</button>
      <button class="button" type="button" data-deck-download-artwork>Download all artwork</button>
      <button class="button" type="button" data-deck-clear-artwork>Remove downloaded artwork</button>
      <button class="button" type="button" data-deck-clean-cache>Clear old app files</button>
      <p role="status" data-deck-artwork-status></p>
    </div>`:'';
    return sectionMarkup('Artwork & offline use','Hosted images and the complete standalone HTML file.',`<dl class="deck-artwork-offline-help">
      <dt>Hosted app</dt><dd>Core rules are prepared on first launch. Class reference text and images are saved as you use them. Download all artwork while online to make scenes and cards available without a connection.</dd>
      <dt>Saved artwork</dt><dd>Offline access depends on what the browser keeps on this device. If the selected Home scene is unavailable, the app can show another saved scene.</dd>
      <dt>Standalone HTML</dt><dd>The single-file release includes all built-in artwork. For characters, local edits and uploaded images, use Data &amp; Recovery to make a backup.</dd>
    </dl>${download}`,false);
  }
  function ensureSettingsDialog(){
    let dialog=document.getElementById('deckV205SettingsDialog');if(dialog)return dialog;
    const appearance=[
      `<fieldset class="deck-v240-accent-controls"><legend>Interface color</legend><div class="deck-v240-accent-sample"><span data-v240-accent-swatch role="img" aria-label="Selected interface color"></span><output data-v240-accent-hex></output><small>Controls and text adjust for readability.</small></div>${rangeMarkup('accentHue','Hue','',0,360,1)}${rangeMarkup('accentSaturation','Saturation','',0,100,1)}${rangeMarkup('accentBrightness','Brightness','',0,100,1)}</fieldset>`,
      rangeMarkup('accentIntensity','Accent intensity','Adjust how strongly branded accents are expressed.',0,1.5,.05),
      selectMarkup('surfaceContrast','Surface contrast','Change separation between background, panels, and raised surfaces.'),
      selectMarkup('glowIntensity','Glow intensity','Control decorative glows without changing semantic feedback.'),
      selectMarkup('glassTransparency','Glass transparency','Adjust translucency and backdrop blur on floating surfaces.'),
      selectMarkup('backgroundAmbience','Background ambience','Control the strength of decorative background atmosphere.'),
      selectMarkup('borderStrength','Border strength','Change ordinary outline visibility without altering focus rings.'),
      selectMarkup('shapeStyle','Shape style','Use the rounded hierarchy or a tighter compact shape system.')
    ].join('');
    const reading=[
      rangeMarkup('fontScale','Reading text size','Adjust reading size without changing your spacing setting.',.85,1.35,.05),
      selectMarkup('cardDensity','Interface spacing','Compact, comfortable, or spacious. Text size stays unchanged.'),
      selectMarkup('lineHeight','Line height','Choose compact, comfortable, or relaxed reading spacing.'),
      selectMarkup('rulesLayout','Rules layout','Adjust rules surfaces for compact scanning or comfortable reading.'),
      switchMarkup('hideFlavorText','Hide flavor text by default','Hide content explicitly marked as narrative flavor while retaining mechanics.'),
      switchMarkup('mechanicalSummaryFirst','Mechanical summary first','Prioritize semantically identified mechanical summaries when available.'),
      switchMarkup('autoExpandTables','Expand rules tables automatically','Open collapsible rules tables when they are rendered.'),
      switchMarkup('rulesetBadges','Show ruleset badges','Show 2014 and 2024 ruleset indicators in supported reference surfaces.')
    ].join('');
    const motion=[
      selectMarkup('motionMode','Motion level','Full keeps expressive motion, Restrained shortens it, and None removes nonessential movement.'),
      switchMarkup('reducedMotion','Reduced Motion override','Force minimal movement regardless of the selected motion level or device setting.'),
      switchMarkup('lowPower','Low Power Mode','Reduce blur, particles, and GPU-heavy effects without automatically changing the motion preference.')
    ].join('');
    const accessibility=[
      switchMarkup('largeText','Larger Text','Enlarge the interface as before. This also combines with Reading text size.'),
      switchMarkup('highContrast','High Contrast','Strengthen text, surfaces, controls, and outlines.'),
      switchMarkup('reduceTransparency','Reduce Transparency','Replace translucent glass with more opaque, stable surfaces.'),
      switchMarkup('noGlow','No Glow','Remove decorative glow while retaining borders, elevation, and semantic colors.'),
      switchMarkup('dyslexiaSpacing','Dyslexia-friendly spacing','Increase line, word, and character spacing on reading surfaces.'),
      switchMarkup('strongerFocus','Stronger focus','Use a larger, higher-contrast keyboard focus indicator.')
    ].join('');
    dialog=document.createElement('dialog');dialog.id='deckV205SettingsDialog';dialog.setAttribute('aria-labelledby','deckV205SettingsTitle');dialog.className='deck-v205-surface deck-v240-settings-dialog';
    dialog.innerHTML=`<div class="deck-v205-settings-shell"><header class="deck-v205-settings-head"><h2 id="deckV205SettingsTitle">Settings</h2><button class="button" type="button" data-deck-fullscreen hidden>Full screen</button><button class="button" type="button" data-deck-open-recovery>Data &amp; Recovery</button></header><nav id="deckV431SettingsChoices" class="deck-v431-settings-choices deck-v418-settings-tabs" role="tablist" aria-label="Settings sections" hidden><button type="button" role="tab" data-v418-settings-tab="appearance" aria-selected="true">Appearance</button><button type="button" role="tab" data-v418-settings-tab="reading" aria-selected="false">Reading</button><button type="button" role="tab" data-v418-settings-tab="more" aria-selected="false">Utilities</button></nav><div class="deck-v205-settings-preview" data-v205-settings-preview></div><div class="deck-v205-settings-body"><div class="deck-v418-settings-view" data-v418-settings-view="appearance" role="tabpanel">${sectionMarkup('Appearance','Color, surfaces, density, motion, and performance.',appearance+motion,true)}</div><div class="deck-v418-settings-view" data-v418-settings-view="reading" role="tabpanel" hidden>${sectionMarkup('Reading & Accessibility','Reading, contrast, spacing, and focus support.',reading+accessibility,true)}</div><div class="deck-v418-settings-view" data-v418-settings-view="more" role="tabpanel" hidden>${artworkOfflineMarkup()}<section class="deck-v407-settings-destination" aria-label="Data and Recovery"><div><strong>Data & Recovery</strong><small>Local saves, recovery snapshots, export, and import.</small></div><button type="button" data-v407-settings-action="data">Open</button></section><section class="deck-v407-settings-destination" aria-label="DM Mode"><div><strong>DM Mode</strong><small>Edit this app on this device. Changes stay local.</small></div><button type="button" data-v407-settings-action="dm">Open</button></section><section class="deck-v407-settings-destination" aria-label="Favorites"><div><strong>Favorites</strong><small>Filter the active rules page.</small></div><button type="button" data-v407-settings-action="favorites">Open</button></section><section class="deck-v407-settings-destination" aria-label="Performance sample"><div><strong>Performance sample</strong><small>Record 10 seconds of interactions, then download measurements. No recording runs in the background.</small><input id="deckPerformanceLabel" type="text" placeholder="Search, spells, or long session" aria-label="Performance sample label" maxlength="80"></div><button type="button" data-deck-performance-sample>Record</button></section><div class="deck-v205-settings-status"><span>Effective motion behavior</span><b id="deckV205MotionStatus">Full motion</b></div></div></div><footer class="deck-v205-settings-foot"><button type="button" class="button button--ghost" data-v431-settings-more aria-expanded="false" aria-controls="deckV431SettingsChoices">More</button><button type="button" class="button button--ghost" data-v240-settings-reset>Reset defaults</button><button type="button" class="button" data-v205-settings-close>Done</button></footer></div>`;
    document.body.append(dialog);prepareDialog(dialog);
    dialog.addEventListener('click',event=>{if(window.DeckOverlays?.isBackdropEvent?.(event,dialog))window.DeckOverlays?.close?.(dialog,{reason:'backdrop'})||closeSettings(dialog);});
    const fullscreen=dialog.querySelector('[data-deck-fullscreen]');
    const installedFullscreen=matchMedia('(display-mode: fullscreen)');
    const syncFullscreen=()=>{
      fullscreen.hidden=!document.fullscreenEnabled||(!document.fullscreenElement&&installedFullscreen.matches);
      fullscreen.textContent=document.fullscreenElement?'Exit full screen':'Full screen';
    };
    fullscreen.addEventListener('click',async()=>{
      try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      }catch(_){window.DeckNotifications.show('Full screen is unavailable in this window.');}
    });
    document.addEventListener('fullscreenchange',syncFullscreen);
    installedFullscreen.addEventListener?.('change',syncFullscreen);
    syncFullscreen();
    return dialog;
  }
  function renderSettings(){
    const dialog=document.getElementById('deckV205SettingsDialog');if(!dialog)return;
    dialog.querySelectorAll('[data-v205-setting]').forEach(button=>{const key=button.dataset.v205Setting;const on=Boolean(preferences[key]);button.setAttribute('aria-checked',String(on));const label=button.querySelector('.deck-v205-switch em');if(label)label.textContent=on?'On':'Off';});
    dialog.querySelectorAll('[data-v240-setting-select]').forEach(select=>{const key=select.dataset.v240SettingSelect;if(key in preferences&&select.value!==String(preferences[key]))select.value=String(preferences[key]);});
    dialog.querySelectorAll('[data-v240-setting-range]').forEach(input=>{const key=input.dataset.v240SettingRange;const value=Number(preferences[key]);if(Number(input.value)!==value)input.value=String(value);syncRangeProgress(input,key,value);const output=dialog.querySelector(`[data-v240-setting-output="${key}"]`);if(output)output.textContent=settingOutput(key,value);});
    const status=dialog.querySelector('#deckV205MotionStatus');if(status){const device=reducedMedia.matches;status.textContent=preferences.reducedMotion?'Reduced Motion override':preferences.motionMode==='none'?'No motion':device?'Device reduced motion':preferences.motionMode==='restrained'?'Restrained motion':'Full motion';}
    dialog.dataset.previewPalette=preferences.themePalette;
    syncAccentSwatch(hsvToHex(preferences.accentHue,preferences.accentSaturation,preferences.accentBrightness));
  }
  function selectSettingsTab(dialog,view){
    if(!dialog||!['appearance','reading','more'].includes(view))return;
    dialog.querySelectorAll('[data-v418-settings-tab]').forEach(tab=>{const selected=tab.dataset.v418SettingsTab===view;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;});
    dialog.querySelectorAll('[data-v418-settings-view]').forEach(panel=>panel.hidden=panel.dataset.v418SettingsView!==view);
    const preview=dialog.querySelector('[data-v205-settings-preview]');if(preview)preview.hidden=view!=='appearance';
    dialog.querySelector('.deck-v205-settings-body')?.scrollTo?.({top:0,behavior:'instant'});
  }
  function closeSettings(dialog){flushPreferences();if(!dialog?.open)return;closeAnchoredDialog(dialog);}
  function openSettings(opener){
    const dialog=ensureSettingsDialog();
    const choices=dialog.querySelector('.deck-v431-settings-choices');if(choices)choices.hidden=true;
    dialog.querySelector('[data-v431-settings-more]')?.setAttribute('aria-expanded','false');
    const launcher=opener||document.activeElement,origin=rectOf(launcher);
    const source=launcher?.closest?.('dialog');
    const focusTarget=source?.open?window.DeckOverlays?.register?.(source)?.opener||launcher:launcher;
    if(source&&source!==dialog&&source.open)window.DeckOverlays?.close?.(source,{reason:'settings'});
    window.DeckOverlays?.register?.(dialog,{kind:'settings',close:closeSettings});
    renderSettings();
    selectSettingsTab(dialog,dialog.dataset.v418SelectedTab||'appearance');
    const body=dialog.querySelector('.deck-v205-settings-body');
    dialog.scrollTop=0;if(body)body.scrollTop=0;
    if(!dialog.open){
      beforeDialogOpen(dialog);
      if(!window.DeckOverlays?.open?.(dialog,{kind:'settings',opener:focusTarget,initialFocus:dialog.querySelector('[data-v205-settings-close]')}))dialog.showModal();
      openAnchoredDialog(dialog,launcher,{origin,restoreFocus:focusTarget});
    }
    requestAnimationFrame(()=>{
      dialog.scrollTop=0;if(body)body.scrollTop=0;
      afterDialogOpen(dialog);
      window.dispatchEvent(new CustomEvent('deck:settings-rendered',{detail:{dialog}}));
    });
  }
  function ensureLaunchers(){
    const button=document.getElementById('deckV205SettingsButton');if(button){button.classList.add('deck-v205-settings-launch');button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','deckV205SettingsDialog');}
  }
  function prepareDialog(dialog){
    if(!(dialog instanceof HTMLDialogElement))return dialog;
    dialog.classList.add('deck-v205-surface');
    if(['deckV203QuickView','deckV204MoreDialog'].includes(dialog.id))dialog.classList.add('deck-v205-sheet');
    if(!dialog.hasAttribute('aria-modal'))dialog.setAttribute('aria-modal','true');
    if(dialog.dataset.v205Prepared)return dialog;
    dialog.dataset.v205Prepared='true';
    dialog.querySelectorAll('button').forEach(button=>{const text=(button.textContent||'').trim();if(/^[×✕x]$/i.test(text)){button.classList.add('deck-v205-icon-button');button.innerHTML=icon('close');if(!button.getAttribute('aria-label'))button.setAttribute('aria-label','Close');}});
    dialog.addEventListener('close',()=>afterDialogClose(dialog));
    return dialog;
  }
  function beforeDialogOpen(dialog,{modal=true}={}){prepareDialog(dialog);dialog.setAttribute('aria-modal',String(modal));dialog.setAttribute('aria-hidden','false');openers.set(dialog,document.activeElement instanceof HTMLElement?document.activeElement:null);}
  function focusable(surface){if(window.DeckOverlays?.focusableItems)return window.DeckOverlays.focusableItems(surface);return [...surface.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(el=>!el.hidden&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');}
  function afterDialogOpen(dialog){prepareDialog(dialog);requestAnimationFrame(()=>{if(!dialog.open)return;const current=document.activeElement;if(current&&dialog.contains(current))return;const target=dialog.querySelector('[autofocus]')||focusable(dialog)[0];target?.focus?.({preventScroll:true});});}
  function afterDialogClose(dialog){if(dialog.id==='deckV205SettingsDialog')flushPreferences();const record=anchoredDialogs.get(dialog);if(record){record.animation?.cancel();record.animation=null;record.closing=false;}const opener=openers.get(dialog);openers.delete(dialog);if(window.DeckOverlays?.restoreFocus)window.DeckOverlays.restoreFocus(opener);else requestAnimationFrame(()=>{if(opener?.isConnected)opener.focus?.({preventScroll:true});});}
  function isVisible(el){if(!el||el.hidden||el.getAttribute('aria-hidden')==='true')return false;const style=getComputedStyle(el);return style.display!=='none'&&style.visibility!=='hidden'&&el.getClientRects().length>0;}
  function activeSurface(){return [...document.querySelectorAll('dialog[open]')].pop()||[...document.querySelectorAll('.deck-modal-backdrop.is-open,.character-feature-modal-backdrop-v97,.hbc-update-backdrop')].filter(isVisible).pop()||null;}
  function trapSurfaceFocus(event){if(event.key!=='Tab'||event.defaultPrevented||window.DeckOverlays?.top?.())return;const surface=activeSurface();if(!surface)return;const items=focusable(surface);if(!items.length){event.preventDefault();surface.focus?.();return;}const first=items[0],last=items.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
  function rootFor(node){return node?.closest?.(roots)||null;}
  function triggerFor(root){return root?.querySelector?.(triggerSelector)||null;}
  function menuFor(root,trigger){const controlled=trigger?.getAttribute('aria-controls');return (controlled&&document.getElementById(controlled))||root?.querySelector?.(menuSelector)||null;}
  function optionsFor(menu){return [...(menu?.querySelectorAll?.(optionSelector)||[])].filter(option=>!option.disabled&&option.getAttribute('aria-disabled')!=='true'&&isVisible(option));}
  function prepareDropdown(root){
    if(!root)return null;const trigger=triggerFor(root),menu=menuFor(root,trigger);if(!trigger||!menu)return null;
    if(!menu.id)menu.id=`deckV205DropdownMenu${++dropdownUid}`;
    trigger.setAttribute('aria-controls',menu.id);
    if(!trigger.hasAttribute('aria-haspopup'))trigger.setAttribute('aria-haspopup',menu.getAttribute('role')==='menu'?'menu':'listbox');
    optionsFor(menu).forEach(option=>{if(!option.hasAttribute('role'))option.setAttribute('role',menu.getAttribute('role')==='menu'?'menuitem':'option');});
    return {root,trigger,menu};
  }
  function setRoving(menu,preferred){const options=optionsFor(menu);if(!options.length)return null;let target=preferred&&options.includes(preferred)?preferred:options.find(option=>option.getAttribute('aria-selected')==='true'||option.classList.contains('is-selected'))||options[0];options.forEach(option=>option.tabIndex=option===target?0:-1);return target;}
  function openDropdown(parts,targetMode='selected'){
    const {trigger,menu}=parts;
    const focusTarget=()=>{const options=optionsFor(menu);const selected=options.find(option=>option.getAttribute('aria-selected')==='true'||option.classList.contains('is-selected'));const preferred=targetMode==='last'?options.at(-1):targetMode==='first'?options[0]:selected||options[0];const target=setRoving(menu,preferred);target?.focus?.({preventScroll:true});return Boolean(target);};
    if(trigger.getAttribute('aria-expanded')!=='true')trigger.click();
    parts.root.classList.add('is-open');menu.classList.remove('hidden');menu.style.setProperty('visibility','visible','important');menu.style.setProperty('pointer-events','auto','important');trigger.setAttribute('aria-expanded','true');
    if(!focusTarget())requestAnimationFrame(()=>{if(!focusTarget())requestAnimationFrame(focusTarget);});
    else requestAnimationFrame(()=>{if(document.activeElement===trigger&&!focusTarget())requestAnimationFrame(focusTarget);});
  }
  function closeDropdown(parts,returnFocus=true){
    const {root,trigger,menu}=parts;
    if(trigger.getAttribute('aria-expanded')==='true')trigger.click();
    root.classList.remove('is-open');trigger.setAttribute('aria-expanded','false');menu.style.removeProperty('visibility');menu.style.removeProperty('pointer-events');if(menu.matches('.character-custom-select__menu'))menu.classList.add('hidden');
    if(returnFocus)trigger.focus?.({preventScroll:true});
  }
  function moveOption(menu,current,delta){const options=optionsFor(menu);if(!options.length)return;let index=Math.max(0,options.indexOf(current));index=(index+delta+options.length)%options.length;setRoving(menu,options[index])?.focus?.({preventScroll:true});}
  function handleDropdownKeyboard(event){
    if(event.target.closest?.('.deck-v189-character-dropdown[data-deck-select-menu-v329],.multi-picker__button,.level-picker__button,.build-slot-picker__button,.top-page-picker__button,.v89-tool-select__button,.export-menu__button')&&window.DeckCharacterSelectV329)return;
    const trigger=event.target.closest?.(triggerSelector);if(trigger){const parts=prepareDropdown(rootFor(trigger));if(!parts)return;if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();openDropdown(parts,event.key==='ArrowUp'||event.key==='End'?'last':'first');return;}if(event.key==='Enter'||event.key===' '){event.preventDefault();openDropdown(parts,'selected');return;}return;}
    const option=event.target.closest?.(optionSelector);if(!option)return;const parts=prepareDropdown(rootFor(option));if(!parts)return;
    if(event.key==='ArrowDown'){event.preventDefault();moveOption(parts.menu,option,1);}else if(event.key==='ArrowUp'){event.preventDefault();moveOption(parts.menu,option,-1);}else if(event.key==='Home'){event.preventDefault();setRoving(parts.menu,optionsFor(parts.menu)[0])?.focus?.({preventScroll:true});}else if(event.key==='End'){event.preventDefault();setRoving(parts.menu,optionsFor(parts.menu).at(-1))?.focus?.({preventScroll:true});}else if(event.key==='Enter'||event.key===' '){event.preventDefault();option.click();requestAnimationFrame(()=>{parts.root.classList.remove('is-open');parts.trigger.setAttribute('aria-expanded','false');parts.menu.style.removeProperty('visibility');parts.menu.style.removeProperty('pointer-events');if(parts.menu.matches('.character-custom-select__menu'))parts.menu.classList.add('hidden');parts.trigger.focus?.({preventScroll:true});});}else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeDropdown(parts,true);}else if(event.key==='Tab'){closeDropdown(parts,false);}
  }
  function prepareAll(){document.querySelectorAll('dialog').forEach(prepareDialog);document.querySelectorAll(roots).forEach(prepareDropdown);ensureLaunchers();}
  function handleClick(event){
    const settingsTab=event.target.closest?.('#deckV205SettingsDialog [data-v418-settings-tab]');
    if(settingsTab){event.preventDefault();const dialog=settingsTab.closest('dialog');dialog.dataset.v418SelectedTab=settingsTab.dataset.v418SettingsTab;selectSettingsTab(dialog,settingsTab.dataset.v418SettingsTab);const choices=dialog.querySelector('.deck-v431-settings-choices'),more=dialog.querySelector('[data-v431-settings-more]');if(choices){choices.hidden=true;more?.setAttribute('aria-expanded','false');}more?.focus?.({preventScroll:true});return;}
    const settingsMore=event.target.closest?.('[data-v431-settings-more]');
    if(settingsMore){event.preventDefault();const choices=settingsMore.closest('dialog')?.querySelector('.deck-v431-settings-choices');if(choices){choices.hidden=!choices.hidden;settingsMore.setAttribute('aria-expanded',String(!choices.hidden));if(!choices.hidden)choices.querySelector('[aria-selected="true"]')?.focus?.({preventScroll:true});}return;}
    const settingsTrigger=event.target.closest?.('#deckV205SettingsButton,.deck-v205-settings-launch');if(settingsTrigger){event.preventDefault();openSettings(settingsTrigger);return;}
    if(event.target.closest?.('[data-v205-settings-close]')){const dialog=document.getElementById('deckV205SettingsDialog');window.DeckOverlays?.close?.(dialog,{reason:'button'})||closeSettings(dialog);return;}
    const destination=event.target.closest?.('[data-v407-settings-action]');if(destination){event.preventDefault();const action=destination.dataset.v407SettingsAction,dialog=document.getElementById('deckV205SettingsDialog');dialog?.addEventListener('close',()=>requestAnimationFrame(()=>{window.DeckMobileShellV204?.handleAction?.(action,window.DeckOverlays?.register?.(dialog)?.opener);}),{once:true});window.DeckOverlays?.close?.(dialog,{reason:'destination'})||closeSettings(dialog);return;}
    const setting=event.target.closest?.('[data-v205-setting]');if(setting){const key=setting.dataset.v205Setting;if(toggleSettings.has(key)){setPreferences({[key]:!preferences[key]});}return;}
    if(event.target.closest?.('[data-v240-settings-reset]')){resetPreferences();return;}
    requestAnimationFrame(()=>document.querySelectorAll('dialog[open]').forEach(prepareDialog));
  }
  function boot(){ensureSettingsDialog();ensureLaunchers();prepareAll();apply();}
  document.addEventListener('keydown',handleDropdownKeyboard,true);
  document.addEventListener('keydown',event=>{
    const tab=event.target.closest?.('#deckV205SettingsDialog [data-v418-settings-tab]');
    if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();const tabs=[...tab.parentElement.querySelectorAll('[data-v418-settings-tab]')];
    const index=event.key==='Home'?0:event.key==='End'?tabs.length-1:(tabs.indexOf(tab)+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
    tabs[index]?.click();tabs[index]?.focus({preventScroll:true});
  },true);
  document.addEventListener('keydown',trapSurfaceFocus,true);
  document.addEventListener('focusin',event=>prepareDropdown(rootFor(event.target)),true);
  document.addEventListener('click',handleClick,false);
  document.addEventListener('change',event=>{const select=event.target.closest?.('[data-v240-setting-select]');if(select){const key=select.dataset.v240SettingSelect;if(enumSettings[key]?.includes(select.value))setPreferences({[key]:select.value});return;}const range=event.target.closest?.('[data-v240-setting-range]');if(range){const key=range.dataset.v240SettingRange;if(key in numericSettings)setPreferences({[key]:Number(range.value)});}},false);
  document.addEventListener('input',event=>{const range=event.target.closest?.('[data-v240-setting-range]');if(!range)return;const key=range.dataset.v240SettingRange;if(!(key in numericSettings))return;preferences=normalizePreferences({...preferences,[key]:Number(range.value)});preferenceDirty=true;previewPreferences();},false);
  window.addEventListener('pagehide',flushPreferences);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flushPreferences();});
  reducedMedia.addEventListener?.('change',apply);
  window.DeckUIV205={motion,icon,openSettings,prepareDialog,beforeDialogOpen,afterDialogOpen,afterDialogClose,openAnchoredDialog,closeAnchoredDialog,prefersReducedMotion,getPreferences:()=>({...preferences}),getPreferenceDefaults:()=>({...defaults}),getPreferenceSchemaVersion:()=>PREFERENCE_SCHEMA_VERSION,getPalettes:()=>JSON.parse(JSON.stringify(paletteDefinitions)),setPreferences,resetPreferences,flushPreferences,applyPalette,apply};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
