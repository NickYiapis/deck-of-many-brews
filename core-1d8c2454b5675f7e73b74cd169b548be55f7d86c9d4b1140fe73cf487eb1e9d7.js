const DeckSpellStatBlocks = (() => {
  const profiles = new Map();
  const abilities = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
  const command = 'It acts immediately after you on your Initiative. Verbal commands cost no Action. Without a command, it Dodges and moves away from danger. It disappears at 0 HP or when the spell ends.';
  const understands = 'Understands your languages';
  const dark = 'Darkvision 60 ft.';
  const passive = (score, vision = dark) => [vision, 'Passive Perception ' + score].filter(Boolean).join(' · ');
  const known = language => language + ' · ' + understands;
  const walk = speed => 'Walk ' + speed + ' ft.';
  const scaled = (base, step, minimum) => level => base + step * (level - minimum);
  const extra = (dice, bonus, level) => dice + ' + ' + (bonus + level);
  const half = level => Math.floor(level / 2);
  const named = (title, text) => [title, text];
  const multi = (level, attack = '') => named('Multiattack', 'Makes ' + half(level) + (attack ? ' ' + attack : '') + (half(level) === 1 ? ' attack.' : ' attacks.'));
  const strike = (name, reach, damage, effect = '') => named(name, reach + ' using your spell attack modifier, one target. Hit: ' + damage + ' damage.' + (effect ? ' ' + effect : ''));
  const incorporeal = named('Incorporeal Movement', 'Moves through creatures and objects as Difficult Terrain. Ending its turn inside an object shunts it to the nearest unoccupied space for 1d10 Force damage per 5 ft. moved.');
  const flyby = named('Flyby', 'Flying out of an enemy’s reach provokes no Opportunity Attack.');
  const defaultIntro = 'Summon an allied spirit in a visible, unoccupied space within range.';
  function register(ids, common, variants = {}) {
    for (const id of ids) profiles.set(id, {...common, ...variants[id]});
  }

  register(['official-ddb-721187-summon-beast', 'official-ddb-2619106-summon-beast'], {
    title:'Bestial Spirit', type:'Small Beast', alignment:'Neutral',
    intro:'Summon an allied Small Beast in a visible, unoccupied space within range.',
    forms:['Air','Land','Water'], initial:'Land', scores:[18,11,16,4,14,5],
    stats:(level, form) => ({
      hp:scaled(form === 'Air' ? 20 : 30, 5, 2)(level), ac:11 + level,
      speed:walk(30) + ' · ' + {Air:'Fly 60 ft.', Land:'Climb 30 ft.', Water:'Swim 30 ft.'}[form],
      senses:passive(12),
      traits:form === 'Air' ? [flyby] : [
        named('Pack Tactics', 'The spirit has Advantage on attacks against a creature if a non-Incapacitated ally of the spirit is within 5 ft. of it.'),
        ...(form === 'Water' ? [named('Water Breathing','The spirit can breathe only underwater.')] : [])
      ],
      actions:[multi(level,'Rend'), strike('Rend','Melee, reach 5 ft.',extra('1d8',4,level) + ' Piercing')]
    })
  });

  register(['official-ddb-3360242-battle-familiar'], {
    title:'Battle Familiar', type:'Medium Celestial, Fey, or Fiend',
    intro:'Summon an allied familiar in an empty space within 10 ft. You can have only one familiar. Recasting replaces it.',
    forms:['Brute','Flyer','Stalker'], scores:[16,16,12,8,13,10], proficiency:'',
    before:'The familiar rolls Initiative and disappears at 0 HP, your death, or when the spell ends, dropping its equipment.',
    after:'An existing Find Familiar keeps its type, alignment, HP, Hit Dice, and granted features. It gains the form’s HP as Temporary HP and can attack. Losing that Temporary HP ends the spell. When the spell ends, any remaining Temporary HP vanishes and it returns to its original form.',
    stats:(level, form) => ({
      hp:scaled(form === 'Brute' ? 30 : 20,5,2)(level), ac:11 + level + (form === 'Brute' ? 2 : 0),
      speed:walk(40) + ' · Swim 30 ft.' + (form === 'Flyer' ? ' · Fly 30 ft. (hover)' : ''),
      senses:passive(11,''), immunities:'Charmed, Frightened', saveBonus:abilities.map(() => half(level)),
      traits:[named('Checks and Saves','Add ' + signed(half(level)) + ' to all ability checks and Saving Throws.'), ...(form === 'Flyer' ? [flyby] : [])],
      actions:[multi(level,'Rend'), strike('Rend','Melee, reach 5 ft.',extra('1d8',3,level) + ' Force'),
        ...(form === 'Stalker' ? [named('Stalker','Replace one Rend with movement up to half its Speed without provoking Opportunity Attacks, then Hide.')] : [])]
    })
  });

  register(['official-ddb-721204-summon-fey','official-ddb-2619115-summon-fey'], {
    title:'Fey Spirit', type:'Small Fey', alignment:'Neutral', forms:['Fuming','Mirthful','Tricksy'], scores:[13,16,14,14,11,16],
    stats:(level, form, newer) => {
      const attack = newer ? 'Fey Blade' : 'Shortsword';
      return {hp:scaled(30,10,3)(level), ac:12+level, speed:newer ? walk(30)+' · Fly 30 ft.' : walk(40),
        senses:passive(10), languages:known('Sylvan'), immunities:'Charmed',
        actions:[multi(level,attack), strike(attack,'Melee, reach 5 ft.',newer ? extra('2d6',3,level)+' Force' : extra('1d6',3,level)+' Piercing plus 1d6 Force')],
        bonus:[named('Fey Step','Teleport up to 30 ft. to a visible, unoccupied space. ' + {
          Fuming:'The spirit has Advantage on its next attack this turn.',
          Mirthful:'One visible creature within 10 ft. makes a Wisdom save against your spell save DC. On a failure it is Charmed by you and the spirit for 1 minute or until it takes damage.',
          Tricksy:'Create magical Darkness in a '+(newer?10:5)+'-foot cube within 5 ft. until the end of the spirit’s next turn.'
        }[form])]};
    }
  });

  register(['official-ddb-718613-summon-aberration','official-ddb-2619105-summon-aberration'], {
    title:'Aberrant Spirit', type:'Medium Aberration', alignment:'Neutral', scores:[16,10,15,16,10,6],
    stats:(level, form, newer) => ({
      hp:scaled(40,10,4)(level), ac:11+level, speed:walk(30)+(form==='Beholderkin'?' · Fly 30 ft. (hover)':''),
      senses:passive(10), languages:known('Deep Speech'), immunities:'Psychic',
      traits:form==='Slaad' ? [named('Regeneration','Regains 5 HP at the start of its turn if it has at least 1 HP.')] : form==='Beholderkin' ? [] :
        [named('Psychic Aura','At the start of its turn, unless Incapacitated, creatures within 5 ft.'+(newer?' other than you':'')+' make a Wisdom save against your spell save DC. On a failure, a creature takes 2d6 Psychic damage.')],
      actions:[multi(level),form==='Slaad' ? strike('Claws','Melee, reach 5 ft.',extra('1d10',3,level)+' Slashing','The target cannot regain HP until the start of the spirit’s next turn.') :
        strike(form==='Beholderkin'?'Eye Ray':'Psychic Slam',form==='Beholderkin'?'Ranged, range 150 ft.':'Melee, reach 5 ft.',extra('1d8',3,level)+' Psychic')]
    })
  }, {
    'official-ddb-718613-summon-aberration':{forms:['Beholderkin','Slaad','Star Spawn']},
    'official-ddb-2619105-summon-aberration':{forms:['Beholderkin','Mind Flayer','Slaad']}
  });

  register(['official-ddb-721194-summon-celestial','official-ddb-2619108-summon-celestial'], {
    title:'Celestial Spirit', type:'Large Celestial', alignment:'Neutral', forms:['Avenger','Defender'], scores:[16,14,16,10,14,16],
    stats:(level, form, newer) => ({
      hp:scaled(40,10,5)(level), ac:11+level+(form==='Defender'?2:0), speed:walk(30)+' · Fly 40 ft.',
      senses:passive(12), languages:known('Celestial'), resistances:'Radiant', immunities:'Charmed, Frightened',
      actions:[multi(level),form==='Avenger' ? strike('Radiant Bow','Ranged, range '+(newer?'600':'150/600')+' ft.',extra('2d6',2,level)+' Radiant') :
        strike('Radiant Mace','Melee, reach 5 ft.',extra('1d10',3,level)+' Radiant','The spirit or one visible creature within 10 ft. of the target can gain 1d10 Temporary HP.'),
        named('Healing Touch (1/day)','Another creature the spirit touches regains '+extra('2d8',0,level)+' HP.')]
    })
  });

  register(['official-ddb-721195-summon-construct','official-ddb-2619111-summon-construct'], {
    title:'Construct Spirit', type:'Medium Construct', alignment:'Neutral', forms:['Clay','Metal','Stone'], scores:[18,10,18,14,11,5],
    stats:(level, form, newer) => ({
      hp:scaled(40,15,4)(level), ac:13+level, speed:walk(30), senses:passive(10), resistances:'Poison',
      immunities:newer?'Charmed, Exhaustion, Frightened, Paralyzed, Poisoned':'Charmed, Exhaustion, Frightened, Incapacitated, Paralyzed, Petrified, Poisoned',
      traits:form==='Metal'?[named('Heated Body',newer?'Melee attackers and creatures that start a turn Grappling the spirit take 1d10 Fire damage.':'A creature touching the spirit or hitting it with a melee attack from within 5 ft. takes 1d10 Fire damage.')]:
        form==='Stone'?[named('Stony Lethargy','When a visible creature starts its turn within 10 ft., it '+(newer?'makes':'can be required to make')+' a Wisdom save against your spell save DC. On a failure, its Speed is halved and it cannot take '+(newer?'Opportunity Attacks':'Reactions')+' until its next turn starts.')]:[],
      actions:[multi(level,'Slam'),strike('Slam','Melee, reach 5 ft.',extra('1d8',4,level)+' Bludgeoning')],
      reactions:form==='Clay'?[named('Berserk Lashing',newer?'After a creature damages it, Slam that creature if possible. Otherwise, move up to half its Speed toward it without provoking Opportunity Attacks.':'When damaged, Slam a random creature within 5 ft. If none are in reach, move up to half its Speed toward a visible enemy without provoking Opportunity Attacks.')]:[]
    })
  });

  register(['official-ddb-721199-summon-elemental','official-ddb-2619113-summon-elemental'], {
    title:'Elemental Spirit', type:'Medium Elemental', alignment:'Neutral', forms:['Air','Earth','Fire','Water'], scores:[18,15,17,4,10,16],
    stats:(level, form, newer) => ({
      hp:scaled(50,10,4)(level), ac:11+level, speed:walk(40)+({Air:' · Fly 40 ft. (hover)',Earth:' · Burrow 40 ft.',Water:' · Swim 40 ft.'}[form]||''),
      senses:passive(10), languages:known('Primordial'),
      resistances:{Air:'Lightning, Thunder',Earth:'Piercing, Slashing',Water:'Acid'}[form],
      immunities:(form==='Fire'?'Fire, ':'')+'Poison damage · '+(newer?'Exhaustion, Paralyzed, Petrified, Poisoned':'Exhaustion, Frightened, Paralyzed, Petrified, Poisoned, Unconscious'),
      traits:form==='Earth'?[]:[named('Amorphous Form','Fits through an opening as narrow as 1 inch '+(newer?'without treating it as Difficult Terrain.':'without squeezing.'))],
      actions:[multi(level,'Slam'),strike('Slam','Melee, reach 5 ft.',extra('1d10',4,level)+' '+(newer?{Air:'Lightning',Earth:'Bludgeoning',Fire:'Fire',Water:'Cold'}[form]:form==='Fire'?'Fire':'Bludgeoning'))]
    })
  });

  register(['official-ddb-719934-summon-fiend','official-ddb-2619117-summon-fiend'], {
    title:'Fiendish Spirit', type:'Large Fiend', alignment:'Neutral', forms:['Demon','Devil','Yugoloth'], scores:[13,16,15,10,10,16],
    stats:(level, form, newer) => ({
      hp:scaled({Demon:50,Devil:40,Yugoloth:60}[form],15,6)(level), ac:12+level,
      speed:walk(40)+({Demon:' · Climb 40 ft.',Devil:' · Fly 60 ft.'}[form]||''),
      senses:passive(10), languages:'Abyssal, Infernal · Telepathy 60 ft.', resistances:'Fire', immunities:'Poison damage · Poisoned',
      traits:[named('Magic Resistance','Advantage on Saving Throws against spells and other magical effects.'),
        ...({Devil:[named('Devil’s Sight','Magical Darkness does not impede its Darkvision.')],
        Demon:[named('Death Throes','When the spirit drops to 0 HP or the spell ends, creatures within 10 ft. make a Dexterity save against your spell save DC. Failure: '+extra('2d10',0,level)+' Fire damage. Success: half damage.')]}[form]||[])],
      actions:[multi(level),form==='Demon'?strike('Bite','Melee, reach 5 ft.',extra('1d12',3,level)+' Necrotic'):
        form==='Yugoloth'?strike('Claws','Melee, reach 5 ft.',extra('1d8',3,level)+' Slashing','On a hit or miss, the spirit can teleport up to 30 ft. to a visible, unoccupied space.'):
        strike(newer?'Fiery Strike':'Hurl Flame',newer?'Melee, reach 5 ft., or ranged, range 150 ft.':'Ranged spell attack, range 150 ft.',extra('2d6',3,level)+' Fire',newer?'':'Unattended flammable objects ignite on a hit.')]
    })
  });

  register(['official-ddb-719951-summon-undead','official-ddb-2619119-summon-undead'], {
    title:'Undead Spirit', type:'Medium Undead', alignment:'Neutral', forms:['Ghostly','Putrid','Skeletal'], scores:[12,16,15,4,10,9],
    stats:(level, form, newer) => ({
      hp:scaled(form==='Skeletal'?20:30,10,3)(level), ac:11+level, speed:walk(30)+(form==='Ghostly'?' · Fly 40 ft. (hover)':''),
      senses:passive(10), immunities:'Necrotic, Poison damage · Exhaustion, Frightened, Paralyzed, Poisoned',
      traits:form==='Ghostly'?[incorporeal]:form==='Putrid'?[named('Festering Aura','A creature other than you starting its turn within 5 ft. makes a Constitution save against your spell save DC. On a failure it is Poisoned until its next turn starts.')]:[],
      actions:[multi(level),form==='Ghostly'?strike('Deathly Touch','Melee, reach 5 ft.',extra('1d8',3,level)+' Necrotic',newer?
        'The target is Frightened until the end of its next turn.':'The target makes a Wisdom save against your spell save DC. On a failure it is Frightened until the end of its next turn.'):
        form==='Skeletal'?strike('Grave Bolt','Ranged, range 150 ft.',extra('2d4',3,level)+' Necrotic'):
        strike('Rotting Claw','Melee, reach 5 ft.',extra('1d6',3,level)+' Slashing',newer?'A Poisoned target is Paralyzed until the end of its next turn.':
          'A Poisoned target makes a Constitution save against your spell save DC. On a failure it is Paralyzed until the end of its next turn.')]
    })
  });

  register(['official-ddb-1183868-summon-draconic-spirit','srd-2024-summondragon'], {
    title:'Draconic Spirit', type:'Large Dragon', alignment:'Neutral', scores:[19,14,17,10,14,14],
    stats:(level, form, newer) => ({
      hp:scaled(50,10,5)(level), ac:14+level, speed:walk(30)+' · Fly 60 ft. · Swim 30 ft.',
      hitDice:newer?'':level+'d10', senses:passive(12,'Blindsight 30 ft. · '+dark), languages:known('Draconic'),
      immunities:'Charmed, Frightened, Poisoned', resistances:form==='Gem'?'Force, Necrotic, Psychic, Radiant, Thunder':'Acid, Cold, Fire, Lightning, Poison',
      traits:[named('Shared Resistances','When you summon the spirit, choose one of its damage Resistances. You gain that Resistance until the spell ends.')],
      actions:[named('Multiattack','Makes '+half(level)+' Rend attacks and uses Breath Weapon.'),strike('Rend','Melee, reach 10 ft.',extra('1d6',4,level)+' Piercing'),
        named('Breath Weapon','Each creature in a 30-foot Cone makes a Dexterity save against your spell save DC. Failure: 2d6 damage of a type the spirit resists, chosen by you'+(newer?' when you cast the spell':'')+'. Success: half damage.')]
    })
  }, {'official-ddb-1183868-summon-draconic-spirit':{forms:['Chromatic','Gem','Metallic']}});

  register(['official-ddb-3360243-summon-dinosaur'], {
    title:'Dinosaur Spirit', type:'Huge Beast', alignment:'Neutral', forms:['Ankylosaur','Triceratops','Tyrannosaur'], scores:[21,10,15,4,12,9], proficiency:'',
    stats:(level, form) => ({
      hp:scaled(60,10,6)(level), ac:11+level+(form==='Ankylosaur'?2:0), speed:walk(40),
      initiative:'+0', senses:passive(11,''), saveBonus:[half(level),0,half(level),0,0,0],
      traits:form==='Ankylosaur'?[named('Siege Damage','Deals double damage to objects and structures.')]:[],
      actions:[multi(level),strike('Slam','Melee, reach 10 ft.',extra('1d10',5,level)+' Bludgeoning'),
        ...({Triceratops:[strike('Gore','Melee, reach 5 ft.',extra('1d10',5,level)+' Piercing','If the spirit moved at least 20 ft. straight toward a Huge or smaller target immediately before the hit, add 1d10 Piercing damage and knock the target Prone.')],
          Tyrannosaur:[strike('Bite','Melee, reach 10 ft.',extra('2d10',5,level)+' Piercing','A Large or smaller target is Grappled (escape DC equals your spell save DC) and Restrained while Grappled.')]}[form]||[])]
    })
  });

  register(['official-ddb-3360245-summon-plant'], {
    title:'Plant Spirit', type:'Large Plant', alignment:'Neutral', forms:['Fungus','Tree','Vine'], scores:[17,13,14,10,13,10], proficiency:'',
    stats:(level, form) => ({
      hp:scaled(50,10,5)(level), ac:11+level+(form==='Tree'?2:0), speed:walk(40)+(form==='Vine'?' · Climb 40 ft.':''),
      initiative:'+1', senses:passive(11,''), vulnerabilities:form==='Tree'?'Fire':'Slashing',
      traits:form==='Tree'?[named('Siege Damage','Deals double damage to objects and structures.')]:[],
      actions:[multi(level),form==='Fungus'?strike('Spore Spray','Melee, reach 5 ft., or ranged, range 30 ft.',extra('1d4',0,level)+' Poison','The target is Poisoned until the end of its next turn. If already Poisoned, it takes 3d4 extra Poison damage instead.'):
        strike('Slam','Melee, reach 5 ft.',extra('1d10',3,level)+' Bludgeoning')],
      bonus:form==='Vine'?[named('Vine Movement','Dash or Disengage.')]:[]
    })
  });

  register(['official-ddb-719948-summon-shadowspawn'], {
    title:'Shadow Spirit', type:'Medium Monstrosity', forms:['Fury','Despair','Fear'], scores:[13,16,15,4,10,16],
    stats:(level, form) => ({
      hp:scaled(35,15,3)(level), ac:11+level, speed:walk(40), senses:passive(10,'Darkvision 120 ft.'),
      resistances:'Necrotic', immunities:'Frightened',
      traits:({Fury:[named('Terror Frenzy','Advantage on attacks against Frightened creatures.')],
        Despair:[named('Weight of Sorrow','Creatures other than you starting their turns within 5 ft. lose 20 ft. of Speed until their next turn starts.')]}[form]||[]),
      actions:[multi(level,'Chilling Hands'),strike('Chilling Hands','Melee, reach 5 ft.',extra('1d12',3,level)+' Cold'),
        named('Dreadful Scream (1/day)','Every creature within 30 ft. makes a Wisdom save against your spell save DC. On a failure it is Frightened of the spirit for 1 minute. It repeats the save at the end of each turn to end the effect.')],
      bonus:form==='Fear'?[named('Shadow Stealth','Hide in Dim Light or Darkness.')]:[]
    })
  });

  register(['official-ddb-2158657-spirit-of-death'], {
    title:'Reaper', type:'Medium Undead', alignment:'Neutral', scores:[16,16,16,16,16,16],
    stats:level => ({
      hp:scaled(40,10,4)(level), ac:11+level, speed:walk(30)+' · Fly 30 ft. (hover)', senses:passive(13),
      immunities:'Necrotic, Poison damage · Charmed, Exhaustion, Frightened, Paralyzed, Poisoned',
      traits:[incorporeal],
      actions:[multi(level,'Reaping Scythe'),strike('Reaping Scythe','Melee, reach 5 ft., with Advantage',extra('1d8',3,level)+' Necrotic','Targets only the creature it haunts.')],
      bonus:[named('Haunt Creature','Choose a visible creature within 10 ft. On the same plane, you and the reaper know its distance and direction. If it starts a turn within 10 ft. of the reaper, it makes a Wisdom save against your spell save DC or is Frightened until its next turn starts. Haunting ends when the target dies, the reaper disappears, or it uses this ability again.')]
    })
  });

  register(['srd-2024-giantinsect'], {
    title:'Giant Insect', type:'Large Beast', alignment:'Unaligned', forms:['Centipede','Spider','Wasp'], scores:[17,13,15,4,14,3],
    stats:(level, form) => ({
      hp:scaled(30,10,4)(level), ac:11+level, speed:walk(40)+' · Climb 40 ft.'+(form==='Wasp'?' · Fly 40 ft.':''), senses:passive(12),
      traits:[named('Spider Climb','Climbs difficult surfaces, including ceilings, without an ability check.')],
      actions:[multi(level),strike('Poison Jab','Melee, reach 10 ft.',extra('1d6',3,level)+' Piercing plus 1d4 Poison'),
        ...(form==='Spider'?[strike('Web Bolt','Ranged, range 60 ft.',extra('1d10',3,level)+' Bludgeoning','The target’s Speed drops to 0 until the start of the insect’s next turn.')]:[])],
      bonus:form==='Centipede'?[named('Venomous Spew','One visible creature within 10 ft. makes a Constitution save against your spell save DC. On a failure it is Poisoned until the start of the insect’s next turn.')]:[]
    })
  });

  register(['srd-2024-findsteed'], {
    title:'Otherworldly Steed', type:form=>'Large '+form, alignment:'Neutral', forms:['Celestial','Fey','Fiend'], scores:[18,12,14,6,12,8],
    intro:'Summon a loyal steed in an unoccupied space within range, replacing any previous steed from this spell. It resembles a Large, rideable animal of your choice.',
    before:'The steed shares your Initiative and is a controlled mount while ridden. If you are Incapacitated, it acts independently immediately after your turn and tries to protect you. It disappears at 0 HP or when you die and leaves worn or carried objects behind. Recasting can bring back the same steed or summon a different one.',
    stats:(level, form) => ({
      hp:5+10*level, ac:10+level, speed:walk(60)+(level>=4?' · Fly 60 ft.':''), hitDice:level+'d10', senses:passive(11,''), languages:'Telepathy 1 mile with you only',
      traits:[named('Life Bond','When you regain HP from a level 1+ spell, the steed regains the same HP if you are within 5 ft.')],
      actions:[strike('Otherworldly Slam','Melee, reach 5 ft.',extra('1d8',0,level)+' '+{Celestial:'Radiant',Fey:'Psychic',Fiend:'Necrotic'}[form])],
      bonus:[{Celestial:named('Healing Touch (Long Rest)','One creature within 5 ft. regains '+extra('2d8',0,level)+' HP.'),
        Fey:named('Fey Step (Long Rest)','Teleport with its rider to an unoccupied space up to 60 ft. away.'),
        Fiend:named('Fell Glare (Long Rest)','One visible creature within 60 ft. makes a Wisdom save against your spell save DC. On a failure it is Frightened until the end of your next turn.')}[form]]
    })
  });

  register(['official-ddb-3107729-homunculus-servant'], {
    title:'Homunculus Servant', type:'Tiny Construct', alignment:'Neutral', scores:[4,15,12,10,10,7],
    intro:'Summon an allied homunculus in an unoccupied space within range. This replaces any previous servant from this spell.',
    before:'The servant acts immediately after you on your Initiative. Verbal commands cost no Action. Without a command, it Dodges and moves away from danger.',
    stats:level => ({
      hp:5+5*level, ac:13, speed:walk(20)+' · Fly 30 ft.', hitDice:level+'d4', senses:passive(10), languages:'Telepathy 1 mile with you only',
      immunities:'Poison damage · Exhaustion, Poisoned', saveBonus:abilities.map(()=>level),
      traits:[named('Checks and Saves','Add '+signed(level)+' to all ability checks and Saving Throws.'),named('Evasion','On a Dexterity save for half damage, it takes no damage on a success and half on a failure, unless Incapacitated.')],
      actions:[strike('Force Strike','Melee, reach 5 ft., or ranged, range 30 ft.',extra('1d6',0,level)+' Force')],
      reactions:[named('Channel Magic','When you cast a touch-range spell and your servant is within 120 ft., it delivers the spell by touch.')]
    })
  });

  register(['srd-2014-animateobjects','srd-2024-animateobjects'], {
    title:'Animated Object', type:form=>form+' Construct', alignment:'Unaligned', intro:'Animate eligible nonmagical objects within range. Choose their size to preview their statistics.',
    before:(level, newer)=>newer?
      'Choose objects that are not worn, carried, fixed to a surface, or Gargantuan. Your spellcasting ability modifier sets the total size budget: Medium or smaller costs 1, Large costs 2, and Huge costs 3. They are allies and act immediately after you on your Initiative. As a Bonus Action, mentally command any or all of them within 500 ft., giving the same order. Without commands, they Dodge and move only to avoid harm. At 0 HP, an object reverts and carries over excess damage.':
      'Choose unworn and uncarried objects up to Huge in size. You can animate up to '+(10+2*(level-5))+' objects, counting Medium as 2, Large as 4, and Huge as 8. As a Bonus Action, mentally command any or all of them within 500 ft., giving the same order. Orders persist until complete. Without commands they defend themselves. The creature reverts when the spell ends or it reaches 0 HP, carrying over excess damage.',
    stats:(level, form, newer) => {
      if(newer){
        const big = form!=='Medium or smaller';
        const dice = form==='Huge'?12:form==='Large'?6:4;
        return {hp:{'Medium or smaller':10,Large:20,Huge:40}[form],ac:15,speed:walk(30),
          scores:[16,10,10,3,3,1],senses:passive(6,'Blindsight 30 ft.'),
          immunities:'Poison, Psychic damage · Charmed, Exhaustion, Frightened, Paralyzed, Poisoned',
          actions:[strike('Slam','Melee, reach 5 ft.',(level-5+(big?2:1))+'d'+dice+' + 3'+(big?' + your spellcasting ability modifier':'')+' Force')]};
      }
      const [hp,ac,str,dex,hit,damage] = {
        Tiny:[20,18,4,18,8,'1d4 + 4'],Small:[25,16,6,14,6,'1d8 + 2'],Medium:[40,13,10,12,5,'2d6 + 1'],
        Large:[50,10,14,10,6,'2d10 + 2'],Huge:[80,10,18,6,8,'2d12 + 4']
      }[form];
      return {hp,ac,speed:'Walk 30 ft. · Fly 30 ft. (hover) instead if it lacks locomotion · 0 ft. if secured',
        scores:[str,dex,10,3,3,1], senses:'Blindsight 30 ft. · Blind beyond this radius',languages:'',
        actions:[named('Slam','Melee, reach 5 ft., one target. '+signed(hit)+' to hit. Hit: '+damage+' Bludgeoning damage. The GM can choose Slashing or Piercing based on the object’s form.')]};
    }
  }, {
    'srd-2014-animateobjects':{forms:['Tiny','Small','Medium','Large','Huge'],proficiency:''},
    'srd-2024-animateobjects':{forms:['Medium or smaller','Large','Huge'],diceScaling:'Each slot level above 5 adds 1d4 to a Medium or smaller object’s Slam, 1d6 to a Large object’s Slam, or 1d12 to a Huge object’s Slam.'}
  });

  register(['official-ddb-14614-tiny-servant','official-ddb-3269390-sticks-to-snakes'], {
    title:'Tiny Servant', type:'Tiny Construct', proficiency:'',
    intro:'Animate a Tiny nonmagical object that is unattached and is neither held nor carried.',
    before:level=>'As a Bonus Action, mentally command servants within 120 ft. You can give the same order to several at once. Orders persist until complete. Without commands, they defend themselves. At 0 HP, a servant reverts to its object form and carries over excess damage. This slot can animate up to '+(1+2*(level-3))+' objects.',
    stats:()=>({hp:10,ac:15,hitDice:'4d4',speed:walk(30)+' · Climb 30 ft.',scores:[4,16,10,2,10,1],senses:passive(10,'Blindsight 60 ft. · Blind beyond this radius'),languages:'None',
      immunities:'Poison, Psychic damage · Blinded, Charmed, Deafened, Exhaustion, Frightened, Paralyzed, Petrified, Poisoned',
      actions:[named('Slam','Melee, reach 5 ft., one target. +5 to hit. Hit: 1d4 + 3 Bludgeoning damage.')]})
  }, {'official-ddb-3269390-sticks-to-snakes':{
    title:'Venomous Snake', type:'Tiny Beast', alignment:'Unaligned', proficiency:'+2',
    intro:'Transform visible nonmagical sticks or similar wooden objects no longer than a quarterstaff. A creature holding one can prevent its transformation with a successful Charisma save.',
    before:level=>'This slot can transform up to '+(4+2*(level-4))+' targets. The snakes are allied and act immediately after you on your Initiative. A Bonus Action mentally commands any number of them within 500 ft. with the same order. Without orders, they Dodge and move only to avoid harm. At 0 HP a snake reverts and excess damage carries over.',
    stats:()=>({hp:5,ac:12,hitDice:'2d4',speed:walk(30)+' · Swim 30 ft.',initiative:'+2',scores:[2,15,11,1,10,3],senses:passive(10,'Blindsight 10 ft.'),languages:'None',challenge:'1/8 (25 XP)',
      actions:[named('Bite','Melee, reach 5 ft., one target. +4 to hit. Hit: 1d4 + 2 Piercing plus 1d6 Poison damage.')]})
  }});

  register(['srd-2014-arcanehand','srd-2024-arcanehand'], {
    title:'Arcane Hand', type:'Large Object', proficiency:'',
    diceScaling:'Each slot level above 5 adds 2d8 to Clenched Fist and 2d6 to Grasping Hand.', intro:'Create a Large hand of magical force in a visible, unoccupied space within range. It does not occupy its space.',
    before:'When you cast this spell, and as a Bonus Action on later turns, you can move the hand up to 60 ft. and choose one effect. The spell ends if the hand reaches 0 HP.',
    stats:(level, form, newer)=>({
      hp:'Your HP maximum',ac:20,speed:'Move up to 60 ft. when commanded',languages:'',scores:newer?null:[26,10,null,null,null,null], noSaves:true,
      actions:[
        named('Clenched Fist','Melee spell attack against a target within 5 ft. Hit: '+((newer?5:4)+2*(level-5))+'d8 Force damage.'),
        named('Forceful Hand',(newer?'A Huge or smaller creature within 5 ft. makes a Strength save. On a failure, push it':'Contest the hand’s Strength against the Athletics check of a creature within 5 ft. The hand has Advantage against a Medium or smaller target. On a success, push it')+' up to 5 ft. plus five times your spellcasting ability modifier. The hand stays within 5 ft. of the target.'),
        named('Grasping Hand',(newer?'A Huge or smaller creature within 5 ft. makes a Dexterity save. On a failure it is Grappled (escape DC equals your spell save DC).':'The hand attempts to Grapple a Huge or smaller creature within 5 ft. using its Strength, with Advantage if the creature is Medium or smaller.')+' As a Bonus Action while it Grapples the target, crush it for '+((newer?4:2)+2*(level-5))+'d6 + your spellcasting ability modifier Bludgeoning damage.'),
        named('Interposing Hand',newer?'You have Half Cover against effects that originate in or pass through the hand’s space. Its space is Difficult Terrain for enemies.':'The hand stays between you and a chosen creature, giving you Half Cover against it until you choose another command. The target can only move through its space toward you if its Strength exceeds the hand’s, and treats that space as Difficult Terrain.')
      ]
    })
  });

  register(['official-ddb-14871-find-greater-steed'], {
    title:'Greater Steed', type:'Celestial, Fey, or Fiend', forms:['Griffon','Pegasus','Peryton','Dire Wolf','Rhinoceros','Saber-Toothed Tiger'], fixed:true, proficiency:'+2',
    intro:'Summon a loyal mount in an unoccupied space within range and choose its creature type: Celestial, Fey, or Fiend.',
    before:'You control the mount in combat and communicate telepathically within 1 mile. While mounted, spells targeting only you can also target it. At 0 HP or when dismissed with your Action it temporarily disappears, leaving worn and carried gear. Recasting restores it with full HP and no conditions. You can have only one bond across Find Steed and Find Greater Steed. You can permanently release the bond with an Action.',
    stats:(level, form, newer, description)=>{
      const [hp,ac,speed,scores,senses,challenge,saveBonus,skills,resistances] = {
        Griffon:[59,12,'Walk 30 ft. · Fly 80 ft.',[18,15,16,6,13,8],passive(15),'2 (450 XP)',null,'Perception +5'],
        Pegasus:[59,12,'Walk 60 ft. · Fly 90 ft.',[18,15,16,10,15,13],passive(16,''),'2 (450 XP)',[0,2,0,0,2,2],'Perception +6'],
        Peryton:[33,13,'Walk 20 ft. · Fly 60 ft.',[16,12,13,9,12,10],passive(15,''),'2 (450 XP)',null,'Perception +5','Bludgeoning, Piercing and Slashing from nonmagical weapons'],
        'Dire Wolf':[37,14,walk(50),[17,15,15,6,12,7],passive(13,''),'1 (200 XP)',null,'Perception +3 · Stealth +4'],
        Rhinoceros:[45,11,walk(40),[21,8,15,6,12,6],passive(11,''),'2 (450 XP)'],
        'Saber-Toothed Tiger':[52,12,walk(40),[18,14,15,6,12,8],passive(13,''),'2 (450 XP)',null,'Perception +3 · Stealth +6']
      }[form];
      const hitDice = {Griffon:'7d10 + 21',Pegasus:'7d10 + 21',Peryton:'6d8 + 6','Dire Wolf':'5d10 + 10',Rhinoceros:'6d10 + 12','Saber-Toothed Tiger':'7d10 + 14'}[form];
      const start = {Griffon:'Sight-based',Pegasus:'Hooves:',Peryton:'Sight/smell','Dire Wolf':'Hearing/smell',Rhinoceros:'Gore:','Saber-Toothed Tiger':'Smell-based'}[form];
      const summary=description.split('\n\n').find(p=>p.toLowerCase().startsWith(form.toLowerCase()+':'));
      const feature=summary?.includes(start)?summary.slice(summary.indexOf(start)):'';
      const languages=({Pegasus:'Understands Celestial, Common, Elvish, and Sylvan but cannot speak. ',Peryton:'Understands Common and Elvish but cannot speak. '}[form]||'')+'Understands one language you speak.';
      return {hp,ac,speed,scores,senses,challenge,saveBonus,skills,resistances,hitDice,languages,actions:feature?[named('Attacks and traits',feature)]:[]};
    }
  });

  register(['official-ddb-14765-create-homunculus'], {
    title:'Homunculus', type:'Tiny Construct', alignment:'Neutral', fixed:true, proficiency:'+2', scores:[4,15,11,10,10,7],
    intro:'Take 2d4 Piercing damage that cannot be reduced to create a loyal homunculus from the consumed components. The spell fails if your existing homunculus lives. It dies when you die.',
    before:'After a Long Rest, if it is on your plane, you can spend up to half your Hit Dice. Roll them and add your Constitution modifier to each. Subtract the total from your HP maximum without reducing it below 1. Add that amount to its current and maximum HP. Both adjustments end after your next Long Rest. Its death removes your reduction early.',
    stats:()=>({hp:5,ac:13,speed:walk(20)+' · Fly 40 ft.',hitDice:'2d4',senses:passive(10),challenge:'0 (10 XP)',
      languages:'Understands your languages but cannot speak',
      immunities:'Poison damage · Charmed, Poisoned',
      traits:[named('Telepathic Bond','On the same plane, it can communicate telepathically with you and share what it senses.')],
      actions:[named('Bite','Melee, reach 5 ft., one creature. +4 to hit. Hit: 1 Piercing damage. The target makes a DC 10 Constitution save or is Poisoned for 1 minute. Failure by at least 5 instead Poisons the target for 1d10 minutes and makes it Unconscious while Poisoned.')]})
  });

  register(['srd-2014-unseenservant','srd-2024-unseenservant'], {
    title:'Unseen Servant', type:'Invisible, shapeless force', fixed:true, proficiency:'',
    intro:'Create a mindless force on the ground in an unoccupied space within range. It performs simple tasks, such as fetching, cleaning, mending or serving drinks.',
    before:'Once on your turn as a Bonus Action, mentally command it to move up to 15 ft. and interact with an object. It follows the order until the task is complete, then waits. The spell ends if it reaches 0 HP or if told to do a task that would move it more than 60 ft. away from you.',
    stats:()=>({hp:1,ac:10,speed:'Move up to 15 ft. when commanded',scores:[2,null,null,null,null,null],noSaves:true,languages:'',
      actions:[named('Attacks','The servant cannot attack.')]})
  }, {'srd-2024-unseenservant':{type:'Medium, Invisible, shapeless force'}});

  function signed(number) {
    return number < 0 ? '−' + -number : '+' + number;
  }

  function table(scores, stats) {
    if (!scores) return '';
    const terms = window.DeckComponents.terms;
    const mods = scores.map(score => score == null ? null : Math.floor((score - 10) / 2));
    const cells = (label, values) => '<tr><th scope="row">'+label+'</th>'+values.map(value=>'<td>'+(value??'—')+'</td>').join('')+'</tr>';
    const savingThrows = stats.saveBonus?.some(Boolean);
    return '<table class="deck-spell-block-abilities" aria-label="Creature ability scores"><thead><tr><th scope="col"><span class="sr-only">Statistic</span></th>'+
      abilities.map(name=>'<th scope="col">'+terms.highlightText(name)+'</th>').join('')+'</tr></thead><tbody>'+
      cells('Score',scores)+cells(stats.noSaves||savingThrows?'Mod':'Mod / Save',mods.map(mod=>mod==null?null:signed(mod)))+
      (savingThrows?cells('Save',mods.map((mod,i)=>signed(mod+(stats.saveBonus[i]||0)))):'')+'</tbody></table>';
  }

  function statsMarkup(profile, value, level, form) {
    const {highlightText, emphasizeRules} = window.DeckComponents.terms;
    const stats = profile.stats(level,form,value.edition==='2024',value.description);
    const rows = [
      ['Senses',stats.senses],['Languages',stats.languages??understands],
      ['Proficiency',profile.proficiency??'Equals yours'],['Initiative',stats.initiative],['Hit Dice',stats.hitDice],
      ['Skills',stats.skills],['Resistances',stats.resistances],['Immunities',stats.immunities],['Vulnerabilities',stats.vulnerabilities],['Challenge',stats.challenge]
    ];
    const pair = ([label,data]) => '<div><dt>'+highlightText(label)+'</dt><dd>'+highlightText(data)+'</dd></div>';
    const sections = [['Traits',stats.traits],['Actions',stats.actions],['Bonus Actions',stats.bonus],['Reactions',stats.reactions]];
    return '<dl class="deck-spell-block-vitals">'+[['HP',stats.hp],['AC',stats.ac]].map(pair).join('')+'</dl>'+
      table(stats.scores??profile.scores,stats)+'<dl class="deck-spell-block-details">'+
      [['Speed',stats.speed],...rows].filter(([,data])=>Boolean(data)).map(pair).join('')+'</dl>'+
      sections.filter(([,entries])=>entries?.length).map(([title,entries])=>
        '<section class="deck-spell-block-section"><h5>'+title+'</h5>'+entries.map(([name,description])=>
          '<p><strong>'+highlightText(name)+'.</strong> '+emphasizeRules(description)+'</p>').join('')+'</section>').join('');
  }

  function render(value, {slot, selectedForm} = {}) {
    const profile = profiles.get(value.id);
    if (!profile) return '';
    const {rulesText} = window.DeckComponents.terms;
    const scaling=DeckSpellPresentation.splitRules(value);
    const usesSlotLevel=/\b(?:Let L (?:be|equal) (?:the )?slot level|L\s*=\s*slot level|L means slot level|(?:In its statistics, )?spell level (?:in its statistics )?(?:means|is) the slot level used)\b/i.test(value.description||'');
    const scalingText=scaling.scaling||profile.diceScaling||(usesSlotLevel&&!profile.fixed?'Use the spell slot’s level for the spell’s level in the statistics above.':'');
    const minimum = Number(value.level);
    const level = !profile.fixed&&Number.isInteger(slot)&&slot>=minimum&&slot<=9?slot:minimum;
    const form = profile.forms?.includes(selectedForm)?selectedForm:(profile.initial??profile.forms?.[0]??'');
    const ordinal = ['','1st','2nd','3rd','4th','5th','6th','7th','8th','9th'];
    // Names must be unique when a spell appears in a card and a dialog at once.
    const group = 'deck-spell-form-'+(++sequence);
    const formControl = profile.forms ? '<fieldset><legend>Form</legend><div class="deck-spell-block-forms">'+profile.forms.map(name=>
      '<label><input class="sr-only" type="radio" name="'+group+'" data-spell-form value="'+name+'"'+(form===name?' checked':'')+'><span>'+name+'</span></label>').join('')+'</div></fieldset>' : '';
    const slotControl = slot!=null || profile.fixed || profile.diceScaling || level===9 ? '' : '<label class="deck-spell-block-slot">Slot level<select data-spell-slot aria-label="Spell slot level">'+
      ordinal.slice(level).map((label,i)=>'<option value="'+(level+i)+'">'+label+'</option>').join('')+'</select></label>';
    const type = typeof profile.type==='function' ? profile.type(form) : profile.type;
    const controls=formControl||slotControl?'<div class="deck-spell-block-controls">'+formControl+slotControl+'</div>':'';
    return rulesText(profile.intro??defaultIntro)+
      '<section class="deck-spell-block" aria-label="'+profile.title+'" data-spell-block="'+value.id+'" data-base-slot="'+level+'" data-stat-edition="'+value.edition+'">'+
      '<h4>'+profile.title+'</h4><p class="deck-spell-block-type">'+[type,profile.alignment].filter(Boolean).join(' · ')+'</p>'+controls+
      '<div data-spell-block-values>'+statsMarkup(profile,value,level,form)+'</div><p class="sr-only" data-spell-block-status role="status"></p></section>'+
      '<section class="deck-spell-block-command"><h5>Using the spell</h5>'+
      '<div data-spell-block-command>'+rulesText(typeof profile.before==='function'?profile.before(level,value.edition==='2024'):profile.before??command)+'</div>'+
      (profile.after?rulesText(profile.after):'')+'</section>'+DeckSpellPresentation.scalingBlock(scaling.label,scalingText,'',{body:scaling.body,value,preview:slot==null&&profile.diceScaling?DeckSpellPresentation.calculator(value,{...scaling,scaling:scalingText}):null});
  }

  let sequence = 0;
  document.addEventListener('change', event => {
    if (!event.target.matches?.('[data-spell-form],[data-spell-slot]')) return;
    const block=event.target.closest('[data-spell-block]');
    if (!block) return;
    const id=block.dataset.spellBlock;
    const profile=profiles.get(id);
    const value=window.DeckLibrary.service('dnd-spells').findVariant(id);
    if (!profile || !value) return;
    const level=Number(block.querySelector('[data-spell-slot]')?.value || block.dataset.baseSlot);
    const form=block.querySelector('[data-spell-form]:checked')?.value??'';
    if (!(level>=Number(value.level) && level<=9) || (profile.forms&&!profile.forms.includes(form))) return;
    if (typeof profile.type==='function') block.querySelector('.deck-spell-block-type').textContent=[profile.type(form),profile.alignment].filter(Boolean).join(' · ');
    block.querySelector('[data-spell-block-values]').innerHTML=statsMarkup(profile,value,level,form);
    if (typeof profile.before==='function') block.nextElementSibling.querySelector('[data-spell-block-command]').innerHTML=window.DeckComponents.terms.rulesText(profile.before(level,value.edition==='2024'));
    block.querySelector('[data-spell-block-status]').textContent=[form,'Level '+level+' stats updated'].filter(Boolean).join(' · ');
  });
  return Object.freeze({render});
})();
