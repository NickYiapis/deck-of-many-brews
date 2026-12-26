const DeckSpellPresentation = (() => {
  const key='homebrewCompendium.spellPresentation';
  let mode='normal';
  try { if(localStorage.getItem(key)==='simplified')mode='simplified'; } catch(_) {}
  document.documentElement.dataset.deckSpellPresentation=mode;

  const profiles=new Map();
  function profile(id,render,slotChoice=false){profiles.set(id,{render,slotChoice});}
  function editions(id,render,slotChoice=false){
    for(const edition of ['2014','2024'])profile('srd-'+edition+'-'+id,
      (level,preview,option)=>render(level,preview,edition==='2024',option),slotChoice);
  }
  const outcome=(dice,type,objects='')=>['Outcome',dice+' '+type+' damage on failure, half as much on success.'+objects,
    [['Failure',dice+' '+type+' damage.'],['Success','Half damage.'],...(objects?[['Objects',objects.trim()]]:[])]];
  const damage=(base,die,extra,preview)=>(preview?base+extra:base)+'d'+die;
  const scaling=(dice,base)=>'+'+dice+' damage per slot level above '+base+'.';
  const targets=(count,name)=>count+' '+name+(count===1?'':'s');
  const moreTargets=(base,name)=>'One additional '+name+' per slot level above '+base+'.';

  editions('spiritguardians',(level,preview,newer)=>[
    ['Area',newer?'15-ft. Emanation around you.':'Within 15 ft. of you.'],
    ['Spirits','Angelic or Fey (your choice) if good or neutral; Fiendish if evil.'],
    ['Exempt creatures',newer?'Choose creatures to exempt when you cast.':'When you cast, choose any number of creatures you can see to exempt.'],
    ['Movement','Affected creatures have half Speed in the area.'],
    ['Trigger',newer?'The area enters a creature’s space, or a creature enters the area or ends its turn there. Each creature saves only once per turn.':'A creature enters the area for the first time on a turn or starts its turn there.'],
    ['Roll','Wisdom saving throw.'],
    outcome(damage(3,8,level-3,preview),'Radiant (good or neutral) or Necrotic (evil)'),
    ['Upcasting',scaling('1d8',3)]
  ]);
  editions('moonbeam',(level,preview,newer)=>[
    ['Area','5-ft. radius, 40-ft. high Cylinder with Dim Light.'],
    ['Move the beam','Move up to 60 ft. on later turns using '+(newer?'a Magic action.':'your Action.')],
    ['Trigger',newer?'The beam appears on a creature or moves into its space, or the creature enters the beam or ends its turn there. Each creature saves only once per turn.':'A creature enters the beam for the first time on a turn or starts its turn there.'],
    ['Roll','Constitution saving throw.'+(newer?'':' Shapechangers have Disadvantage.')],
    outcome(damage(2,10,level-2,preview),'Radiant'),
    ['Special',(newer?'A shape-shifted creature':'A shapechanger')+' that fails also returns to its true form and cannot change form while in the beam.'],
    ['Upcasting',scaling('1d10',2)]
  ]);
  editions('aid',level=>[
    ['Targets','Up to 3 creatures within range.'],
    ['Outcome','Each gains +'+5*(level-1)+' current HP and +'+5*(level-1)+' maximum HP for the duration.'],
    ['Upcasting','+5 current and maximum HP per target per slot level above 2.']
  ],true);
  for(const [id,base,target] of [['holdperson',2,'Humanoid'],['holdmonster',5,'creature']]){
    editions(id,(level,preview,newer)=>[
      ['Targets',targets(level-base+1,target)+' you can see within range.'+(!newer&&level>base?' Targets must be within 30 ft. of each other.':'')],
      ...(!newer&&id==='holdmonster'?[['Exception','The spell has no effect on Undead.']]:[]),
      ['Roll','Wisdom saving throw.'],
      ['Outcome','On failure, the target is Paralyzed. It '+(newer?'repeats':'can repeat')+' the save at the end of each of its turns, ending the spell for itself on a success.',
        [['Failure','Paralyzed for the duration.'],['Success','Unaffected.'],
         ['End of turn','The target '+(newer?'repeats':'can repeat')+' the save at the end of each of its turns, ending the spell for itself on a success.']]],
      ['Upcasting',moreTargets(base,target)+(newer?'':' Targets must be within 30 ft. of each other when targeted.')]
    ],true);
  }
  editions('enhanceability',(level,preview,newer,option)=>{
    const original={
      'Bear’s Endurance':['Constitution','The target also gains 2d6 Temporary HP, which vanish when the spell ends.'],
      'Bull’s Strength':['Strength','The target’s carrying capacity doubles.'],
      'Cat’s Grace':['Dexterity','While it is not Incapacitated, the target takes no damage from falls of 20 ft. or less.'],
      'Eagle’s Splendor':['Charisma',''],'Fox’s Cunning':['Intelligence',''],'Owl’s Wisdom':['Wisdom','']
    };
    const options=newer?['Strength','Dexterity','Intelligence','Wisdom','Charisma']:Object.keys(original);
    const choice=option||options[0];
    const [ability,extra]=newer?[choice,'']:original[choice];
    return {options,rows:[
      ['Targets',targets(level-1,'creature')+' within touch range.'],
      ['Outcome','The chosen target has Advantage on '+ability+' checks for the duration.'+(extra?' '+extra:'')],
      ['Upcasting',moreTargets(2,'creature')+(newer?' Choose an ability separately for each.':'')]
    ]};
  },true);
  editions('fireball',(level,preview,newer)=>[
    ['Area','20-ft. radius Sphere centered on a point within range.'+(newer?'':' Fire spreads around corners.')],
    ['Roll','Dexterity saving throw.',[['Roll','Each creature in the Sphere makes a Dexterity saving throw.']]],outcome(damage(8,6,level-3,preview),'Fire'),
    ['Objects','Flammable objects that are not worn or carried ignite.'],['Upcasting',scaling('1d6',3)]
  ]);
  editions('lightningbolt',(level,preview,newer)=>[
    ['Area','100-ft. long, 5-ft. wide Line originating from you in a direction you choose.'],['Roll','Each creature in the line makes a Dexterity saving throw.'],
    outcome(damage(8,6,level-3,preview),'Lightning',newer?'':' Flammable objects not worn or carried ignite.'),
    ['Upcasting',scaling('1d6',3)]
  ]);
  editions('bless',(level,preview,newer)=>[
    ['Targets','Up to '+targets(level+2,'creature')+' within range.'],
    ['Outcome',newer?'Add 1d4 to each Attack Roll and saving throw made before the spell ends.':'Before the spell ends, a target can roll and add 1d4 when it makes an attack roll or saving throw.'],
    ['Upcasting',moreTargets(1,'creature')]
  ],true);
  editions('invisibility',(level,preview,newer)=>[
    ['Targets',targets(level-1,'creature')+' you touch.'+(newer?'':' Anything a target wears or carries stays invisible while on its person.')],
    ['Outcome','The targets are Invisible for the duration.'],
    ['Ends early',newer?'For a target, immediately after it makes an Attack Roll, deals damage, or casts a spell.':'For a target, when it attacks or casts a spell.'],
    ['Upcasting',moreTargets(2,'creature')]
  ],true);
  editions('fly',(level,preview,newer)=>[
    ['Targets','Up to '+targets(level-2,'willing creature')+' you touch.'],
    ['Outcome','60-ft. Fly Speed'+(newer?' with hover.':'.')+' When the spell ends, the target falls if aloft and unable to stop the fall.'],
    ['Upcasting',moreTargets(3,'creature')]
  ],true);
  editions('magicmissile',level=>[
    ['Targets','One or more visible creatures within range.'],
    ['Outcome',(level+2)+' darts strike simultaneously. Each deals 1d4 + 1 Force damage. You choose how to distribute them.'],
    ['Upcasting','One additional dart per slot level above 1.']
  ],true);
  editions('scorchingray',level=>[
    ['Targets','One target or several within range.'],
    ['Roll','One ranged spell attack for each of the '+(level+1)+' rays.'],
    ['Outcome','2d6 Fire damage per hit.'],['Upcasting','One additional ray per slot level above 2.']
  ],true);
  profile('srd-2024-chromaticorb',level=>[
    ['Targets','One target within range.'],
    ['Choice','Acid, Cold, Fire, Lightning, Poison, or Thunder.'],
    ['Roll','Ranged spell attack. Make a separate attack and damage roll after each leap.'],
    ['Outcome',(level+2)+'d8 damage of the chosen type on a hit.'],
    ['Leap','If two or more damage dice show the same number, the orb leaps to a different eligible target of your choice within 30 ft. Target each creature at most once.'],
    ['Upcasting','Maximum '+level+' '+(level===1?'leap':'leaps')+'. Gain 1d8 damage and one possible leap per slot level above 1.']
  ],true);
  profile('official-ddb-2312-chromatic-orb',(level,preview)=>[
    ['Target','One visible creature within range.'],['Choice','Acid, Cold, Fire, Lightning, Poison, or Thunder.'],
    ['Roll','Ranged spell attack.'],['Outcome',damage(3,8,level-1,preview)+' damage of the chosen type on a hit.'],['Upcasting',scaling('1d8',1)]
  ]);
  editions('dispelmagic',(level,preview,newer)=>[
    ['Target','One creature, object, or magical effect within range.'],
    ['Outcome',(newer?'Ongoing spells':'Spells')+' on the target at level '+level+' or lower end automatically.'],
    ['Roll','For each '+(newer?'ongoing ':'')+'higher-level spell on the target, make a spellcasting ability check against DC 10 + its level. On success it ends.'],
    ['Upcasting','The automatic threshold equals the slot level.']
  ],true);
  profile('srd-2014-counterspell',level=>[
    ['Trigger','You see a creature within range casting a spell.'],
    ['Outcome','A spell at level '+level+' or lower fails automatically.'],
    ['Roll','For a higher-level spell, make a spellcasting ability check against DC 10 + its level. On success it fails.'],
    ['Upcasting','The automatic threshold equals the slot level.']
  ],true);
  profile('srd-2024-counterspell',()=>[
    ['Trigger','You see a creature within range casting a spell with Verbal, Somatic, or Material components.'],
    ['Roll','The caster makes a Constitution saving throw.'],
    ['Outcome','On failure, the spell has no effect and the casting Action, Bonus Action, or Reaction is wasted. Any spell slot used for it is retained.']
  ]);
  editions('banishment',(level,preview,newer)=>[
    ['Targets',targets(level-3,'creature')+' you can see within range.'],
    ['Roll','Charisma saving throw.'],
    ['Outcome',newer?'On failure, the target is Incapacitated in a harmless demiplane.':'On failure, a target native to this plane is Incapacitated in a harmless demiplane. A target native to another plane is sent to its home plane.'],
    ['Return',newer?'When the spell ends, the target reappears in the space it left or the nearest unoccupied space. If the spell lasts 1 minute, an Aberration, Celestial, Elemental, Fey, or Fiend instead goes to a random location on a plane associated with its type chosen by the GM.':'A returning target reappears in the space it left or the nearest unoccupied space. A target sent home stays there if the spell lasts a full minute.'],
    ['Upcasting',moreTargets(4,'creature')]
  ],true);

  // These summaries follow the built-in buff text. Any rewrite uses the regular renderer.
  const verifiedBuffText={
  "enhance-ability-l2": "You touch a creature and choose Strength, Dexterity, Intelligence, Wisdom, or Charisma. For the duration, the target has Advantage on ability checks using the chosen ability.\n\nHigher-Level Slot. Target one additional creature per slot level above 2. You can choose a different ability for each target.",
  "burning-hands-l1": "As you hold your hands with thumbs touching and fingers spread, a thin sheet of flames shoots forth from your outstretched fingertips. Each creature in a 15-foot cone must make a Dexterity save. A creature takes 3d6 fire damage and gains Burning I on a failed save, or half as much damage on a successful one.\n\nThe fire ignites any flammable objects in the area that aren’t being worn or carried.\n\nHigher-Level Slot. When you cast this spell using a spell slot of 2nd level or higher, the damage increases by 1d6 for each slot level above 1st and the range of the cone by 5 feet at each odd level.",
  "elemental-weapon-l2": "A nonmagical weapon you touch becomes a magic weapon. Choose one of the following damage types: Acid, Cold, Fire, Lightning, or Thunder. For the duration, the weapon has a +1 bonus to attack rolls and deals an extra 1d4 damage of the chosen type when it hits. (This spell can be cast to increase the unarmed damage dealt by a Druid's Wild Shape.)\n\nHigher-Level Slot. 4th–5th: +2 to attack rolls and +2d4 damage. 6th+: +3 to attack rolls and +3d4 damage. 7th+: damage can't break Concentration, and duration becomes 8 hours.",
};
  profile('enhance-ability-l2',profiles.get('srd-2024-enhanceability').render,true);
  for(const edition of ['2014','2024']){
    profiles.set('srd-'+edition+'-burninghands',{editorial:true,slotChoice:true,render:level=>[
      ['Area','Each creature in a 15-foot Cone.'],['Roll','Dexterity saving throw.'],
      outcome((level+2)+'d6','Fire'),['Ignition','Flammable objects in the Cone that are not worn or carried ignite.'],
    ]});
  }
  profile('burning-hands-l1',level=>[
    ['Area',(15+5*Math.floor((level-1)/2))+'-ft. Cone.'],
    ['Roll','Dexterity saving throw.'],
    ['Outcome',(level+2)+'d6 Fire damage and Burning I on failure. Half damage on success.',
      [['Failure',(level+2)+'d6 Fire damage and Burning I.'],['Success','Half damage.']]],
    ['Objects','Flammable objects that are not worn or carried ignite.'],
    ['Upcasting','+1d6 damage per slot level above 1, and +5 ft. of cone length at slot levels 3, 5, 7, and 9.']
  ],true);
  profile('elemental-weapon-l2',level=>{
    const bonus=level>=6?3:level>=4?2:1;
    return [
      ['Target','One nonmagical weapon you touch. This buff can also enhance a Druid’s Wild Shape unarmed damage.'],
      ['Choice','Acid, Cold, Fire, Lightning, or Thunder.'],
      ['Outcome','The weapon is magical. Add +'+bonus+' to Attack Rolls and '+bonus+'d4 damage of the chosen type on hit.'],
      ...(level>=7?[['Duration','8 hours. Damage cannot break Concentration on the spell.']]:[]),
      ['Upcasting','Levels 4–5 give +2 and 2d4. Levels 6–9 give +3 and 3d4. From level 7, the duration is 8 hours and damage cannot break Concentration.']
    ];
  },true);
  // Reviewed, presentation-only summaries. A source change invalidates its summary.
  const editorialProfiles={
 "compelled-duel-l1":[
  "359:bd7c7f3e",
  [
   [
    "Target",
    "One visible creature within range."
   ],
   [
    "Roll",
    "Wisdom save."
   ],
   [
    "Failure",
    "Disadvantage on attacks against anyone but you; cannot willingly move more than 30 ft. from you."
   ],
   [
    "Follow-up",
    "If it attacks another creature, you have Advantage against it until your next turn ends."
   ]
  ]
 ],
 "color-spray-l1":[
  "416:37a7a3a8",
  [
   [
    "Area",
    "Chosen creatures in a 20-ft. Cone from you."
   ],
   [
    "Roll",
    "Constitution save."
   ],
   [
    "Failure",
    "Blinded until your next turn ends."
   ],
   [
    "Upcasting",
    "Each slot above 1 adds 1d10 Radiant damage on failure, half on success."
   ]
  ]
 ],
 "ensnaring-strike-l1":[
  "485:2c40bc38",
  [
   [
    "Trigger",
    "Hit with an attack; deal 1d6 Piercing damage."
   ],
   [
    "Roll",
    "Strength saving throw."
   ],
   [
    "Failure",
    "Restrained until the spell ends; 1d6 Piercing damage at the start of each of its turns."
   ],
   [
    "Success",
    "Vines shrivel away."
   ],
   [
    "Escape",
    "Action: Strength (Athletics) check against your spell save DC; success ends the spell."
   ]
  ]
 ],
 "hail-of-thorns-l1":[
  "445:c40f1365",
  [
   [
    "Trigger",
    "Hit with a ranged weapon or ammunition."
   ],
   [
    "Targets",
    "Target of the attack and chosen creatures within 5 ft. of it."
   ],
   [
    "Roll",
    "Dexterity save."
   ],
   [
    "Outcome",
    "1d10 Piercing damage on failure, half on success."
   ],
   [
    "Upcasting",
    "+1d10 damage per slot above 1; +5 ft. burst radius at each odd slot level."
   ]
  ]
 ],
 "inflict-wounds-l1":[
  "261:c34c5534",
  [
   [
    "Target",
    "One creature you touch."
   ],
   [
    "Roll",
    "Constitution save."
   ],
   [
    "Failure",
    "3d10 Necrotic damage and Sapped."
   ],
   [
    "Success",
    "Half damage only."
   ],
   [
    "Upcasting",
    "+1d10 damage per slot above 1."
   ]
  ]
 ],
 "ray-of-sickness-l1":[
  "611:0fbf8387",
  [
   [
    "Roll",
    "Ranged spell attack against a creature within range."
   ],
   [
    "Hit",
    "2d8 Poison damage; Poisoned until your next turn ends."
   ],
   [
    "Bounce",
    "After a hit, bounce to another chosen creature within 30 ft. of the original target. One bounce at base level."
   ],
   [
    "Each bounce",
    "Separate ranged spell attack; on hit, half the previous hit’s damage and Poisoned until your next turn ends."
   ],
   [
    "Upcasting",
    "+1d8 Poison damage to the initial hit and one extra bounce per slot above 1."
   ]
  ]
 ],
 "crusader-s-mantle-l2":[
  "176:5cd734ba",
  [
   [
    "Area",
    "30-ft. Emanation around you."
   ],
   [
    "Effect",
    "You and allies inside deal +1d4 Radiant damage on weapon or Unarmed Strike hits."
   ]
  ]
 ],
 "find-traps-l2":[
  "227:ed321a5a",
  [
   [
    "Effect",
    "Sense the location and nature of traps within range."
   ],
   [
    "Includes",
    "Objects or mechanisms that cause damage or danger."
   ],
   [
    "Excludes",
    "Natural weak flooring or unstable ceilings."
   ]
  ]
 ],
 "flaming-sphere-l2":[
  "555:ef790e85",
  [
   [
    "Place",
    "5-ft.-diameter sphere in an unoccupied ground space within range."
   ],
   [
    "Trigger",
    "Creature ends its turn within 5 ft. of the sphere, or you move the sphere into its space."
   ],
   [
    "Roll",
    "Dexterity save: 2d8 Fire damage on failure, half on success."
   ],
   [
    "Move",
    "Bonus Action: roll up to 30 ft. along ground; stops for the turn upon entering a creature’s space."
   ],
   [
    "Upcasting",
    "+1d8 Fire damage per slot above 2."
   ]
  ]
 ],
 "lightning-arrow-l3":[
  "429:4aa16be8",
  [
   [
    "Trigger",
    "Hit with a ranged weapon attack."
   ],
   [
    "Hit",
    "4d8 Lightning damage replaces normal weapon damage."
   ],
   [
    "Burst",
    "Chosen creatures within 10 ft. of original target take 1d8 Lightning damage without a save."
   ],
   [
    "End",
    "The weapon or ammunition returns to normal."
   ],
   [
    "Upcasting",
    "Both damage rolls increase by 1d8 per slot above 3."
   ]
  ]
 ],
 "stinking-cloud-l3":[
  "783:37d15d8f",
  [
   [
    "Area",
    "20-ft. radius Sphere; Heavily Obscured."
   ],
   [
    "Initial roll",
    "At the start of a creature’s turn inside, Constitution save."
   ],
   [
    "Failure",
    "2d8 Poison damage and Poisoned for 3 turns; no Action or Bonus Action while affected."
   ],
   [
    "Repeat",
    "At start of affected creature’s turns, even outside the cloud: repeat save. Failure deals 2d8 Poison damage; success ends this Poisoned effect."
   ],
   [
    "Limit",
    "One save at the start of its turn; failed repeat does not reset ongoing duration."
   ]
  ]
 ],
 "stoneskin-l3":[
  "114:66c78ecf",
  [
   [
    "Target",
    "One willing creature you touch."
   ],
   [
    "Effect",
    "Resistance to Bludgeoning, Piercing and Slashing damage until spell ends."
   ]
  ]
 ],
 "vampiric-touch-l3":[
  "349:46dc2d00",
  [
   [
    "Bonus Action",
    "Make a melee spell attack against one creature within reach on your turn."
   ],
   [
    "Hit",
    "3d8 Necrotic damage; regain HP equal to damage dealt."
   ],
   [
    "Upcasting",
    "+1d8 Necrotic damage per slot above 3."
   ]
  ]
 ],
 "wind-wall-l3":[
  "482:4b8a8a83",
  [
   [
    "Shape",
    "Grounded wall within range, any shape; up to 50 ft. long, 15 ft. high, 1 ft. thick."
   ],
   [
    "On appearance",
    "Each creature inside makes a Strength save: 6d8 Slashing damage on failure, half on success."
   ],
   [
    "Barrier",
    "Medium or smaller flying or gaseous creatures cannot pass; ordinary projectiles deflect upward and miss."
   ]
  ]
 ],
 "control-water-l4":[
  "2586:79cd2380",
  [
   [
    "Area",
    "Water in a chosen Cube up to 100 ft. on a side."
   ],
   [
    "Control",
    "Magic action on later turns: repeat or change effect."
   ],
   [
    "Flood",
    "Raise standing water up to 20 ft. or create a 20-ft. wave across a large body of water. Huge or smaller vehicles in path are carried across; those struck have 25% chance to capsize. Water stays raised until effect changes or spell ends; wave repeats at start of next turn while flood lasts."
   ],
   [
    "Part Water",
    "Create a trench across the area with walls of water. When effect changes or spell ends, water refills over the next round."
   ],
   [
    "Redirect Flow",
    "Direct flowing water as desired, even over obstacles or up walls. Beyond area it follows terrain; lasts until effect changes or spell ends."
   ],
   [
    "Whirlpool",
    "Area at least 50 ft. square and 25 ft. deep; whirlpool 5 ft. wide at base, up to 50 ft. at top, 25 ft. tall. Lasts until effect changes or spell ends."
   ],
   [
    "Pull",
    "When whirlpool appears and at a creature’s turn end, creatures in water within 25 ft. are pulled 10 ft. toward it."
   ],
   [
    "Damage",
    "First entry on a turn or end turn in whirlpool: Strength save, 4d8 Bludgeoning damage on failure, half on success. After first failure, later turns when damage applies deal full 4d8 without save."
   ],
   [
    "Escape",
    "Action and successful Strength (Athletics) check against spell save DC to swim away."
   ]
  ]
 ],
 "evard-s-black-tentacle-l4":[
  "787:a85f6b4f",
  [
   [
    "Area",
    "20-ft. square on visible ground; Difficult Terrain."
   ],
   [
    "Trigger",
    "Initial creatures, entering area or starting turn there. Entry and turn start can both apply on one turn."
   ],
   [
    "Roll",
    "Strength save: 4d6 Bludgeoning damage and Restrained until spell ends on failure; half damage on success."
   ],
   [
    "Repeat",
    "Already Restrained creatures still take damage; successful save does not end existing restraint."
   ],
   [
    "Escape",
    "Action: Strength (Athletics) check against spell save DC; success ends restraint for that creature."
   ]
  ]
 ],
 "fount-of-moonlight-l4":[
  "527:5ead7a35",
  [
   [
    "Light",
    "20-ft. Bright Light plus 20-ft. Dim Light."
   ],
   [
    "Effect",
    "Radiant resistance; +2d6 Radiant damage on melee attack hits."
   ],
   [
    "Reaction",
    "Immediately after a visible creature within 60 ft. damages you, force a Constitution save; failure Blinds it until your next turn ends."
   ]
  ]
 ],
 "grasping-vine-l4":[
  "1089:0af281a4",
  [
   [
    "Place",
    "Vine on a surface in a visible unoccupied space within range for duration."
   ],
   [
    "Attack",
    "On casting or Bonus Action on later turns: melee spell attack within 30 ft. of vine. Hit: 4d8 Bludgeoning damage; pull up to 30 ft. toward vine."
   ],
   [
    "Grapple",
    "Huge or smaller target Grappled (escape DC = spell save DC); up to 3 at once. Release without action."
   ],
   [
    "Failed escape",
    "Also Restrained until grapple ends."
   ],
   [
    "Constrict",
    "Action on later turns: all already Grappled targets take 2d8 Bludgeoning damage."
   ],
   [
    "Upcasting",
    "+1 grapple capacity and +1d8 constrict damage per slot above 4."
   ]
  ]
 ],
 "cloudkill-l5":[
  "809:c8efe122",
  [
   [
    "Area",
    "20-ft. radius Sphere; Heavily Obscured. Strong wind disperses fog and ends spell."
   ],
   [
    "Movement",
    "At start of your turn, move sphere 10 ft. in chosen direction."
   ],
   [
    "Trigger",
    "Other creatures inside, sphere moves into their space, enter or end turn inside; one save per turn."
   ],
   [
    "Roll",
    "Constitution save: 3d8 Poison damage + 3d8 Acid damage and Corroded on failure; half damage only on success."
   ],
   [
    "Upcasting",
    "+1d8 Acid damage per slot above 5."
   ]
  ]
 ],
 "insect-plague-l5":[
  "590:91760eb9",
  [
   [
    "Area",
    "20-ft. radius Sphere; Lightly Obscured and Difficult Terrain for duration."
   ],
   [
    "Trigger",
    "Chosen creatures inside on appearance; creatures on first entry per turn or end turn inside; one save per turn."
   ],
   [
    "Roll",
    "Constitution save: 4d10 Piercing damage on failure, half on success."
   ],
   [
    "Upcasting",
    "+1d10 Piercing damage per slot above 5."
   ]
  ]
 ],
 "jallarzi-s-storm-of-radiance-l5":[
  "760:e577884b",
  [
   [
    "Area",
    "10-ft. radius, 40-ft. high Cylinder centered on visible point within range."
   ],
   [
    "Inside",
    "Blinded, Deafened; cannot cast spells with Verbal components."
   ],
   [
    "On appearance",
    "Creatures inside have Speed 0 for 1 turn and save."
   ],
   [
    "Trigger",
    "Appearance, first entry per turn, end turn inside; one save per turn."
   ],
   [
    "Roll",
    "Constitution save: 2d12 Radiant damage + 2d12 Thunder damage on failure, half on success."
   ],
   [
    "Upcasting",
    "+1d12 to each damage type per slot above 5."
   ]
  ]
 ],
 "tree-stride-l5":[
  "575:b7ea3c2e",
  [
   [
    "Trees",
    "Living, same kind; at least your size, within 5000 ft. of each other."
   ],
   [
    "Movement",
    "Enter a tree; instantly know location of other eligible trees within 5000 ft. Step out or move to one of them as part of entry movement."
   ],
   [
    "Arrival",
    "Spot you choose within 5 ft. of destination tree."
   ],
   [
    "Limit",
    "Once each of your turns; finish every turn outside a tree."
   ]
  ]
 ],
 "wall-of-stone-l5":[
  "1418:cebc4988",
  [
   [
    "Shape",
    "Nonmagical stone: ten contiguous 10×10-ft. panels, 6 in. thick, or 10×20-ft. panels, 3 in. thick."
   ],
   [
    "Placement",
    "When wall cuts through space, creature takes 8d8 Bludgeoning damage and is pushed to side you choose."
   ],
   [
    "Trapped",
    "If surrounded by wall (or wall plus solid surface), Dexterity save. Failure Restrained until that part breaks; success may use Reaction to move up to Speed and escape."
   ],
   [
    "Support",
    "Any shape, merged with and supported by existing stone; bridge or ramp possible."
   ],
   [
    "Durability",
    "Each panel AC 15, 30 HP per inch; immune to Poison and Psychic damage. Destroyed panel deals 4d8 Bludgeoning damage within 5 ft."
   ],
   [
    "Permanence",
    "Full Concentration duration: permanent, cannot be dispelled. Otherwise disappears when spell ends."
   ]
  ]
 ],
 "yolande-s-regal-presence-l5":[
  "509:e46ef3c0",
  [
   [
    "Area",
    "10-ft. Emanation around you."
   ],
   [
    "Trigger",
    "Area enters visible creature’s space, visible creature enters area or ends turn there; you may force one save per turn."
   ],
   [
    "Roll",
    "Intelligence save."
   ],
   [
    "Failure",
    "4d8 Psychic damage and Prone; you may push up to 20 ft. away."
   ],
   [
    "Success",
    "Half damage only."
   ]
  ]
 ],
 "circle-of-death-l6":[
  "317:0cdb8eef",
  [
   [
    "Area",
    "Chosen creatures in 60-ft. radius Sphere centered within range."
   ],
   [
    "Roll",
    "Constitution save: 10d8 Necrotic damage on failure, half on success."
   ],
   [
    "Upcasting",
    "+2d8 Necrotic damage per slot above 6."
   ]
  ]
 ],
 "disintegrate-l6":[
  "593:5416c987",
  [
   [
    "Target",
    "Creature, nonmagical object or magical force creation."
   ],
   [
    "Creature roll",
    "Dexterity save: 10d6 + 40 Force damage on failure; 5d6 + 10 on success."
   ],
   [
    "At 0 HP",
    "Creature and nonmagical worn/carried items become gray dust; only True Resurrection or Wish can revive it."
   ],
   [
    "Upcasting",
    "Damage increases by 2d6 + 5 per slot above 6."
   ]
  ]
 ],
 "flesh-to-stone-l6":[
  "873:d20b6c1d",
  [
   [
    "Target",
    "One visible creature within range; Constructs automatically succeed."
   ],
   [
    "Initial roll",
    "Constitution save: failure Incapacitated for duration; success Restrained until start of your next turn."
   ],
   [
    "Repeat",
    "Incapacitated target saves at end of its turns. Two successful saves end the spell; two further failures Petrify it for the duration. Successes and failures need not be consecutive (track until three of a kind)."
   ],
   [
    "Permanence",
    "Full Concentration duration: Petrified until Greater Restoration or similar magic ends condition."
   ]
  ]
 ],
 "otto-s-irresistible-dance-l6":[
  "621:0d127805",
  [
   [
    "Target",
    "One visible creature within range."
   ],
   [
    "Roll",
    "Charisma save."
   ],
   [
    "Failure",
    "Dance in place using all movement; Disadvantage on Dexterity saves and attacks; other creatures have Advantage to attack it."
   ],
   [
    "Success",
    "All same effects until end of target’s next turn."
   ],
   [
    "Repeat",
    "On its turns, target can spend an Action to repeat save; success ends effect on itself."
   ]
  ]
 ],
 "true-seeing-l6":[
  "88:415decb8",
  [
   [
    "Target",
    "One willing creature you touch."
   ],
   [
    "Effect",
    "Truesight 120 ft. for duration."
   ]
  ]
 ],
 "wall-of-ice-l6":[
  "1381:080862dd",
  [
   [
    "Shape",
    "Create on a solid surface within range. dome/globe up to 10-ft. radius, fifteen contiguous 10-ft.-square panels or up to five 5-foot pillars; 1 ft. thick for duration."
   ],
   [
    "Placement",
    "Creature whose space wall cuts is pushed to side you choose; Dexterity save: 12d6 Cold damage on failure, half on success."
   ],
   [
    "Durability",
    "AC 12, 30 HP per 10-ft. section; immune to Cold, Poison and Psychic damage; vulnerable to Fire."
   ],
   [
    "Breach",
    "Destroyed 10-ft. section leaves frigid air. First passage on a turn: Constitution save, 5d6 Cold damage on failure, half on success."
   ],
   [
    "Upcasting",
    "+2d6 initial wall damage and +1d6 frigid-air damage per slot above 6."
   ]
  ]
 ],
 "delayed-blast-fireball-l7":[
  "915:b17ef6f8",
  [
   [
    "Place",
    "Glowing bead at chosen point within range, lasts for duration."
   ],
   [
    "Explosion",
    "When spell ends, 20-ft. radius Sphere; Dexterity save, full accumulated Fire damage on failure, half on success. Burning II either way."
   ],
   [
    "Damage",
    "Base 12d6; +2d6 at end of each of your turns while active."
   ],
   [
    "Touch",
    "Dexterity save: failure ends spell and detonates bead; success allows throw up to 40 ft."
   ],
   [
    "Collision",
    "Thrown bead explodes on entering creature's space or hitting solid object."
   ],
   [
    "Upcasting",
    "+2d6 base damage per slot above 7."
   ]
  ]
 ],
 "fire-storm-l7":[
  "439:cfcbba92",
  [
   [
    "Area",
    "Up to ten 10-ft. Cubes within range, each contiguous with another."
   ],
   [
    "Roll",
    "Dexterity save: 7d10 Fire damage and Burning II on failure, half damage on success."
   ],
   [
    "Objects",
    "Unworn and uncarried flammable objects ignite."
   ]
  ]
 ],
 "mordenkainen-s-sword-l7":[
  "324:36b0a998",
  [
   [
    "Place",
    "Spectral sword within range."
   ],
   [
    "Attack",
    "On appearance, melee spell attack against a target within 5 ft. of sword: 4d12 Force damage on hit."
   ],
   [
    "Later turns",
    "Bonus Action: move sword up to 30 ft. to visible spot and repeat attack."
   ]
  ]
 ],
 "prismatic-spray-l7":[
  "1227:d33c2a24",
  [
   [
    "Area",
    "60-ft. Cone; each creature makes Dexterity saving throw."
   ],
   [
    "Ray",
    "Roll 2d8 per target; if matching, reroll one until different, then choose which result."
   ],
   [
    "1 Red",
    "12d6 Fire damage on failure, half on success."
   ],
   [
    "2 Orange",
    "12d6 Acid damage on failure, half on success."
   ],
   [
    "3 Yellow",
    "12d6 Lightning damage on failure, half on success."
   ],
   [
    "4 Green",
    "12d6 Poison damage on failure, half on success."
   ],
   [
    "5 Blue",
    "12d6 Cold damage on failure, half on success."
   ],
   [
    "6 Indigo",
    "Failed save: Restrained; Constitution save at end of target’s next turn. Failure: Incapacitated for 2 turns."
   ],
   [
    "7 Violet",
    "Failed save: Blinded; Wisdom save at start of your next turn. Blindness ends either way; failure teleports target to plane chosen by GM."
   ],
   [
    "8 Special",
    "Two rays: roll twice, rerolling any 8."
   ]
  ]
 ],
 "incendiary-cloud-l8":[
  "789:89fc6005",
  [
   [
    "Area",
    "20-ft. radius Sphere; Heavily Obscured. Moves 10 ft. away at start of your turn."
   ],
   [
    "Trigger",
    "Appearance, cloud moves into creature space, entry or end turn inside."
   ],
   [
    "First exposure",
    "Dexterity save: 10d8 Fire damage and Burning III on failure; half damage and Burning I on success."
   ],
   [
    "Later turns",
    "When affected, full fresh 10d8 Fire damage without save. Burning applies only at first exposure, no reapplication or tier change."
   ]
  ]
 ],
 "sunburst-l8":[
  "513:6db38aa6",
  [
   [
    "Area",
    "Chosen creatures in 60-ft. radius Sphere."
   ],
   [
    "Roll",
    "Constitution save: failure 10d10 Radiant damage and Blinded 1 minute; success half damage and Blinded 1 turn."
   ],
   [
    "Repeat",
    "Blinded creature saves at end of its turns; success ends effect on itself."
   ],
   [
    "Light",
    "Dispels Darkness created by any spell in area."
   ]
  ]
 ],
 "weird-l9":[
  "496:d89709ec",
  [
   [
    "Area",
    "Chosen creatures in 30-ft. radius Sphere centered within range."
   ],
   [
    "Initial",
    "10d10 Psychic damage, then Wisdom save: Frightened for duration on failure; not Frightened on success."
   ],
   [
    "Repeat",
    "Frightened target saves at end of its turns. Failure 5d10 Psychic damage; success ends spell on that target."
   ]
  ]
 ],
 "official-ddb-3078517-backlash":[
  "311:3be3b848",
  [
   [
    "Trigger",
    "You take damage."
   ],
   [
    "Reduction",
    "Reduce by 4d6 + your spellcasting ability modifier."
   ],
   [
    "Retaliate",
    "If a creature within 60 ft. caused the damage, you may force a Constitution save: 4d6 Force damage on failure, half on success."
   ],
   [
    "Upcasting",
    "+1d6 to both reduction and damage per slot above 4."
   ]
  ]
 ],
 "official-ddb-14763-charm-monster":[
  "387:aa222acd",
  [
   [
    "Target",
    "One visible creature."
   ],
   [
    "Roll",
    "Wisdom save, with Advantage if fighting you or companions."
   ],
   [
    "Failure",
    "Charmed by you and friendly toward you."
   ],
   [
    "Ends",
    "Early if you or companions harm it in any way. When ended, it knows you charmed it."
   ],
   [
    "Upcasting",
    "One additional target per slot above 4; all within 30 ft. of one another."
   ]
  ]
 ],
 "srd-2024-charmmonster":[
  "447:cc8be925",
  [
   [
    "Target",
    "One visible creature within range."
   ],
   [
    "Roll",
    "Wisdom save, with Advantage if you or your allies are fighting it."
   ],
   [
    "Failure",
    "Charmed and Friendly to you until spell ends or you/allies damage it."
   ],
   [
    "Ends",
    "Target knows it was Charmed by you."
   ],
   [
    "Upcasting",
    "One additional creature per slot above 4."
   ]
  ]
 ],
 "srd-2014-wallofice":[
  "1369:d9eae4f5",
  [
   [
    "Shape",
    "Create on a solid surface within range. dome/sphere up to 10-ft. radius or ten contiguous 10-ft.-square panels; 1 ft. thick for duration."
   ],
   [
    "Placement",
    "Creature cut by wall is pushed to one side; Dexterity save: 10d6 Cold damage on failure, half on success."
   ],
   [
    "Durability",
    "AC 12, 30 HP per 10-ft. section; vulnerable to Fire damage."
   ],
   [
    "Breach",
    "Destroyed 10-ft. section leaves frigid air; first passage on a turn: Constitution save, 5d6 Cold damage on failure, half on success."
   ],
   [
    "Upcasting",
    "+2d6 initial wall damage and +1d6 frigid-air damage per slot above 6."
   ]
  ]
 ],
 "srd-2024-wallofice":[
  "1349:f706e0a2",
  [
   [
    "Shape",
    "Create on a solid surface within range. Dome or globe up to 10-ft. radius, or ten contiguous 10-ft.-square panels; 1 ft. thick for duration."
   ],
   [
    "Placement",
    "Creature cut by wall: push to a side you choose; Dexterity save, 10d6 Cold damage on failure, half on success."
   ],
   [
    "Durability",
    "AC 12, 30 HP per 10-ft. section; immune to Cold, Poison and Psychic damage; vulnerable to Fire damage."
   ],
   [
    "Breach",
    "Destroyed 10-ft. section leaves frigid air; first passage on a turn: Constitution save, 5d6 Cold damage on failure, half on success."
   ],
   [
    "Upcasting",
    "+2d6 initial wall damage and +1d6 frigid-air damage per slot above 6."
   ]
  ]
 ],
 "srd-2024-controlwater":[
  "2418:c02a5f7d",
  [
   [
    "Area",
    "Water in a Cube up to 100 ft. on a side. Magic action on later turns: repeat or change effect."
   ],
   [
    "Flood",
    "Raise standing water up to 20 ft. In a large body of water, instead create a 20-ft. wave crossing the area; Huge or smaller vehicles in its path are carried across and those struck have a 25% chance of capsizing. Water stays raised until spell or effect ends; wave repeats at next turn start while effect lasts."
   ],
   [
    "Part Water",
    "Trench across the area with water walls on both sides. When spell or effect ends, fills over next round."
   ],
   [
    "Redirect Flow",
    "Change flowing water direction even over obstacles or up walls; normal terrain flow resumes beyond area. Lasts until spell or effect ends."
   ],
   [
    "Whirlpool",
    "Area at least 50 ft. square and 25 ft. deep; vortex 5 ft. wide at base, up to 50 ft. wide at top, 25 ft. tall. Pull creatures in water within 25 ft. 10 ft. toward vortex; lasts until spell or effect ends."
   ],
   [
    "Whirlpool damage",
    "First entry on a turn or end of turn inside: Strength save, 2d8 Bludgeoning damage on failure, half on success."
   ],
   [
    "Escape",
    "Action to pull away; success on Strength (Athletics) check against spell save DC required to swim away."
   ]
  ]
 ],
 "srd-2014-controlwater":[
  "2889:e719f6f3",
  [
   [
    "Area",
    "Freestanding water in Cube up to 100 ft. on a side. Action on your turn: repeat or change effect."
   ],
   [
    "Flood",
    "Raise standing water up to 20 ft., spilling onto adjacent dry land. In a large body of water instead create 20-ft. wave crossing area; Huge or smaller vehicles in path carried across; those struck have 25% chance of capsizing. Water stays raised until spell or effect ends; wave repeats at next turn start while effect lasts."
   ],
   [
    "Part Water",
    "Trench across area with water walls either side; fills over next round when spell or effect ends."
   ],
   [
    "Redirect Flow",
    "Change flowing water direction even over obstacles or up walls; terrain controls flow outside area. Lasts until spell or effect ends."
   ],
   [
    "Whirlpool",
    "Water at least 50 ft. square and 25 ft. deep; vortex 5 ft. wide at base, up to 50 ft. at top, 25 ft. tall. Creatures or objects in water within 25 ft. pulled 10 ft. toward it."
   ],
   [
    "Whirlpool damage",
    "First entry on a turn or start of turn inside: Strength save; 2d8 Bludgeoning damage and caught until spell ends on failure, half damage and not caught on success. Objects take 2d8 Bludgeoning damage on first entry each turn and each round inside."
   ],
   [
    "Escape",
    "Strength (Athletics) check against spell save DC to swim away. A caught creature uses its Action to try and has Disadvantage on the check."
   ]
  ]
 ],
 "srd-2014-wish":[
  "2879:5ccdeb09",
  [
   [
    "Safe use",
    "Duplicate any spell of level 8 or lower; ignore all casting requirements including costly components."
   ],
   [
    "Object",
    "Nonmagical item worth up to 25,000 GP; no dimension exceeds 300 ft.; appears on visible unoccupied ground."
   ],
   [
    "Health",
    "Up to 20 visible creatures regain all HP and end Greater Restoration effects."
   ],
   [
    "Resistance",
    "Up to 10 visible creatures gain resistance to one chosen damage type."
   ],
   [
    "Immunity",
    "Up to 10 visible creatures gain immunity to one spell or magical effect for 8 hours."
   ],
   [
    "Reroll",
    "Undo a recent event: reroll any roll within last round including your last turn; choose Advantage or Disadvantage and which result to use."
   ],
   [
    "Other wishes",
    "State precisely to GM. May fail, partly succeed or have unforeseen consequences; greater wishes are riskier (see Original spell text for examples)."
   ],
   [
    "Stress",
    "All uses other than spell duplication: until Long Rest, each spell you cast deals you 1d10 Necrotic damage per level, irreducible and unavoidable. STR becomes 3 if higher, for 2d4 days; each day of rest/light activity reduces remaining recovery by two days. 33% chance you can never cast Wish again."
   ]
  ]
 ],
 "srd-2024-wish":[
  "3447:57bd8df2",
  [
   [
    "Safe use",
    "Duplicate any spell of level 8 or lower; ignore all casting requirements including costly components."
   ],
   [
    "Object Creation",
    "Nonmagical item worth up to 25,000 GP; no dimension exceeds 300 ft.; visible unoccupied ground."
   ],
   [
    "Instant Health",
    "You and up to 20 visible creatures regain all HP and end Greater Restoration effects."
   ],
   [
    "Resistance",
    "Up to 10 visible creatures gain permanent Resistance to one chosen damage type."
   ],
   [
    "Spell Immunity",
    "Up to 10 visible creatures gain immunity to one spell or magical effect for 8 hours."
   ],
   [
    "Sudden Learning",
    "Replace one feat with an eligible feat; lose old benefits, gain new. Cannot replace a feat required by another feat or feature."
   ],
   [
    "Roll Redo",
    "Reroll any die roll within last round including last turn; choose Advantage or Disadvantage and which result to use."
   ],
   [
    "Reshape Reality",
    "State precisely to GM. May fail, partly succeed or have unforeseen consequences; world-altering wishes may attract foes, gods' servants may intervene, undoing the multiverse fails. See Original spell text for examples."
   ],
   [
    "Stress",
    "All uses other than spell duplication: until Long Rest, each spell cast deals you 1d10 Necrotic damage per level, irreducible and unavoidable. STR becomes 3 for 2d4 days; each day of rest/light activity reduces remaining recovery by two days. 33% chance you can never cast Wish again."
   ]
  ]
 ]
};
  function fingerprint(text){
    const normalized=String(text??'').replace(/\s+/g,' ').trim();
    let hash=2166136261;
    for(let i=0;i<normalized.length;i++)hash=Math.imul(hash^normalized.charCodeAt(i),16777619);
    return normalized.length+':'+(hash>>>0).toString(16).padStart(8,'0');
  }
  function editorialEntry(value){
    const record=editorialProfiles[value?.id];
    return record&&record[0]===fingerprint(value.description)?{render:()=>record[1],editorial:true}:null;
  }
  function entryFor(value){
    const original=verifiedBuffText[value?.id];
    const normalize=text=>String(text??'').replace(/\s+/g,' ').trim();
    return original!=null&&normalize(value.description)!==normalize(original)?null:profiles.get(value?.id)||editorialEntry(value);
  }

  function viewButton(){
    const button=document.createElement('button');
    button.type='button';
    button.id='deckSpellView';
    button.className='deck-floating-button';
    let resultsFrame=0;
    function syncLabel(){
      const normal=mode==='normal';
      button.textContent=normal?'Normal':'Simple';
      button.setAttribute('aria-pressed',String(!normal));
      button.title=normal?'Show Simple view':'Show Normal view';
    }
    button.addEventListener('click',()=>{
      mode=mode==='normal'?'simplified':'normal';
      for(const node of document.querySelectorAll(mode==='simplified'?'.deck-spell-simplified[data-deck-lazy-spell]':'.deck-spell-normal-text[data-deck-lazy-spell]'))materialize(node);
      document.documentElement.dataset.deckSpellPresentation=mode;
      try{localStorage.setItem(key,mode);}catch(_){}
      syncLabel();
      if(resultsFrame)cancelAnimationFrame(resultsFrame);
      resultsFrame=requestAnimationFrame(()=>{
        resultsFrame=0;
        for(const original of document.querySelectorAll('.deck-spell-normal-text'))original.open=mode==='normal';
        const selector=mode==='normal'?'.deck-spell-normal-text':'.deck-spell-simplified';
        const page=document.querySelector('.site-page.is-active');
        page?.querySelectorAll('.is-open '+selector).forEach(node=>window.DeckNavigation?.feedbackNode(node,'reader'));
      });
    });
    syncLabel();
    return button;
  }
  const terms=()=>window.DeckComponents.terms;
  // The text dataset remains authoritative. Separate only explicit scaling headings
  // or reviewed self-scaling sentences, never slot costs or effects on other spells.
  const slotHeading=/\b(?:At Higher Levels|Using a Higher-Level Spell Slot|Higher[- ]Slots?|Higher-Level Slot)\s*[.:]\s*/i;
  const cantripHeading=/\b(?:Cantrip Upgrade|Cantrip Scaling|Scaling)\s*[.:]\s*/i;
  const implicitSlot=/(?:^|(?<=[.!?])\s+)(Each (?:two )?(?:spell )?slot levels? above\s+\d+|(?:Add|Increase) [^.!?\n]{1,140}? per slot level above\s+\d+)/i;
  const implicitCantrip=/(?:^|(?<=[.!?])\s+)((?:This|The) spell[’']s damage increases by|The spell creates more than one beam when you|At character levels? 5\b|(?:Damage (?:becomes|rises|increases)(?: to)?|Use two damage dice) [^.!?\n]{0,80}?at character levels? 5\b)/i;
  const specialStarts={
    'official-ddb-3368625-conjure-tools':'A level 3 slot',
    'official-ddb-2119578-gate-seal':'A slot of level 6 or higher',
    'official-ddb-2337-elemental-weapon':'With slots 5',
    'official-ddb-2619164-elemental-weapon':'With a level 5',
    'official-ddb-2317-hex':'Slots of levels 3',
    'official-ddb-416803-immovable-object':'A level 4',
    'official-ddb-2618955-grasping-vine':'The vine may hold one creature at a time',
    'official-ddb-3360237-mordenkainens-lucubration':'Casting with a level 6',
    'official-ddb-14595-shadow-blade':'Damage becomes 3d8 with a level',
    'official-ddb-14604-summon-lesser-demons':'Slots 6–7',
    'official-ddb-92692-galders-speedy-courier':'an 8th-level slot permits delivery across planes'
  };
  const followingRules={
    'official-ddb-3078520-spellfire-storm':'Circle casting',
    'official-ddb-3269390-sticks-to-snakes':'Venomous Snake:',
    'official-ddb-14614-tiny-servant':'Tiny Construct:',
    'official-ddb-14603-summon-greater-demon':'Blood must come from'
  };
  function splitRules(value){
    const text=String(value.description??'').replace(/\r\n?/g,'\n').trim();
    const cantrip=Number(value.level)===0;
    const heading=cantrip?cantripHeading:slotHeading, implicit=cantrip?implicitCantrip:implicitSlot;
    let match=heading.exec(text),start=match?.index??-1,content=start+(match?.[0].length??0);
    if(start<0){
      const special=specialStarts[value.id];
      const known=special?text.indexOf(special):-1;
      match=implicit.exec(text);
      if(known>=0){start=known;content=start}
      else if(match){start=match.index+match[0].indexOf(match[1]);content=start}
    }
    const label=cantrip?'Cantrip Scaling':'At higher levels';
    if(start<0)return {body:text,scaling:'',label};
    let end=text.length;
    const stop=followingRules[value.id];
    if(stop){const index=text.indexOf(stop,content);if(index>=0)end=index;}
    // SRD stat blocks start with the entry name, then its size and type.
    const stat=/\n[^\n]+\n(?:Tiny|Small|Medium|Large|Huge|Gargantuan)\b[^\n]*\b(?:Construct|Undead|Beast|Elemental|Celestial|Fiend|Fey|Dragon|Aberration|Plant)\b/i.exec(text.slice(content));
    if(stat)end=Math.min(end,content+stat.index);
    if(value.id==='official-ddb-92692-galders-speedy-courier'){
      const period=text.indexOf('.',content);if(period>=0)end=period+1;
    }
    // Preserve all source clauses. The courier's semicolon requires a minimal
    // punctuation boundary change in presentation only.
    let before=text.slice(0,start).trimEnd();
    if(value.id==='official-ddb-92692-galders-speedy-courier')before=before.replace(/;$/,'.');
    const after=text.slice(end).trimStart();
    let scaling=text.slice(content,end).trim();
    if(value.id==='official-ddb-92692-galders-speedy-courier')scaling=scaling.replace(/^an /,'An ');
    if(!scaling)return {body:text,scaling:'',label};
    return {body:[before,after].filter(Boolean).join('\n\n'),scaling,label};
  }
  function scalingOptions(body,text){
    // Scaling shared by damage and another effect must remain neutral.
    const safe=/\bdamage\b/i.test(text)&&!/\b(?:reduction|reduce[sd]?|healing|heal[sd]?|hit points?|HP|chosen|either|both damage types)\b/i.test(text);
    return {inheritedDamageType:safe?terms().singleDamageType(body):null};
  }
  function previewResult(value,lines,level){
    const ink=text=>terms().emphasizeRules(String(text));
    const base=Number(value.level);
    const original=level===base?lines:DeckSpellScaling.preview(value,splitRules(value),base);
    return lines.map(([name,total,delta],index)=>{
      const average=DeckSpellScaling.comparison(value,original,lines,index);
      return '<div><span>'+ink(name)+'</span><b>'+ink(total)+'</b>'+
        (delta?'<small>'+ink(delta)+'</small>':'')+
        (average?'<small class="deck-preview-mean">'+average+'</small>':'')+'</div>';
    }).join('')+'<small>Level '+base+' → Level '+level+' · Preview only</small>';
  }
  function scalingBlock(label,full,simple='',{rich=false,body='',value=null,preview=null}={}){
    if(!full&&!simple)return '';
    const ruleMarkup=text=>terms().rulesText(text,scalingOptions(body,text));
    const rule=simple&&full?'<div class="deck-spell-scaling-full">'+ruleMarkup(full)+'</div><div class="deck-spell-scaling-simple">'+ruleMarkup(simple)+'</div>':ruleMarkup(full||simple);
    if(!preview)return '<section class="deck-mechanics-group deck-spell-scaling'+(rich?' deck-spell-scaling-rich':'')+'" aria-label="'+label+'"><h4>'+label+'</h4>'+rule+'</section>';
    const base=Number(value.level);
    const buttons=Array.from({length:10-base},(_,i)=>'<button type="button" aria-label="Slot level '+(base+i)+'" data-preview-level="'+(base+i)+'" aria-pressed="'+(i===0)+'">'+(base+i)+'</button>').join('');
    return '<details class="deck-preview deck-spell-scaling" data-preview-spell="'+value.id+'"><summary>'+window.DeckComponents.cards.chevron('deck-preview-arrow')+'<b>'+label+'</b>'+rule+'</summary>'+
      '<div class="deck-levels" role="group" aria-label="Slot level">'+buttons+'</div><output aria-live="polite">'+previewResult(value,preview,base)+'</output></details>';
  }
  function calculator(value,parts){
    if(!parts.scaling||!(value.level>0&&value.level<9))return null;
    const base=DeckSpellScaling.preview(value,parts,Number(value.level));
    return base.length?base:null;
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest?.('[data-preview-level]');
    if(!button)return;
    const panel=button.closest('[data-preview-spell]');
    const value=canonical(panel.dataset.previewSpell);
    if(!value)return;
    const level=Number(button.dataset.previewLevel);
    const lines=DeckSpellScaling.preview(value,splitRules(value),level);
    for(const slot of panel.querySelectorAll('[data-preview-level]'))slot.setAttribute('aria-pressed',String(slot===button));
    panel.querySelector('output').innerHTML=previewResult(value,lines,level);
    const parent=panel.parentElement;
    DeckSpellArea.resize(parent,lines);
    const block=parent.querySelector('[data-simplified-spell]');
    if(block&&profiles.get(value.id)?.slotChoice)refreshRows(block);
  });
  const splitRows=result=>{
    const all=result.rows||result;
    return {body:all.filter(([label])=>label!=='Upcasting'),scaling:all.filter(([label])=>label==='Upcasting').map(([,info])=>info).join('\n\n')};
  };
  function rows(result,reader=true){
    const body=splitRows(result).body;
    return '<dl class="deck-mechanics-rows">'+(reader?body.flatMap(row=>row[2]||[row]):body).map(([label,info])=>{
      const kind=reader&&/^(Failure|Success)$/.test(label)?' data-outcome="'+label.toLowerCase()+'"':'';
      return '<div><dt'+kind+'>'+terms().highlightText(label)+'</dt><dd>'+terms().emphasizeRules(info)+'</dd></div>';
    }).join('')+'</dl>';
  }
  function markup(value,entry,slot,interactive=false,selected){
    const base=Number(value.level);
    const result=entry.render(slot??selected??base,slot!=null);
    const options=(values,first)=>values.map((name,i)=>'<option value="'+(first+i)+'">'+name+'</option>').join('');
    const form=result.options?'<label>Effect <select data-simplified-form>'+options(result.options,0)+'</select></label>':'';
    const control=!interactive&&!entry.editorial&&slot==null&&entry.slotChoice&&base<9?'<label>Preview slot <select data-simplified-slot>'+options(Array.from({length:10-base},(_,i)=>'Level '+(base+i)),base)+'</select></label>':'';
    return '<section class="'+(slot==null?'deck-spell-simplified':'deck-session-mechanics')+'" data-simplified-spell="'+value.id+'" data-base="'+base+'" data-cast-slot="'+(slot??'')+'" aria-label="Spell mechanics">'+
      (control||form?'<div class="deck-simplified-controls">'+control+form+'</div>':'')+'<div data-simplified-rows>'+rows(result,slot==null)+'</div>'+ (slot!=null?scalingBlock(base?'At Higher Levels':'Cantrip Scaling',splitRows(result).scaling||splitRules(value).scaling,'',{body:splitRules(value).body}):'')+'</section>';
  }
  // Keep table rows, stat blocks, lists and authored line structure intact.
  // Only prose is segmented; the underlying description is never rewritten.
  const tableOrStat=text=>/(?:^|\n)(?:d\d+\s|Size\s+(?:HP|Hit Points|AC)|.*\S {2,}\S|(?:0?\d{1,2}|00)[–—-](?:0?\d{1,2}|00)\s|(?:Tiny|Small|Medium|Large|Huge|Gargantuan)\b[^\n]*\b(?:Construct|Undead|Beast|Elemental|Celestial|Fiend|Fey|Dragon|Aberration|Plant)\b)/i.test(text);
  const hasList=text=>/(?:^|\n)\s*[•●-]\s/.test(text);
  const sectionStart=/(?=\s+(?:Flood|Part Water|Redirect Flow|Whirlpool|Object Creation|Instant Health|Resistance|Spell Immunity|Sudden Learning|Roll Redo|Reshape Reality)\.\s)/g;
  function proseGroups(text){
    const paragraphs=text.split(/\n[ \t]*\n+/).flatMap(part=>part.replace(/\s+/g,' ').trim().split(sectionStart)).map(part=>part.trim()).filter(Boolean);
    return paragraphs.flatMap(part=>{
      if(part.length<=330)return [part];
      // Split only at sentence boundaries, avoiding numbered abbreviations and
      // source labels. Multiple related sentences stay together.
      const sentences=part.match(/[^]+?(?:[.!?](?=\s+[A-Z“‘]|$)|$)/g)||[part];
      const groups=[];let current='';
      for(const sentence of sentences){
        const next=sentence.trim();
        if(current.length>=200&&current.length+next.length>350&&!/\b(?:ft|in|e\.g|i\.e|vs)\.$/i.test(current)){groups.push(current);current='';}
        current+=(current?' ':'')+next;
      }
      if(current)groups.push(current);
      return groups;
    });
  }
  // Editorial boundaries are anchors in the supplied text. Never reconstruct
  // a rule from its heading or reuse another edition's wording.
  const readingSections={
    fireball:['Explosion',['Each creature','Saving throw'],['Fire spreads','Ignition'],['Flammable objects','Ignition']],
    spiritguardians:['Protective spirits',['When you cast','Exempt creatures'],['An affected creature','Movement and saving throws'],['Any other creature','Movement and saving throws'],['On a failed save','Damage']],
    holdperson:['Choose a target',['At the end of each','Breaking free']],
    holdmonster:['Choose a target',['At the end of each','Breaking free']],
    lightningbolt:['Line of lightning',['Each creature','Saving throw'],['The lightning ignites','Ignition']],
    moonbeam:['Pillar of light',['When the Cylinder appears','Initial save'],['When a creature enters','Entering the beam'],['A shapechanger','Shapechangers'],['On each of your turns','Moving the beam']],
    haste:['Choose a target',['Until the spell ends','Benefits'],['That action','Extra action'],['When the spell ends','Aftereffect']],
    banishment:['Banish a creature',['If the target is native','Native to this plane'],['If the target is not native','From another plane'],['When the spell ends','Return']],
    web:['Area',['If the webs','Anchoring the webs'],['Each creature','Saving throw'],['A creature restrained','Breaking free'],['The webs are flammable','Fire']],
    cloudkill:['Poisonous fog',['When a creature enters','Exposure'],['Each creature','Saving throw'],['The fog moves','Drift'],['The Sphere moves','Drift']],
    burninghands:['Cone of flame',['Each creature','Saving throw'],['The fire ignites','Ignition'],['Flammable objects','Ignition']],
    'burning-hands-l1':['Cone of flame',['Each creature','Saving throw'],['The fire ignites','Ignition']],
    'ensnaring-strike-l1':['On a hit',['The target then','Saving throw'],['While restrained','Ongoing damage'],['It can take','Breaking free']],
    'hail-of-thorns-l1':['On a hit',['The target of the attack','Burst']],
    'ray-of-sickness-l1':['First attack',['After a hit','Bounces']],
    'flaming-sphere-l2':['Place the sphere',['Any creature','End of turn'],['As a Bonus Action','Move the sphere']],
    'lightning-arrow-l3':['Direct hit',['Each creature','Nearby creatures']],
    'vampiric-touch-l3':['Life drain',['As a bonus action','Attack and healing']],
    'evard-s-black-tentacle-l4':['Area',['Each creature','Initial save'],['A creature makes that save','Repeat saves'],['A Restrained creature','Breaking free']],
    'cloudkill-l5':['Corrosive fog',['Each creature','Initial save'],['A creature must also','Repeat saves'],['The Sphere moves','Movement']],
    'delayed-blast-fireball-l7':['Place the bead',['When the spell ends','Explosion'],['The spell’s base damage','Accumulated damage'],['If a creature touches','Touching the bead']]
  };
  const phases=[
    [/^(?:At the (?:start|end) of |On each of |On subsequent turns|On later turns|Whenever |Each time )/i,'Recurring effect'],
    [/^(?:When (?:this|the) spell ends|If (?:this|the) spell ends)/i,'When the spell ends'],
    [/^On a (?:failed save|failure)\b/i,'Failure'],[/^On a (?:successful save|success)\b/i,'Success'],
    [/^On a hit\b/i,'Hit'],[/^On a miss\b/i,'Miss'],
    [/^(?:As a Bonus Action|As an action|You can use (?:an action|a bonus action))\b/i,'Action'],
    [/^(?:Choose|Select|Touch)\b/i,'Target'],[/^(?:Each|Any) creature [^.]*\bsav(?:e|ing throw)\b/i,'Saving throw']
  ];
  function readingGroups(value,text,simple){
    const plan=readingSections[value.id?.replace(/^srd-(?:2014|2024)-/,'')];
    const groups=[];
    for(const part of proseGroups(text)){
      const sentences=terms().ruleSentences(part);
      let current;
      for(const sentence of sentences){
        const title=plan?(!groups.length?plan[0]:plan.slice(1).find(([start])=>sentence.startsWith(start))?.[1]):phases.find(([test])=>test.test(sentence))?.[1];
        if(!current||title||simple){
          current={title,text:sentence};
          groups.push(current);
        }else current.text+=' '+sentence;
      }
    }
    return groups;
  }
  function readableRules(text,simple=false,value=null){
    text=String(text??'').replace(/\u00a0/g,' ').trim();
    if(!text)return '';
    if(tableOrStat(text)||hasList(text))return terms().rulesText(text);
    if(!value)return proseGroups(text).map(part=>terms().rulesText(part)).join('');
    const groups=readingGroups(value,text,simple);
    if(simple&&groups.length>1)return '<ul class="deck-simple-spell-rules">'+groups.map(({title,text})=>'<li>'+(title?'<strong>'+title+'</strong>':'')+terms().rulesText(text)+'</li>').join('')+'</ul>';
    return groups.map(({title,text})=>(title&&groups.length>1?'<h4>'+title+'</h4>':'')+terms().rulesText(text)).join('');
  }
  function quickRules(value,text){
    return '<section class="deck-spell-simplified" aria-label="Spell mechanics">'+readableRules(text??value.description,true,value)+'</section>';
  }
  function canonical(id){
    return window.DeckLibrary.service('dnd-spells').findVariant(id)||window.DeckLibrary.content.get('spell',id);
  }
  function simpleView(value,parts,entry,interactive,selected){
    return entry?markup(value,entry,null,interactive,selected):quickRules(value,parts.body);
  }
  function materialize(node){
    const id=node.dataset.deckLazySpell;
    if(!id)return;
    const value=canonical(id);
    if(!value)return;
    const parts=splitRules(value);
    if(node.classList.contains('deck-spell-simplified')){
      const parent=node.parentElement;
      const panel=parent.querySelector('[data-preview-spell]');
      const template=document.createElement('template');
      const selected=Number(panel?.querySelector('[aria-pressed=true]')?.dataset.previewLevel)||undefined;
      template.innerHTML=simpleView(value,parts,entryFor(value),!!panel,selected);
      const section=template.content.firstElementChild;
      node.replaceWith(section);
    }else{
      node.insertAdjacentHTML('beforeend',readableRules(parts.body,false,value));
      delete node.dataset.deckLazySpell;
    }
  }
  document.addEventListener('toggle',event=>{
    if(event.target.matches?.('.deck-spell-normal-text[data-deck-lazy-spell][open]'))materialize(event.target);
  },true);
  function simplify(value,{richHTML=null}={}){
    const parts=splitRules(value),entry=entryFor(value);
    const reviewed=verifiedBuffText[value.id]!=null&&entry!=null&&!window.DeckAuthoring?.isCustom?.('spell',value.id);
    if(reviewed&&!window.DeckAuthoring?.isEdited?.('spell',value.id))richHTML=null;
    if(!parts.body)return scalingBlock(parts.label,parts.scaling,'',{body:parts.body});
    // Only immutable stock text can be looked up later by ID. Edited or
    // detached custom text is rendered from the actual supplied record.
    const lazy=richHTML==null&&/^[a-z0-9-]+$/.test(value.id)&&canonical(value.id)?.description===value.description;
    const stock=lazy&&(value.edition||reviewed||(!window.DeckAuthoring?.isEdited?.('spell',value.id)&&!window.DeckAuthoring?.isCustom?.('spell',value.id)&&
      !(typeof spellEdits!=='undefined'&&spellEdits?.[value.id])&&/-l[0-9]$/.test(value.id)));
    const preview=stock?calculator(value,parts):null;
    const normal=mode==='normal'||!lazy?richHTML??readableRules(parts.body,false,value):'';
    const simple=mode==='simplified'||!lazy?simpleView(value,parts,entry,!!preview):'<section class="deck-spell-simplified" data-deck-lazy-spell="'+value.id+'" aria-label="Spell mechanics"></section>';
    const pending=mode==='simplified'&&lazy?' data-deck-lazy-spell="'+value.id+'"':'';
    const summary=entry?splitRows(entry.render(Number(value.level),false)).scaling:'';
    const scaling=richHTML!=null
      ?scalingBlock(parts.label,parts.scaling||summary,'',{rich:true,body:parts.body})
      :scalingBlock(parts.label,parts.scaling,summary,{body:parts.body,value,preview});
    return (stock?DeckSpellArea.markup(value):'')+simple+'<details class="deck-spell-normal-text"'+pending+(mode==='normal'?' open':'')+'><summary>Original spell text</summary>'+normal+'</details>'+scaling;
  }
  function audit(value){
    const parts=splitRules(value),entry=entryFor(value);
    const kind=entry?(entry.editorial?'editorial-summary':'interactive-profile'):tableOrStat(parts.body)?'table/stat-text':hasList(parts.body)?'source-list':parts.body.length<=330?'concise-source':'structured-source';
    return {kind,characters:parts.body.length,groups:proseGroups(parts.body).length,scaling:!!parts.scaling,needsEditorialReview:!entry&&parts.body.length>330};
  }
  function castPreview(value,level){
    const entry=entryFor(value);
    if(entry&&!entry.editorial)return markup(value,entry,level??Number(value.level));
    const richHTML=value.edition?null:window.DeckHomebrew?.getHTML('spell',value.id,'description');
    const parts=splitRules(value);
    return '<details class="deck-dnd-source-details"><summary>Spell rules</summary>'+(richHTML??readableRules(parts.body)+scalingBlock(Number(value.level)?'At Higher Levels':'Cantrip Scaling',parts.scaling,'',{body:parts.body}))+'</details>';
  }
  document.addEventListener('change',event=>{
    if(!event.target.matches?.('[data-simplified-slot],[data-simplified-form]'))return;
    refreshRows(event.target.closest('[data-simplified-spell]'));
  });
  function refreshRows(block){
    const base=Number(block.dataset.base);
    const castSlot=block.dataset.castSlot;
    const level=Number(castSlot||block.querySelector('[data-simplified-slot]')?.value||block.parentElement.querySelector('[data-preview-level][aria-pressed=true]')?.dataset.previewLevel||base);
    const entry=profiles.get(block.dataset.simplifiedSpell);
    const option=entry.render(base,false).options?.[Number(block.querySelector('[data-simplified-form]')?.value)];
    const result=entry.render(level,Boolean(castSlot),option);
    block.querySelector('[data-simplified-rows]').innerHTML=rows(result,!castSlot);
    const scaling=block.parentElement.querySelector('.deck-spell-scaling-simple');
    if(scaling){
      const service=window.DeckLibrary.service('dnd-spells');
      const value=service.findVariant(block.dataset.simplifiedSpell)||window.DeckLibrary.content.get('spell',block.dataset.simplifiedSpell);
      const text=splitRows(result).scaling;
      scaling.innerHTML=terms().rulesText(text,scalingOptions(splitRules(value||{}).body,text));
    }
  }
  return Object.freeze({viewButton,simplify,castPreview,splitRules,scalingBlock,calculator,audit});
})();
