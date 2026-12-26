(() => {
  // src/search-intent.js
  var goalPatterns = [
    ["unlock", /\b(?:unlock|open|bypass) (?:a |an? |the )?(?:locked (?:door|chest|box)|lock)\b/, "Opens a lock"],
    ["underwater", /\b(?:breathe|breathing) (?:underwater|under water)\b/, "Breathing underwater"],
    ["flight", /\b(?:let(?:s)? (?:me|us)|give me|help me|i can|allow me to|make me) (?:fly|flight|a fly speed)\b/, "Grants flight"],
    ["teleport", /\bteleport(?:ation)?(?: (?:me|myself))?(?: away)?\b/, "Teleports the caster"],
    ["healAlly", /\bheal(?:ing)? (?:an? |my |the )?(?:ally|friend|teammate|another creature)\b/, "Restores an ally\u2019s hit points"],
    ["revive", /\b(?:bring (?:back|.{1,35} back) (?:from the dead|to life)|raise (?:the )?dead|return .{1,30} to life|reviv(?:e|ing) (?:the |an? |my )?(?:dead|fallen|friend|ally))\b/, "Returns a dead creature to life"],
    ["recover", /\b(?:pick|get|bring) (?:\w+ ){1,6}(?:up from (?:zero|0)|back on (?:their|his|her) feet)\b|\b(?:heal|help|wake|save) (?:\w+ ){0,7}(?:at (?:zero|0) (?:hp|hit points)|unconscious|downed|dying)\b|\b(?:heal|healing) (?:a |my |an )?(?:downed|unconscious|dying)(?: \w+){0,4}\b/, "Restores hit points to a creature at 0 HP"],
    ["interrupt", /\b(?:interrupt\w*|counter\w*|cancel\w*|shut down|stop\w*) (?:\w+ ){0,7}(?:spellcasting|caster|cast(?:ing)?|spells?)\b/, "Interrupts or blocks spellcasting"],
    ["reveal", /\b(?:reveal|expose|find|see|spot|uncover)(?:s|ing)? (?:\w+ ){0,5}(?:invisible|invisibility)\b/, "Reveals invisible creatures or objects"],
    ["buffer", /\b(?:buffer|cushion) (?:of |against |from )?(?:hp|hit points|damage)\b|\b(?:give|grant|gain|get|provides?) (?:\w+ ){0,6}(?:temp(?:orary)? hp|temporary hit points)\b/, "Grants temporary hit points"],
    ["dispel", /\b(?:remove|strip|end|dispel|get rid of) (?:\w+ ){0,5}(?:ongoing|active|existing) (?:magical effects?|magic|spells?)\b/, "Ends an active spell or magical effect"],
    ["remote", /\b(?:heal|healing|restore|restoring) (?:\w+ ){0,9}(?:from (?:far|a distance|across)|without (?:being (?:next to|beside)|touching)|at (?:a )?(?:distance|range))\b/, "Heals at a distance"]
  ];
  var intentFiller = /\b(?:someone|somebody|anyone|friend|ally|teammate|fallen|thing|temporarily|people|what|can|could|would|works?|able|downed|dying|unconscious|already|instead|actually|anyone|nearby|near|beside|within|the|me|my|us|foe|opponent|hostile|help|want)\b/g;
  function phraseGoals(input) {
    const goals = [];
    let rest = input;
    for (const [key, pattern, label] of goalPatterns) {
      if (key === "teleport" && (!/\b(?:me|i|myself|away|bonus action|escape)\b/.test(input) || /\b(?:ally|friend|creature|object|enemy|target|prevent|stop|block)\b/.test(input))) continue;
      if (pattern.test(input)) {
        goals.push({ key, label });
        rest = rest.replace(pattern, " ");
      }
    }
    return { goals, rest: goals.length ? rest.replace(intentFiller, " ") : rest };
  }
  var cache = /* @__PURE__ */ new WeakMap();
  function spellTraits(variant) {
    const body = String(variant.body || variant.description || "").toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ");
    const cached = cache.get(variant);
    if (cached?.body === body) return cached.result;
    const range = String(variant.range || "").toLowerCase();
    const heal = body.split(/[.!?;]/).some((clause) => /\b(?:regains?|restores?|restoring|heal(?:s|ed)?)\b.{0,110}\bhit points\b/.test(clause) && !/\b(?:cant|cannot|doesnt|unable to|prevents? .{0,30}from|no longer) (?:regain|restore)|temporary hit points/.test(clause));
    const immediateHeal = heal && !/\b(?:the )?maximum number of hit points possible from any healing\b|instead of rolling.{0,40}restore hit points/.test(body);
    const temp = /\b(?:gain(?:s)?|grant(?:s)?|give(?:s)?|receives?|provides?|gets?) (?:[^.!?]{0,65})\btemporary hit points\b/.test(body);
    const revive = /\b(?:died|dead|death|killed)\b/.test(body) && (/\b(?:returns? (?:to life|.{0,40} to life)|restore\w* .{0,40} to life|brings? .{0,40} back to life|is revived with all|reviv(?:e|es) with \d+ hit points?)\b/.test(body) || /\b(?:new body|living body)\b.{0,75}\bsoul\b/.test(body));
    const recover = immediateHeal && !revive && !/\b(?:only (?:on |affects? )?yourself|start of (?:its|your|the target.s) next turn)\b/.test(body) && !/^self\b/.test(range) && !/\b(?:restores? no hit points|must have at least 1 hit point)\b/.test(body);
    const remote = recover && /(?:\d+\s*(?:feet|ft|mile)|sight)/.test(range) && !/^touch\b/.test(range) && !/\b(?:spectral|another creature) (?:can|must) touch\b/.test(body);
    const interrupt = /\b(?:interrupt\w* [^.!?]{0,55}(?:casting|spell)|(?:its|the triggering|the targets) spell (?:fails|is countered|has no effect)|(?:cannot|cant) cast spells? (?:with|that (?:require|have|include))|(?:impossible|unable) to cast (?:a |any )?spell\w* with)\b/.test(body);
    const reveal = /\b(?:you|your allies|the target|a creature you touch) (?:can |may |also )?(?:see|detect) (?:invisib\w*|creatures? and objects? that have the invisible condition)\b|\b(?:invisib\w* creatures? and objects?|invisib\w* creatures?) (?:appear|are|become) visible\b|\b(?:cant|cannot|gains? no) (?:benefit from|benefit from the) (?:the )?invisible condition\b|\b(?:you|the target|a creature|creature you touch|target creature) (?:gain\w*|receive\w*|has|have) truesight\b/.test(body);
    const dispel = /\b(?:ongoing spell|spell of level|spell on the target)\b[^.!?]{0,68}\b(?:ends|is dispelled|is ended)\b|\b(?:ends?|dispels?) (?:one|all|any|an? |the )[^.!?]{0,42}\b(?:ongoing spell|magic effect|magical effect|spell of)\b/.test(body);
    const tags = [];
    if (heal) tags.push("healing");
    if (temp || /\b(?:bonus to ac|gain\w* .{0,18} bonus to ac|incoming damage|reduce\w* .{0,22} damage)\b/.test(body)) tags.push("defense");
    if (/\b(?:restrained|paralyzed|difficult terrain|speed (?:is |becomes )?(?:0|zero|halved)|cannot (?:take actions|move)|incapacitated)\b/.test(body)) tags.push("control");
    if (/\b(?:teleport\w*|climb(?:ing)? speed|fly(?:ing)? speed|extra movement|disengage)\b/.test(body)) tags.push("mobility");
    if (/\b(?:takes?|deals?|suffers?)\b.{0,38}\b(?:damage)\b/.test(body)) tags.push("offense");
    if (variant.ritual || reveal || interrupt || dispel || revive || /\b(?:detect magic|communicate|read any|understand .{0,30} language|advantage .{0,25} stealth|breathe underwater)\b/.test(body)) tags.push("utility");
    if (/\b(?:bonus to .{0,35}(?:attack rolls|saving throws)|advantage on .{0,35}(?:attack rolls|saving throws))\b/.test(body)) tags.push("support");
    const unlock = /\b(?:becomes? unlocked|unlocks? (?:a|the|one) (?:door|lock|object)|is unlocked)\b/.test(body);
    const underwater = /\b(?:you (?:can |may )?breathe (?:both air and water|underwater)|ability to breathe underwater|receives enough breathable air|can breathe (?:air and water|underwater))\b/.test(body) && !/^choose .{0,55}summon/.test(body);
    const flight = /\b(?:you|the target|a creature|that creature) (?:also )?(?:gain\w*|ha(?:s|ve)|get\w*) (?:a |an? |the )?(?:\d+-foot )?(?:fly(?:ing)? speed|ability to fly)\b|\b(?:gain|grant) (?:a )?(?:\d+-foot )?fly(?:ing)? speed\b|\btargets only method of movement is a fly speed\b/.test(body);
    const teleport = /\b(?:you (?:can |may |then |instantly )?teleport|teleport yourself)\b|^teleport to\b/.test(body);
    const healAlly = recover && !/\b(?:you regain|the steed regains|repair the duplicate|whenever you cast a spell that restores|restores your bonded mount|to repair it|healed inside by a spell|heal your wounds)\b/.test(body) && /\b(?:creatures?|targets?|allies|ally)\b/.test(body);
    const result = { unlock, underwater, flight, teleport, healAlly, revive, recover, interrupt, reveal, buffer: temp, dispel, remote, tags };
    cache.set(variant, { body, result });
    return result;
  }

  // src/smart-search.js
  var vocabulary = Object.freeze({ kinds: ["all", "spell", "feat", "condition", "rule", "weapon", "gear", "tactic", "feature", "class", "subclass"], damage: ["Acid", "Bludgeoning", "Cold", "Fire", "Force", "Lightning", "Necrotic", "Piercing", "Poison", "Psychic", "Radiant", "Slashing", "Thunder"], saves: ["STR", "DEX", "CON", "INT", "WIS", "CHA"], schools: ["Abjuration", "Conjuration", "Divination", "Enchantment", "Evocation", "Illusion", "Necromancy", "Transmutation"], classes: ["Artificer", "Barbarian", "Bard", "Cleric", "Druid", "Fighter", "Monk", "Paladin", "Ranger", "Rogue", "Sorcerer", "Warlock", "Wizard"] });
  var normalCache = /* @__PURE__ */ new Map();
  function normal(s) {
    const raw = String(s ?? "");
    if (normalCache.has(raw)) return normalCache.get(raw);
    const result = raw.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/5\.5e/g, "2024").replace(/\b5e\b/g, "2014").replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    if (normalCache.size >= 8192) normalCache.clear();
    normalCache.set(raw, result);
    return result;
  }
  var unique = (a) => [...new Set(a)];
  var stem = (s) => s.length > 5 && s.endsWith("ing") ? s.slice(0, -3) : s.length > 4 && s.endsWith("ed") ? s.slice(0, -2) : s.length > 3 && s.endsWith("s") && !s.endsWith("ss") ? s.slice(0, -1) : s;
  var words = (s) => normal(s).split(" ").filter(Boolean);
  var ability = { strength: "STR", str: "STR", dexterity: "DEX", dex: "DEX", constitution: "CON", con: "CON", intelligence: "INT", int: "INT", wisdom: "WIS", wis: "WIS", charisma: "CHA", cha: "CHA" };
  var stops = new Set(words("called named a an the and or of for from that which with without no not dont do does need needs require requires me show find search looking look list only all any in on to by at are is have has it they their those these please spells spell feats feat conditions condition rules rule weapons weapon equipment gear tactics tactic features feature classes class damage deals deal dealing points level levels school edition version types type saves saving throw throws enemies enemy creatures creature targets target both but need requiring needing about maintain helps help use using show me casting cast attacks attack rolls roll required what where who could would lets let please"));
  var kinds = { spell: "spell", spells: "spell", feat: "feat", feats: "feat", condition: "condition", conditions: "condition", rule: "rule", rules: "rule", weapon: "weapon", weapons: "weapon", equipment: "gear", gear: "gear", tactics: "tactic", tactic: "tactic", feature: "feature", features: "feature", subclass: "subclass", subclasses: "subclass", class: "class", classes: "class" };
  var conditionNames = ["restrained", "paralyzed", "blinded", "deafened", "poisoned", "petrified", "frightened", "stunned", "charmed", "incapacitated", "prone", "burning", "frozen", "chilled", "soaked", "bleeding", "feebleminded", "corroded", "sapped"];
  var concepts = { breathing: ["breathe", "breathing"], beneath: ["underwater", "water"], thinks: ["thought", "thoughts", "mind"], quiet: ["silence", "silent", "sound"], sneak: ["stealth", "sneak"], read: ["read", "detect"], burn: ["burn", "burning", "fire", "ignite"], burning: ["burn", "burning", "fire", "ignite"], fiery: ["fire", "burning"], flame: ["fire", "flame", "burning"], flames: ["fire", "flame", "burning"], ice: ["cold", "ice", "frozen", "chilled"], icy: ["cold", "ice", "frozen", "chilled"], frost: ["cold", "frost", "frozen", "chilled"], freeze: ["frozen", "chilled", "cold", "freeze"], frozen: ["frozen", "chilled", "cold"], shock: ["lightning", "shock"], electric: ["lightning"], fear: ["frightened", "fear"], frighten: ["frightened", "fear"], restrain: ["restrained", "restrain"], paralysis: ["paralyzed", "paralysis"], invisibility: ["invisible", "invisibility"], heal: ["healing", "heal", "restore"], heals: ["healing", "heal", "restore"], healing: ["healing", "heal", "restore"], teleport: ["teleport", "teleportation"], aoe: ["area", "sphere", "cone", "cube"], concentration: ["concentration"], conc: ["concentration"], ritual: ["ritual"] };
  var actionMap = { "bonus action": "Bonus Action", reaction: "Reaction", action: "Action" };
  function distance(a, b) {
    const aa = [...a], bb = [...b], d = Array.from({ length: aa.length + 1 }, () => Array(bb.length + 1).fill(0));
    for (let i = 0; i <= aa.length; i++) d[i][0] = i;
    for (let j = 0; j <= bb.length; j++) d[0][j] = j;
    for (let i = 1; i <= aa.length; i++) for (let j = 1; j <= bb.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (aa[i - 1] === bb[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && aa[i - 1] === bb[j - 2] && aa[i - 2] === bb[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[aa.length][bb.length];
  }
  function interpret(raw) {
    const q = { raw: String(raw || "").slice(0, 500), kind: "all", edition: "all", levels: [], classes: [], schools: [], damage: [], damageMode: "any", saves: [], actions: [], concentration: null, ritual: null, healing: null, noDamage: false, conditions: [], conditionMode: "mention", properties: [], components: [], excludedComponents: [], range: null, duration: null, excludedDamage: [], terms: [], concepts: [], labels: [] };
    let n = normal(q.raw), work = n;
    work = work.replace(/\b(?:lv|lvl)(?= \d)/g, "level").replace(/\bsav(?= |$)/g, "save").replace(/\bremoving\b/g, "remove").replace(/\bcuring\b/g, "cure").replace(/\bpreventing\b/g, "prevent").replace(/\binflicting\b/g, "inflict").replace(/\bcausing\b/g, "cause").replace(/\bkeeping\b/g, "keep").replace(/\bstopping\b/g, "stop").replace(/\bslowing\b/g, "slow");
    const remove = (pattern, fn) => {
      work = work.replace(pattern, (...a) => {
        fn?.(...a);
        return " ";
      });
    };
    const excludedEditions = /* @__PURE__ */ new Set();
    work = work.replace(/\b(?:not|rather than|instead of|except|excluding)\s+(?:the\s+)?(2014|2024)\b/g, (_, v) => {
      excludedEditions.add(v);
      return " ";
    });
    if (/\b(?:older|old|original)\b/.test(work) && /\b(?:edition|version|2014|2024)\b/.test(work)) q.edition = "2014";
    else if (/\b(?:newer|new|revised)\b/.test(work) && /\b(?:edition|version|2014|2024)\b/.test(work)) q.edition = "2024";
    remove(/\b(2014|2024)\b/g, (_, v) => {
      if (q.edition === "all" && !excludedEditions.has(v)) q.edition = v;
    });
    if (q.edition === "all" && excludedEditions.size === 1) q.edition = excludedEditions.has("2014") ? "2024" : "2014";
    const typeWords = words(work).filter((w) => kinds[w] || /^upgrades?$/.test(w));
    if (typeWords.length) q.kind = /^upgrades?$/.test(typeWords[0]) ? "gear" : kinds[typeWords[0]];
    if (/\b(?:weapon|armor|armour|equipment) upgrades?\b/.test(work)) q.kind = "gear";
    q.preferredKind = "all";
    if (q.kind === "condition" && /\b(?:remove|cure|end|stop|get rid of|give|giving|grant|granting|prevent|immunity|immune)\b.*\bconditions?\b/.test(work)) q.kind = "all";
    if (q.kind !== "all" && (/\b(?:preferably|ideally|if possible)\b/.test(work) || new RegExp("\\b(?:for|with|improve|enhance) (?:my |a |the )?" + typeWords[0] + "\\b").test(work))) {
      q.preferredKind = q.kind;
      q.kind = "all";
    }
    q.protection = [];
    q.protectionMode = "any";
    q.protectionRecipient = "beneficiary";
    q.movementRole = null;
    q.movementStrength = null;
    q.movementRecipient = "self";
    q.weaponMode = null;
    q.excludedSaves = [];
    q.support = null;
    if (q.kind === "weapon") {
      if (/\b(?:melee|close combat|fighting up close|up close|close quarters)\b/.test(work)) q.weaponMode = "melee";
      else if (/\b(?:ranged|distance fighting|attacking at range|fighting at a distance|long range)\b/.test(work)) q.weaponMode = "ranged";
      if (q.weaponMode) work = work.replace(/\b(?:melee|ranged|close combat|fighting up close|up close|close quarters|distance fighting|attacking at range|fighting at a distance|long range)\b/g, " ");
    }
    if (/\b(?:keep(?:ing)?|maintain(?:ing)?|hold(?:ing)?|los(?:e|ing)|break(?:ing)?|concentrat\w*)\b/.test(work) && /\b(?:concentrat\w*|spells? (?:going|after)|spell going)\b/.test(work) && !/(?:break|disrupt) (?:an? |the )?(?:enem|foe|opponent)/.test(work) && (q.kind === "feat" || q.kind === "all" && /\b(?:keep|maintain|holding|losing|breaking)\b/.test(work)) && !/\b(?:no|not|without) concentration\b/.test(work)) {
      q.support = "concentration";
      work = work.replace(/\b(?:keep(?:ing)?|maintain(?:ing)?|hold(?:ing)?|los(?:e|ing)|break(?:ing)?|concentrat\w*|going|after|damage|hit|hits|hurt|attacked|avoid|stop|through|taking|take|when|save|saves|saving|throws?)\b/g, " ");
    }
    work = work.replace(/\bconc\b/g, "concentration").replace(/\bscared\b|\bfearful\b/g, "frightened").replace(/\bparalysis\b/g, "paralyzed").replace(/\bblindness\b/g, "blinded").replace(/\bdeafness\b/g, "deafened");
    if (/\b(?:immunity|immune)\b/.test(work)) q.protectionMode = "immunity";
    else if (/\b(?:resistance|resistant|resist)\b/.test(work)) q.protectionMode = "resistance";
    const protectionIntent = /\b(?:resist(?:ance|ant)?|immune|immunity|protection|protect(?:s|ing)? (?:me|us|an? ally|against|from))\b/.test(work) && !/\b(?:deal|deals|dealing|inflict|inflicts|inflicting)\b/.test(work);
    if (protectionIntent && !/\b(?:ignore|bypass|overcome|penetrate)\w*\b/.test(work)) {
      for (const d of vocabulary.damage) if (new RegExp("\\b" + d.toLowerCase() + "\\b").test(work)) q.protection.push(d);
    }
    if (q.protection.length) {
      if (/\b(?:summon|summoned (?:creature|spirit)|spirit)\b/.test(work) && !/\b(?:not|without|rather than)\s+(?:a |an? |the )?(?:summon|summoned)/.test(work)) q.protectionRecipient = "summon";
      else if (/\b(?:object|wall|barrier)\b/.test(work)) q.protectionRecipient = "object";
      else if (/\b(?:ally|friend|another creature|someone else)\b/.test(work)) q.protectionRecipient = "ally";
      else if (/\b(?:me|myself|i)\b/.test(work)) q.protectionRecipient = "self";
      for (const d of q.protection) work = work.replace(new RegExp("\\b" + d.toLowerCase() + "\\b", "g"), " ");
      work = work.replace(/\b(?:granting|grants?|providing|provides?|offers?|offering|protecting|protects?|protection|resistance|resistant|resist|immunity|immune|making|make|makes|giving|give|gives|letting|let|magic|against)\b/g, " ");
    }
    if (q.protection.length) work = work.replace(/\b(?:my (?:ally|friend)|an? ally|another creature|someone else|summoned (?:creature|spirit)|a summon|summon|myself|ally|friend)\b/g, " ").replace(/\b(?:not|rather than|without)\s+(?:a |an? |the )?summon(?:ing|ed)?(?: something| anything)?(?: resistant)?\b/g, " ");
    if (/\b(?:stop|prevent|keep|halt|pin|hold|reduce|immobiliz\w*|immobilis\w*|restrain|slow\w*)\b/.test(work) && /\b(?:enemies|enemy|opponents?|foes?|target|targets?)\b/.test(work) && /\b(?:escaping|escape|fleeing|flee|running|moving|move|away|speed|down|immobiliz\w*|immobilis\w*)\b/.test(work)) q.movementRole = "control";
    else if (/\b(?:teleport|escape|flee|get(?:ting)? (?:myself |me )?away)\b/.test(work) && /\b(?:me|myself|my|i|us|ourselves|away|ally|friend|creature)\b/.test(work)) q.movementRole = "escape";
    if (/\b(?:create\w*|creat\w*)\b.*\bdifficult terrain\b/.test(work)) q.movementRole = "control";
    if (!q.movementRole && /\bmov(?:e|ing)\b/.test(work) && /\baway\b/.test(work) && /\b(?:me|myself|us|ally|friend)\b/.test(work)) q.movementRole = "escape";
    if (q.movementRole === "control") q.movementStrength = /\b(?:slow\w*|difficult terrain)\b/.test(work) ? "slow" : /\b(?:immobiliz\w*|immobilis\w*|speed to zero|speed (?:is )?0)\b/.test(work) ? "immobilize" : "stop";
    if (q.movementRole === "escape" && /\b(?:ally|friend|willing creature)\b/.test(work)) q.movementRecipient = "ally";
    work = work.replace(/\b(?:while|when) (?:i am |im |we are |already )?(?:already )?(?:concentrating|maintaining (?:a|another) spell)\b/g, "without concentration").replace(/\b(?:does not|doesnt|do not|dont) (?:use|require|need)(?: me to)? (?:keep |maintain )?concentration\b/g, "without concentration").replace(/\bwithout (?:having to )?(?:keep|maintain) concentration\b/g, "without concentration").replace(/\b(?:without|no) (?:making |moving )?(?:any |my |your )?(?:hand gestures|gestures|hands)\b/g, "without somatic components").replace(/\b(?:(?:while|when|if) (?:i am |im |i m )?|(?=in silence))(?:silenced|in (?:a |magical )?silence)\b/g, "without verbal components").replace(/\b(?:without speech|silently|without speaking)\b/g, "without verbal components").replace(/\b(?:get rid of|recover from|extinguish|put out)\b/g, "remove").replace(/\bstop (?:me |myself |us |someone |an ally |my friend |my ally |a friend |a creature )?(?:being|feeling)\b/g, "remove").replace(/\bcure (?:being )?/g, "cure ").replace(/\bwithout any\s+/g, "without ").replace(/\b(?:without (?:having to )?concentrate|concentrating(?: on (?:it|them|this))?(?: i| we)? (?:mustnt|must not|do not|dont) (?:have to|need to))\b/g, "without concentration").replace(/\b(?:do not|does not|dont|doesnt|mustnt|must not|will not|wont)\s+(?:need|require|use)\s+(?:any\s+)?/g, "without ").replace(/\b(?:cannot|cant)\s+(?:speak|utter (?:words|incantations))\b|\bgagged\b/g, "without verbal component").replace(/\bno\s+(?:words|speaking)\b/g, "without verbal component").replace(/\b(?:concentration already occupied|already concentrating|while (?:my |the )?concentration is (?:busy|taken|occupied)|keep(?:ing)? (?:my |the )?other spell (?:up|running|going)|no need to concentrate)\b/g, "without concentration");
    work = work.replace(/\brestore (?:hp|hit points)\b/g, "heal");
    if (q.kind === "all" && /\b(?:bonus action|reaction)\b/.test(work) && /\bheal(?:s|ing)?\b/.test(work)) q.kind = "spell";
    const intent = phraseGoals(work);
    q.goals = intent.goals;
    work = intent.rest;
    if (q.goals.length && q.kind === "all") q.kind = "spell";
    work = work.replace(/\b(?:quick cast|quickly as a bonus|with (?:a |my )?bonus|bonus act)\b/g, "bonus action").replace(/\b(?:while (?:my |the )?concentration is (?:busy|taken)|keep(?:ing)? (?:my |the )?other spell (?:up|running|going)|no need to concentrate)\b/g, "without concentration");
    const levelSet = (a, b) => {
      q.levels = b < a ? [-1] : Array.from({ length: b - a + 1 }, (_, i) => a + i);
    };
    remove(/\bbetween levels?\s*([0-9])\s*(?:and|to)\s*([0-9])\b/g, (_, a, b) => levelSet(Math.min(+a, +b), Math.max(+a, +b)));
    remove(/\b(?:up to|at most|no higher than|maximum|max)\s*(?:spell )?levels?\s*([0-9])\b|\blevel\s*([0-9])\s*(?:or (?:lower|less)|and below)\b/g, (_, a, b) => levelSet(0, +(a || b)));
    remove(/\b(?:below|under)\s*(?:spell )?level\s*([0-9])\b/g, (_, a) => levelSet(0, +a - 1));
    remove(/\blevels?\s*([0-9])\s*(?:or|and)\s*([0-9])\b/g, (_, a, b) => {
      q.levels = unique([+a, +b]);
    });
    remove(/\b(?:level\s*(\d)|([0-9])(?:st|nd|rd|th)?\s+level|(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)\s+level)\b/g, (all, a, b) => {
      const ordinal = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth"].findIndex((w) => all.includes(w));
      q.levels.push(a || b ? Number(a || b) : ordinal + 1);
    });
    if (/\bcantrips?\b/.test(work)) {
      q.levels = [0];
      q.kind = "spell";
      work = work.replace(/\bcantrips?\b/g, " ");
    }
    for (const name of vocabulary.classes) {
      const re = new RegExp("\\b" + name.toLowerCase() + "\\b", "g");
      if ((["spell", "feature", "class", "subclass"].includes(q.kind) || /\bfor\b/.test(work)) && re.test(work)) {
        q.classes.push(name);
        work = work.replace(re, " ");
      }
    }
    for (const name of vocabulary.schools) {
      const re = new RegExp("\\b" + name.toLowerCase() + "\\b", "g");
      if ((q.kind === "spell" || /\bschool\b/.test(work)) && re.test(work)) {
        q.schools.push(name);
        work = work.replace(re, " ");
      }
    }
    if (/\b(?:no|non|without|not|except|excluding|dont (?:need|require)|doesnt (?:need|require)|not (?:requiring|needing))\s+concentration\b/.test(work)) {
      q.concentration = false;
      work = work.replace(/\b(?:no|non|without|not|except|excluding|dont (?:need|require)|doesnt (?:need|require)|not (?:requiring|needing))\s+concentration\b/g, " ");
    } else if (/\bconcentration\b/.test(work) && q.kind === "spell") {
      q.concentration = true;
      work = work.replace(/\bconcentration\b/g, " ");
    }
    if (/\b(?:no|non|without|not)\s+rituals?\b/.test(work)) {
      q.ritual = false;
      work = work.replace(/\b(?:no|non|without|not)\s+rituals?\b/g, " ");
    } else if (q.kind === "spell" && /\brituals?\b/.test(work)) {
      q.ritual = true;
      work = work.replace(/\brituals?\b/g, " ");
    }
    if (/\b(?:no damage|without (?:dealing|doing|inflicting) damage|(?:do|does) (?:not|nt) (?:deal|do) damage|non damaging)\b/.test(work)) {
      q.noDamage = true;
      work = work.replace(/\b(?:no damage|without (?:dealing|doing|inflicting) damage|(?:do|does) (?:not|nt) (?:deal|do) damage|non damaging)\b/g, " ");
    }
    for (const name of vocabulary.damage) {
      const re = new RegExp("\\b(?:no|not|without|except|excluding)\\s+" + name.toLowerCase() + "(?:\\s+damage)?\\b", "g");
      if (re.test(work)) {
        q.excludedDamage.push(name);
        work = work.replace(re, " ");
      }
    }
    for (const [name, key] of [["verbal", "V"], ["somatic", "S"], ["material", "M"]]) {
      const neg = new RegExp("\\b(?:no|without|not requiring)\\s+" + name + "(?:\\s+components?)?\\b", "g"), pos = new RegExp("\\b" + name + "(?:\\s+components?)?\\b", "g");
      if (neg.test(work)) {
        q.excludedComponents.push(key);
        work = work.replace(neg, " ");
      } else if (pos.test(work)) {
        q.components.push(key);
        work = work.replace(pos, " ");
      }
    }
    for (const prop of ["reach", "finesse", "heavy", "light", "loading", "thrown", "two handed", "versatile", "ammunition"]) {
      const re = new RegExp("\\b" + prop + "\\b", "g");
      if (q.kind === "weapon" && re.test(work)) {
        q.properties.push(prop);
        work = work.replace(re, " ");
      }
    }
    remove(/\brange\s+(\d+)\s*(?:feet|ft)\b/g, (_, v) => q.range = Number(v));
    remove(/\b(?:duration|lasts?)(?:\s+of|\s+for)?\s+(\d+)\s+(rounds?|minutes?|hours?|days?)\b/g, (_, v, u) => q.duration = v + " " + u.replace(/s$/, ""));
    if (!/\bpoison damage\b/.test(work) && /\b(?:remove|cure|prevent|immune|immunity)\b/.test(work)) work = work.replace(/\b(?:poisoning|poison)\b/g, "poisoned");
    if (["spell", "all"].includes(q.kind) && /\b(?:restrain|paralyze|blind|frighten|stun|charm|incapacitate|knock|remove|cure|end|ends|ending|inflict|cause|make|making|prevent|immune|immunity|suppress\w*)\b/.test(work)) {
      const map = { restrain: "restrained", paralyze: "paralyzed", blind: "blinded", frighten: "frightened", fear: "frightened", restraint: "restrained", stun: "stunned", charm: "charmed", incapacitate: "incapacitated", ...Object.fromEntries(conditionNames.map((c) => [c, c])) };
      const mode = /\bsuppress\w*\b/.test(work) ? "suppress" : /\b(?:remove|cure|ends?|ending)\b/.test(work) ? "remove" : /\b(?:prevent|immune|immunity)\b/.test(work) ? "prevent" : "inflict";
      for (const [verb, condition] of Object.entries(map)) {
        const re = new RegExp("\\b(?:" + verb + "|" + condition + ")\\b", "g");
        if (re.test(work)) {
          q.conditions.push(condition);
          work = work.replace(re, " ");
        }
      }
      q.conditions = unique(q.conditions);
      q.conditionMode = mode;
      if (q.conditions.length) work = work.replace(/\b(?:my|a|an|the) (?:friend|ally|creature)\b/g, " ").replace(/\b(?:rather than|instead of) (?:causing|inflicting|restraining|frightening|cause|inflict)\b/g, " ").replace(/\b(?:magic|being|on someone|an ally|rather than cause it)\b/g, " ");
      work = work.replace(/\b(?:remove|cure|end|ends|ending|inflict|cause|make|making|prevent|immune|immunity|suppress\w*|temporarily|granting|grants?|giving|give|gives|magic|knock|existing|someone|ally|friend|rather than cause it)\b/g, " ");
    }
    const damageIntent = /\b(?:damage|damaging|deals?|dealing|inflicts?)\b/.test(work);
    for (const name of vocabulary.damage) {
      if (new RegExp("\\b" + name.toLowerCase() + "\\b").test(work) && damageIntent && !q.protection.length) {
        q.damage.push(name);
        work = work.replace(new RegExp("\\b" + name.toLowerCase() + "\\b", "g"), " ");
      }
    }
    q.damageMode = /\bboth\b/.test(n) ? "all" : "any";
    for (const [name, key] of Object.entries(ability)) {
      const re = new RegExp("\\b(?:no|not|without|except|excluding)\\s+" + name + "\\s+(?:saving throws?|saves?)\\b", "g");
      if (re.test(work)) {
        q.excludedSaves.push(key);
        work = work.replace(re, " ");
      }
    }
    for (const [name, key] of Object.entries(ability)) {
      const re = new RegExp("\\b" + name + "\\s+(?:saving throws?|saves?)\\b|\\b(?:saving throws?|saves?)\\s+" + name + "\\b", "g");
      if (re.test(work)) {
        q.saves.push(key);
        work = work.replace(re, " ");
      }
    }
    for (const [name, value] of Object.entries(actionMap)) {
      const re = new RegExp("\\b" + name + "\\b", "g");
      if ((q.kind === "spell" || /\bcast(?:ing)?\b/.test(work)) && re.test(work)) {
        q.actions.push(value);
        work = work.replace(re, " ");
        if (value === "Bonus Action") break;
      }
    }
    if (/\b(?:healing|heals?|restore hit points)\b/.test(work) && q.kind === "spell") {
      q.healing = true;
      work = work.replace(/\b(?:healing|heals?|restore hit points)\b/g, " ");
    }
    if (q.actions.length) work = work.replace(/\bas\b/g, " ");
    if (q.movementRole || q.goals.length) work = work.replace(/\b(?:how|want|like|can|please|would|could)\b/g, " ");
    if (q.movementRole) work = work.replace(/\b(?:prevent(?:ing)?|stop|keep|halt|pin|hold|reduce|immobilize|immobilise|restrain|foes?|opponents?|escape|escaping|flee|fleeing|running|move|moving|away|magic|getting|teleport|teleportation|helping|creat\w*|difficult|terrain|slow\w*|down|immobiliz\w*|immobilis\w*|speed|zero|safety|willing|ally|friend)\b/g, " ");
    q.terms = unique(words(work).filter((w) => !stops.has(w) && !["i", "my", "myself", "us", "someone", "being", "something", "can", "when", "rather", "than", "give", "gives", "grant", "grants", "granting", "provide", "provides", "providing"].includes(w)));
    q.concepts = unique(q.terms.flatMap((w) => concepts[w] || [w]));
    if (q.kind === "all" && /\bmagic\b/.test(n) && (q.protection.length || q.movementRole || q.conditions.length)) q.preferredKind = "spell";
    q.labels = [...q.goals.map((goal) => goal.label), q.movementRole ? q.movementRole === "control" ? "Enemy movement control" : "Escape movement" : "", q.weaponMode ? q.weaponMode + " weapons" : "", ...q.excludedSaves.map((s) => "No " + s + " save"), q.support === "concentration" ? "Concentration support" : "", q.kind !== "all" ? q.kind : "", q.edition !== "all" ? q.edition : "", ...q.levels.map((n2) => "Level " + n2), ...q.classes, ...q.schools, ...q.damage.map((x) => x + " damage"), ...q.saves.map((x) => x + " save"), ...q.actions, q.concentration !== null ? q.concentration ? "Concentration" : "No concentration" : "", q.ritual !== null ? q.ritual ? "Ritual" : "Not ritual" : "", q.noDamage ? "No damage" : "", ...q.excludedDamage.map((x) => "Not " + x + " damage"), ...q.protection.map((x) => x + " protection"), ...q.properties, ...q.components.map((x) => x + " component"), ...q.excludedComponents.map((x) => "No " + x + " component"), ...q.conditions.map((x) => (q.conditionMode === "inflict" ? "Inflicts " : q.conditionMode === "prevent" ? "Prevents " : q.conditionMode === "suppress" ? "Suppresses " : "Removes ") + x), q.range !== null ? "Range " + q.range + " ft" : "", q.duration ? "Duration " + q.duration : ""].filter(Boolean);
    return q;
  }
  function kindOf(row) {
    return row.type === "dnd-spell" ? "spell" : row.type === "dnd-feat" ? "feat" : row.type === "help-rule" ? "rule" : row.type;
  }
  function inScope(row, scope) {
    return scope === "all" || (scope === "character" ? ["feature", "class", "subclass"].includes(kindOf(row)) : row.scope === scope);
  }
  function variants(row) {
    return row.variants?.length ? row.variants : [{ edition: row.edition || row.ruleset || "app", level: row.level, classes: row.classNames || [], school: row.school || "", body: row.body || row.summary || "", concentration: null, ritual: null, facets: { damageTypes: [], saveAbilities: [], actions: [], components: [] } }];
  }
  var titleIndexes = /* @__PURE__ */ new WeakMap();
  var titlePrefixes = /* @__PURE__ */ new WeakMap();
  function prepareTitleIndex(records) {
    const existing = titlePrefixes.get(records);
    if (existing) return existing;
    const prefixes = /* @__PURE__ */ new Map(), exact = /* @__PURE__ */ new Map();
    for (const row of records) {
      for (const title of new Set([row.title, ...row.aliases || []].map(normal))) {
        if (!title) continue;
        if (!prefixes.has(title[0])) prefixes.set(title[0], []);
        prefixes.get(title[0]).push({ title, row });
        if (!exact.has(title)) exact.set(title, []);
        exact.get(title).push(row);
      }
    }
    titleIndexes.set(records, exact);
    titlePrefixes.set(records, prefixes);
    return prefixes;
  }
  function suggestTitles(records, raw, scope = "all", limit = 7) {
    const query = normal(raw);
    if (!query) return [];
    const prefixes = titlePrefixes.get(records) || prepareTitleIndex(records);
    const matches = /* @__PURE__ */ new Map();
    for (const { title, row } of prefixes.get(query[0]) || []) {
      if (!title.startsWith(query) || !inScope(row, scope)) continue;
      const score = (title === query ? 4 : 0) + (title === normal(row.title) ? 2 : 0);
      if (!matches.has(row.id) || matches.get(row.id).score < score) matches.set(row.id, { row, score });
    }
    return [...matches.values()].sort((a, b) => b.score - a.score || a.row.title.localeCompare(b.row.title)).slice(0, limit).map((result) => result.row);
  }
  function exactTitleMatches(records, raw, scope) {
    const text = normal(raw);
    if (!text) return [];
    if (!titleIndexes.has(records)) prepareTitleIndex(records);
    const index = titleIndexes.get(records);
    const matches = (title2, edition2, criteria) => (index.get(title2) || []).filter((row) => inScope(row, scope)).flatMap((row) => {
      const variant = variants(row).find((v) => (!edition2 || v.edition === edition2) && (!criteria || accepts(v, criteria)));
      return variant ? [{ ...row, body: variant.body || row.body, edition: variant.edition, _matchedEdition: variant.edition, _score: 1e4, _matchReasons: ["Name match"], _interpretation: text }] : [];
    });
    const literal = matches(text);
    if (literal.length) return literal;
    const prefix = text.match(/^(2014|2024)(?: (?:edition|rules))? (.+)$/);
    const suffix = !prefix && text.match(/^(.+?)(?: (?:in|for|from))?(?: the)? (2014|2024)(?: (?:edition|rules|version))?$/);
    const edition = prefix?.[1] || suffix?.[2], title = prefix?.[2] || suffix?.[1] || text;
    if (edition && index.has(title)) return matches(title, edition);
    for (const { index: offset } of title.matchAll(/ (?:with|without|but|that) /g)) {
      const name = title.slice(0, offset);
      if (!index.has(name)) continue;
      const criteria = interpret(title.slice(offset + 1));
      if (criteria.kind === "all" && criteria.labels.length && !criteria.terms.length) return matches(name, edition, criteria);
    }
    return [];
  }
  var relationCache = /* @__PURE__ */ new WeakMap();
  function relations(v) {
    const text = normal(v.body || ""), cached = relationCache.get(v);
    if (cached?.text === text) return cached.result;
    const source = String(v.body || "").replace(/[’']/g, "").replace(/\s+/g, " ").toLowerCase(), clauses = source.split(/[.!?;]/), out = { inflict: [], remove: [], suppress: [], prevent: [] };
    for (const c of conditionNames) {
      const mentioned = clauses.filter((x) => new RegExp("\\b" + c + "\\b").test(x));
      const inflicted = mentioned.some((x) => !/(?:cannot|cant|not|no longer|immune|immunity) (?:\w+ ){0,3}(?:be|become|gain|have|has)/.test(x) && !/(?:no longer|already|neither|nor|unaffected|suppress|(?:touch|choose|target) (?:a|one) creature.{0,65}(?:is|has)|remove|cures?|ends? (?:one|the|a) (?:condition|effect))/.test(x) && new RegExp("(?:is|are|becomes?|be|being|knocked|rendered|gains?|suffers?|has|have) (?:also |the |a |an |now )?" + c + "\\b").test(x));
      if (inflicted) out.inflict.push(c);
      const explicit = mentioned.some((x) => new RegExp("(?:remove[sd]?|cures?)\\b.{0,180}\\b" + c + "\\b|(?:can |you |and )end(?:s)? (?:one|a|the|either|any)\\b.{0,180}\\b" + c + "\\b|this ends? the " + c + "\\b").test(x) && !/(?:saving throw|successful save|end of (?:its|each|your)|spell ends|effect ends|end the spell)/.test(x));
      const listed = new RegExp("(?:remove|end) (?:one|either|any) (?:of )?[^.!?]{0,160}(?:condition|effects?)[^.!?]{0,180}\\b" + c + "\\b").test(source);
      const released = mentioned.some((x) => new RegExp("no longer\\b.{0,45}\\b" + c + "\\b").test(x));
      const adjacent = clauses.some((clause, i) => new RegExp("\\b" + c + "\\b").test(clause) && /\b(?:the condition can be|one of the following|the following conditions)\b/.test(clause) && /\b(?:end|remove)\b.{0,90}\bcondition\b/.test(clauses[i - 1] || ""));
      const cured = mentioned.some((x) => /\bif the creature has the .{0,110} condition, the condition ends\b|\bconditions? removed from them\b/.test(x));
      if (explicit || cured || !inflicted && (listed || released || adjacent)) out.remove.push(c);
      if (mentioned.some((x) => new RegExp("suppress\\w*\\b.{0,120}\\b" + c + "\\b|\\b" + c + "\\b.{0,90}suppress\\w*").test(x))) out.suppress.push(c);
      if (effectEvidence(v).grants.some((g) => g.kind === "immunity" && g.conditions?.includes(c) && recipientMatches(g.recipient, "beneficiary")) || !effectEvidence(v).summoned && mentioned.some((x) => !/(?:not|isnt|arent) (?:immune|resistant)/.test(x) && new RegExp("(?:cant|cannot) (?:be|become|gain|have)\\b.{0,60}\\b" + c + "\\b|neither\\b.{0,100}(?:cause|have)\\b.{0,70}\\b" + c + "\\b").test(x))) out.prevent.push(c);
    }
    relationCache.set(v, { text, result: out });
    return out;
  }
  function accepts(v, q) {
    const needsFacets = q.weaponMode || q.excludedSaves.length || q.excludedDamage.length || q.components.length || q.excludedComponents.length || q.damage.length || q.saves.length || q.actions.length || q.healing !== null || q.noDamage;
    const f = needsFacets ? v.facets || {} : {}, r = q.conditions.length ? relations(v) : null;
    if (q.goals?.length && !q.goals.every((goal) => spellTraits(v)[goal.key])) return false;
    if (q.weaponMode && f.weaponMode !== q.weaponMode) return false;
    if (q.excludedSaves.length && (!f.saveAbilities?.length || f.saveAbilities.includes("unknown") || q.excludedSaves.some((c) => f.saveAbilities.includes(c)))) return false;
    if (q.movementRole === "escape" && !q.goals?.some((g) => g.key === "teleport") && !(q.movementRecipient === "ally" ? effectEvidence(v).escapeAlly : effectEvidence(v).escape)) return false;
    if (q.movementRole === "control" && !effectEvidence(v).control) return false;
    if (q.movementRole === "control" && q.movementStrength === "immobilize" && effectEvidence(v).controlStrength < 2) return false;
    if (q.support === "concentration" && !effectEvidence(v).concentrationSupport && !effectEvidence(v).saveSupport) return false;
    return (!q.protection?.length || protectionMatches(v, q)) && (!q.excludedDamage.length || f.damageTypes?.length && !f.damageTypes.includes("unknown") && !q.excludedDamage.some((c) => f.damageTypes.includes(c))) && q.components.every((c) => f.components?.includes(c)) && (!q.excludedComponents.length || f.components?.length && !f.components.includes("unknown") && q.excludedComponents.every((c) => !f.components.includes(c))) && q.properties.every((c) => (v.properties || []).some((p) => normal(p) === c || normal(p).startsWith(c + " ") || new RegExp("^\\d+ ft " + c + "$").test(normal(p)))) && (q.range === null || new RegExp("\\b" + q.range + "(?: feet| ft)\\b").test(normal(v.range))) && (!q.duration || normal(v.duration).includes(q.duration)) && q.conditions.every((c) => r[q.conditionMode]?.includes(c) || q.conditionMode === "remove" && r.suppress.includes(c)) && (q.edition === "all" || v.edition === q.edition) && (!q.levels.length || q.levels.includes(Number(v.level))) && (!q.classes.length || q.classes.some((c) => (v.classes || []).includes(c))) && (!q.schools.length || q.schools.includes(v.school)) && (!q.damage.length || (q.damageMode === "all" ? q.damage.every((c) => f.damageTypes?.includes(c)) : q.damage.some((c) => f.damageTypes?.includes(c)))) && (!q.saves.length || q.saves.some((c) => f.saveAbilities?.includes(c))) && (!q.actions.length || q.actions.some((c) => f.actions?.includes(c))) && (q.concentration === null || v.concentration === q.concentration) && (q.ritual === null || v.ritual === q.ritual) && (q.healing === null || f.healing === q.healing) && (!q.noDamage || f.damageTypes?.includes("none"));
  }
  var lexicons = /* @__PURE__ */ new WeakMap();
  var correctionCache = /* @__PURE__ */ new WeakMap();
  function correctQuery(raw, records) {
    const n = normal(raw);
    if (!n) return n;
    let lex = lexicons.get(records), cache2 = correctionCache.get(records);
    if (!lex) {
      const domain = unique([...Object.keys(kinds), "feet", "ft", "range", "duration", "minute", "minutes", "hour", "hours", "second", "seconds", "upgrade", "upgrades", "concentration", "ritual", "verbal", "somatic", "material", "components", "concentrate", "scared", "fearful", "paralysis", "blindness", "conc", "paralyzed", "frightened", "blinded", "deafened", "poisoned", "damage", "saving", "reaction", "level", "edition", "reach", ...vocabulary.classes.map((x) => x.toLowerCase()), ...vocabulary.damage.map((x) => x.toLowerCase()), ...Object.keys(ability)]);
      const titles = unique(records.flatMap((r) => words(r.title))).filter((w) => w.length >= 4);
      const known = /* @__PURE__ */ new Set([...stops, ...Object.keys(concepts), ...conditionNames, ...words("remove end cure inflict prevent protect protection immunity resistance flee fleeing escaping escape running moving concentrate concentrating scared fearful paralysis blindness conc melee ranged close combat quarters distance fighting attacking making giving letting against another friend ally summoned immunity resistant immobilizing immobilize immobilise immobilising neither nor curing removing preventing inflicting causing making giving letting resisting keeping stopping slowing deafness restraint")]);
      for (const row of records) {
        for (const word of words(row.title)) known.add(word);
        const bodies = /* @__PURE__ */ new Set([row.body, ...variants(row).map((v) => v.body)]);
        for (const body of bodies) {
          if (!body) continue;
          for (const word of words(body)) known.add(word);
        }
      }
      lex = { domain, titles, known };
      lexicons.set(records, lex);
      cache2 = /* @__PURE__ */ new Map();
      correctionCache.set(records, cache2);
    }
    if (cache2.has(n)) return cache2.get(n);
    const aliases = { concetration: "concentration", concentraton: "concentration", constration: "concentration", consentration: "concentration", somatik: "somatic", rituel: "ritual", wizrd: "wizard", claric: "cleric", rouge: "rogue", revivfy: "revivify", spels: "spells", spel: "spell", feets: "feats", ruls: "rules", fier: "fire", reech: "reach", concentrashion: "concentration", concentrashun: "concentration" };
    const parts = words(n).map((w) => {
      const phonetic = w.replace(/(?:ashun|ashion)$/, "ation").replace(/(?:shun|shion)$/, "tion");
      if (phonetic !== w && (lex.domain.includes(phonetic) || lex.titles.includes(phonetic))) return phonetic;
      if (aliases[w]) return aliases[w];
      if (lex.domain.includes(w) || lex.known.has(w) || w.length < 4) return w;
      const candidates = unique([...lex.domain, ...lex.titles]).filter((t) => Math.abs(t.length - w.length) <= 2).map((t) => ({ t, d: distance(t, w) })).filter((x) => x.d <= (w.length >= 10 ? 3 : w.length >= 7 ? 2 : 1)).sort((a, b) => a.d - b.d || a.t.localeCompare(b.t));
      if (!candidates.length || candidates[1]?.d === candidates[0].d) return w;
      if (candidates[0].d > 1 && !lex.domain.includes(candidates[0].t) && !(words(n).length <= 2 && w.length >= 7 && candidates[0].d <= 2 && candidates[0].t.slice(0, 2) === w.slice(0, 2))) return w;
      return candidates[0].t;
    });
    const result = parts.join(" ").replace(/\bfeet (?=(?:for|that|to|which)\b)/g, (m, offset, text) => /\b(?:\d+|one|two|three|four|five|ten|twenty|thirty|sixty) $/.test(text.slice(0, offset)) ? m : "feat ");
    if (cache2.size > 256) cache2.clear();
    cache2.set(n, result);
    return result;
  }
  function signature(row, v) {
    const text = JSON.stringify([row.id, row.title, v.edition, v.level, v.classes, v.school, v.concentration, v.ritual, v.body, v.facets, v.properties]);
    let a = 2166136261, b = 5381;
    for (let i = 0; i < text.length; i++) {
      a = Math.imul(a ^ text.charCodeAt(i), 16777619);
      b = Math.imul(b, 33) ^ text.charCodeAt(i);
    }
    return (a >>> 0).toString(16) + (b >>> 0).toString(16);
  }
  function eligibleDocuments(records, documents, raw, scope = "all") {
    const q = interpretations(raw, records)[0].query, map = new Map(records.map((r) => [String(r.id), r])), allowed = [];
    documents.forEach((d, i) => {
      const row = map.get(d.id);
      if (!row || !inScope(row, scope)) return;
      if (q.kind !== "all" && kindOf(row) !== q.kind) return;
      if (variants(row).some((v) => v.edition === d.edition && accepts(v, q) && signature(row, v) === d.signature)) allowed.push(i);
    });
    return allowed;
  }
  function fuse(records, lexical2, candidates, q, scope) {
    if (normal(q.raw).replace(/ /g, "").length <= 3) return lexical2;
    const map = new Map(records.map((r) => [String(r.id), r])), dense = [];
    for (const c of candidates) {
      if (!c || typeof c.id !== "string" || !Number.isFinite(c.similarity) || c.similarity < 0.6 || c.similarity > 1.001) continue;
      const row = map.get(c.id);
      if (!row) continue;
      if (!inScope(row, scope) || q.kind !== "all" && kindOf(row) !== q.kind) continue;
      const v = variants(row).find((v2) => v2.edition === c.edition && accepts(v2, q) && signature(row, v2) === c.signature);
      if (!v) continue;
      dense.push({ ...row, body: v.body || row.body, edition: v.edition, _matchedEdition: v.edition, _similarity: c.similarity, _score: 0, _relevance: c.similarity >= 0.72 ? "meaning" : "related", _matchReasons: [c.similarity >= 0.72 ? "Meaning match" : "Related suggestion"] });
    }
    dense.sort((a, b) => b._similarity - a._similarity || a.title.localeCompare(b.title));
    const uniqueDense = [];
    const seen = /* @__PURE__ */ new Set();
    for (const r of dense) if (!seen.has(r.id)) {
      seen.add(r.id);
      uniqueDense.push(r);
    }
    const reject = unsupported(q, lexical2, records);
    const usable = reject ? [] : uniqueDense.slice(0, 40);
    const scores = /* @__PURE__ */ new Map(), items = /* @__PURE__ */ new Map();
    lexical2.slice(0, 30).forEach((r, i) => {
      scores.set(r.id, 1 / (61 + i));
      items.set(r.id, r);
    });
    usable.forEach((r, i) => {
      scores.set(r.id, (scores.get(r.id) || 0) + 2 / (61 + i));
      if (!items.has(r.id)) items.set(r.id, r);
    });
    const pins = lexical2.filter((r) => r._score >= 9500 || r._score >= 1750 && r._matchReasons?.[0] === "Similar name" || q.terms.length > 0 && q.terms.length <= 2 && q.terms.every((t) => t.length >= 3 && words(r.title).some((w) => w === t || w.startsWith(t)))), pinids = new Set(pins.map((r) => r.id));
    const fused = [...items.values()].filter((r) => !pinids.has(r.id)).sort((a, b) => relationRank(b, q) - relationRank(a, q) || scores.get(b.id) - scores.get(a.id) || a.title.localeCompare(b.title));
    const ids = new Set([...pins, ...fused].map((r) => r.id));
    return [...pins, ...fused, ...lexical2.filter((r) => !ids.has(r.id))];
  }
  function withinOneEdit(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    if (a.length > b.length) [a, b] = [b, a];
    let skipped = false;
    for (let i = 0, j = 0; i < a.length; ) {
      if (a[i] === b[j]) {
        i++;
        j++;
        continue;
      }
      if (skipped) return false;
      skipped = true;
      j++;
      if (a.length === b.length) i++;
    }
    return true;
  }
  function lexical(n, terms, tokens = n ? n.split(" ") : []) {
    let best = 0;
    for (const term of terms) {
      if (n === term || n.replace(/ /g, "") === term.replace(/ /g, "")) best = Math.max(best, terms.length === 1 ? 1e4 : 1500);
      else if (n.startsWith(term)) best = Math.max(best, term.length < 4 ? 680 : 1600);
      else if (tokens.includes(term)) best = Math.max(best, 1500);
      else if (term.length >= 3 && tokens.some((w) => w.startsWith(term))) best = Math.max(best, term.length < 4 ? 650 : 1100);
      else if (term.length >= 3 && tokens.some((w) => stem(w) === stem(term))) best = Math.max(best, 1050);
      else if (term.length >= 3 && tokens.some((w) => withinOneEdit(stem(w), term) || withinOneEdit(w, term))) best = Math.max(best, 500);
      else if (term.length >= 7 && tokens.some((w) => w.slice(0, 2) === term.slice(0, 2) && Math.abs(w.length - term.length) <= 2 && distance(w, term) === 2)) best = Math.max(best, 400);
    }
    return best;
  }
  var normalizedBodies = /* @__PURE__ */ new WeakMap();
  function variantBody(variant, row) {
    const text = variant.body || row.body || "";
    let result = normalizedBodies.get(variant);
    if (!result || result.text !== text) {
      result = { text, value: normal(text) };
      normalizedBodies.set(variant, result);
    }
    return result.value;
  }
  var rankFacetWords = new Set([...vocabulary.damage, ...vocabulary.saves, "none", "unknown"].map(normal));
  function rankLexical(records, q, scope) {
    const out = [];
    const extra = [];
    const primary = normal(q.raw), terms = q.terms, soft = unique([...q.concepts, ...extra]);
    const constrained = q.labels.length > 0, active = primary.length > 0;
    const queryWords = primary.split(" "), phrase = terms.join(" ");
    const remaining = terms.filter((t) => !soft.some((s) => s === t && concepts[t]));
    const facetTerms = soft.filter((t) => rankFacetWords.has(t));
    for (let i = 0; i < records.length; i++) {
      const row = records[i], kind = kindOf(row);
      if (!inScope(row, scope)) continue;
      if (q.kind !== "all" && kind !== q.kind) continue;
      const vv = variants(row).filter((v) => accepts(v, q));
      if (!vv.length) continue;
      let best = null;
      const title = row.titleNorm || normal(row.title), aliases = row.aliases || [];
      const titleWords = title.split(" "), joinedTitle = title.replace(/ /g, "");
      const tokenScores = /* @__PURE__ */ new Map();
      const scoreToken = (token) => {
        if (!tokenScores.has(token)) tokenScores.set(token, lexical(title, [token], titleWords));
        return tokenScores.get(token);
      };
      const nameScore = Math.max(scoreToken(primary), ...aliases.map((alias) => lexical(normal(alias), [primary])));
      const joinedFuzzy = !constrained && queryWords.length === 1 && titleWords.length > 1 && primary.length >= 7 && joinedTitle.slice(0, 2) === primary.slice(0, 2) && withinOneEdit(joinedTitle, primary);
      const nameLike = !constrained && queryWords.length > 1 && queryWords.length <= 4 && queryWords.length === titleWords.length;
      let fuzzyPhrase = 0;
      if (joinedFuzzy || primary.length >= 4 && withinOneEdit(title, primary)) fuzzyPhrase = 1800;
      else if (nameLike && Math.abs(title.length - primary.length) <= 2) {
        const edits = queryWords.map((token, i2) => token === titleWords[i2] ? 0 : token[0] === titleWords[i2][0] && token.length >= 3 && Math.abs(token.length - titleWords[i2].length) <= 2 ? distance(token, titleWords[i2]) : 3);
        if (edits.reduce((sum, edit) => sum + edit, 0) <= 2) fuzzyPhrase = 1760;
      }
      let titleScore = Math.max(nameScore, fuzzyPhrase);
      let titleReason = titleScore ? nameScore >= 1500 ? "Name match" : "Similar name" : null;
      const titleTerms = phrase && title === phrase ? 9900 : (terms.length === 1 ? scoreToken(terms[0]) : lexical(title, terms, titleWords)) + (terms.length > 1 && terms.every((t) => scoreToken(t) > 0) ? 1200 : 0);
      if (titleTerms > titleScore) {
        titleScore = titleTerms;
        titleReason = titleTerms >= 1050 ? "Name match" : "Similar name";
      }
      for (const v of vv) {
        const body = variantBody(v, row), f = facetTerms.length ? v.facets || {} : {};
        let value = titleScore;
        const reasons = titleReason ? [titleReason] : [];
        const strong = facetTerms.filter((t) => (f.damageTypes || []).some((d) => normal(d) === t) || (f.saveAbilities || []).some((s) => normal(s) === t));
        if (strong.length) {
          value = Math.max(value, 800 + strong.length * 10);
          reasons.push(...strong.map((t) => vocabulary.damage.some((d) => normal(d) === t) ? t + " damage" : t + " save"));
        }
        for (const t of soft) {
          if (scoreToken(t) >= 1050) {
            value = Math.max(value, extra.includes(t) ? 900 : 750);
            reasons.push(extra.includes(t) ? "Related name" : "Related topic");
          }
          if (body.includes(t) && t.length >= 3) {
            value = Math.max(value, concepts[t] ? 230 : 180);
            reasons.push("Description match");
          }
        }
        if (remaining.length > 1 && !remaining.every((t) => scoreToken(t) > 0 || body.includes(t) || extra.some((x) => x === t)) && !nameScore) value = 0;
        if (!terms.length && constrained) {
          value = Math.max(value, 350);
          reasons.push(...q.labels);
        }
        if (q.goals?.length) {
          value = Math.max(value, 1200);
          reasons.unshift(...q.goals.map((goal) => goal.label));
        }
        if (!active || !value) continue;
        if (q.support === "concentration" && effectEvidence(v).concentrationSupport) {
          value = Math.max(value, 1400);
          reasons.unshift("Supports concentration");
        }
        if (q.preferredKind === kind) value += 40;
        const result = { ...row, body: v.body || row.body, edition: v.edition, _matchedEdition: v.edition, _score: value, _matchReasons: unique(reasons).slice(0, 3) };
        if (!best || result._score > best._score) best = result;
      }
      if (best) out.push({ ...best, _sourceOrder: i });
    }
    out.sort((a, b) => b._score - a._score || a.title.localeCompare(b.title) || a._sourceOrder - b._sourceOrder);
    return out;
  }
  function interpretations(raw, records) {
    const original = normal(raw), corrected = correctQuery(raw, records), literal = interpret(original);
    const anchor = original === corrected ? literal : interpret(corrected), readings = [corrected];
    if (literal.goals.length && !anchor.goals.length) {
      anchor.goals = literal.goals;
      anchor.labels.push(...literal.goals.map((goal) => goal.label));
    }
    if (original !== corrected) readings.push(original);
    const foot = /\bfeet\b/.test(original) && !/(?:\d|one|two|three|four|five|ten|twenty|thirty|sixty) feet\b/.test(original), context = foot ? "feat" : anchor.kind;
    const dictionary = context === "all" && lexicons.has(records) ? lexicons.get(records).titles : unique(records.filter((r) => context === "all" || kindOf(r) === context).flatMap((r) => words(r.title))).filter((w) => w.length >= 4);
    let alternate = corrected;
    if (foot) alternate = alternate.replace(/\bfeet\b/g, "feat");
    const tokens = words(alternate);
    for (let i = 0; i < tokens.length; i++) {
      const w = tokens[i];
      if (w.length < 5 || dictionary.includes(w) || lexicons.get(records)?.known.has(w)) continue;
      const matches = dictionary.filter((t) => Math.abs(t.length - w.length) <= 2).map((t) => ({ t, d: distance(w, t) })).filter((x) => x.d <= 2).sort((a, b) => a.d - b.d || a.t.localeCompare(b.t));
      if (matches.length && matches[0].d <= 2 && (context !== "all" || matches[0].d === 1)) {
        tokens[i] = matches[0].t;
        break;
      }
    }
    alternate = tokens.join(" ");
    if (alternate !== corrected && alternate !== original) readings.push(alternate);
    return unique(readings).slice(0, 3).map((text) => {
      const parsed = text === original ? literal : text === corrected ? anchor : interpret(text);
      return { text, query: { ...anchor, raw: text, terms: parsed.terms, concepts: parsed.concepts, preferredKind: anchor.preferredKind !== "all" ? anchor.preferredKind : anchor.kind === "all" ? parsed.kind : "all" } };
    });
  }
  function semanticRequests(records, documents, raw, scope = "all") {
    const allowed = eligibleDocuments(records, documents, raw, scope), readings = interpretations(raw, records);
    const q = readings[0].query;
    const mechanics = q.goals?.map((goal) => goal.label).join(" ");
    return unique([mechanics, ...readings.map((row) => row.text)].filter(Boolean)).slice(0, 3).map((query) => ({ query, allowed }));
  }
  var evidenceCache = /* @__PURE__ */ new WeakMap();
  function recipientMatches(recipient, requested) {
    if (requested === "summon" || requested === "object") return recipient === requested;
    if (requested === "ally") return recipient === "creature";
    if (requested === "self") return recipient === "self" || recipient === "creature";
    return recipient === "self" || recipient === "creature";
  }
  function protectionMatches(v, q) {
    return q.protection.every((d) => effectEvidence(v).grants.some((g) => (q.protectionMode === "any" || g.kind === q.protectionMode) && g.types.includes(d) && recipientMatches(g.recipient, q.protectionRecipient)));
  }
  function effectEvidence(v) {
    const body = String(v.body || ""), cached = evidenceCache.get(v);
    if (cached?.body === body) return cached.result;
    const source = body.replace(/[’']/g, "").replace(/\s+/g, " "), clauses = source.split(/[.!?;]/), grants = [];
    const summoned = /\b(?:summon\w*|call forth|animat\w*|construct|homunculus)\b/i.test(source) && /\b(?:allied|ally|friendly|loyal|control|spirit|fiend|elemental|stat block|commands|orders)\b/i.test(source) && /\b(?:AC|HP|hit points|stat block|acts|commands|orders)\b/i.test(source);
    for (let ci = 0; ci < clauses.length; ci++) {
      const clause = clauses[ci];
      for (const match of clause.matchAll(/\bresistan\w*\b|\bresists?\b|\bimmun\w*\b/gi)) {
        const prefix = clause.slice(0, match.index), before = prefix.slice(-90), kind = /^immun/i.test(match[0]) ? "immunity" : "resistance";
        if (/(?:ignore|bypass|overcome)\w* (?:\w+ ){0,4}$/i.test(prefix) || /\b(?:not|isnt|arent)\s*$/i.test(prefix) || /\b(?:does not|cannot|cant) (?:gain|grant|give)\b/i.test(before)) continue;
        if (/\b(?:or are|that are|already)\s*$/i.test(prefix)) continue;
        const object = /\b(?:sphere|object|barrier|wall|panel) (?:is|has|gains?)\b/i.test(before) || /\bit (?:is|has|gains?)\s*$/i.test(prefix) && /\b(?:wall|sphere|barrier|object|panel)\b/i.test(clauses[ci - 1] || "");
        const directYou = /\byou (?:are |gain |have |receive |get |become |can gain )?$/i.test(prefix) || /^\s*gain\s*$/i.test(prefix) || /\bgrants? you\s*$/i.test(prefix) || /\b(?:you and|you or|you,|your allies)\b/i.test(before);
        const other = /^\s*(?:the |a |each |that )?(?:creature|target)\b/i.test(clause) || /\b(?:willing creature|ally|allies|creature you|creature that partakes|target)\b/i.test(before) || /\b(?:creature|target|it) (?:is|has|gains?|becomes?)\s*$/i.test(prefix);
        const previous = grants.at(-1), inherited = previous && (previous.clauseIndex === ci || previous.clauseIndex === ci - 1 && /^\s*(?:and )?(?:immun|resist)/i.test(clause)) ? previous.recipient : null;
        const recipient = object ? "object" : directYou ? /\b(?:you and|you or|your allies)\b/i.test(before) ? "creature" : "self" : summoned ? "summon" : other ? "creature" : inherited || "unknown";
        let after = clause.slice(match.index + match[0].length).split(/\b(?:and|but)\s+(?:(?:you|the|a|an|it)\s|resist|immun|vulnerab|gain|take|deal)|\b(?:resist\w*|immun\w*|vulnerab\w*|takes?|deals?)\b/i)[0];
        if (/\b(?:that|triggering) damage type\b/i.test(after) && ci > 0) after += " " + clauses[ci - 1];
        const reverse = /resist|immun|takes?|deals?/i.test(prefix) ? "" : before.match(/((?:(?:acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder|all)(?: damage)?(?:,? (?:and|or) |, )?)+)\s*$/i)?.[0] || "";
        if (/\b(?:automatically succeed|are unaffected|is unaffected|cannot be targeted)\b/i.test(after)) continue;
        const conditions = kind === "immunity" ? conditionNames.filter((c) => new RegExp("\\b" + c + "\\b", "i").test(after)) : [];
        const evidence = after + " " + reverse, types = vocabulary.damage.filter((d) => new RegExp("\\b" + d + "\\b", "i").test(evidence) || /\ball damage\b/i.test(evidence));
        if (types.length || conditions.length) grants.push({ kind, types, conditions, recipient, clauseIndex: ci, source: clause.trim() });
      }
    }
    const resistance = unique(grants.filter((g) => g.kind === "resistance" && recipientMatches(g.recipient, "beneficiary")).flatMap((g) => g.types));
    const immunity = unique(grants.filter((g) => g.kind === "immunity" && recipientMatches(g.recipient, "beneficiary")).flatMap((g) => g.types));
    const negativeMovement = (c) => /\b(?:neither|nor|unaffected|ignore\w*)\b|(?:cannot|cant) (?:be |become |have |reduce)|(?:prevent|prevents) (?:the |a |an? )?(?:target|creature|you) from (?:being|becoming)/i.test(c);
    const offensive = (c) => /\b(?:targets?|creatures?|enemy|enemies|foes?|hostile|opponents?|area|ground)\b/i.test(c) && !negativeMovement(c) && (!summoned || /\b(?:hit|failed save|fails? (?:a|the) save)\b/i.test(c));
    let controlStrength = 0, zeroSpeed = false;
    for (const [i, clause] of clauses.entries()) {
      const followsSave = /^\s*(?:on (?:a |its )?fail(?:ure|ed save)|failure|on a failed)\b/i.test(clause) && /\b(?:target|creatures?|enemy|enemies)\b.{0,110}\b(?:saving throws?|saves?)\b/i.test(clauses[i - 1] || "");
      if (!offensive(clause) && (!followsSave || negativeMovement(clause))) continue;
      if (/\bspeed (?:is |becomes |of |to )?(?:0|zero)\b/i.test(clause)) zeroSpeed = true;
      if (/\b(?:is|are|becomes?|be|has|have) (?:the )?(?:restrained|paralyzed)\b|speed (?:is |becomes |of |to )?(?:0|zero)|(?:cannot|cant) (?:willingly )?move(?: away)?\b/i.test(clause)) controlStrength = Math.max(controlStrength, 2);
      else if (/\bdifficult terrain\b|speed (?:is |becomes )?(?:halved|reduced)|reduce\w* (?:the |its |a )?(?:target.s |creature.s )?speed/i.test(clause)) controlStrength = Math.max(controlStrength, 1);
    }
    const escapeSelf = clauses.some((c) => /\byou (?:can |may |then |instantly )?teleport(?: yourself)?\b|\bteleport (?:yourself|you and|you to)|\btransports you\b|\byou (?:can |may )?(?:take the )?disengage\b|(?:cannot|cant) make opportunity attacks against you/i.test(c) && !/(?:cannot|cant|prevent\w*|unable to) teleport/i.test(c));
    const escapeAlly = /\b(?:willing creature|target can|target also|you and.{0,60}creatures?)\b/i.test(source) && /\b(?:teleport|escape from|escape restraints)\b/i.test(source);
    const escape = escapeSelf || escapeAlly;
    const concentrationSupport = clauses.some((c) => /\bconcentrat\w*\b/i.test(c) && /\b(?:advantage|bonus|proficiency|add|automatically succeed)\b/i.test(c) && !/\b(?:disadvantage|enemy|enemies|foe|opponent)\b/i.test(c));
    const saveSupport = clauses.some((c) => /\b(?:gain proficiency in (?:that|one|a|the chosen) ability.{0,20}saving throws?|proficiency.{0,40}(?:constitution|con) sav|(?:bonus|advantage).{0,25}(?:all|any|your) saving throws?)\b/i.test(c));
    const result = { grants, summoned, saveSupport, protection: unique([...resistance, ...immunity]), resistance, immunity, control: controlStrength > 0, controlStrength, zeroSpeed, escape, escapeSelf, escapeAlly, concentrationSupport };
    evidenceCache.set(v, { body, result });
    return result;
  }
  function relationRank(row, q) {
    const preferred = q.preferredKind && q.preferredKind !== "all" && kindOf(row) === q.preferredKind ? 0.25 : 0;
    if (!q.movementRole && !q.protection?.length && !q.support && !q.conditions?.length) {
      if (!q.goals?.length) return preferred;
      const title = normal(row.title), request = " " + normal(q.raw) + " ";
      return q.goals.length * 3 + preferred + (title && request.includes(" " + title + " ") ? 1 : 0);
    }
    const v = variants(row).find((v2) => v2.edition === row._matchedEdition) || variants(row)[0], e = q.movementRole || q.support ? effectEvidence(v) : null;
    let value = (q.goals?.length || 0) * 3;
    if (q.movementRole === "control") value = q.movementStrength === "slow" ? e.controlStrength === 1 ? 2 : e.controlStrength >= 2 ? 1 : 0 : e.controlStrength + (e.zeroSpeed && q.movementStrength === "immobilize" ? 2 : 0);
    if (q.movementRole === "escape") {
      const direct = q.movementRecipient === "ally" ? e.escapeAlly : e.escapeSelf || spellTraits(v).teleport;
      value = direct ? 2 : e.escapeAlly ? 1 : 0;
    }
    if (q.protection?.length && protectionMatches(v, q)) value += 2;
    if (q.support === "concentration") value += e.concentrationSupport ? 3 : e.saveSupport ? 1 : 0;
    if (q.conditions?.length) {
      const r = relations(v);
      if (q.conditions.every((c) => r[q.conditionMode]?.includes(c))) value += 3;
      else if (q.conditionMode === "remove" && q.conditions.every((c) => r.remove.includes(c) || r.suppress.includes(c))) value += 1;
    }
    if (q.preferredKind && q.preferredKind !== "all" && kindOf(row) === q.preferredKind) value += 0.25;
    return value;
  }
  function unsupported(q, lexical2, records) {
    if (lexical2.some((r) => r._score >= 9500)) return false;
    const text = normal(q.original || q.raw);
    const namedTail = normal(q.raw).match(/\b(?:called|named)\s+(.+)$/)?.[1];
    const knownName = namedTail && records.some((row) => [row.title, ...row.aliases || []].some((value) => {
      const title = normal(value);
      if (!title) return false;
      if (namedTail === title) return true;
      if (!namedTail.startsWith(title + " ")) return false;
      return /^(?:for|that|which|with|without|in|from|using|2014|2024|please)\b/.test(namedTail.slice(title.length + 1));
    }));
    const named = namedTail ? !knownName : /\bexact (?:spell|feat|item|weapon)\b/.test(text) && !lexical2.some((r) => r._score >= 9500);
    const foreign = /\b(?:bank account|password|lottery|exchange rate|real (?:flight|airline)|takeaway|ignore (?:the )?catalogue|fabricate|nonexistent)\b/.test(text) || /\b(?:income tax|taxes|tax return)\b/.test(text) && /\b(?:filing|file|pay|pays|actual|online|real)\b/.test(text);
    const admissionTerms = unique(words(q.raw).filter((t) => !stops.has(t))), lex = lexicons.get(records), unknown = admissionTerms.filter((t) => t.length >= 4 && !lex?.known.has(t) && !lex?.domain.includes(t));
    const unsupportedVocabulary = unknown.length >= 2 && unknown.length > admissionTerms.length / 2 && !q.movementRole && !q.support && !q.protection?.length && !q.goals?.length;
    return named || foreign || unsupportedVocabulary;
  }
  function search(records, raw, { scope = "all", limit = 36, semantic = null } = {}) {
    const text = normal(raw), exact = exactTitleMatches(records, raw, scope);
    const literal = exact.some((row) => normal(row.title) === text);
    const readings = literal ? [{ text, query: interpret(text) }] : interpretations(raw, records);
    const q = { ...readings[0].query, original: String(raw), corrected: readings[0].text !== text };
    const byID = new Map(exact.map((item) => [item.id, item]));
    readings.forEach((r, i) => {
      for (const item of rankLexical(records, r.query, scope)) {
        const value = item._score * (1 - i * 0.02), old = byID.get(item.id);
        if (!old || value > old._score) byID.set(item.id, { ...item, _score: value, _interpretation: r.text });
      }
    });
    let lexical2 = [...byID.values()].sort((a, b) => b._score - a._score || a.title.localeCompare(b.title) || (a._score >= 9500 ? Number(Boolean(a.officialId)) - Number(Boolean(b.officialId)) : 0));
    const resolved = lexical2.find((r) => r._score >= 9500);
    if (resolved) {
      const needle = " " + normal(resolved.title) + " ";
      lexical2 = lexical2.filter((r) => r._score >= 9500 || (" " + normal(r.title) + " ").includes(needle) || (" " + normal(r.body) + " ").includes(needle));
    }
    const rejected = unsupported(q, lexical2, records);
    let items = rejected ? [] : !resolved && Array.isArray(semantic) ? fuse(records, lexical2, semantic, q, scope) : lexical2;
    if (q.goals.length || q.movementRole || q.support || q.conditions.length || q.protection.length) items.sort((a, b) => (b._score >= 9500) - (a._score >= 9500) || relationRank(b, q) - relationRank(a, q) || b._score - a._score || a.title.localeCompare(b.title));
    for (const row of items) {
      const v = variants(row).find((v2) => v2.edition === row._matchedEdition) || variants(row)[0], support = relationRank(row, q), r = q.conditions.length ? relations(v) : null;
      const partial = q.conditionMode === "remove" && q.conditions.length && q.conditions.some((c) => !r.remove.includes(c) && r.suppress.includes(c));
      if (q.movementRole === "control" && q.movementStrength === "stop" && effectEvidence(v).controlStrength === 1) {
        row._relevance = "related";
        row._matchReasons = unique(["Slows movement", ...(row._matchReasons || []).filter((x) => x !== "Meaning match")]);
      } else if (partial) {
        row._relevance = "related";
        row._matchReasons = unique(["Suppresses condition temporarily", ...(row._matchReasons || []).filter((x) => x !== "Meaning match" && !x.startsWith("Removes "))]);
      } else if (q.movementRole && support === 0 || q.support && !effectEvidence(v).concentrationSupport) {
        row._relevance = "related";
        row._matchReasons = unique(["Related suggestion", ...(row._matchReasons || []).filter((x) => x !== "Meaning match")]);
      } else if (support > 0) row._matchReasons = unique(["Matches requested effect", ...row._matchReasons || []]);
    }
    return { query: q, items: items.slice(0, limit), total: items.length, modelApplied: Array.isArray(semantic), interpretations: readings.map((r) => r.text), interpretation: [...q.labels, ...q.corrected ? ["Interpreted: " + readings[0].text] : []], scope };
  }
  if (typeof window !== "undefined") window.DeckSmartSearchCore = Object.freeze({ vocabulary, normal, interpret, correctQuery, interpretations, semanticRequests, effectEvidence, spellTraits, signature, eligibleDocuments, variants, accepts, relations, search, prepareTitleIndex, suggestTitles });
})();
