

/* ===== Deck of Many Brews v155: Class Progression Browser QA ===== */
(function(){
  'use strict';
  
  const esc = value => typeof escapeHTML === 'function' ? escapeHTML(value) : String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g,'').trim();
  const pretty = value => String(value || '').replace(/([a-z])([A-Z])/g,'$1 $2').trim();
  const page = () => { try { return activePage || document.body.dataset.v109Page || ''; } catch(_) { return document.body.dataset.v109Page || ''; } };
  
  

  const CLASS_FEATURES_2014 = {
    barbarian:[[1,'Rage'],[1,'Unarmored Defense'],[2,'Reckless Attack'],[2,'Danger Sense'],[3,'Primal Path'],[4,'ASI / Feat'],[5,'Extra Attack'],[5,'Fast Movement'],[7,'Feral Instinct'],[9,'Brutal Critical'],[11,'Relentless Rage'],[15,'Persistent Rage'],[18,'Indomitable Might'],[20,'Primal Champion']],
    bard:[[1,'Bardic Inspiration'],[1,'Spellcasting'],[2,'Jack of All Trades'],[2,'Song of Rest'],[3,'Bard College'],[3,'Expertise'],[4,'ASI / Feat'],[5,'Font of Inspiration'],[6,'Countercharm'],[10,'Magical Secrets'],[20,'Superior Inspiration']],
    cleric:[[1,'Spellcasting'],[1,'Divine Domain'],[2,'Channel Divinity'],[4,'ASI / Feat'],[5,'Destroy Undead'],[8,'Divine Strike / Potent Spellcasting'],[10,'Divine Intervention'],[17,'Domain Capstone']],
    druid:[[1,'Spellcasting'],[1,'Druidic'],[2,'Wild Shape'],[2,'Druid Circle'],[4,'ASI / Feat'],[18,'Timeless Body'],[18,'Beast Spells'],[20,'Archdruid']],
    fighter:[[1,'Fighting Style'],[1,'Second Wind'],[2,'Action Surge'],[3,'Martial Archetype'],[4,'ASI / Feat'],[5,'Extra Attack'],[9,'Indomitable'],[11,'Extra Attack x2'],[17,'Action Surge x2'],[20,'Extra Attack x3']],
    monk:[[1,'Martial Arts'],[1,'Unarmored Defense'],[2,'Ki / Focus'],[2,'Unarmored Movement'],[3,'Monastic Tradition'],[4,'ASI / Feat'],[5,'Extra Attack'],[5,'Stunning Strike'],[7,'Evasion'],[14,'Diamond Soul'],[18,'Empty Body'],[20,'Perfect Self']],
    paladin:[[1,'Divine Sense'],[1,'Lay on Hands'],[2,'Fighting Style'],[2,'Spellcasting'],[2,'Divine Smite'],[3,'Sacred Oath'],[3,'Channel Divinity'],[4,'ASI / Feat'],[5,'Extra Attack'],[6,'Aura of Protection'],[10,'Aura of Courage'],[14,'Cleansing Touch'],[20,'Oath Capstone']],
    ranger:[[1,'Favored Enemy'],[1,'Natural Explorer'],[2,'Fighting Style'],[2,'Spellcasting'],[3,'Ranger Archetype'],[4,'ASI / Feat'],[5,'Extra Attack'],[8,"Land's Stride"],[10,'Hide in Plain Sight'],[14,'Vanish'],[18,'Feral Senses'],[20,'Foe Slayer']],
    rogue:[[1,'Expertise'],[1,'Sneak Attack'],[1,"Thieves' Cant"],[2,'Cunning Action'],[3,'Roguish Archetype'],[4,'ASI / Feat'],[5,'Uncanny Dodge'],[7,'Evasion'],[11,'Reliable Talent'],[14,'Blindsense'],[15,'Slippery Mind'],[18,'Elusive'],[20,'Stroke of Luck']],
    sorcerer:[[1,'Spellcasting'],[1,'Sorcerous Origin'],[2,'Font of Magic'],[3,'Metamagic'],[4,'ASI / Feat'],[20,'Sorcerous Restoration']],
    warlock:[[1,'Otherworldly Patron'],[1,'Pact Magic'],[2,'Eldritch Invocations'],[3,'Pact Boon'],[4,'ASI / Feat'],[11,'Mystic Arcanum'],[20,'Eldritch Master']],
    wizard:[[1,'Spellcasting'],[1,'Arcane Recovery'],[2,'Arcane Tradition'],[4,'ASI / Feat'],[18,'Spell Mastery'],[20,'Signature Spells']],
    artificer:[[1,'Magical Tinkering'],[1,'Spellcasting'],[2,'Infuse Item'],[3,'Artificer Specialist'],[4,'ASI / Feat'],[6,'Tool Expertise'],[7,'Flash of Genius'],[10,'Magic Item Adept'],[11,'Spell-Storing Item'],[14,'Magic Item Savant'],[18,'Magic Item Master'],[20,'Soul of Artifice']]
  };
  const CLASS_FEATURES_2024 = {
    barbarian:[[1,'Rage'],[1,'Unarmored Defense'],[1,'Weapon Mastery'],[2,'Reckless Attack'],[2,'Danger Sense'],[3,'Barbarian Subclass'],[4,'ASI / Feat'],[5,'Extra Attack'],[5,'Fast Movement'],[7,'Feral Instinct'],[9,'Brutal Strike'],[11,'Relentless Rage'],[13,'Improved Brutal Strike'],[15,'Persistent Rage'],[17,'Improved Brutal Strike'],[19,'Epic Boon'],[20,'Primal Champion']],
    bard:[[1,'Bardic Inspiration'],[1,'Spellcasting'],[2,'Expertise'],[2,'Jack of All Trades'],[3,'Bard Subclass'],[4,'ASI / Feat'],[5,'Font of Inspiration'],[7,'Countercharm'],[10,'Magical Secrets'],[18,'Superior Inspiration'],[19,'Epic Boon'],[20,'Words of Creation']],
    cleric:[[1,'Divine Order'],[1,'Spellcasting'],[2,'Channel Divinity'],[3,'Cleric Subclass'],[4,'ASI / Feat'],[5,'Sear Undead'],[7,'Blessed Strikes'],[10,'Divine Intervention'],[14,'Improved Blessed Strikes'],[19,'Epic Boon'],[20,'Greater Divine Intervention']],
    druid:[[1,'Druidic'],[1,'Primal Order'],[1,'Spellcasting'],[2,'Wild Companion'],[2,'Wild Shape'],[3,'Druid Subclass'],[4,'ASI / Feat'],[5,'Wild Resurgence'],[7,'Elemental Fury'],[15,'Improved Elemental Fury'],[18,'Beast Spells'],[19,'Epic Boon'],[20,'Archdruid']],
    fighter:[[1,'Fighting Style'],[1,'Second Wind'],[1,'Weapon Mastery'],[2,'Action Surge'],[2,'Tactical Mind'],[3,'Fighter Subclass'],[4,'ASI / Feat'],[5,'Extra Attack'],[5,'Tactical Shift'],[9,'Indomitable'],[9,'Tactical Master'],[11,'Extra Attack x2'],[13,'Studied Attacks'],[17,'Action Surge x2'],[19,'Epic Boon'],[20,'Extra Attack x3']],
    monk:[[1,'Martial Arts'],[1,'Unarmored Defense'],[2,"Monk's Focus"],[2,'Unarmored Movement'],[2,'Uncanny Metabolism'],[3,'Monk Subclass'],[3,'Deflect Attacks'],[4,'ASI / Feat'],[5,'Extra Attack'],[5,'Stunning Strike'],[6,'Empowered Strikes'],[7,'Evasion'],[10,'Heightened Focus'],[10,'Self-Restoration'],[13,'Deflect Energy'],[15,'Perfect Focus'],[18,'Superior Defense'],[19,'Epic Boon'],[20,'Body and Mind']],
    paladin:[[1,'Lay on Hands'],[1,'Spellcasting'],[1,'Weapon Mastery'],[2,'Fighting Style'],[2,"Paladin's Smite"],[3,'Paladin Subclass'],[3,'Channel Divinity'],[4,'ASI / Feat'],[5,'Extra Attack'],[5,'Faithful Steed'],[6,'Aura of Protection'],[9,'Abjure Foes'],[10,'Aura of Courage'],[14,'Restoring Touch'],[19,'Epic Boon'],[20,'Oath Capstone']],
    ranger:[[1,'Favored Enemy'],[1,'Spellcasting'],[1,'Weapon Mastery'],[2,'Deft Explorer'],[2,'Fighting Style'],[3,'Ranger Subclass'],[4,'ASI / Feat'],[5,'Extra Attack'],[6,'Roving'],[9,'Expertise'],[10,'Tireless'],[13,'Relentless Hunter'],[14,"Nature's Veil"],[17,'Precise Hunter'],[18,'Feral Senses'],[19,'Epic Boon'],[20,'Foe Slayer']],
    rogue:[[1,'Expertise'],[1,'Sneak Attack'],[1,"Thieves' Cant"],[1,'Weapon Mastery'],[2,'Cunning Action'],[3,'Rogue Subclass'],[3,'Steady Aim'],[4,'ASI / Feat'],[5,'Cunning Strike'],[5,'Uncanny Dodge'],[7,'Evasion'],[7,'Reliable Talent'],[11,'Improved Cunning Strike'],[14,'Devious Strikes'],[15,'Slippery Mind'],[19,'Epic Boon'],[20,'Stroke of Luck']],
    sorcerer:[[1,'Innate Sorcery'],[1,'Spellcasting'],[2,'Font of Magic'],[2,'Metamagic'],[3,'Sorcerer Subclass'],[4,'ASI / Feat'],[5,'Sorcerous Restoration'],[7,'Sorcery Incarnate'],[10,'More Metamagic'],[17,'Expanded Metamagic'],[19,'Epic Boon'],[20,'Arcane Apotheosis']],
    warlock:[[1,'Eldritch Invocations'],[1,'Pact Magic'],[2,'Magical Cunning'],[3,'Warlock Subclass'],[4,'ASI / Feat'],[9,'Contact Patron'],[11,'Mystic Arcanum'],[19,'Epic Boon'],[20,'Eldritch Master']],
    wizard:[[1,'Ritual Adept'],[1,'Spellcasting'],[2,'Scholar'],[3,'Wizard Subclass'],[4,'ASI / Feat'],[5,'Memorize Spell'],[18,'Spell Mastery'],[19,'Epic Boon'],[20,'Signature Spells']],
    artificer:[[1,'Magical Tinkering'],[1,'Spellcasting'],[2,'Infuse Item'],[3,'Artificer Specialist'],[4,'ASI / Feat'],[6,'Tool Expertise'],[7,'Flash of Genius'],[10,'Magic Item Adept'],[11,'Spell-Storing Item'],[14,'Magic Item Savant'],[18,'Magic Item Master'],[20,'Soul of Artifice']]
  };

  const SUBCLASS_FEATURES = [
    {match:/berserker/i, features:[[3,'Frenzy'],[6,'Mindless Rage'],[10,'Retaliation'],[14,'Intimidating Presence']]},
    {match:/wild heart|totem warrior/i, features:[[3,'Rage of the Wilds'],[6,'Aspect of the Wilds'],[10,'Nature Speaker'],[14,'Power of the Wilds']]},
    {match:/world tree/i, features:[[3,'Vitality of the Tree'],[6,'Branches of the Tree'],[10,'Battering Roots'],[14,'Travel Along the Tree']]},
    {match:/zealot/i, features:[[3,'Divine Fury'],[3,'Warrior of the Gods'],[6,'Fanatical Focus'],[10,'Zealous Presence'],[14,'Rage Beyond Death']]},
    {match:/dance/i, features:[[3,'Dazzling Footwork'],[3,'Inspiring Movement'],[6,'Tandem Footwork'],[14,'Leading Evasion']]},
    {match:/glamour/i, features:[[3,'Mantle of Inspiration'],[3,'Enthralling Performance'],[6,'Mantle of Majesty'],[14,'Unbreakable Majesty']]},
    {match:/lore/i, features:[[3,'Bonus Proficiencies'],[3,'Cutting Words'],[6,'Magical Discoveries'],[14,'Peerless Skill']]},
    {match:/valor/i, features:[[3,'Combat Inspiration'],[3,'Bonus Proficiencies'],[6,'Extra Attack'],[14,'Battle Magic']]},
    {match:/life domain/i, features:[[3,'Disciple of Life'],[3,'Preserve Life'],[6,'Blessed Healer'],[17,'Supreme Healing']]},
    {match:/light domain/i, features:[[3,'Warding Flare'],[3,'Radiance of the Dawn'],[6,'Improved Warding Flare'],[17,'Corona of Light']]},
    {match:/trickery domain/i, features:[[3,'Blessing of the Trickster'],[3,'Invoke Duplicity'],[6,"Trickster's Transposition"],[17,'Improved Duplicity']]},
    {match:/war domain/i, features:[[3,'War Priest'],[3,'Guided Strike'],[6,"War God's Blessing"],[17,'Avatar of Battle']]},
    {match:/arcana domain/i, features:[[1,'Arcane Initiate'],[2,'Arcane Abjuration'],[6,'Spell Breaker'],[8,'Potent Spellcasting'],[17,'Arcane Mastery']]},
    {match:/death domain/i, features:[[1,'Reaper'],[2,'Touch of Death'],[6,'Inescapable Destruction'],[8,'Divine Strike'],[17,'Improved Reaper']]},
    {match:/forge domain/i, features:[[1,'Blessing of the Forge'],[2,"Artisan's Blessing"],[6,'Soul of the Forge'],[8,'Divine Strike'],[17,'Saint of Forge and Fire']]},
    {match:/grave domain/i, features:[[1,'Circle of Mortality'],[1,'Eyes of the Grave'],[2,'Path to the Grave'],[6,'Sentinel at Death’s Door'],[17,'Keeper of Souls']]},
    {match:/knowledge domain/i, features:[[1,'Blessings of Knowledge'],[2,'Knowledge of the Ages'],[6,'Read Thoughts'],[8,'Potent Spellcasting'],[17,'Visions of the Past']]},
    {match:/nature domain/i, features:[[1,'Acolyte of Nature'],[2,'Charm Animals and Plants'],[6,'Dampen Elements'],[8,'Divine Strike'],[17,'Master of Nature']]},
    {match:/tempest domain/i, features:[[1,'Wrath of the Storm'],[2,'Destructive Wrath'],[6,'Thunderbolt Strike'],[8,'Divine Strike'],[17,'Stormborn']]},
    {match:/twilight domain/i, features:[[1,'Eyes of Night'],[1,'Vigilant Blessing'],[2,'Twilight Sanctuary'],[6,'Steps of Night'],[17,'Twilight Shroud']]},
    {match:/circle of the land/i, features:[[3,"Circle Spells"],[3,"Land's Aid"],[6,'Natural Recovery'],[10,"Nature's Ward"],[14,"Nature's Sanctuary"]]},
    {match:/circle of the moon/i, features:[[3,'Circle Forms'],[3,'Combat Wild Shape'],[6,'Improved Circle Forms'],[10,'Elemental Wild Shape'],[14,'Lunar Form']]},
    {match:/circle of the sea/i, features:[[3,'Circle Spells'],[3,'Wrath of the Sea'],[6,'Aquatic Affinity'],[10,'Stormborn'],[14,'Oceanic Gift']]},
    {match:/circle of stars/i, features:[[2,'Star Map'],[2,'Starry Form'],[6,'Cosmic Omen'],[10,'Twinkling Constellations'],[14,'Full of Stars']]},
    {match:/dreams/i, features:[[2,'Balm of the Summer Court'],[6,'Hearth of Moonlight and Shadow'],[10,'Hidden Paths'],[14,'Walker in Dreams']]},
    {match:/shepherd/i, features:[[2,'Speech of the Woods'],[2,'Spirit Totem'],[6,'Mighty Summoner'],[10,'Guardian Spirit'],[14,'Faithful Summons']]},
    {match:/spores/i, features:[[2,'Circle Spells'],[2,'Halo of Spores'],[2,'Symbiotic Entity'],[6,'Fungal Infestation'],[10,'Spreading Spores'],[14,'Fungal Body']]},
    {match:/wildfire/i, features:[[2,'Circle Spells'],[2,'Summon Wildfire Spirit'],[6,'Enhanced Bond'],[10,'Cauterizing Flames'],[14,'Blazing Revival']]},
    {match:/battle master/i, features:[[3,'Combat Superiority'],[3,'Maneuvers'],[7,'Know Your Enemy'],[10,'Improved Combat Superiority'],[15,'Relentless']]},
    {match:/champion/i, features:[[3,'Improved Critical'],[7,'Remarkable Athlete'],[10,'Additional Fighting Style'],[15,'Superior Critical'],[18,'Survivor']]},
    {match:/eldritch knight/i, features:[[3,'Spellcasting'],[3,'Weapon Bond'],[7,'War Magic'],[10,'Eldritch Strike'],[15,'Arcane Charge'],[18,'Improved War Magic']]},
    {match:/psi warrior/i, features:[[3,'Psionic Power'],[7,'Telekinetic Adept'],[10,'Guarded Mind'],[15,'Bulwark of Force'],[18,'Telekinetic Master']]},
    {match:/arcane archer/i, features:[[3,'Arcane Archer Lore'],[3,'Arcane Shot'],[7,'Magic Arrow'],[7,'Curving Shot'],[15,'Ever-Ready Shot'],[18,'Improved Shots']]},
    {match:/cavalier/i, features:[[3,'Bonus Proficiency'],[3,'Born to the Saddle'],[3,'Unwavering Mark'],[7,'Warding Maneuver'],[10,'Hold the Line'],[15,'Ferocious Charger'],[18,'Vigilant Defender']]},
    {match:/rune knight/i, features:[[3,'Bonus Proficiencies'],[3,'Rune Carver'],[3,"Giant's Might"],[7,'Runic Shield'],[10,'Great Stature'],[15,'Master of Runes'],[18,'Runic Juggernaut']]},
    {match:/samurai/i, features:[[3,'Bonus Proficiency'],[3,'Fighting Spirit'],[7,'Elegant Courtier'],[10,'Tireless Spirit'],[15,'Rapid Strike'],[18,'Strength before Death']]},
    {match:/mercy/i, features:[[3,'Implements of Mercy'],[3,'Hand of Healing'],[3,'Hand of Harm'],[6,"Physician's Touch"],[11,'Flurry of Healing and Harm'],[17,'Hand of Ultimate Mercy']]},
    {match:/shadow/i, features:[[3,'Shadow Arts'],[6,'Shadow Step'],[11,'Cloak of Shadows'],[17,'Opportunist']]},
    {match:/elements|four elements/i, features:[[3,'Elemental Attunement'],[6,'Elemental Disciplines'],[11,'Improved Elemental Discipline'],[17,'Elemental Mastery']]},
    {match:/open hand/i, features:[[3,'Open Hand Technique'],[6,'Wholeness of Body'],[11,'Tranquility'],[17,'Quivering Palm']]},
    {match:/astral self/i, features:[[3,'Arms of the Astral Self'],[6,'Visage of the Astral Self'],[11,'Body of the Astral Self'],[17,'Awakened Astral Self']]},
    {match:/drunken master/i, features:[[3,'Bonus Proficiencies'],[3,'Drunken Technique'],[6,'Tipsy Sway'],[11,"Drunkard's Luck"],[17,'Intoxicated Frenzy']]},
    {match:/devotion/i, features:[[3,'Oath Spells'],[3,'Sacred Weapon'],[7,'Aura of Devotion'],[15,'Purity of Spirit'],[20,'Holy Nimbus']]},
    {match:/vengeance/i, features:[[3,'Oath Spells'],[3,'Vow of Enmity'],[7,'Relentless Avenger'],[15,'Soul of Vengeance'],[20,'Avenging Angel']]},
    {match:/ancients/i, features:[[3,'Oath Spells'],[3,"Nature's Wrath"],[7,'Aura of Warding'],[15,'Undying Sentinel'],[20,'Elder Champion']]},
    {match:/glory/i, features:[[3,'Oath Spells'],[3,'Peerless Athlete'],[7,'Aura of Alacrity'],[15,'Glorious Defense'],[20,'Living Legend']]},
    {match:/conquest/i, features:[[3,'Oath Spells'],[3,'Conquering Presence'],[7,'Aura of Conquest'],[15,'Scornful Rebuke'],[20,'Invincible Conqueror']]},
    {match:/redemption/i, features:[[3,'Oath Spells'],[3,'Emissary of Peace'],[7,'Aura of the Guardian'],[15,'Protective Spirit'],[20,'Emissary of Redemption']]},
    {match:/watchers/i, features:[[3,'Oath Spells'],[3,"Watcher's Will"],[7,'Aura of the Sentinel'],[15,'Vigilant Rebuke'],[20,'Mortal Bulwark']]},
    {match:/oathbreaker/i, features:[[3,'Oathbreaker Spells'],[3,'Control Undead'],[7,'Aura of Hate'],[15,'Supernatural Resistance'],[20,'Dread Lord']]},
    {match:/beast master/i, features:[[3,"Primal Companion"],[7,'Exceptional Training'],[11,'Bestial Fury'],[15,'Share Spells']]},
    {match:/fey wanderer/i, features:[[3,'Dreadful Strikes'],[3,'Otherworldly Glamour'],[7,'Beguiling Twist'],[11,'Fey Reinforcements'],[15,'Misty Wanderer']]},
    {match:/gloom stalker/i, features:[[3,'Dread Ambusher'],[3,'Umbral Sight'],[7,'Iron Mind'],[11,"Stalker's Flurry"],[15,'Shadowy Dodge']]},
    {match:/hunter/i, features:[[3,"Hunter's Prey"],[7,'Defensive Tactics'],[11,'Multiattack'],[15,"Superior Hunter's Defense"]]},
    {match:/drakewarden/i, features:[[3,'Draconic Gift'],[3,'Drake Companion'],[7,'Bond of Fang and Scale'],[11,"Drake's Breath"],[15,'Perfected Bond']]},
    {match:/horizon walker/i, features:[[3,'Detect Portal'],[3,'Planar Warrior'],[7,'Ethereal Step'],[11,'Distant Strike'],[15,'Spectral Defense']]},
    {match:/swarmkeeper/i, features:[[3,'Gathered Swarm'],[7,'Writhing Tide'],[11,'Mighty Swarm'],[15,'Swarming Dispersal']]},
    {match:/arcane trickster/i, features:[[3,'Spellcasting'],[3,'Mage Hand Legerdemain'],[9,'Magical Ambush'],[13,'Versatile Trickster'],[17,'Spell Thief']]},
    {match:/assassin/i, features:[[3,'Assassinate'],[3,"Assassin's Tools"],[9,'Infiltration Expertise'],[13,'Impostor'],[17,'Death Strike']]},
    {match:/soulknife/i, features:[[3,'Psionic Power'],[3,'Psychic Blades'],[9,'Soul Blades'],[13,'Psychic Veil'],[17,'Rend Mind']]},
    {match:/thief/i, features:[[3,'Fast Hands'],[3,'Second-Story Work'],[9,'Supreme Sneak'],[13,'Use Magic Device'],[17,"Thief's Reflexes"]]},
    {match:/inquisitive/i, features:[[3,'Ear for Deceit'],[3,'Eye for Detail'],[3,'Insightful Fighting'],[9,'Steady Eye'],[13,'Unerring Eye'],[17,'Eye for Weakness']]},
    {match:/mastermind/i, features:[[3,'Master of Intrigue'],[3,'Master of Tactics'],[9,'Insightful Manipulator'],[13,'Misdirection'],[17,'Soul of Deceit']]},
    {match:/swashbuckler/i, features:[[3,'Fancy Footwork'],[3,'Rakish Audacity'],[9,'Panache'],[13,'Elegant Maneuver'],[17,'Master Duelist']]},
    {match:/aberrant|aberrant mind/i, features:[[3,'Psionic Spells'],[3,'Telepathic Speech'],[6,'Psionic Sorcery'],[14,'Revelation in Flesh'],[18,'Warping Implosion']]},
    {match:/clockwork/i, features:[[3,'Clockwork Magic'],[3,'Restore Balance'],[6,'Bastion of Law'],[14,'Trance of Order'],[18,'Clockwork Cavalcade']]},
    {match:/draconic/i, features:[[3,'Draconic Resilience'],[6,'Elemental Affinity'],[14,'Dragon Wings'],[18,'Draconic Presence']]},
    {match:/wild magic/i, features:[[3,'Wild Magic Surge'],[3,'Tides of Chaos'],[6,'Bend Luck'],[14,'Controlled Chaos'],[18,'Spell Bombardment / Wild Bombardment']]},
    {match:/divine soul/i, features:[[1,'Divine Magic'],[1,'Favored by the Gods'],[6,'Empowered Healing'],[14,'Otherworldly Wings'],[18,'Unearthly Recovery']]},
    {match:/shadow magic/i, features:[[1,'Eyes of the Dark'],[1,'Strength of the Grave'],[6,'Hound of Ill Omen'],[14,'Shadow Walk'],[18,'Umbral Form']]},
    {match:/storm sorcery/i, features:[[1,'Wind Speaker'],[1,'Tempestuous Magic'],[6,'Heart of the Storm'],[6,'Storm Guide'],[14,"Storm's Fury"],[18,'Wind Soul']]},
    {match:/archfey/i, features:[[3,'Fey Presence / Fey Step'],[6,'Misty Escape'],[10,'Beguiling Defenses'],[14,'Dark Delirium / Bewitching Magic']]},
    {match:/celestial/i, features:[[3,'Healing Light'],[6,'Radiant Soul'],[10,'Celestial Resilience'],[14,'Searing Vengeance']]},
    {match:/fiend/i, features:[[3,"Dark One's Blessing"],[6,"Dark One's Own Luck"],[10,'Fiendish Resilience'],[14,'Hurl Through Hell']]},
    {match:/great old one/i, features:[[3,'Awakened Mind'],[6,'Entropic Ward / Clairvoyant Combat'],[10,'Thought Shield'],[14,'Create Thrall']]},
    {match:/hexblade/i, features:[[1,"Hexblade's Curse"],[1,'Hex Warrior'],[6,'Accursed Specter'],[10,'Armor of Hexes'],[14,'Master of Hexes']]},
    {match:/fathomless/i, features:[[1,'Tentacle of the Deeps'],[1,'Gift of the Sea'],[6,'Oceanic Soul'],[10,'Grasping Tentacles'],[14,'Fathomless Plunge']]},
    {match:/genie/i, features:[[1,"Genie's Vessel"],[6,'Elemental Gift'],[10,'Sanctuary Vessel'],[14,'Limited Wish']]},
    {match:/undead/i, features:[[1,'Form of Dread'],[6,'Grave Touched'],[10,'Necrotic Husk'],[14,'Spirit Projection']]},
    {match:/abjurer|abjuration/i, features:[[3,'Arcane Ward'],[6,'Projected Ward'],[10,'Improved Abjuration'],[14,'Spell Resistance']]},
    {match:/diviner|divination/i, features:[[3,'Portent'],[6,'Expert Divination'],[10,'The Third Eye'],[14,'Greater Portent']]},
    {match:/evoker|evocation/i, features:[[3,'Sculpt Spells'],[6,'Potent Cantrip'],[10,'Empowered Evocation'],[14,'Overchannel']]},
    {match:/illusionist|illusion/i, features:[[3,'Improved Illusions'],[6,'Malleable Illusions'],[10,'Illusory Self'],[14,'Illusory Reality']]},
    {match:/conjuration/i, features:[[2,'Minor Conjuration'],[6,'Benign Transposition'],[10,'Focused Conjuration'],[14,'Durable Summons']]},
    {match:/enchantment/i, features:[[2,'Hypnotic Gaze'],[6,'Instinctive Charm'],[10,'Split Enchantment'],[14,'Alter Memories']]},
    {match:/necromancy/i, features:[[2,'Grim Harvest'],[6,'Undead Thralls'],[10,'Inured to Undeath'],[14,'Command Undead']]},
    {match:/transmutation/i, features:[[2,'Minor Alchemy'],[6,"Transmuter's Stone"],[10,'Shapechanger'],[14,'Master Transmuter']]},
    {match:/bladesinging/i, features:[[2,'Training in War and Song'],[2,'Bladesong'],[6,'Extra Attack'],[10,'Song of Defense'],[14,'Song of Victory']]},
    {match:/armorer/i, features:[[3,'Tools of the Trade'],[3,'Armorer Spells'],[3,'Arcane Armor'],[3,'Armor Model'],[5,'Extra Attack'],[9,'Armor Modifications'],[15,'Perfected Armor']]},
    {match:/alchemist/i, features:[[3,'Tool Proficiency'],[3,'Alchemist Spells'],[3,'Experimental Elixir'],[5,'Alchemical Savant'],[9,'Restorative Reagents'],[15,'Chemical Mastery']]},
    {match:/artillerist/i, features:[[3,'Tool Proficiency'],[3,'Artillerist Spells'],[3,'Eldritch Cannon'],[5,'Arcane Firearm'],[9,'Explosive Cannon'],[15,'Fortified Position']]},
    {match:/battle smith/i, features:[[3,'Tool Proficiency'],[3,'Battle Smith Spells'],[3,'Battle Ready'],[3,'Steel Defender'],[5,'Extra Attack'],[9,'Arcane Jolt'],[15,'Improved Defender']]}
  ];

  const OPTIONS = {
    metamagic:{title:'Metamagic Options', intro:'Choose the options your Sorcerer knows; spend Sorcery Points when applying one unless a feature says otherwise.', items:{
      'Careful Spell':'Protect chosen creatures from the worst of your area spell by improving their save result or reducing failed-save harm, depending on rules version.',
      'Distant Spell':'Increase a spell’s range, or make a touch spell work at range if your rules version allows it.',
      'Empowered Spell':'Reroll some damage dice after rolling damage, then keep the new rolls.',
      'Extended Spell':'Increase a spell’s duration within the feature limit.',
      'Heightened Spell':'Make one target worse at resisting the spell, usually by imposing disadvantage on the first save.',
      'Quickened Spell':'Cast a normally 1-action spell as a Bonus Action, while still obeying the turn’s spellcasting limits.',
      'Seeking Spell':'Improve a missed spell attack by spending Sorcery Points to reroll.',
      'Subtle Spell':'Cast without some components, making the spell harder to notice or counter in social/stealth scenes.',
      'Transmuted Spell':'Change an eligible spell’s damage type to another allowed elemental type.',
      'Twinned Spell':'Affects a second valid target or improves single-target spell efficiency; exact 2014/2024 handling differs strongly, so check the selected source.'
    }},
    fightingStyles:{title:'Fighting Style Options', intro:'Choose one style when a class grants Fighting Style. 2024 often treats styles as feats; 2014 treats them as class style choices.', items:{
      'Archery':'Improves attack accuracy with ranged weapons.', 'Defense':'Improves AC while wearing armor.', 'Dueling':'Adds damage when fighting with one one-handed melee weapon and no other weapon.', 'Great Weapon Fighting':'Improves heavy/two-handed weapon damage consistency.', 'Protection':'Use your shield/reaction to hinder an attack against a nearby ally.', 'Two-Weapon Fighting':'Improves off-hand/light weapon damage.', 'Blind Fighting':'Gain short-range blindsight-style awareness.', 'Interception':'Use a reaction to reduce damage to a nearby ally.', 'Superior Technique':'Learn one Battle Master maneuver and gain a small superiority die.', 'Thrown Weapon Fighting':'Improves drawing and damage flow for thrown weapons.', 'Unarmed Fighting':'Improves unarmed strikes and grappling damage.', 'Blessed Warrior':'Paladin option that grants Cleric cantrips.', 'Druidic Warrior':'Ranger option that grants Druid cantrips.'
    }},
    maneuvers:{title:'Battle Master Maneuvers', intro:'Maneuvers spend superiority dice to add damage, movement, control, defense, or social utility. Dice size and known count scale with Fighter level.', items:{
      'Ambush':'Boost initiative or Stealth with a superiority die.', 'Bait and Switch':'Swap places with an ally and improve AC.', 'Brace':'Strike with a reaction when a creature enters your reach.', "Commander\'s Strike":"Trade one of your attacks to let an ally attack.", 'Commanding Presence':'Add a superiority die to a social check.', 'Disarming Attack':'Add damage and try to make the target drop an item.', 'Distracting Strike':'Add damage and make the next ally attack easier.', 'Evasive Footwork':'Add the die to AC while moving.', 'Feinting Attack':'Use a Bonus Action to gain advantage and add damage.', 'Goading Attack':'Add damage and pressure the target to attack you.', 'Grappling Strike':'Add the die to a grapple attempt.', 'Lunging Attack':'Increase melee reach for one attack and add damage.', 'Maneuvering Attack':'Move an ally safely after you hit.', 'Menacing Attack':'Add damage and frighten on a failed save.', 'Parry':'Reduce melee damage against you with your reaction.', 'Precision Attack':'Add the die to an attack roll, often after seeing the roll.', 'Pushing Attack':'Add damage and push the target on a failed save.', 'Quick Toss':'Throw a weapon as a Bonus Action and add the die.', 'Rally':'Grant temporary hit points to an ally.', 'Riposte':'Counterattack with a reaction after a creature misses you.', 'Sweeping Attack':'Carry part of the hit into another nearby target.', 'Tactical Assessment':'Add the die to an investigation/history/insight-style check.', 'Trip Attack':'Add damage and knock the target prone on a failed save.'
    }},
    invocations:{title:'Eldritch Invocations', intro:'Invocations grant passive powers, spells, pact upgrades, or Eldritch Blast improvements. Prerequisites use Warlock level unless a source says otherwise.', items:{
      'Agonizing Blast':'Add Charisma to Eldritch Blast damage or the selected eligible cantrip in newer rules.', 'Armor of Shadows':'Cast Mage Armor on yourself without spending a slot.', 'Ascendant Step':'Gain a levitation-style at-will magical option at higher level.', 'Beast Speech':'Speak with animals through an at-will magical option.', 'Beguiling Influence':'Gain social skill proficiencies.', 'Book of Ancient Secrets':'Expand Pact of the Tome with ritual magic.', 'Devil’s Sight':'See through magical and nonmagical darkness within the invocation’s range.', 'Eldritch Mind':'Improve concentration saving throws.', 'Eldritch Sight':'Detect magic at will.', 'Eldritch Spear':'Increase Eldritch Blast range.', 'Eyes of the Rune Keeper':'Read all writing.', 'Fiendish Vigor':'Gain repeated temporary hit points from a false-life style effect.', 'Gaze of Two Minds':'Perceive through another willing creature.', 'Gift of the Depths':'Gain aquatic movement/breathing utility.', 'Lifedrinker':'Add necrotic damage or pact-weapon scaling at higher level.', 'Mask of Many Faces':'Disguise Self at will.', 'Misty Visions':'Silent Image at will.', 'One with Shadows':'Become invisible in dim/dark conditions if you stay still.', 'Otherworldly Leap':'Jump magically at will.', 'Pact of the Blade':'Use a pact weapon package or blade-focused invocation path in 2024.', 'Pact of the Chain':'Gain or improve a special familiar package.', 'Pact of the Tome':'Gain extra cantrips and tome-based magic.', 'Repelling Blast':'Push with Eldritch Blast or an eligible cantrip hit.', 'Thirsting Blade':'Attack more than once with your pact weapon.', 'Visions of Distant Realms':'Arcane Eye-style scouting at will at high level.', 'Voice of the Chain Master':'Improve familiar communication and perception.', 'Whispers of the Grave':'Speak with Dead-style utility at will.', 'Witch Sight':'See through many illusions and shapechanges at high level.'
    }},
    infusions:{title:'Artificer Infusions', intro:'Infusions turn mundane items into temporary magic items. Track known infusions and active infused items separately.', items:{
      'Enhanced Arcane Focus':'Improve spell attack flow through a focus.', 'Enhanced Defense':'Improve armor or shield AC.', 'Enhanced Weapon':'Improve a weapon’s attack and damage.', 'Homunculus Servant':'Create a small magical servant with its own utility.', 'Mind Sharpener':'Help preserve Concentration when you would fail.', 'Repeating Shot':'Improve a ranged weapon and ignore ammunition/reloading friction.', 'Replicate Magic Item':'Create a chosen magic item from the allowed list.', 'Resistant Armor':'Grant resistance through armor against a chosen damage type.', 'Returning Weapon':'A thrown weapon returns after being used.', 'Spell-Refueling Ring':'Recover a low-level spell slot once per day at higher level.'
    }},
    weaponMastery:{title:'Weapon Mastery Properties', intro:'A 2024 martial feature that lets you use mastery properties tied to selected weapons.', items:{
      'Cleave':'Carry part of a melee hit into another nearby creature.', 'Graze':'Deal limited damage even when an attack misses.', 'Nick':'Improve the flow of light-weapon off-hand attacks.', 'Push':'Move the target on hit.', 'Sap':'Make the target worse at its next attack.', 'Slow':'Reduce target speed on hit.', 'Topple':'Try to knock the target prone.', 'Vex':'Set up advantage on a later attack.'
    }},
    cunningStrike:{title:'Cunning Strike Options', intro:'Spend Sneak Attack dice to add tactical riders. Higher Rogue levels add stronger options.', items:{
      'Disarm':'Trade Sneak Attack dice to make the target drop something.', 'Poison':'Trade dice to poison or debilitate the target if your source allows it.', 'Trip':'Trade dice to knock the target prone.', 'Withdraw':'Trade dice for safer movement after the attack.', 'Daze':'Higher-level option that limits what the target can do.', 'Knock Out':'Higher-level option to incapacitate without killing.', 'Obscure':'Higher-level option that interferes with sight or perception.'
    }}
  };

  Object.assign(OPTIONS.metamagic.items, {
    'Careful Spell':'Spend Sorcery Points when casting an area/save spell; chosen creatures are protected from the worst failed-save outcome according to the active rules version. Timing: when you cast the spell. Limit: only eligible saving throw spells.',
    'Distant Spell':'Spend Sorcery Points when casting to increase range; touch spells can usually become ranged if the selected rules source allows it. Limitation: does not help Self-range spells unless explicitly allowed.',
    'Empowered Spell':'After rolling spell damage, spend Sorcery Points to reroll limited damage dice and keep the new rolls. Timing: after damage roll; can often combine with one other Metamagic option.',
    'Quickened Spell':'Spend Sorcery Points to change a 1-action spell into a Bonus Action. Limitation: obey the same-turn spellcasting rules for bonus-action spells.',
    'Subtle Spell':'Spend Sorcery Points to remove verbal/somatic signs from a spell. Use for stealth/social casting and against counterspell-style reactions when components are the trigger.',
    'Twinned Spell':'Spend Sorcery Points on a spell that fits the chosen rules version’s targeting limits; 2014 and 2024 versions differ, so the app flags this as table-version sensitive.'
  });
  Object.assign(OPTIONS.fightingStyles.items, {
    'Archery':'+2 bonus to attack rolls with ranged weapons. Passive; no action; applies only to eligible ranged weapon attacks.',
    'Defense':'+1 AC while wearing armor. Passive; no action; stops when armor is not worn.',
    'Dueling':'+2 damage with a one-handed melee weapon while no other weapon is held. Passive; applies on eligible hits.',
    'Great Weapon Fighting':'Improves low weapon damage dice with two-handed/versatile melee weapons. Passive; reroll/adjust eligible weapon dice according to source.',
    'Protection':'Reaction with shield when a creature attacks a nearby ally; impose protection/Disadvantage according to source. Range is normally adjacent/5 feet.',
    'Two-Weapon Fighting':'Add ability modifier to the damage of the extra light/off-hand attack. Passive; supports two-weapon action economy.',
    'Interception':'Reaction while wielding shield or weapon to reduce damage to a nearby ally. Scaling uses proficiency bonus in common versions.'
  });
  Object.assign(OPTIONS.weaponMastery.items, {
    'Cleave':'On a qualifying melee hit, damage can carry into a second creature near the first. Usually limited to once per turn and to another target within reach.',
    'Graze':'On a miss, deal limited ability-modifier damage instead of nothing. Does not turn the attack into a hit and does not trigger hit-only riders.',
    'Nick':'Moves the extra Light-weapon attack into the Attack action flow, freeing the Bonus Action when requirements are met.',
    'Push':'On hit, push the target a short distance if size/weapon requirements are met. No extra action.',
    'Sap':'On hit, weaken the target’s next attack roll. No extra action; rider is tied to the weapon hit.',
    'Slow':'On hit, reduce target speed for the turn/round as defined by the mastery. No extra action.',
    'Topple':'On hit, force a save or knock the target Prone. Uses the weapon mastery save DC from the rules source.',
    'Vex':'On hit, set up Advantage on your next attack against that target before the end of your next turn.'
  });

  const BASE_DETAILS = {
    rage:['Enter your rage state and track uses. It improves Barbarian combat pressure and often grants durability while active.','Record the action/bonus action timing, damage bonus, resistance, and the condition that would end the rage in your chosen rules version.'],
    unarmoreddefense:['Calculate AC from the class formula while not wearing armor.','Do not stack it with another Unarmored Defense formula; choose the best legal calculation.'],
    weaponmastery:['Use mastery properties for weapons you have mastered.','The property changes what your weapon hit does, such as pushing, slowing, toppling, or setting up advantage.'],
    recklessattack:['Accept risk to gain better offense.','Your eligible attacks gain advantage, but attacks against you usually become easier until your next turn.'],
    dangersense:['Improves Dexterity saves against dangers you can perceive.','Apply it to traps, hazards, and visible effects when you are not prevented from reacting.'],
    brutalstrike:['Trade accuracy/advantage for extra impact and a rider effect in the newer Barbarian flow.','Track which strike option is being used and whether it applies before rolling damage.'],
    brutalcritical:['Adds extra damage on critical hits in the older Barbarian flow.','Record the extra dice and the current level scaling.'],
    bardicinspiration:['Give or spend an inspiration die to support allies or fuel subclass features.','Track die size, uses, target, and whether the die has been spent.'],
    jackofalltrades:['Add part of proficiency to ability checks that do not already use proficiency.','Remember that initiative may count as an ability check depending on your rules implementation.'],
    songofrest:['Improves party recovery during rests in the 2014 Bard flow.','Record the die size and when it applies.'],
    expertise:['Choose skills/tools where proficiency is doubled.','Apply after normal proficiency and before final modifier display.'],
    fontofinspiration:['Improves Bardic Inspiration recovery and availability.','Update the resource tracker when the feature changes how uses return.'],
    magicalsecrets:['Add spells outside the normal Bard list.','Record exact spell choices in Spellcasting and obey each spell’s normal casting rules.'],
    spellcasting:['Use the class’s spellcasting ability, save DC, spell attack, slots, preparation/known rules, and component restrictions.','Prepared classes update after the allowed rest; known casters change spells mostly through level-up rules.'],
    divineorder:['Choose the Cleric’s martial or magical emphasis.','Record whether your build gained armor/weapon training or extra divine casting utility.'],
    channeldivinity:['Spend Channel Divinity uses on class or subclass divine options.','Track action cost, range, save DC, duration, and recharge timing.'],
    searundead:['Improves Turn Undead with radiant damage in the 2024 Cleric flow.','Use it when Channel Divinity turns undead and apply the damage from your level/rules version.'],
    destroyundead:['Enhances Turn Undead against weaker undead.','Check the eligible challenge threshold for the cleric level.'],
    blessedstrikes:['Adds divine damage to weapon attacks or cantrips, depending on your choice/version.','Apply only at the allowed frequency.'],
    divineintervention:['Ask your deity for direct aid.','Track whether your rules version uses a chance roll, automatic effect, or a specific spell-based result.'],
    primalorder:['Choose whether the Druid leans toward martial durability or magical knowledge.','Record the selected benefit and any armor/skill changes.'],
    wildshape:['Spend Wild Shape uses to transform or fuel subclass effects.','Track form limits, duration, movement, senses, HP handling, and spellcasting restrictions.'],
    wildcompanion:['Use a Wild Shape-related resource for a familiar/companion effect.','Track duration and whether it consumes a normal Wild Shape use.'],
    wildresurgence:['Improves the relationship between spellcasting and Wild Shape in the 2024 Druid flow.','Track whether you recover a use or spend a slot for additional transformation economy.'],
    elementalfury:['Adds primal offensive scaling.','Record whether your chosen option supports weapon attacks, cantrips, or another damage delivery method.'],
    fightingstyle:['Choose a combat specialization and apply its passive or triggered benefit.','Use More to browse common style options.'],
    secondwind:['Spend a limited use for recovery and, in 2024, related tactical utility.','Track uses, healing, and recharge timing.'],
    actionsurge:['Gain a burst of extra action economy on your turn.','Track uses and remember it does not automatically create extra bonus actions or reactions.'],
    tacticalmind:['Use Fighter grit to improve failed ability checks in the 2024 flow.','Track whether it spends Second Wind uses or another linked resource.'],
    tacticalshift:['Move when using Second Wind in the 2024 Fighter flow.','Track opportunity-attack protection or movement limits from your source.'],
    indomitable:['Reroll or improve a failed saving throw.','Track uses and whether your rules version adds Fighter level or another bonus.'],
    studiedattacks:['High-level Fighter pressure that rewards repeated attacks against a target.','Use it to track advantage/accuracy support from the newer Fighter progression.'],
    martialarts:['Defines unarmed/Monk weapon damage, eligible attacks, and bonus-action attack flow.','Record the current Martial Arts die.'],
    monksfocus:['Spend Focus/Ki points on techniques.','Track point cost, action type, save DC, and recovery.'],
    kifiocus:['Spend Ki/Focus points on Monk techniques.','Track point cost, action type, save DC, and recovery.'],
    stunningstrike:['Attempt to disrupt a target after hitting.','Track save DC, frequency, and the condition/effect applied by your rules version.'],
    layonhands:['Track the Paladin healing pool.','Spend points to heal and, depending on version, remove certain conditions.'],
    divinesense:['Detect powerful creature types or supernatural presence.','Track uses, range, and what the DM reveals.'],
    divinesmite:['Add radiant damage to a weapon hit through the class smite rules.','Track slot/resource use, action timing, and extra damage scaling.'],
    paladinssmite:['Prepare or access smite magic through the 2024 Paladin smite feature.','Track which smite spell/effect is being used and its action economy.'],
    auraofprotection:['Nearby allies add your Charisma modifier to saving throws while you are conscious.','Track aura radius and whether allies are in range.'],
    auraofcourage:['Protects you and nearby allies against fear.','Track aura range and whether the ally is inside it.'],
    restoringtouch:['Remove specific harmful conditions from a target.','Track uses, action cost, and which conditions your rules version allows.'],
    favoredenemy:['Marks or focuses a foe for tracking/damage support depending on version.','Record whether it uses Hunter’s Mark, a free casting, or another table rule.'],
    naturalexplorer:['2014 exploration feature tied to chosen terrain.','Record favored terrains and what travel/scouting benefits apply.'],
    deftexplorer:['Gain exploration mobility/skill benefits in the newer Ranger flow.','Record the selected benefit and when it scales.'],
    deftsexplorer:['Gain exploration mobility/skill benefits in the newer Ranger flow.','Record the selected benefit and when it scales.'],
    roving:['Improves movement and exploration mobility.','Update speed and any climb/swim notes.'],
    tireless:['Improves endurance and recovery.','Track temporary hit points or exhaustion/rest benefits from your rules version.'],
    naturesveil:['Use magic or nature to hide yourself from sight.','Track uses and action timing.'],
    sneakattack:['Add precision damage once per turn when the attack qualifies.','Track dice, advantage/ally condition, weapon requirements, and whether it has been used this turn.'],
    thievescant:['Secret rogue communication and criminal code knowledge.','Use as a roleplay/investigation reminder.'],
    cunningaction:['Dash, Disengage, or Hide as a Bonus Action.','Track bonus-action competition with other rogue features.'],
    steadyaim:['Trade movement for advantage on an attack.','Useful when you need to enable Sneak Attack from range or position.'],
    cunningstrike:['Spend Sneak Attack dice for tactical riders.','Use More to browse common options and record which options your level grants.'],
    uncannydodge:['Use your reaction to reduce damage from an attack you can see.','Track reaction use for the round.'],
    reliabletalent:['Treat low d20 rolls on proficient ability checks as a better minimum.','Apply only to checks that qualify.'],
    deviousstrikes:['Higher-level Rogue riders that spend Sneak Attack dice for stronger control.','Track available options and the dice cost.'],
    innatesorcery:['Enter a heightened innate magic state in the 2024 Sorcerer flow.','Track uses, duration, save DC/attack benefits, and how it interacts with later features.'],
    fontofmagic:['Sorcery Points are the Sorcerer’s flexible resource.','Spend them on Metamagic or convert between points and spell slots where your rules version allows.'],
    sorcerypoints:['Track a Sorcery Point pool that normally scales with Sorcerer level after the feature is gained.','Recover and cap the pool according to your chosen rules version.'],
    metamagic:['Choose options that modify spells as you cast them.','Use More to browse options and record the ones known.'],
    sorcerousrestoration:['Recover some Sorcery Point power when depleted or after the specified rest/initiative trigger.','Exact timing differs between 2014 and 2024.'],
    sorceryincarnate:['Improves Innate Sorcery and Metamagic efficiency in the 2024 Sorcerer flow.','Track duration, free/discounted Metamagic use, and resource recovery.'],
    pactmagic:['Warlock slots are few, refresh separately, and cast at a scaling slot level.','Track Pact slots apart from normal Spellcasting slots.'],
    eldritchinvocations:['Choose occult upgrades that grant passive powers, at-will magic, pact upgrades, or cantrip improvements.','Use More to browse common invocations.'],
    pactboon:['Choose or track your pact package.','In 2014 this is a class feature; in 2024 pact choices are often handled through invocations.'],
    magicalcunning:['Recover a limited amount of Warlock magic when your pact slots are empty.','Track use and recovery timing.'],
    contactpatron:['Contact your patron for information or aid in the 2024 Warlock flow.','Track use timing and the kind of guidance expected.'],
    mysticarcanum:['Gain high-level Warlock spells outside normal Pact Magic slot progression.','Record each arcanum spell and whether it has been used.'],
    eldritchmaster:['Recover Warlock spellcasting power at the top end of the class.','Track activation time and recharge.'],
    ritualadept:['Wizard ritual casting is emphasized in the 2024 flow.','Track ritual spells in your spellbook and when they can be cast without slots.'],
    arcanerecovery:['Recover some expended spell slots after a rest.','Track the total slot levels recovered and the level cap.'],
    scholar:['Gain scholarly expertise/knowledge support in the 2024 Wizard flow.','Record the chosen skill/benefit.'],
    memorizespell:['Change prepared spell access more flexibly in the 2024 Wizard flow.','Track which spell was swapped and when the feature can be used.'],
    spellmastery:['Choose low-level Wizard spells you can cast repeatedly without normal slots.','Record the chosen spells and any casting limits.'],
    signaturespells:['Choose signature Wizard spells that are always prepared and have special use rules.','Record the selected spells and recharge timing.'],
    magicaltinkering:['Create small magical effects in objects.','Track active tinkered objects and their minor effects.'],
    infuseitem:['Create temporary magic items using Artificer infusions.','Use More to browse common infusions and track known/active limits.'],
    artificerspecialist:['Choose your Artificer subclass package.','Track specialist spells, tools, and feature unlocks.'],
    toolexpertise:['Double proficiency with tools where the feature applies.','Update tool checks and crafting notes.'],
    flashofgenius:['Use your reaction to add Intelligence-based help to a check or saving throw nearby.','Track uses and range.'],
    spellstoringitem:['Store a spell in an item for repeated use.','Record the spell, item, charges/uses, and who can activate it.'],
    soulofartifice:['Top-level Artificer durability and magic-item mastery.','Track attunement, save bonuses, and emergency survival use.'],
    asifeat:['Choose an Ability Score Improvement or feat.','Update stats, saves, skills, attacks, spell DC, HP, and new feature notes.'],
    epicboon:['Choose a high-level Epic Boon.','Record the selected boon and any passive/resource effects.'],
    subclass:['Subclass feature unlock.','Click the subclass name above to see subclass-specific features for the selected subclass.']
  };

  Object.assign(BASE_DETAILS, {
    rage:['Bonus Action to enter; duration about 1 minute. Uses are limited by Barbarian level and recover on rest.','While active: add Rage Damage to Strength-based melee/unarmed attacks, gain advantage on Strength checks/saves, and commonly gain resistance to bludgeoning, piercing, and slashing. Ends early if your source version’s maintenance condition is not met.','Limits: no spellcasting or concentration in 2014-style Rage. Track subclass riders separately.'],
    unarmoreddefense:['Passive AC formula while not wearing armor: Barbarian uses 10 + Dex mod + Con mod + shield if allowed; Monk uses 10 + Dex mod + Wis mod and usually no armor/shield.','Does not stack with another AC formula. Choose one legal formula and keep armor/shield restrictions visible.'],
    recklessattack:['Decision made on your turn when making eligible Strength-based attacks. Grants advantage to your qualifying attacks for the turn.','Cost/limit: no uses, but attack rolls against you usually have advantage until your next turn. Works best when you accept incoming pressure.'],
    dangersense:['Passive defensive feature for Dexterity saving throws against dangers you can see/perceive.','No uses; usually blocked if blinded, deafened, incapacitated, or otherwise unable to react depending on source wording.'],
    secondwind:['Bonus Action self-heal. Uses scale by Fighter level in newer rules; older rules usually recover on Short/Long Rest.','Healing: commonly 1d10 + Fighter level in 2014-style play. 2024-style play also links Second Wind to Tactical Mind/Shift utility.'],
    actionsurge:['Free burst on your turn: gain one additional Action. Does not grant an extra Bonus Action or Reaction.','Uses: normally once per Short/Long Rest, later twice per rest at high Fighter level but usually only once on the same turn.'],
    fightingstyle:['Choose one style from eligible options. Most are passive; some use a Reaction or modify a specific weapon/armor setup.','Check equipment restrictions: ranged weapons, armor, shield, two-weapon fighting, thrown weapons, unarmed strikes, or spellcasting cantrip styles. Use More for options.'],
    weaponmastery:['Choose mastered weapons from your class allowance. Passive while attacking with a mastered weapon.','Each mastery has its own trigger: hit, miss, damage roll, or once-per-turn rider such as Push, Sap, Slow, Topple, Vex, Cleave, Graze, or Nick. Use More for property summaries.'],
    sneakattack:['Once per turn, add Sneak Attack dice to one qualifying finesse or ranged weapon attack that hits. Dice scale by Rogue level.','Requirement: advantage on the attack or another qualifying setup such as an enemy of the target within 5 feet, unless a feature says otherwise. One-turn limit includes reactions.'],
    cunningaction:['Bonus Action: Dash, Disengage, or Hide. No uses; competes with other Bonus Action options.','Subclass/features may add more options. This is the Rogue’s repeatable mobility/stealth action-economy feature.'],
    cunningstrike:['When you deal Sneak Attack damage, spend Sneak Attack dice to add a tactical rider.','Costs/options scale by Rogue level. Common costs are paid in d6s removed from Sneak Attack damage; save DC usually uses Dexterity. Use More for option summaries.'],
    uncannydodge:['Reaction when an attacker you can see hits you with an attack.','Effect: halve that attack’s damage. Limit: one reaction per round; does not apply to damage not from that attack unless your DM rules otherwise.'],
    evasion:['Passive feature for Dexterity saving throws that normally deal half damage on success.','Success: take no damage. Failure: take half damage. No action and no uses.'],
    reliabletalent:['Passive reliability on proficient ability checks.','When a qualifying d20 roll is below the feature’s minimum, treat it as that minimum before adding modifiers. Applies only where proficiency qualifies.'],
    fontofmagic:['Sorcery Point system. Points usually cap around Sorcerer level after unlocking and recover on Long Rest.','Common use: Bonus Action conversion between Sorcery Points and spell slots, plus spending points on Metamagic. Track created slots and point spend separately.'],
    metamagic:['Choose known Metamagic options; spend Sorcery Points to alter a spell’s action, range, components, targets, damage dice, duration, or saves.','Timing and cost are option-specific. Some versions limit combining multiple Metamagic options on the same spell. Use More for exact option summaries.'],
    sorcerypoints:['Resource pool for Sorcerer features. Cap usually equals Sorcerer level after the feature is gained.','Recovery: normally Long Rest unless a later feature restores some points. Spend on Metamagic or slot conversion.'],
    pactmagic:['Warlock spellcasting uses Pact slots: few slots, same slot level, separate from normal multiclass Spellcasting.','Recovery: normally Short/Long Rest. Slot level scales with Warlock level; Mystic Arcanum handles high-level spells separately.'],
    eldritchinvocations:['Choose invocation options that grant passive powers, at-will spells, pact upgrades, or cantrip riders.','Check prerequisites: Warlock level, pact choice, spell/cantrip, or source version. Limited-use invocations should be tracked separately. Use More for common options.'],
    infuseitem:['After rest/prep, turn nonmagical items into infused magic items.','Track two numbers separately: infusions known and active infused items. Active item limit scales with Artificer level. Use More for common infusions.'],
    flashofgenius:['Reaction to add Intelligence modifier to a nearby ability check or saving throw after seeing the roll in common versions.','Uses: limited by Intelligence modifier or source table; recovery usually Long Rest. Range is commonly 30 feet.'],
    spellstoringitem:['Store an eligible low-level Artificer spell in a simple/martial item or focus depending on source.','The holder can activate the stored spell multiple times. Track chosen spell, activator, uses, save DC/attack, concentration owner, and recovery after rest.'],
    combatsuperiority:['Battle Master resource: superiority dice fuel maneuvers. Dice size and known maneuvers scale by Fighter level.','Most maneuvers add the die to damage/checks and apply a rider; recovery is normally Short/Long Rest. Use More for maneuver summaries.'],
    stunningstrike:['Trigger after hitting with an eligible Monk attack. Spend Focus/Ki, force a Constitution save, and apply the source-version stun/disruption effect.','Limit/frequency varies by version; track Focus/Ki cost, save DC, and whether the target has already been affected this turn.'],
    layonhands:['Healing pool. Spend points to heal a touched/nearby creature depending on version; pool scales with Paladin level.','Can also remove specific conditions/diseases/poisons in many versions by spending points. Recovery is normally Long Rest.'],
    auraofprotection:['Passive aura while conscious. You and nearby allies add your Charisma modifier to saving throws.','Range starts small and expands at higher Paladin level in many versions. Does not stack from multiple Paladins unless your table allows it.'],
    divinesmite:['After hitting with a weapon/melee attack or via the 2024 smite spell flow, spend the required slot/resource to add radiant damage.','Damage scales with slot level and often improves against fiends/undead. Check action timing because 2024-style smites use spell rules.'],
    bardicinspiration:['Give an Inspiration die to a creature, or spend it through Bard/subclass features. Die size scales by Bard level.','Action cost, range, duration, and recovery vary by version; later features often restore uses on Short Rest or when initiative starts.'],
    channeldivinity:['Spend Channel Divinity uses on Cleric/Paladin base or subclass options.','Track action cost, range, target, save DC, duration, uses, and Short/Long Rest recovery. Subclass options appear under subclass features.'],
    wildshape:['Spend Wild Shape uses to transform or fuel druidic features.','Track form CR/level limits, duration, movement/senses, HP handling, concentration, equipment merge/drop, and whether spellcasting is restricted.'],
    arcanerecovery:['Recover expended Wizard spell slots after a rest.','Track total slot levels recovered and maximum slot level allowed. Usually once per Long Rest after a Short Rest in 2014-style rules.'],
    asifeat:['Choose an Ability Score Improvement or feat.','After choosing, recalculate ability modifiers, saves, skills, AC, initiative, HP, attack bonuses, spell DC, and any new resource/tracker.'],
    epicboon:['Choose a high-level Epic Boon.','Record the boon’s passive effects, action cost, uses, recovery, and any ability-score increase or cap change.']
  });


  // v167: dedicated Class/Subclass Feature Detail data pass. Original concise mechanical summaries
  // informed by official Free Rules/SRD structure; no book/D&D Beyond prose is copied verbatim.
  Object.assign(BASE_DETAILS, {
    "spellcasting": [
        "Use the class spellcasting rules for prepared/known spells, spell slots, spellcasting ability, spell save DC, and spell attack bonus.",
        "Track which spells are prepared/known, ritual access, focus rules, component needs, concentration, and whether multiclass slot rules change your slot table.",
        "Source: use the selected 2014/2024 class rules; Artificer, Pact Magic, and subclass spellcasting have separate exceptions."
    ],
    "ritualadept": [
        "Wizard ritual support. You can cast eligible ritual spells from your spellbook without preparing them if the spell has the ritual tag and your source permits it.",
        "Cost/Timing: adds the ritual’s extra casting time; does not spend a spell slot. Track whether the spell is in your spellbook."
    ],
    "asifeat": [
        "Choose an Ability Score Improvement or a feat when this level is reached.",
        "After choosing, recalculate modifiers, saves, skills, AC, initiative, attack bonuses, spell DCs, HP if Constitution changes, and any new limited-use resources."
    ],
    "epicboon": [
        "High-level feat choice granted by 2024-style progression or a capstone slot.",
        "Record passive benefits, action/reaction timing, uses, recovery, save DCs, and any ability-score cap increase."
    ],
    "subclass": [
        "Choose the subclass for this class. The subclass grants features at fixed levels for that class; only levels in that class count.",
        "For multiclass characters, track each class and subclass separately."
    ],
    "subclassfeature": [
        "Subclass feature granted at this level for the selected subclass.",
        "Track its action cost, range, save DC, uses, recovery, dice, duration, concentration, and whether it modifies an existing class resource."
    ],
    "subclassspells": [
        "Adds subclass spells. These are normally always prepared/known or added to your class list depending on the source.",
        "Track spell level, when each spell is gained, spellcasting ability, whether the spell counts against prepared/known limits, and whether you can replace it."
    ],
    "classfeatures": [
        "Class feature bundle for the selected class level.",
        "Open each listed feature separately and track its action cost, uses, recovery, scaling, and limits."
    ],
    "extraattack": [
        "When you take the Attack action on your turn, make one additional attack.",
        "Limit: it does not grant another Action, Bonus Action, or Reaction. Extra Attack features from multiple classes usually do not stack unless a rule says otherwise."
    ],
    "extraattackx2": [
        "Your Attack action makes three attacks instead of one.",
        "This replaces the previous Extra Attack count for this class progression; it is not a separate action."
    ],
    "extraattackx3": [
        "Your Attack action makes four attacks instead of one.",
        "Apply only when taking the Attack action on your turn. It does not add attacks to spellcasting or non-Attack actions."
    ],
    "weaponmastery": [
        "2024 weapon feature. Choose a number of weapons allowed by your class; when you attack with a chosen weapon you can use that weapon’s mastery property.",
        "Requirements: proficiency with the weapon and the selected weapon must match the property. Track selected weapons and property triggers such as hit, miss, once per turn, save, or movement rider.",
        "Use More for property summaries."
    ],
    "fightingstyle": [
        "Choose one Fighting Style option allowed by your class/source. Most styles are passive; some modify reactions, ranged attacks, shields, thrown weapons, unarmed strikes, or two-weapon fighting.",
        "Track equipment requirements and whether your version treats the style as a class choice or a Fighting Style feat. Use More for option summaries."
    ],
    "additionalfightingstyle": [
        "Gain another Fighting Style choice.",
        "You normally cannot choose the same style twice unless the source explicitly allows it. Use More for option summaries."
    ],
    "secondwind": [
        "Bonus Action self-heal. Roll the class die listed by your source and add Fighter level or another source-defined bonus.",
        "Uses scale by Fighter level in 2024-style rules and usually recover on rest. Track remaining uses separately from Hit Dice."
    ],
    "actionsurge": [
        "On your turn, take one additional Action.",
        "Cost: no action. Uses: limited; recovery normally Short or Long Rest. It does not grant an extra Bonus Action or Reaction.",
        "Limits: follow spellcasting rules for the turn; the extra Action can be any normal action you can take."
    ],
    "actionsurgex2": [
        "You have two uses of Action Surge before recovery.",
        "Each use still grants one extra Action on your turn. Track uses separately and recover as your source specifies."
    ],
    "indomitable": [
        "When you fail a saving throw, reroll or improve it using the source-version rule.",
        "Uses scale by Fighter level and recover on Long Rest. Track whether the reroll bonus is allowed in the selected 2014/2024 rules."
    ],
    "tacticalmind": [
        "When you fail an ability check, spend a Second Wind use to add a d10-style tactical boost instead of healing.",
        "If the boosted check still fails in the 2024 rule flow, the use may be preserved. Track trigger timing and remaining Second Wind uses."
    ],
    "tacticalshift": [
        "When you use Second Wind, you can reposition as part of the same moment in 2024-style rules.",
        "Track movement distance, opportunity attack interaction, and whether terrain or conditions limit movement."
    ],
    "tacticalmaster": [
        "Improves how you apply weapon mastery in 2024-style Fighter play.",
        "Track which chosen mastery property can be swapped or applied, and whether the attack uses a mastered weapon."
    ],
    "studiedattacks": [
        "If you miss an attack against a creature, your next attack against that creature before the end of your next turn gains Advantage in 2024-style Fighter rules.",
        "Track the missed target and expiration timing."
    ],
    "rage": [
        "Bonus Action to enter Rage; duration is usually about 1 minute. Uses are limited by Barbarian level and recover on rest.",
        "While raging, gain martial damage/durability benefits from your version, commonly bonus melee damage with Strength and resistance to physical damage.",
        "Limits: 2014-style Rage blocks spellcasting/concentration. Track ending conditions, subclass riders, and whether armor restrictions apply."
    ],
    "recklessattack": [
        "On your turn, choose to attack recklessly to gain Advantage on eligible Strength-based melee weapon attacks.",
        "Tradeoff: attacks against you usually have Advantage until your next turn. Decide before/with your first eligible attack as your source specifies."
    ],
    "dangersense": [
        "Improves Dexterity saving throws against visible/known dangers such as traps, spells, or environmental effects depending on version.",
        "Limit: usually unavailable if blinded, deafened, incapacitated, or otherwise unable to perceive the danger."
    ],
    "fastmovement": [
        "Increases Speed while not wearing Heavy armor.",
        "Track armor restrictions and whether climbing/swimming/flying speeds are affected separately."
    ],
    "feralinstinct": [
        "Improves initiative and first-round readiness.",
        "Track Advantage/bonus to initiative and whether your source lets you act while surprised by entering Rage."
    ],
    "brutalcritical": [
        "Adds extra weapon damage dice on a critical hit with qualifying attacks.",
        "Scaling: extra dice increase at higher Barbarian levels in 2014-style rules. Track weapon die and critical-hit rules."
    ],
    "brutalstrike": [
        "2024 Barbarian damage/control feature tied to Reckless Attack.",
        "You trade some Advantage benefit to add extra damage and a chosen rider. Track option chosen, target, save/limit if any, and scaling at higher levels."
    ],
    "brutalcriticalbrutalstrike": [
        "Barbarian critical/strike improvement slot; exact mechanic depends on selected rules version.",
        "2014 uses extra critical weapon dice; 2024 uses Brutal Strike riders and scaling. Track which version the character uses."
    ],
    "relentlessrage": [
        "When damage would drop you to 0 HP while raging, attempt to stay at 1 HP instead.",
        "Requires a save/check in common versions; difficulty usually increases after each success and resets after rest. Track DC and uses."
    ],
    "persistentrage": [
        "Makes Rage harder to end early.",
        "Track the source-version ending conditions and whether unconscious/incapacitated still ends the state."
    ],
    "primalchampion": [
        "High-level Barbarian capstone improving Strength and Constitution in 2014-style rules or source-equivalent capstone benefits.",
        "Recalculate attack/damage, Strength checks/saves, Constitution saves, HP, and maximum ability caps."
    ],
    "primalchampionepicboon": [
        "Use the selected rules version: 2014-style Barbarian capstone improves physical ability scores; 2024-style progression may also include an Epic Boon slot.",
        "Record the exact ability changes, caps, and any feat/boon chosen."
    ],
    "unarmoreddefense": [
        "AC formula while not wearing armor. Barbarian usually uses Dexterity + Constitution; Monk usually uses Dexterity + Wisdom.",
        "Do not stack multiple AC formulas. Choose one legal formula and recalculate when ability scores, shield, armor, or magic items change."
    ],
    "bardicinspiration": [
        "Give an Inspiration die to another creature or spend it through Bard/subclass features.",
        "Action cost/range/duration depend on version. Die size scales with Bard level. Track uses and whether recovery is Long Rest or Short/Long Rest after Font of Inspiration."
    ],
    "jackofalltrades": [
        "Add part of your proficiency bonus to ability checks that do not already include proficiency.",
        "Does not apply to attack rolls or saving throws unless a rule says otherwise. Check initiative and tool checks by table/source."
    ],
    "songofrest": [
        "2014-style rest support. During a Short Rest, eligible allies regain extra healing if they spend Hit Dice.",
        "Track the healing die size by Bard level and which creatures can benefit once per rest."
    ],
    "songofrestexpertise": [
        "Use the selected version: 2014-style Song of Rest adds Short Rest healing; Expertise improves chosen proficiencies.",
        "Track both the healing die if present and chosen Expertise skills/tools."
    ],
    "songofrestexpertiseprep": [
        "Version-mixed reminder: record whether your source grants Song of Rest, Expertise, or a preparation-related feature at this level.",
        "Update skill Expertise and rest healing trackers as appropriate."
    ],
    "expertise": [
        "Choose eligible skill/tool proficiencies and double your proficiency bonus for those checks.",
        "Track which proficiencies receive Expertise and avoid applying it twice to the same check."
    ],
    "fontofinspiration": [
        "Improves Bardic Inspiration recovery, commonly restoring uses on Short or Long Rest.",
        "2024-style rules may also let you spend a spell slot to regain one use without an action. Track uses and slot spending."
    ],
    "countercharm": [
        "Use music/words to protect allies from charm/fear effects.",
        "Track action/reaction timing by version, range/aura, duration, which conditions are affected, and whether allies need to hear/see you."
    ],
    "countercharmsubclassfeature": [
        "Feature slot containing Countercharm or a subclass feature depending on version/source.",
        "Track whether this level grants a class defense, subclass feature, or both."
    ],
    "magicalsecrets": [
        "Choose spells from outside the normal Bard list as allowed by your source.",
        "Track chosen spells, spell level limits, whether they count as Bard spells, and whether they count against prepared/known limits."
    ],
    "additionalmagicalsecrets": [
        "Gain extra Magical Secrets choices from Bard or subclass progression.",
        "Record each chosen spell and which list/source it came from."
    ],
    "superiorinspiration": [
        "High-level Bard recovery feature for Bardic Inspiration.",
        "Common flow: regain a use when initiative starts and you are empty, or use the source-specific recovery rule."
    ],
    "wordsofcreation": [
        "2024 Bard capstone style feature.",
        "Track any added spell options, Bardic Inspiration interaction, and high-level recovery/resource changes from the selected source."
    ],
    "channeldivinity": [
        "Spend Channel Divinity uses on base class or subclass options.",
        "Track action cost, range, targets, save DC, duration, uses, and recovery. Use More for common option types."
    ],
    "turnundead": [
        "Channel Divinity option against Undead in an area.",
        "Cost: Magic/Action depending on source. Targets make Wisdom saves against your spell save DC; failed targets are forced away and impaired for the duration. Track damage ending conditions."
    ],
    "destroyundead": [
        "Improves Turn Undead against weaker Undead.",
        "When a turned Undead is below the source-defined CR/threshold, it is destroyed or takes severe radiant harm depending on version. Track threshold by Cleric level."
    ],
    "destroyundeadsmiteundead": [
        "Cleric anti-Undead improvement slot; exact mechanic differs by version.",
        "Track whether your source destroys low-CR turned Undead or adds radiant damage to Turn Undead/Sear Undead."
    ],
    "searundead": [
        "2024-style improvement to Turn Undead.",
        "Adds radiant damage pressure to Undead affected by Channel Divinity. Track Wisdom save result, damage dice, and Cleric level scaling."
    ],
    "divineorder": [
        "Choose a Cleric order path in 2024-style rules, usually emphasizing armor/weapons or spellcasting/skills.",
        "Record chosen order, proficiencies gained, and any Wisdom or divine casting benefit."
    ],
    "divineorderdomain": [
        "Use selected source: 2024 grants Divine Order and subclass at level 3; 2014 grants Divine Domain at level 1.",
        "Track armor/weapon/proficiency benefits and domain spells/options separately."
    ],
    "divinedomain": [
        "Choose a Cleric domain in 2014-style rules.",
        "Adds domain spells and features at fixed Cleric levels. Track armor/weapon proficiencies, Channel Divinity options, and domain capstone."
    ],
    "blessedstrikes": [
        "Adds extra divine damage to weapon or cantrip damage once per turn/source interval.",
        "Choose/track weapon vs cantrip mode if required, damage type, die size, and once-per-turn limit."
    ],
    "divinestrike": [
        "Domain/class feature adding extra weapon damage once per turn.",
        "Track damage type, die size, scaling, and whether the attack qualifies."
    ],
    "divinestrikepotentspellcasting": [
        "Choose or apply the subclass/domain damage boost from the source.",
        "Divine Strike supports weapon damage; Potent Spellcasting improves cantrip damage. Track the chosen mode and damage bonus."
    ],
    "potentspellcasting": [
        "Add spellcasting ability modifier to eligible cantrip damage.",
        "Apply only to qualifying cleric/domain cantrips and do not double-count ability modifier on multiple damage rolls unless source says so."
    ],
    "divineintervention": [
        "Call on divine aid using the class feature’s action/timing and success rules.",
        "Track use, cooldown/recovery, and whether the higher-level version guarantees a spell-like effect."
    ],
    "greaterdivineintervention": [
        "High-level improvement to Divine Intervention.",
        "Track whether the effect is guaranteed, what spell/effect limit applies, and recovery/cooldown."
    ],
    "greaterdivineinterventionepicboon": [
        "Use selected source: high-level Divine Intervention improvement and/or Epic Boon slot.",
        "Record exact divine effect limit, recovery, and any boon chosen."
    ],
    "layonhands": [
        "Healing pool that scales with Paladin level.",
        "Action/Bonus Action and range depend on version. Spend points to heal; many versions also remove poison/disease/conditions for a point cost. Recovery: Long Rest."
    ],
    "divinesense": [
        "Detect or sense certain creature types or sacred/profane presence depending on source.",
        "Track action cost, range, blocked-by-cover rules, duration, uses, and recovery."
    ],
    "divinesmite": [
        "After a qualifying hit or through the 2024 smite spell flow, spend a spell slot/resource to add radiant damage.",
        "Damage scales with slot level and often gains extra dice against Fiends/Undead. Track timing, spellcasting limits, and whether concentration/spell rules apply."
    ],
    "paladinssmite": [
        "2024 Paladin smite framework.",
        "Track prepared smite spells, Bonus Action/spell timing, slot cost, concentration if any, and once-per-turn spellcasting restrictions."
    ],
    "auraofprotection": [
        "Passive aura while conscious. You and nearby allies add your Charisma modifier to saving throws.",
        "Range starts at 10 feet and expands at higher Paladin level in common rules. Do not stack duplicate auras."
    ],
    "auraofcourage": [
        "Passive aura that protects you and nearby allies from fear/frightened effects while you are conscious.",
        "Track aura radius, condition immunity/removal timing, and whether the ally is inside the aura at the relevant moment."
    ],
    "cleansingtouch": [
        "End spells or harmful magic on yourself or another creature depending on source.",
        "Track action cost, touch/range, number of uses, what effects qualify, and Long Rest recovery."
    ],
    "restoringtouch": [
        "2024-style Paladin cleansing option tied to Lay on Hands.",
        "Spend pool points to remove listed conditions. Track target, condition removed, cost, and remaining pool."
    ],
    "faithfulsteed": [
        "Improves or grants access to a steed/summon support spell in 2024-style Paladin progression.",
        "Track casting time, duration, mount stat block, command rules, and whether it uses a spell slot."
    ],
    "abjurefoes": [
        "Paladin Channel Divinity control option in 2024-style rules.",
        "Action/Magic action. Targets make a save against your spell DC; failed targets are impaired by awe/fear-like control. Track uses and duration."
    ],
    "auraexpansion": [
        "Paladin aura radius increases at high level.",
        "Update all aura-based features and remember the larger radius only works while you are conscious."
    ],
    "druidic": [
        "You know the secret Druidic language/sign system or source-equivalent nature communication feature.",
        "Use mainly for roleplay, hidden messages, and identifying druidic marks."
    ],
    "primalorder": [
        "2024 Druid choice between a martial/nature order and a spellcasting order.",
        "Record armor/weapon/proficiency benefits or spellcasting/skill bonuses based on chosen order."
    ],
    "druidicprimalorder": [
        "Version-mixed Druid slot: 2014 grants Druidic; 2024 also grants Primal Order.",
        "Record language/signs and the chosen Primal Order benefits if using 2024 rules."
    ],
    "wildshape": [
        "Spend Wild Shape uses to transform into an eligible beast form or fuel class/subclass features.",
        "Track form limits, duration, temporary HP/HP handling, movement/senses, equipment, concentration, speech, and whether spellcasting is restricted. Use More for form checklist."
    ],
    "wildcompanion": [
        "Spend or use Wild Shape to summon a familiar/companion through the source-version rule.",
        "Track action/casting time, duration, stat block, command rules, and whether it consumes a Wild Shape use. Use More for checklist."
    ],
    "wildresurgence": [
        "2024 Druid feature linking spell slots and Wild Shape recovery/use.",
        "Track when you regain a Wild Shape use or spend a Wild Shape use for spell support, and note once-per-turn/rest limits."
    ],
    "improvedwildshape": [
        "Expands Wild Shape utility/combat options.",
        "Track new CR/form limits, swimming/flying access, temp HP/HP changes, and whether spellcasting or speech improves."
    ],
    "elementalfury": [
        "Druid feature improving Primal Strike or cantrip damage depending on chosen mode/source.",
        "Track chosen mode, damage type, once-per-turn timing, and scaling."
    ],
    "improvedeletmentalfury": [
        "Improves Elemental Fury. Track the upgraded die/bonus, chosen mode, and whether it applies to cantrips, weapon attacks, or Wild Shape attacks."
    ],
    "improvedelementalfury": [
        "Improves Elemental Fury. Track upgraded damage/support, chosen mode, and once-per-turn limits."
    ],
    "beastspells": [
        "Lets you cast more spells while in Wild Shape at high level.",
        "Track component restrictions, material-component exceptions, concentration, and form limitations."
    ],
    "archdruid": [
        "High-level Druid capstone improving Wild Shape/spellcasting resource flow.",
        "Track unlimited/expanded uses, age/body effects if present, and whether components are still required in Wild Shape."
    ],
    "favoredenemy": [
        "Ranger mark/prey feature. In 2024, commonly grants Hunter’s Mark support; in 2014, choose favored creature types.",
        "Track chosen enemies or spell uses, concentration, damage bonus, and recovery/replacement rules."
    ],
    "favoredenemyhuntersmark": [
        "Use selected source: 2024 ties Favored Enemy to Hunter’s Mark support; 2014 uses favored creature tracking/knowledge.",
        "Track Hunter’s Mark uses/concentration if using 2024, or chosen enemy types/languages if using 2014."
    ],
    "naturalexplorer": [
        "2014 Ranger exploration feature for favored terrain.",
        "Record chosen terrain, travel benefits, navigation/foraging/tracking effects, and any added choices at later levels."
    ],
    "deftexplorer": [
        "2024-style Ranger exploration package.",
        "Track expertise/proficiencies, language, movement, or temporary HP benefits granted by the selected level."
    ],
    "roving": [
        "Speed increases and you gain climb/swim support while not wearing Heavy armor in common 2024 Ranger rules.",
        "Update movement speeds and armor restrictions."
    ],
    "tireless": [
        "Ranger endurance feature granting temporary HP or reducing exhaustion depending on source/version.",
        "Track action/timing, uses, recovery, and whether it interacts with Short/Long Rest."
    ],
    "relentlesshunter": [
        "Improves Hunter’s Mark reliability in 2024-style Ranger progression.",
        "Track concentration protection/retention and whether the marked target is still valid."
    ],
    "precisehunter": [
        "Improves attacks against your marked/prey target in 2024-style Ranger progression.",
        "Track Advantage/bonus timing and whether Hunter’s Mark is active on the target."
    ],
    "feralsenses": [
        "High-level awareness feature that improves attacking unseen/hidden creatures.",
        "Track invisible/hidden target rules, range/senses, and whether the target is actually detected."
    ],
    "foeslayer": [
        "Ranger capstone damage/accuracy improvement against marked/favored targets.",
        "Track ability modifier/die added, frequency, and target requirement."
    ],
    "foeslayerepicboon": [
        "Use selected source: 2014-style Foe Slayer improves attacks/damage against favored enemies; 2024-style may pair capstone and Epic Boon flow.",
        "Record target requirement, bonus amount, timing, and any chosen boon."
    ],
    "sneakattack": [
        "Once per turn, add Sneak Attack dice to a qualifying finesse/ranged attack that hits.",
        "Requirements: Advantage on the attack or an eligible ally/feature condition near the target. Damage dice scale with Rogue level.",
        "Limit: once per turn, not once per round; reactions on other turns can qualify."
    ],
    "thievescant": [
        "You know coded criminal signs, jargon, and hidden messages.",
        "Use for social/exploration play; it normally takes longer to convey hidden meaning than ordinary speech."
    ],
    "cunningaction": [
        "Bonus Action utility. Choose Dash, Disengage, or Hide in 2014-style rules; 2024/feature options may add more uses.",
        "Track Bonus Action availability and whether a condition prevents movement or hiding."
    ],
    "steadyaim": [
        "Bonus Action to gain Advantage on your next attack this turn.",
        "Limit: you must not have moved this turn, and your Speed becomes 0 until the end of the turn."
    ],
    "cunningstrike": [
        "When you deal Sneak Attack damage, remove Sneak Attack dice before rolling to add a tactical rider.",
        "Options have die costs and may require a saving throw. Track option chosen, d6 cost, save DC, and once-per-Sneak-Attack timing. Use More for options."
    ],
    "uncannydodge": [
        "Reaction when an attacker you can see hits you with an attack.",
        "Effect: reduce that attack’s damage, commonly by half. Limit: one Reaction per round and only one triggering attack."
    ],
    "evasion": [
        "When a Dexterity save would deal half damage on success, you take no damage on a success and reduced damage on a failure.",
        "Limit: does not work while Incapacitated and only applies to the correct save-for-half effects."
    ],
    "reliabletalent": [
        "For ability checks using proficiencies you have, low d20 rolls are treated as a higher minimum, commonly 10.",
        "Applies to skill/tool checks with proficiency; does not apply to attack rolls or saving throws."
    ],
    "improvedcunningstrike": [
        "Allows multiple Cunning Strike effects on one Sneak Attack in 2024-style rules.",
        "Pay each option’s Sneak Attack die cost separately. Track total dice removed before damage is rolled."
    ],
    "deviousstrikes": [
        "Adds stronger Cunning Strike options at higher Rogue level.",
        "Options cost more Sneak Attack dice and often impose conditions. Use More for option summaries and save types."
    ],
    "slipperymind": [
        "Improves mental saving throw defenses.",
        "Track which saving throw proficiency or advantage is granted by your source."
    ],
    "blindsense": [
        "Improves awareness of hidden/invisible nearby creatures in 2014-style Rogue rules.",
        "Track range and whether the creature is hidden, invisible, or merely unseen."
    ],
    "elusive": [
        "Enemies have a harder time gaining Advantage against you while you are able to act.",
        "Limit: usually does not function while Incapacitated. Track source-specific wording."
    ],
    "strokeofluck": [
        "High-level Rogue success fixer.",
        "Turn a missed attack or failed ability check into a success depending on source. Uses normally recover on rest."
    ],
    "innatesorcery": [
        "2024 Sorcerer state feature. Activate to improve your spellcasting for a short duration.",
        "Track Bonus Action activation, duration, uses, spell attack/DC bonus, and which Sorcerer spells benefit."
    ],
    "fontofmagic": [
        "Sorcery Point system. Points fuel Metamagic and may convert into spell slots depending on version.",
        "Track point cap, Bonus Action conversion rules, created spell slots, and Long Rest recovery."
    ],
    "sorcerypoints": [
        "Resource pool for Sorcerer features. Cap usually equals Sorcerer level once unlocked.",
        "Spend on Metamagic and slot conversion; recovery is normally Long Rest unless another feature restores points."
    ],
    "metamagic": [
        "Choose known Metamagic options; spend Sorcery Points to alter eligible spells.",
        "Each option has its own cost/timing. Some versions limit combining options on one spell. Use More for exact option summaries."
    ],
    "moremetamagic": [
        "Gain additional Metamagic choices.",
        "Update known options and use More to review cost, timing, and restrictions."
    ],
    "expandedmetamagic": [
        "High-level increase to Metamagic options known or use flexibility.",
        "Track number known, replacement rules, and whether multiple options can apply to one spell."
    ],
    "sorcerousrestoration": [
        "Regain some Sorcery Points through the selected source’s rest/initiative rule.",
        "Track recovery amount, rest type, and whether it is once per Long Rest or only when empty."
    ],
    "sorceryincarnate": [
        "Improves Innate Sorcery and Metamagic use in 2024-style Sorcerer rules.",
        "Track activation cost, duration, number of Metamagic options allowed per spell, and free/discounted use if granted."
    ],
    "arcaneapotheosis": [
        "Sorcerer capstone improving Sorcery Point/Metamagic efficiency or recovery.",
        "Track free Metamagic uses, point recovery, spellcasting boosts, and per-rest limits."
    ],
    "arcaneapotheosisepicboon": [
        "Use selected source: high-level Sorcerer capstone and/or Epic Boon slot.",
        "Record exact resource recovery, free Metamagic, spellcasting bonuses, and boon choice."
    ],
    "pactmagic": [
        "Warlock spellcasting uses Pact slots: few slots, all at the same slot level, normally recovering on Short/Long Rest.",
        "Track slot count, slot level, spells known/prepared, spell save DC, and Mystic Arcanum separately."
    ],
    "otherworldlypatron": [
        "Choose a Warlock patron/subclass in 2014-style rules.",
        "Adds expanded spells and subclass features. Track patron features separately from Pact Magic and Invocations."
    ],
    "patronsubclass": [
        "Warlock subclass selection. In 2024-style rules this usually arrives at Warlock level 3.",
        "Track patron spells/features and their uses/recovery separately from Pact Magic slots."
    ],
    "warlocksubclass": [
        "Warlock subclass selection. Track patron features at Warlock subclass levels only.",
        "For multiclass characters, only Warlock level counts toward patron features."
    ],
    "eldritchinvocations": [
        "Choose occult upgrades that grant passive benefits, at-will spells, pact improvements, or cantrip riders.",
        "Track prerequisites, selected invocations, uses, recovery, and replacement rules. Use More for common options."
    ],
    "moreinvocations": [
        "Gain additional Eldritch Invocation choices or replacement opportunities.",
        "Update known invocations and check prerequisites. Use More for common options."
    ],
    "magicalcunning": [
        "2024-style Warlock recovery feature for Pact Magic.",
        "When out of Pact slots, spend the required time to regain some slots. Track uses and Long Rest recovery."
    ],
    "pactboon": [
        "Choose a pact boon such as Blade, Chain, Tome, or Talisman where available.",
        "Track pact object/familiar/book benefits, replacement rules, and invocation prerequisites. Use More for boon summaries."
    ],
    "contactpatron": [
        "Contact your patron for aid or information through the source-version method.",
        "Track casting/action time, question/request, DM response, and recovery/cooldown."
    ],
    "mysticarcanum": [
        "Choose a high-level Warlock spell that can be cast once without a Pact slot.",
        "Track each arcanum spell level separately, use once per Long Rest, and do not treat it as a normal Pact slot."
    ],
    "eldritchmaster": [
        "Warlock capstone restoring Pact Magic or improving resource recovery depending on source.",
        "Track activation time, slots restored, and Long Rest recovery."
    ],
    "eldritchmasterepicboon": [
        "Use selected source: Warlock capstone and/or Epic Boon slot.",
        "Record Pact slot recovery, activation time, and any boon chosen."
    ],
    "arcanerecovery": [
        "Wizard rest feature to recover expended spell slots.",
        "Track total slot levels recovered, maximum slot level allowed, and once-per-Long-Rest recovery timing."
    ],
    "scholar": [
        "2024 Wizard academic expertise feature.",
        "Choose eligible Intelligence skills/tools/lore support and apply the proficiency/expertise benefit from your source."
    ],
    "scholarsubclass": [
        "Wizard progression slot: Scholar in 2024 and/or subclass/tradition in the selected source.",
        "Track chosen scholarly skill benefits and Wizard subclass features separately."
    ],
    "memorizespell": [
        "2024 Wizard preparation flexibility feature.",
        "After a Short Rest or source-defined time, swap one prepared spell with another from your spellbook. Track swapped spell and timing."
    ],
    "modifyspell": [
        "Wizard feature for altering a spell in source-specific ways.",
        "Track spell chosen, modification option, spell level limits, gold/time costs if any, and whether the modified spell is later scribed."
    ],
    "morepreparedmagic": [
        "Wizard preparation capacity increases or preparation flexibility improves.",
        "Update prepared spell count and spellbook tracking."
    ],
    "spellmastery": [
        "Choose low-level Wizard spells you can cast without expending slots or with special limits.",
        "Track chosen spells, casting frequency, at-will vs rest limits, and whether upcasting is allowed."
    ],
    "signaturespells": [
        "Choose higher-level Wizard spells that are always prepared and can be cast with special free-use rules.",
        "Track chosen spells, free uses, slot casting after free use, and Long Rest recovery."
    ],
    "magicaltinkering": [
        "Imbue tiny nonmagical objects with minor magical effects.",
        "Track number of active objects, effect chosen, object touched, duration, and action requirement."
    ],
    "infuseitem": [
        "Turn nonmagical items into infused magic items after rest/preparation.",
        "Track infusions known, active infused item limit, item requirements, attunement, and when infusions end. Use More for common infusions."
    ],
    "artificerspecialist": [
        "Choose an Artificer Specialist subclass.",
        "Track specialist spells, tool proficiency, and features at Artificer levels only."
    ],
    "specialistsubclass": [
        "Artificer specialist feature slot.",
        "Track specialist spells, tools, construct/cannon/armor/elixir features, and resource recovery."
    ],
    "toolexpertise": [
        "Double proficiency bonus for eligible tool checks.",
        "Apply only when proficient with the tool and the check qualifies."
    ],
    "flashofgenius": [
        "Reaction to add Intelligence modifier to a nearby ability check or saving throw after seeing the roll.",
        "Uses are limited, commonly by Intelligence modifier; recovery is Long Rest. Track range, trigger, and remaining uses."
    ],
    "magicitemadept": [
        "Improves magic item creation/attunement support.",
        "Track attunement slot changes, crafting time/cost changes, and infusion/item limits."
    ],
    "magicitemsavant": [
        "Further improves magic item attunement/use.",
        "Track attunement slot increases and whether class/race/spell/level requirements can be ignored."
    ],
    "magicitemmaster": [
        "High-level Artificer magic item mastery.",
        "Track increased attunement capacity and interaction with Soul of Artifice."
    ],
    "spellstoringitem": [
        "Store an eligible Artificer spell in an item for repeated activation.",
        "Track chosen spell, item, number of uses, spell save DC/attack, concentration owner, and recovery after rest."
    ],
    "soulofartifice": [
        "Artificer capstone tied to attuned magic items and survival.",
        "Track save bonus per attuned item and the reaction/choice to end an infusion to avoid dropping to 0 HP if your source uses that flow."
    ],
    "frenzy": [
        "Berserker rage rider that adds extra offense while raging.",
        "Track bonus attack/damage trigger, whether exhaustion/fatigue applies in the selected version, and Rage duration."
    ],
    "mindlessrage": [
        "While raging, you resist or ignore charm/fear effects according to source.",
        "Track whether existing effects are suspended and what happens when Rage ends."
    ],
    "retaliation": [
        "Reaction attack when a nearby creature damages you.",
        "Track reaction availability, range, qualifying damage source, and whether you must be raging."
    ],
    "intimidatingpresence": [
        "Action-based fear pressure against a creature.",
        "Track range, Wisdom save DC, duration, repeat saves/action maintenance, and immunity after success."
    ],
    "divinefury": [
        "While raging, first hit on your turn deals extra radiant/necrotic damage.",
        "Track chosen damage type, once-per-turn limit, and damage scaling."
    ],
    "warriorofthegods": [
        "Zealot survival/revival support.",
        "Track material cost changes, healing/recovery bonuses, and whether it modifies resurrection magic."
    ],
    "fanaticalfocus": [
        "Once per Rage or rest flow, reroll a failed saving throw.",
        "Track trigger, reroll result requirement, and recovery."
    ],
    "zealouspresence": [
        "Bonus Action rally that grants allies Advantage/bonus on attacks or saves.",
        "Track range, targets, duration, uses, and Long Rest recovery."
    ],
    "ragebeyonddeath": [
        "While raging, you can continue fighting after dropping to 0 HP.",
        "Track death saves, healing requirement before Rage ends, and conditions that still kill/incapacitate you."
    ],
    "ragebeyonddeathzealousrecovery": [
        "High-level Zealot survival feature. Use selected source: either fight beyond 0 HP or recover through divine zeal.",
        "Track Rage state, HP, death saves, healing trigger, and rest recovery."
    ],
    "rageofthewilds": [
        "Wild Heart/Totem choice while raging.",
        "Pick the animal/aspect option and track resistance, movement, damage, or support rider for that Rage."
    ],
    "aspectofthewilds": [
        "Choose an exploration/sensory animal aspect.",
        "Track chosen skill/sense/movement feature and whether it can be changed at later levels."
    ],
    "powerofthewilds": [
        "Improves Wild Heart/Totem rage aspect.",
        "Track new animal option, aura/range, damage/resistance/movement rider, and action cost."
    ],
    "vitalityofthetree": [
        "World Tree protective vitality feature while raging.",
        "Track temporary HP/healing target, Rage trigger, range, and once-per-turn/rest limits."
    ],
    "branchesofthetree": [
        "World Tree teleport/protection roots.",
        "Track range, target, forced movement/teleport rules, saving throw, and Rage requirement."
    ],
    "batteringroots": [
        "World Tree reach/control improvement.",
        "Track added reach, weapon attack requirement, and Push/Topple-style riders."
    ],
    "travelalongthetree": [
        "World Tree teleportation feature.",
        "Track action cost, range, target count, destination limits, and uses/recovery."
    ],
    "cuttingwords": [
        "Reaction/Bardic Inspiration use to reduce a creature’s roll.",
        "Track trigger, range, die size, whether the creature can hear you, and when the subtraction is declared."
    ],
    "peerlessskill": [
        "Spend Bardic Inspiration to boost your own ability check.",
        "Track die size, timing, and whether the check already includes other bonuses."
    ],
    "combatinspiration": [
        "Valor Bardic Inspiration upgrade.",
        "Recipient can add the die to weapon damage or AC against an attack depending on source. Track reaction/timing."
    ],
    "mantleofinspiration": [
        "Spend Bardic Inspiration to grant temporary HP and movement to allies.",
        "Track Bonus Action, range, number of targets, temporary HP amount, and opportunity attack interaction."
    ],
    "enthrallingperformance": [
        "After performing, charm selected humanoids/creatures.",
        "Track performance length, target count, Wisdom save, duration, and hostile ending conditions."
    ],
    "mantleofmajesty": [
        "Command-style charm/control state.",
        "Track Bonus Action spell/command use, duration, concentration if any, and which creatures are charmed."
    ],
    "discipleoflife": [
        "Life Domain healing boost.",
        "When you restore HP with an eligible spell, add the domain bonus based on spell level. Track once per spell/target application."
    ],
    "preservelife": [
        "Channel Divinity healing pool.",
        "Action; distribute healing up to a cap among creatures in range. Cannot raise a creature above the source-defined HP threshold."
    ],
    "blessedhealer": [
        "When you heal others with eligible spells, you also regain HP.",
        "Track spell level, self-heal amount, and whether you were one of the targets."
    ],
    "supremehealing": [
        "Maximize healing dice for eligible healing spells.",
        "Apply only to qualifying dice and do not maximize flat bonuses unless source says so."
    ],
    "wardingflare": [
        "Reaction to impose Disadvantage or otherwise hinder an attack against you/ally.",
        "Track range, uses, whether attacker can be seen, and Long Rest/proficiency recovery."
    ],
    "radianceofthedawn": [
        "Channel Divinity radiant burst.",
        "Action; targets in area make save or take radiant damage, often dispelling magical darkness. Track area, save, damage, and cover."
    ],
    "blessingofthetrickster": [
        "Action to give another creature stealth support.",
        "Track target, duration, concentration/no concentration, and whether you can use it on yourself by source."
    ],
    "invokeduplicity": [
        "Channel Divinity illusion duplicate.",
        "Track action/bonus action movement, range, duration, concentration/source limits, and spell/attack advantages through duplicate."
    ],
    "cloakoftshadows": [
        "Channel Divinity invisibility/stealth feature.",
        "Track action cost, duration, ending conditions, and uses."
    ],
    "guidedstrike": [
        "Channel Divinity accuracy boost.",
        "Add a large bonus to an attack roll after seeing the roll, before outcome if source requires. Track use and trigger."
    ],
    "wargodsblessing": [
        "Reaction Channel Divinity to boost an ally’s attack roll.",
        "Track range, trigger timing, and Channel Divinity use."
    ],
    "sacredweapon": [
        "Channel Divinity weapon empowerment.",
        "Track action/bonus action by version, duration, weapon, Charisma attack bonus, light effect, and concentration/no concentration."
    ],
    "vowofenmity": [
        "Bonus Action/Channel option against one creature.",
        "Gain attack advantage/pressure against the target for the duration. Track range, target, duration, and target death transfer if any."
    ],
    "auraofdevotion": [
        "Passive aura protecting allies from charm while conscious.",
        "Track aura radius and whether the ally is inside the aura at the relevant time."
    ],
    "auraofwarding": [
        "Passive aura reducing spell damage or magical harm depending on source.",
        "Track radius, conscious requirement, damage source qualification, and resistance/half-damage effect."
    ],
    "auraofalacrity": [
        "Passive aura increasing movement for you/allies.",
        "Track range/radius, timing at turn start, and whether creatures must be conscious/in aura."
    ],
    "relentlessavenger": [
        "Move after hitting with an opportunity attack.",
        "Track reaction trigger, movement distance, and whether movement provokes opportunity attacks."
    ],
    "soulofvengeance": [
        "When Vow of Enmity target attacks, you can make a reaction attack.",
        "Track reaction availability, target identity, and duration of Vow."
    ],
    "combatwildshape": [
        "Moon Druid Wild Shape combat upgrade.",
        "Track Bonus Action transformation, form limits, healing/resource spend, and attacks available in form."
    ],
    "circleforms": [
        "Improves Moon Druid form limits.",
        "Track CR, movement types, level thresholds, and whether elemental forms are available."
    ],
    "elementalwildshape": [
        "Spend Wild Shape uses to transform into elemental forms in 2014-style Moon Druid.",
        "Track use cost, form stat block, resistances, HP, and duration."
    ],
    "starryform": [
        "Spend Wild Shape to assume a constellation form.",
        "Choose Archer, Chalice, Dragon, or source options. Track Bonus Action activation, duration, uses, and form-specific trigger."
    ],
    "starmap": [
        "Star Druid focus/spell support.",
        "Track star map object, granted spells/cantrips, spellcasting focus use, and replacement if lost."
    ],
    "cosmicomen": [
        "After rest, roll/select a cosmic omen that modifies nearby rolls.",
        "Track Weal/Woe type, reaction use, range, die, uses, and Long Rest recovery."
    ],
    "twinklingconstellations": [
        "Improves Starry Form options.",
        "Track upgraded die, movement/fly benefit, and form option improvements."
    ],
    "dreadambusher": [
        "Opening-turn ambush feature.",
        "Track initiative bonus, first-turn movement, extra attack/damage, and once-per-combat timing."
    ],
    "umbralsight": [
        "Gain darkvision improvement and become harder to see in darkness by creatures relying on darkvision.",
        "Track lighting, senses, and whether true sight/blindsight bypasses it."
    ],
    "stalkersflurry": [
        "When you miss, make another attack or redirect pressure depending on source.",
        "Track once-per-turn timing and target requirements."
    ],
    "shadowydodge": [
        "Reaction/defense against an attack in dim light/darkness or when attacked.",
        "Track trigger, Disadvantage/AC effect, and reaction use."
    ],
    "huntersprey": [
        "Choose a Hunter offensive option.",
        "Record the chosen option, trigger, target condition, once-per-turn limit, and damage/attack effect."
    ],
    "defensivetactics": [
        "Choose a Hunter defensive option.",
        "Record the chosen defense and when it applies: opportunity attacks, multiattack, fear, or other threat."
    ],
    "multiattack": [
        "Hunter multi-target offense feature.",
        "Track action type, area/targets, ammunition/weapon requirements, and whether it replaces normal attacks."
    ],
    "superiorhuntersdefense": [
        "Choose a high-level Hunter defense.",
        "Track trigger, reaction use, damage reduction/avoidance, and target/area requirements."
    ],
    "primalcompanion": [
        "Beast Master companion feature.",
        "Track companion stat block, initiative, HP, attack, proficiency scaling, command timing, Dodge default, death, and revival."
    ],
    "bestialfury": [
        "Companion attacks more effectively.",
        "Track extra attack/damage scaling and command action requirements."
    ],
    "sharespells": [
        "When you cast a self-target spell, your companion may also benefit if in range.",
        "Track range, spell target, duration, and whether the companion remains eligible."
    ],
    "assassinate": [
        "Opening-round assassination feature.",
        "Track initiative, whether target has taken a turn, surprise/ambush condition, Advantage, and critical/damage rider by version."
    ],
    "assassinstools": [
        "Gain assassin-themed tool proficiencies or kit support.",
        "Record disguise/poison/tool proficiency and any bonus to initiative or infiltration from source."
    ],
    "deathstrike": [
        "High-level Assassin damage multiplier.",
        "Target makes a Constitution save; on failure, damage from the qualifying attack is increased. Track save DC and surprise/assassination requirements."
    ],
    "fasthands": [
        "Use Cunning Action for extra object/skill utility.",
        "Track Bonus Action use, what object/use action is allowed, and any magic item restrictions."
    ],
    "secondstorywork": [
        "Improve climbing/jumping mobility.",
        "Track climb speed/no extra movement, jump distance, and Strength/Dexterity interactions."
    ],
    "supremesneak": [
        "Gain strong stealth support when moving slowly.",
        "Track movement speed limit and whether armor/conditions affect Stealth."
    ],
    "usemagicdevice": [
        "Improves magic item use/attunement for Thief.",
        "Track attunement, scroll/item restrictions, charges, and spellcasting ability for items."
    ],
    "thiefsreflexes": [
        "Gain extra turn/action timing in first round or high-level reflex boost.",
        "Track initiative order, once-per-combat/rest limit, and whether you already acted."
    ],
    "magehandlegerdemain": [
        "Mage Hand gains stealthy/extra manipulation features.",
        "Track invisible hand, range, object interactions, Sleight of Hand checks, and Bonus Action control if allowed."
    ],
    "magicalambush": [
        "When hidden from a creature, your spells are harder to resist.",
        "Track hidden status, target awareness, save disadvantage, and spell eligibility."
    ],
    "spellthief": [
        "Reaction/feature to disrupt and temporarily steal a spell.",
        "Track spell level limit, save/check, duration, use recovery, and whether you can cast the stolen spell."
    ],
    "telepathicspeech": [
        "Create a telepathic link with one creature.",
        "Track setup range, duration, language requirement, distance limit, and uses/recovery."
    ],
    "psionicsorcery": [
        "Spend Sorcery Points to cast certain subclass spells with altered components.",
        "Track point cost, spell level, eligible spell list, and component changes."
    ],
    "restorebalance": [
        "Reaction/trigger to cancel Advantage or Disadvantage on a nearby roll.",
        "Track range, uses, proficiency scaling, and Long Rest recovery."
    ],
    "bastionoflaw": [
        "Spend Sorcery Points to create a protective ward of d8s.",
        "Track number of dice invested, target, duration, reaction/no-action damage reduction timing, and remaining dice."
    ],
    "tidesofchaos": [
        "Gain Advantage on a qualifying d20 roll.",
        "Track use, recharge, and whether the DM/table triggers a Wild Magic Surge to restore it."
    ],
    "wildmagicsurge": [
        "When casting Sorcerer spells, the DM/table may call for a surge roll.",
        "Track trigger spell level, d20/d100 table rule, and whether Tides of Chaos affects recharge."
    ],
    "bendluck": [
        "Reaction; spend Sorcery Points to add/subtract a die from another creature’s roll.",
        "Track range, die, cost, timing before/after roll, and whether it can affect saves/attacks/checks."
    ],
    "controlledchaos": [
        "Roll extra Wild Magic results and choose one.",
        "Track number of results rolled and whether the same table/result restrictions apply."
    ],
    "draconicresilience": [
        "Passive durability from Draconic Sorcery.",
        "Track AC formula when unarmored and HP increase per Sorcerer level. Recalculate if armor or Constitution changes."
    ],
    "elementalaffinity": [
        "Add Charisma modifier to one damage roll of a spell matching your ancestry damage type; some versions allow resistance by spending Sorcery Points.",
        "Track damage type, spell eligibility, cost, and once-per-spell timing."
    ],
    "dragonwings": [
        "Gain a flying speed or temporary draconic flight depending on source.",
        "Track activation cost, duration, armor restrictions, and whether wings are permanent or temporary."
    ],
    "healinglight": [
        "Celestial Warlock healing dice pool.",
        "Bonus Action in common versions; spend d6s to heal a creature in range. Track pool size, dice spent, range, and Long Rest recovery."
    ],
    "darkonesblessing": [
        "When you reduce a hostile creature to 0 HP, gain temporary HP.",
        "Track Charisma/level scaling, eligible creature, and temp HP replacement rules."
    ],
    "darkonesownluck": [
        "Add a die to an ability check or saving throw.",
        "Track use timing, die size, once-per-rest recovery, and whether it can be used after seeing the roll."
    ],
    "fiendishresilience": [
        "Choose a damage resistance after rest.",
        "Track chosen damage type, exclusions such as magical/silvered if applicable, and when it can be changed."
    ],
    "hurlthroughhell": [
        "When you hit a creature, banish/traumatize it through fiendish power.",
        "Track trigger, once-per-rest use, damage type/dice, target return timing, and creature type limitations."
    ],
    "awakenedmind": [
        "Telepathic communication feature.",
        "Track range, language/understanding requirements, one-way/two-way communication by version, and target count."
    ],
    "entropicwardclairvoyantcombat": [
        "Great Old One defensive/psychic combat feature; exact version differs.",
        "Track reaction/trigger, imposed Disadvantage or Advantage follow-up, uses, and recovery."
    ],
    "thoughtshield": [
        "Protects your thoughts and may reflect psychic damage.",
        "Track telepathy/mind-reading immunity/resistance and when psychic backlash applies."
    ],
    "createthrall": [
        "Long-duration charm/telepathic influence over an incapacitated humanoid or source-defined target.",
        "Track action/time, target condition, duration, communication, and ending conditions."
    ],
    "arcaneward": [
        "Create a protective ward when casting abjuration magic.",
        "Track ward HP formula, current ward HP, when it absorbs damage, and how abjuration spells restore it."
    ],
    "projectedward": [
        "Reaction to use Arcane Ward for another creature.",
        "Track range, reaction, target, remaining ward HP, and damage timing."
    ],
    "portent": [
        "Roll Portent d20s after rest and replace a qualifying d20 roll with one stored result.",
        "Track stored dice, sight/range/timing requirements, and Long Rest recovery."
    ],
    "greaterportent": [
        "Increases stored Portent dice.",
        "Track each d20 separately and remove it when used."
    ],
    "sculptspells": [
        "Protect chosen creatures from your evocation area spells.",
        "Track number of protected creatures, spell level, save interaction, and whether the spell is evocation."
    ],
    "potentcantrip": [
        "Damaging cantrips still deal partial pressure on a successful save in common versions.",
        "Apply only to eligible cantrips and do not stack with other half-damage effects unless source says so."
    ],
    "empoweredevocation": [
        "Add Intelligence modifier to one damage roll of eligible evocation spells.",
        "Track eligible spell, once-per-spell damage roll, and target count."
    ],
    "overchannel": [
        "Maximize damage of an eligible low-level Wizard spell.",
        "Track free use, later self-damage, spell level limit, and whether the spell deals damage."
    ],
    "arcanearmor": [
        "Turn armor into an Artificer focus and integrated suit.",
        "Track armor model, don/doff rules, replacement limb support, spellcasting focus, and armor modifications."
    ],
    "armormodel": [
        "Choose Guardian or Infiltrator armor mode.",
        "Track weapon profile, temp HP/defensive field, stealth/speed changes, and when the mode can change."
    ],
    "armorerspells": [
        "Adds Armorer specialist spells.",
        "Track spell levels, when gained, and whether they count as Artificer spells/prepared spells."
    ],
    "armormodifications": [
        "Infuse separate parts of your Arcane Armor.",
        "Track which armor pieces count as separate items and active infusion limit changes."
    ],
    "perfectedarmor": [
        "High-level Armorer model improvement.",
        "Track Guardian/Infiltrator-specific reaction, damage, pull/push, or advantage effects and uses."
    ],
    "eldritchcannon": [
        "Create a magical cannon with a chosen mode.",
        "Track action to create, Bonus Action activation, range, damage/temp HP mode, duration, movement, and uses/recovery."
    ],
    "arcanefirearm": [
        "Turn a wand/staff/rod into a focus that improves Artificer spell damage.",
        "Track chosen focus, eligible spells, extra die, and whether the spell deals Artificer damage."
    ],
    "explosivecannon": [
        "Improves Eldritch Cannon damage and lets it explode.",
        "Track extra damage, detonation action, area, save DC, damage type, and cannon destruction."
    ],
    "fortifiedposition": [
        "Improves cannon count/cover support.",
        "Track number of cannons, cover bonus, and Bonus Action firing rules."
    ],
    "experimentalelixir": [
        "Create elixirs after rest or by spending spell slots.",
        "Track elixir type, random/chosen rule, action to drink/administer, duration, and number available."
    ],
    "alchemicalsavant": [
        "Add Intelligence modifier to certain healing/damage rolls through alchemist tools.",
        "Track eligible spell, damage/healing type, focus/tool requirement, and once-per-spell roll."
    ],
    "restorativereagents": [
        "Adds temporary HP or restoration support to elixirs/spells.",
        "Track temp HP amount, spell/elixir trigger, free cast if any, and recovery."
    ],
    "chemicalmastery": [
        "High-level Alchemist resistances and free restorative spells.",
        "Track damage resistances, condition immunities, free spell uses, and Long Rest recovery."
    ],
    "steeldefender": [
        "Construct companion acts on your initiative and follows command rules.",
        "Track HP, AC, proficiency scaling, attack, reaction, repair, Dodge default, death, and revival cost."
    ],
    "battleready": [
        "Use Intelligence for magic weapon attacks and gain martial/weapon proficiency support.",
        "Track weapon requirements, infused/magic weapon status, and ability used for attack/damage."
    ],
    "arcanejolt": [
        "When you or your Steel Defender hits, spend a use to add force damage or healing.",
        "Track uses, die scaling, target, damage/healing choice, and Long Rest recovery."
    ],
    "improveddefender": [
        "Improves Steel Defender and Arcane Jolt.",
        "Track defender AC/damage, reaction damage, and Arcane Jolt dice scaling."
    ]
});
  Object.assign(OPTIONS, {
    "metamagic": {
        "title": "Metamagic Options",
        "intro": "Choose known options and spend Sorcery Points when applying them. Timing, cost, and stacking limits depend on source version.",
        "items": {
            "Careful Spell": "Cost: Sorcery Points. Timing: when casting an area/control spell. Protect chosen creatures from the spell’s worst save result or failed-save effect, using the exact 2014/2024 wording for the spell and option.",
            "Distant Spell": "Cost: Sorcery Points. Timing: when casting. Increase range of a ranged spell, or extend a touch spell to range if your version allows. Does not remove line-of-effect or target requirements.",
            "Empowered Spell": "Cost: Sorcery Points. Timing: after rolling spell damage. Reroll a limited number of damage dice and use the new rolls. Usually can combine with another Metamagic option.",
            "Extended Spell": "Cost: Sorcery Points. Timing: when casting. Increase the duration of an eligible spell up to the source cap. Does not bypass concentration.",
            "Heightened Spell": "Cost: Sorcery Points. Timing: when casting. Make a target worse at resisting the spell, commonly by imposing Disadvantage on an initial saving throw.",
            "Quickened Spell": "Cost: Sorcery Points. Timing: when casting a spell with 1 Action casting time. Cast it as a Bonus Action, then obey the turn’s normal spellcasting limits.",
            "Seeking Spell": "Cost: Sorcery Points. Timing: after missing a spell attack. Reroll the attack roll and use the new result according to source timing.",
            "Subtle Spell": "Cost: Sorcery Points. Timing: when casting. Remove verbal and/or somatic components as the version allows; material components still matter unless the source says otherwise.",
            "Transmuted Spell": "Cost: Sorcery Points. Timing: when casting eligible elemental damage spell. Change the damage type to an allowed type. Track resistance/vulnerability after the change.",
            "Twinned Spell": "Cost/effect differs heavily by version. 2014-style targets a second eligible creature with certain single-target spells; 2024-style improves repeat targeting/efficiency. Track exact source before using."
        }
    },
    "fightingStyles": {
        "title": "Fighting Style Options",
        "intro": "Choose a style allowed by your class/source. Most styles are passive; some use your Reaction or require specific gear.",
        "items": {
            "Archery": "Passive. Add a bonus to attack rolls with ranged weapons. Requirement: using a ranged weapon attack.",
            "Defense": "Passive. Gain an AC bonus while wearing armor. Requirement: armor equipped; does not require a specific weapon.",
            "Dueling": "Passive. Add damage while wielding one one-handed melee weapon and no other weapon. Shield is usually allowed.",
            "Great Weapon Fighting": "Passive. Improves damage consistency for two-handed/versatile melee weapon damage dice. Apply only to eligible weapon dice.",
            "Protection": "Reaction. With a shield, interfere with an attack against a nearby ally. Track range, shield requirement, and whether source imposes Disadvantage or protection.",
            "Interception": "Reaction. With a shield or weapon, reduce damage to a nearby ally. Track range, damage reduction die, and reaction use.",
            "Two-Weapon Fighting": "Passive. Add ability modifier to the damage of the extra/light off-hand attack if the attack qualifies.",
            "Thrown Weapon Fighting": "Passive. Smoothly draw thrown weapons and improve thrown-weapon damage. Track thrown weapon attacks only.",
            "Unarmed Fighting": "Passive. Improves unarmed strike damage and may harm grappled creatures at turn start. Track grapple condition and damage die.",
            "Blind Fighting": "Passive sense. Gain short-range awareness of unseen creatures unless blocked by total cover or special hiding. Track range.",
            "Superior Technique": "Learn one maneuver and gain a small superiority die. Track maneuver known, die size, and Short/Long Rest recovery.",
            "Druidic Warrior": "Ranger style. Learn two Druid cantrips; Wisdom is the spellcasting ability. Track replacement on Ranger level-up.",
            "Blessed Warrior": "Paladin style. Learn two Cleric cantrips; Charisma is the spellcasting ability. Track replacement on Paladin level-up."
        }
    },
    "maneuvers": {
        "title": "Battle Master Maneuvers",
        "intro": "Maneuvers spend superiority dice. Most add the die to damage/checks and attach a rider. Save DC usually uses Strength or Dexterity plus proficiency.",
        "items": {
            "Ambush": "When rolling initiative or Stealth, spend a superiority die and add it to the roll. Timing: after seeing the roll if source allows.",
            "Bait and Switch": "Spend a die to swap places with a willing nearby ally and add the die to AC for one of you. Track movement and opportunity attack rules.",
            "Brace": "Reaction when a creature enters your reach. Spend a die to make a weapon attack; add the die to damage on hit.",
            "Commander’s Strike": "When taking the Attack action, trade one attack and use your Bonus Action to let an ally attack with their Reaction. Add the die to ally damage if it hits.",
            "Commanding Presence": "Spend a die to improve a Charisma skill check such as Intimidation, Performance, or Persuasion.",
            "Disarming Attack": "On hit, spend a die for extra damage and force a Strength save or the target drops a held item.",
            "Distracting Strike": "On hit, spend a die for extra damage; the next attack by an ally against that target gains Advantage before your next turn.",
            "Evasive Footwork": "When moving, spend a die and add it to AC until you stop moving. Track timing and movement path.",
            "Feinting Attack": "Bonus Action spend a die to gain Advantage on your next attack against a nearby target; add the die to damage on hit.",
            "Goading Attack": "On hit, spend a die for extra damage and force a Wisdom save; failed target has Disadvantage attacking others for a short time.",
            "Lunging Attack": "Increase melee reach for one attack and add superiority die to damage on hit.",
            "Maneuvering Attack": "On hit, spend a die for extra damage and let an ally move without provoking from the target. Track ally reaction/movement if required.",
            "Menacing Attack": "On hit, spend a die for extra damage and force Wisdom save or Frightened. Track duration and target.",
            "Parry": "Reaction when damaged by a melee attack. Spend a die to reduce damage by die + Dexterity modifier in common versions.",
            "Precision Attack": "Spend a die to add to an attack roll. Timing: before/after roll depends on source; usually before outcome.",
            "Pushing Attack": "On hit, spend a die for extra damage and force Strength save or push target. Track size limit and distance.",
            "Rally": "Bonus Action; spend a die to grant temporary HP to an ally. Track Charisma modifier if included and temp HP replacement.",
            "Riposte": "Reaction when a creature misses you with melee attack. Spend a die to attack; add die to damage on hit.",
            "Sweeping Attack": "On hit, spend a die to damage a second nearby creature if original attack roll would hit it. Track positioning.",
            "Trip Attack": "On hit, spend a die for extra damage and force Strength save or knock prone. Track size limit."
        }
    },
    "invocations": {
        "title": "Eldritch Invocations",
        "intro": "Choose invocations that meet prerequisites. Track level, pact, spell, cantrip, and source-version requirements.",
        "items": {
            "Agonizing Blast": "Prereq usually Eldritch Blast or an eligible Warlock cantrip. Add Charisma modifier to damage of the chosen cantrip/beam as your version allows.",
            "Armor of Shadows": "Cast Mage Armor on yourself without spending a spell slot. Track duration and whether armor/shield effects override it.",
            "Ascendant Step": "At-will levitation-style magic at higher level. Track concentration, target self, and movement limits.",
            "Beast Speech": "Cast Speak with Animals without spending a slot. Track casting time and duration.",
            "Beguiling Influence": "Gain social skill proficiencies or equivalent benefits. Record chosen/applicable skills.",
            "Devil’s Sight": "See normally in darkness within range, including magical darkness if source says so. Track range and total cover.",
            "Eldritch Mind": "Gain concentration protection, commonly Advantage on Constitution saves to maintain concentration.",
            "Eldritch Sight": "Cast Detect Magic without spending a slot. Track concentration and action/casting time.",
            "Eldritch Spear": "Increase Eldritch Blast range. Track range after other modifiers.",
            "Fiendish Vigor": "Cast a false-life-style spell on yourself without a slot. Track temp HP and replacement rules.",
            "Grasp of Hadar": "Once on your turn when Eldritch Blast hits, pull the target toward you. Track size/range and once-per-turn limit.",
            "Lance of Lethargy": "Once on your turn when Eldritch Blast hits, reduce target speed. Track duration and once-per-turn limit.",
            "Mask of Many Faces": "Cast Disguise Self without spending a slot. Track duration and Investigation/disbelief rules.",
            "Misty Visions": "Cast Silent Image without spending a slot. Track concentration and illusion dimensions.",
            "Repelling Blast": "When Eldritch Blast hits, push the target away. Track distance, per-hit application, and forced movement limits.",
            "Thirsting Blade": "Pact weapon attack feature. Attack more than once when taking Attack action with pact weapon. Track level and pact prerequisite.",
            "Lifedrinker": "Pact weapon damage rider. Add extra necrotic/radiant/source damage or healing depending on version. Track once-per-turn/per-hit rule.",
            "Book of Ancient Secrets": "Tome pact ritual support. Add ritual spells to the book and cast them as rituals. Track spell levels and scribing costs."
        }
    },
    "infusions": {
        "title": "Artificer Infusions",
        "intro": "Infusions turn mundane items into temporary magic items. Track known infusions, active item limit, attunement, and item requirements.",
        "items": {
            "Enhanced Arcane Focus": "Infuse a rod/staff/wand focus. Improves spell attack rolls and may ignore cover. Track bonus and eligible focus.",
            "Enhanced Defense": "Infuse armor or shield to improve AC. Track item, bonus, and whether the item is already magical.",
            "Enhanced Weapon": "Infuse a simple/martial weapon to improve attack and damage. Track bonus and weapon selected.",
            "Repeating Shot": "Infuse a ranged weapon to create ammo/ignore loading needs in common versions. Track weapon and ammunition rules.",
            "Returning Weapon": "Infuse a thrown weapon. It gains attack/damage bonus and returns after being thrown. Track thrown attacks.",
            "Mind Sharpener": "Infuse armor/robes to help maintain concentration. Track charges and reaction/choice timing.",
            "Replicate Magic Item": "Create a chosen magic item from allowed lists. Track chosen item, level prerequisite, attunement, and active infusion slot.",
            "Homunculus Servant": "Create a small magical servant. Track stat block, HP, action/bonus command, death, and repair/revival rules.",
            "Radiant Weapon": "Infuse weapon with attack/damage bonus and reaction blinding burst. Track charges and save DC.",
            "Resistant Armor": "Infuse armor to grant a chosen damage resistance. Track chosen type and when it can be changed."
        }
    },
    "weaponMastery": {
        "title": "Weapon Mastery Properties",
        "intro": "2024 martial system. You use a mastery property when attacking with a weapon you have mastered and are proficient with.",
        "items": {
            "Cleave": "On a qualifying melee hit, make a second attack against another creature near the first. Track once-per-turn/source limits and weapon requirement.",
            "Graze": "On a miss, deal limited ability-modifier damage. Does not apply on a hit and usually cannot be increased by most damage riders.",
            "Nick": "Improves Light weapon extra attack flow, often moving the extra attack into the Attack action instead of Bonus Action. Track once-per-turn limit.",
            "Push": "On hit, push the target away if size/position requirements are met. Track distance and hazards.",
            "Sap": "On hit, hinder the target’s next attack. Track the affected target and expiration timing.",
            "Slow": "On hit, reduce the target’s Speed for a short duration. Track speed penalty and once-per-turn/source stacking limits.",
            "Topple": "On hit, force a Constitution save or knock the target Prone. Track save DC and size restrictions if any.",
            "Vex": "On hit, your next attack against that target gains Advantage before the end of your next turn. Track target and expiration."
        }
    },
    "cunningStrike": {
        "title": "Cunning Strike Options",
        "intro": "Spend Sneak Attack dice before rolling damage to add tactical riders. Save DC usually uses Dexterity plus proficiency.",
        "items": {
            "Disarm": "Cost: Sneak Attack dice. Target makes a Dexterity save or drops one held item you choose. Track item and landing space.",
            "Poison": "Cost: Sneak Attack dice. Target makes a Constitution save or suffers poison-related penalty/condition. Track poison immunity and duration.",
            "Trip": "Cost: Sneak Attack dice. Target makes a Dexterity save or falls Prone. Track size/leg/movement restrictions from source.",
            "Withdraw": "Cost: Sneak Attack dice. Move after the attack without provoking from the target. Track distance and timing.",
            "Daze": "Higher-level cost. Constitution save or target’s next turn is limited to only one major option such as move, Action, or Bonus Action.",
            "Knock Out": "High-cost option. Constitution save or target becomes Unconscious for a duration or until damaged. Track repeat saves and immunity.",
            "Obscure": "Cost: Sneak Attack dice. Dexterity save or target is Blinded until the specified time. Track duration and sight immunity."
        }
    },
    "pactBoons": {
        "title": "Pact Boons",
        "intro": "Warlock pact choices shape later invocations and playstyle. Record pact object/familiar/book and any replacement rules.",
        "items": {
            "Pact of the Blade": "Create/bind a pact weapon. Track weapon form, proficiency/ability used, magic property, summoning/dismissing, and eligible invocations.",
            "Pact of the Chain": "Gain an enhanced familiar. Track familiar stat block, command timing, attack rules, range, and invocations that upgrade it.",
            "Pact of the Tome": "Gain a tome with extra cantrips/ritual support depending on version. Track chosen cantrips, spellcasting ability, and replacement rules.",
            "Pact of the Talisman": "Give a talisman that improves failed checks/saves depending on source. Track wearer, die/bonus, uses, and recovery."
        }
    },
    "channelDivinity": {
        "title": "Channel Divinity Options",
        "intro": "Channel options spend a shared class resource. Save DC usually uses your spell save DC.",
        "items": {
            "Turn Undead": "Action/Magic action. Undead in range make Wisdom saves or are turned/impaired. Track duration and damage ending condition.",
            "Preserve Life": "Action. Distribute a healing pool among creatures in range, usually unable to heal above half HP. Track pool and targets.",
            "Radiance of the Dawn": "Action. Radiant burst against enemies in range; often dispels magical darkness. Track save, damage, and area.",
            "Guided Strike": "No action/reaction timing by source. Add a large bonus to an attack roll after seeing the roll. Track before outcome.",
            "War God’s Blessing": "Reaction. Add a large bonus to a nearby ally’s attack roll. Track range and Channel use.",
            "Sacred Weapon": "Empower a weapon with Charisma/light benefits. Track action cost, duration, weapon, and Channel use.",
            "Vow of Enmity": "Bonus Action against one creature. Gain attack pressure/Advantage against it for duration. Track target and transfer rules.",
            "Nature’s Wrath": "Restraining Channel option. Target makes save or is restrained/controlled. Track range, save type, and repeat saves.",
            "Abjure Foes": "2024 Paladin control Channel. Targets save or are impaired by supernatural dread. Track target count and duration."
        }
    },
    "wildShapeOptions": {
        "title": "Wild Shape / Companion Checklist",
        "intro": "Use this to track Wild Shape, Wild Companion, and subclass features that spend the same resource.",
        "items": {
            "Form Limits": "Record allowed creature type, CR/level limit, flying/swimming restrictions, size, and whether the form is from 2014 or 2024 rules.",
            "Hit Points": "Track whether the form gives a separate HP pool, temporary HP, or uses your own HP. Record what happens when the form ends.",
            "Actions and Attacks": "Use the form’s actions unless a class feature says otherwise. Track Multiattack, save DCs, and attack bonuses from the stat block/source.",
            "Spellcasting": "Most lower-level Wild Shape rules restrict casting spells. Track concentration, components, and high-level Beast Spells exceptions.",
            "Equipment": "Choose whether equipment merges, drops, or is worn by the form if possible. Track magic item functionality separately.",
            "Wild Companion": "If spending Wild Shape for a familiar/companion, track casting time, duration, command rules, and whether the creature acts independently."
        }
    }
});


  // v167-extra-specific-details: fills common class/subclass entries that were still falling back.
  Object.assign(BASE_DETAILS, {
    "kidiscipline": [
        "Monk resource feature. Spend Ki/Focus/Discipline points on martial techniques such as Flurry, Patient Defense, Step of the Wind, subclass options, or save/control features.",
        "Track point pool, action/Bonus Action timing for each option, save DC, and recovery on Short/Long Rest or selected source rest."
    ],
    "focuski": [
        "Monk resource feature. Spend Focus/Ki points on class and subclass techniques.",
        "Track pool size, recovery, save DC, and which options cost points."
    ],
    "kifocus": [
        "Monk resource feature. Spend Ki/Focus points on class and subclass techniques.",
        "Track pool size, recovery, save DC, and which options cost points."
    ],
    "monksfocus": [
        "2024 Monk Focus resource. Spend points on Monk techniques and subclass features.",
        "Track Focus points, recovery, save DC, and any feature that refunds or discounts points."
    ],
    "martialarts": [
        "Monk unarmed/martial arts engine. Use Dexterity for eligible unarmed/monk weapons if allowed, roll Martial Arts die, and gain the source-version extra strike flow.",
        "Track eligible weapons, armor/shield restrictions, Bonus Action attack rules, and die scaling."
    ],
    "unarmoredmovement": [
        "Monk speed increase while not wearing armor or using a shield.",
        "Track bonus speed by level and later movement upgrades such as wall/water movement if your source grants them."
    ],
    "slowfall": [
        "Reaction when falling to reduce fall damage.",
        "Track reaction use and reduction amount based on Monk level."
    ],
    "deflectattacks": [
        "Reaction against qualifying attack damage. Reduce damage by a class die + ability/level amount, then possibly redirect if reduced to 0 depending on source.",
        "Track damage type eligibility, reaction use, resource cost for redirect, and range."
    ],
    "deflectenergy": [
        "Improves Deflect Attacks against energy/ranged spell damage depending on source.",
        "Track eligible damage types, reaction use, reduction, and redirect option."
    ],
    "heighteneddiscipline": [
        "Improves Monk discipline techniques.",
        "Track upgraded Flurry/Defense/Step options, Focus cost changes, and whether a benefit is passive or requires spending points."
    ],
    "heightenedfocus": [
        "Improves Monk Focus techniques.",
        "Track upgraded options, Focus cost, and when each option can be used."
    ],
    "disciplinedsurvivor": [
        "Monk saving throw defense feature.",
        "Track saving throw proficiencies/rerolls, Focus cost if any, and whether it replaces Diamond Soul in the selected version."
    ],
    "disciplinedsurvivordiamondsoul": [
        "Use selected source: 2024-style Disciplined Survivor or 2014-style Diamond Soul.",
        "Track save proficiency, reroll/Focus cost, and recovery/timing."
    ],
    "diamondsoul": [
        "Gain proficiency in all saving throws and spend Ki/Focus to reroll failed saves in common 2014 rules.",
        "Track point cost and whether the reroll must be used."
    ],
    "emptybody": [
        "High-level Monk defensive state.",
        "Track action cost, Ki/Focus cost, duration, invisibility/resistance/astral effect, and concentration/spellcasting limits."
    ],
    "superiordefense": [
        "High-level Monk defensive state in 2024-style rules.",
        "Track activation cost, duration, damage resistance, and recovery."
    ],
    "superiordefenseemptybody": [
        "Use selected source: 2024-style Superior Defense or 2014-style Empty Body.",
        "Track activation action, resource cost, duration, resistance/invisibility effects, and ending conditions."
    ],
    "bodyandmind": [
        "Monk capstone improving Dexterity/Wisdom and resource flow in 2024-style rules.",
        "Recalculate AC, attacks, save DC, skills, initiative, and resource recovery."
    ],
    "bodyandmindperfectself": [
        "Use selected source: 2024 Body and Mind or 2014 Perfect Self.",
        "Track ability score/cap changes or Ki recovery when starting combat with too few points."
    ],
    "perfectself": [
        "2014 Monk capstone. Regain Ki when initiative starts and you have too few/none.",
        "Track trigger and recovered points."
    ],
    "sorcerousorigin": [
        "Choose Sorcerer subclass/origin.",
        "Track subclass spells/features and source-level feature progression separately from base Sorcerer features."
    ],
    "innatesorcerysorcerousorigin": [
        "Use selected source: 2024 Innate Sorcery and subclass selection, or 2014 Sorcerous Origin.",
        "Track Innate Sorcery uses/duration if using 2024 and subclass features from the chosen origin."
    ],
    "bardcollege": [
        "Choose Bard subclass/college.",
        "Track subclass features, extra proficiencies, spell options, and Inspiration uses granted by the college."
    ],
    "primalpath": [
        "Choose Barbarian subclass/path.",
        "Track Rage riders, damage type, saves, uses, and features that only work while raging."
    ],
    "monastictradition": [
        "Choose Monk subclass/tradition.",
        "Track subclass techniques, Focus/Ki costs, action economy, and save DC."
    ],
    "roguisharchetype": [
        "Choose Rogue subclass/archetype.",
        "Track subclass triggers, Sneak Attack modifications, tools/proficiencies, spellcasting if present, and save DC."
    ],
    "martialarchetype": [
        "Choose Fighter subclass/archetype.",
        "Track subclass resources such as superiority dice, spellcasting, psionic dice, runes, shots, or critical range."
    ],
    "rangerarchetype": [
        "Choose Ranger subclass/archetype.",
        "Track subclass prey, companion, ambush, spell, or movement features at Ranger levels only."
    ],
    "sacredoath": [
        "Choose Paladin oath.",
        "Track oath spells, Channel Divinity options, aura, and capstone."
    ],
    "oathcapstone": [
        "High-level Paladin oath transformation or capstone.",
        "Track activation action, duration, aura/range, damage/control/healing benefits, and recovery."
    ],
    "epicbooncapstone": [
        "High-level capstone or Epic Boon slot.",
        "Record the chosen boon/capstone, passive effects, action cost, uses, recovery, and ability-score cap changes."
    ],
    "archdruidepicboon": [
        "Use selected source: Archdruid capstone and/or Epic Boon.",
        "Track Wild Shape/spellcasting resource changes and any chosen boon."
    ],
    "bonusproficiencies": [
        "Gain extra proficiencies from class or subclass.",
        "Record exact armor, weapon, tool, language, or skill choices and update the sheet."
    ],
    "bonusproficiency": [
        "Gain one extra proficiency from class or subclass.",
        "Record the choice and update relevant sheet sections."
    ],
    "maneuvers": [
        "Choose Battle Master maneuvers.",
        "Track maneuvers known, superiority dice, save DC, die size, and Short/Long Rest recovery. Use More for option summaries."
    ],
    "improvedcombatsuperiority": [
        "Superiority dice improve in size.",
        "Update die size for all maneuvers and resource trackers."
    ],
    "knowyourenemy": [
        "Study a creature to learn comparative combat information depending on source.",
        "Track observation time, what categories are learned, and DM-provided comparison."
    ],
    "relentless": [
        "Battle Master or class recovery feature.",
        "Track when a superiority die/resource returns, usually when initiative starts or after rest, and whether it only works when empty."
    ],
    "remarkableathlete": [
        "Champion physical excellence feature.",
        "Track added bonus to eligible physical checks, initiative/jump improvements, and whether proficiency already applies."
    ],
    "survivor": [
        "Champion regeneration/survival feature.",
        "Track HP threshold, healing at turn start, and conditions that prevent healing."
    ],
    "weaponbond": [
        "Bind one or more weapons magically.",
        "Track bound weapons, summon/dismiss action, disarm resistance, and number of bonds."
    ],
    "warmagic": [
        "After casting a cantrip/spell, make a weapon attack as Bonus Action depending on source level.",
        "Track spell type, Bonus Action use, and weapon eligibility."
    ],
    "battlemagic": [
        "Subclass spellblade feature combining spells and attacks.",
        "Track whether casting enables a weapon attack or weapon hits impose save disadvantage."
    ],
    "psionicpower": [
        "Psionic dice/resource pool.",
        "Track die size/count, uses, recovery, and which subclass features spend dice."
    ],
    "telekineticadept": [
        "Psionic movement/control option.",
        "Track target, range, die/resource cost, save/check if any, and movement restrictions."
    ],
    "guardedmind": [
        "Psionic defense against charm/fear or mental effects.",
        "Track condition removal/immunity, resource cost, and timing."
    ],
    "bulwarkofforce": [
        "Protect allies with psionic force.",
        "Track action cost, target count, cover/AC/save bonus, duration, and Psionic Energy die use."
    ],
    "telekineticmaster": [
        "High-level psionic telekinesis feature.",
        "Track spell/effect use, concentration, resource cost, and recovery."
    ],
    "revelationinflesh": [
        "Spend Sorcery Points to gain aberrant body benefits.",
        "Track chosen benefits, duration, movement/senses, and point cost."
    ],
    "warpingimplosion": [
        "Teleport/area control burst.",
        "Track action, range, area, Strength save, damage/teleport result, and recovery."
    ],
    "tranceoforder": [
        "Clockwork state improving d20 reliability and negating Advantage against you.",
        "Track Bonus Action/action, duration, uses, and minimum roll rule."
    ],
    "clockworkcavalcade": [
        "High-level clockwork restoration/summon effect.",
        "Track action, healing/repair/restoration options, area/targets, and Long Rest or Sorcery Point reuse."
    ],
    "mistyescape": [
        "Reaction when damaged to teleport and possibly become invisible.",
        "Track trigger, range, invisibility duration, reaction use, and rest recovery."
    ],
    "radiantsoul": [
        "Celestial radiant/fire support.",
        "Track resistance, added damage to eligible spells, and once-per-turn/roll limits."
    ],
    "searingvengeance": [
        "Celestial survival burst when making a death save or at 0 HP.",
        "Track trigger, healing amount, radiant burst/blind effect, and Long Rest recovery."
    ],
    "thethirdeye": [
        "Divination sensory mode choice.",
        "Choose and track darkvision/ethereal sight/language/see invisibility style benefit and duration."
    ],
    "improvedillusions": [
        "Illusionist improvement to illusion cantrip/spells.",
        "Track which illusion gains extra effect, casting time, and components."
    ],
    "malleableillusions": [
        "Alter an active illusion spell after casting.",
        "Track action cost, spell duration, what can change, and whether you can see the illusion."
    ],
    "illusoryself": [
        "Reaction to make an attack miss by interposing an illusion.",
        "Track reaction use and rest recovery."
    ],
    "illusoryreality": [
        "Make part of an illusion temporarily real.",
        "Track action/bonus action timing, object size, duration, damage restriction, and spell eligibility."
    ],
    "cloakofshadows": [
        "Stealth/invisibility feature using Channel Divinity or subclass action.",
        "Track action cost, duration, ending conditions, and uses."
    ]
});

  function deckV167PatternDetails(cleanName, entry, kind){
    const k = norm(cleanName);
    const sub = String(entry?.subclass || 'Subclass');
    const cls = String(entry?.className || 'Class');
    const version = rulesVersion ? rulesVersion() : '2024';
    if(k.includes('subclass') || k.includes('archetype') || k.includes('domain') || k.includes('circle') || k.includes('oath') || k.includes('patron') || k.includes('tradition') || k.includes('specialist') || k.includes('origin') || k.includes('college') || k.includes('path')){
      return [`Choose or advance ${kind === 'subclass' ? sub : cls + ' subclass'} features for this class only.`, 'Track subclass level, feature uses, action cost, save DC, damage/healing dice, duration, recovery, and any added spells or proficiencies.', `Source note: use the app’s ${version} source label for this character.`];
    }
    if(k.includes('spells') || k.endsWith('magic') || k.includes('spell')){
      return ['Adds or modifies spellcasting from the selected source.', 'Record each spell gained, spell level, casting ability, whether it is always prepared/known, whether it counts against limits, components, concentration, and replacement rules.'];
    }
    if(k.includes('aura')){
      return ['Passive aura feature active while you are conscious unless source says otherwise.', 'Track radius, affected creatures, condition/damage/save benefit, whether it stacks, and the level where the radius expands.'];
    }
    if(k.includes('channel') || k.includes('divinity')){
      return ['Spend Channel Divinity or a subclass resource to activate this option.', 'Track action cost, range, targets, save DC, duration, uses, and recovery. Use More for common Channel option patterns.'];
    }
    if(k.includes('companion') || k.includes('defender') || k.includes('servant') || k.includes('cannon') || k.includes('summon')){
      return ['Companion/summon/construct feature. Track stat block, initiative, HP, AC, attack/save DC, command action, movement, reaction, repair/death, and recovery.', 'Record whether it acts independently, Dodges by default, or requires your Bonus Action/action to attack.'];
    }
    if(k.includes('teleport') || k.includes('step') || k.includes('walker') || k.includes('charge') || k.includes('transposition') || k.includes('movement') || k.includes('footwork') || k.includes('stride') || k.includes('path') || k.includes('wanderer') || k.includes('plunge') || k.includes('roving') || k.includes('vanish')){
      return ['Movement/teleport feature. Track action cost, range, target count, line of sight, occupied-space limits, opportunity attack interaction, movement type, and uses/recovery.'];
    }
    if(k.includes('resistance') || k.includes('resilience') || k.includes('ward') || k.includes('defense') || k.includes('defence') || k.includes('shield') || k.includes('survivor') || k.includes('protective') || k.includes('guarded') || k.includes('sentinel')){
      return ['Defensive feature. Track trigger, action/reaction/passive timing, AC/save/resistance benefit, damage reduction, duration, and recovery.', 'Confirm whether it works while incapacitated, armored, raging, concentrating, or in Wild Shape.'];
    }
    if(k.includes('critical') || k.includes('strike') || k.includes('attack') || k.includes('smite') || k.includes('fury') || k.includes('jolt') || k.includes('blast') || k.includes('wrath') || k.includes('javelin') || k.includes('arrow') || k.includes('shot') || k.includes('reaper') || k.includes('frenzy') || k.includes('retaliation')){
      return ['Offensive feature. Track trigger, action cost, eligible attack/spell, target, damage dice/type, save DC, once-per-turn limits, and resource cost.', 'Record scaling by class level and whether it applies before or after damage is rolled.'];
    }
    if(k.includes('inspiration') || k.includes('luck') || k.includes('portent') || k.includes('omen') || k.includes('genius') || k.includes('blessing') || k.includes('guidance') || k.includes('rebuke')){
      return ['Roll-modifying or reactive support feature. Track trigger timing, die/bonus amount, range, target, whether it is declared before/after the roll, uses, and recovery.'];
    }
    if(k.includes('proficiency') || k.includes('proficiencies') || k.includes('expertise') || k.includes('tool') || k.includes('skill') || k.includes('training') || k.includes('initiate') || k.includes('lore') || k.includes('knowledge') || k.includes('speaker')){
      return ['Proficiency/expertise/lore feature. Record the chosen skills, tools, weapons, armor, cantrips, or languages.', 'Apply doubled proficiency only to eligible checks and update the sheet immediately after choosing.'];
    }
    if(k.includes('shape') || k.includes('form') || k.includes('transformation') || k.includes('body') || k.includes('avatar') || k.includes('wings') || k.includes('visage')){
      return ['Transformation/state feature. Track activation action, duration, form/stat changes, movement/senses, HP or temporary HP, equipment, spellcasting limits, and ending conditions.'];
    }
    if(k.includes('charm') || k.includes('fear') || k.includes('fright') || k.includes('presence') || k.includes('majesty') || k.includes('enchantment') || k.includes('hypnotic') || k.includes('enthralling') || k.includes('panache')){
      return ['Social/control feature. Track action cost, range/area, target type, Wisdom/Charisma save DC, charm/fear condition, duration, repeat saves, and immunity after success.'];
    }
    if(k.includes('healing') || k.includes('healer') || k.includes('harm') || k.includes('mercy') || k.includes('physician') || k.includes('life') || k.includes('restorative') || k.includes('recovery') || k.includes('cauterizing')){
      return ['Healing/harm support feature. Track action cost, target, dice or fixed healing/damage, resource spent, condition removal, temporary HP, and recovery.'];
    }
    if(k.includes('psionic') || k.includes('psychic') || k.includes('telekinetic') || k.includes('mind') || k.includes('thought') || k.includes('soul') || k.includes('insight') || k.includes('readthoughts')){
      return ['Psionic/mental feature. Track die/resource pool, action or reaction timing, range, target, save DC, telepathy or psychic damage, and recovery.'];
    }
    if(k.includes('elemental') || k.includes('storm') || k.includes('thunder') || k.includes('fire') || k.includes('flame') || k.includes('radiant') || k.includes('light') || k.includes('sea') || k.includes('ocean') || k.includes('drake') || k.includes('dragon') || k.includes('draconic')){
      return ['Elemental/energy feature. Track damage type, resistance, area/range, save DC, dice, once-per-turn limits, and whether it modifies spells, weapons, or a companion.'];
    }
    if(k.includes('wild') || k.includes('nature') || k.includes('beast') || k.includes('animal') || k.includes('aspect') || k.includes('totem') || k.includes('spirit') || k.includes('swarm') || k.includes('spore') || k.includes('fungal') || k.includes('tree') || k.includes('roots') || k.includes('land') || k.includes('summer')){
      return ['Primal/nature feature. Track chosen option, terrain/form/creature interaction, action cost, range, save DC, damage/healing dice, duration, and uses.'];
    }
    if(k.includes('shadow') || k.includes('illusion') || k.includes('duplicity') || k.includes('cloak') || k.includes('trickster') || k.includes('impostor') || k.includes('infiltration') || k.includes('sneak') || k.includes('hidden') || k.includes('veil')){
      return ['Stealth/illusion feature. Track action cost, duration, range, concentration, visibility, contested checks, and what breaks the effect.'];
    }
    if(k.includes('boon') || k.includes('capstone') || k.includes('master') || k.includes('mastery') || k.includes('perfect') || k.includes('superior') || k.includes('supreme') || k.includes('apotheosis') || k.includes('champion')){
      return ['High-level improvement or capstone feature. Track passive benefits, action cost, resource recovery, ability-score changes, dice scaling, and once-per-rest limits.'];
    }
    return [`${cleanName} is a ${kind === 'subclass' ? sub : cls} feature at this class level.`, 'Track action cost, target/range, save DC, uses, recovery, damage/healing dice, duration, concentration, and limits using the selected source version.'];
  }
  function optionKeyFor(name, entry, kind){
    const k = norm(name);
    const sub = norm(entry?.subclass || '');
    if(k.includes('metamagic')) return 'metamagic';
    if(k.includes('fightingstyle') || k.includes('additionalfightingstyle')) return 'fightingStyles';
    if(k.includes('maneuver') || k.includes('combatsuperiority') || (sub.includes('battlemaster') && (k.includes('relentless') || k.includes('knowyou enemy')))) return 'maneuvers';
    if(k.includes('eldritchinvocation') || k.includes('moreinvocations') || k.includes('invocation')) return 'invocations';
    if(k.includes('infuseitem') || k.includes('infusion')) return 'infusions';
    if(k.includes('weaponmastery')) return 'weaponMastery';
    if(k.includes('cunningstrike') || k.includes('deviousstrikes')) return 'cunningStrike';
    if(k.includes('pactboon')) return 'pactBoons';
    if(k.includes('channeldivinity') || k.includes('turnundead') || k.includes('preservelife') || k.includes('radianceofthedawn') || k.includes('guidedstrike') || k.includes('sacredweapon') || k.includes('vowofenmity') || k.includes('abjurefoes')) return 'channelDivinity';
    if(k.includes('wildshape') || k.includes('wildcompanion') || k.includes('combatwildshape') || k.includes('circleforms') || k.includes('starryform')) return 'wildShapeOptions';
    return '';
  }
  function featureInfo(rawName, entry, kind, active){
    const cleanName = String(rawName||'Feature').replace(/^Next\s+L\d+:\s*/i,'');
    const k = norm(cleanName);
    const base = BASE_DETAILS[k] || BASE_DETAILS[k.replace(/x\d+$/,'')] || null;
    const patternLines = base ? null : deckV167PatternDetails(cleanName, entry, kind);
    const lines = base ? base.slice() : (patternLines ? patternLines.slice() : []);
    const chips = [];
    const featureLevel = active?.lvl || entry?.level || 1;
    let moreKey = optionKeyFor(cleanName, entry, kind);
    if(k.includes('metamagic')){ const count=sorcererMetaCount(entry.level); lines.unshift(`${rulesVersion()==='2024'?'2024':'2014'} Metamagic known: ${count || 'not unlocked yet'}. More options are gained at higher Sorcerer levels.`); chips.push(`${count} known`, 'Sorcery Points', rulesVersion()); }
    if(k.includes('fontofmagic') || k.includes('sorcerypoints')){ const pts = Number(entry.level)>=2 ? Number(entry.level) : 0; lines.unshift(`Sorcery Point cap: usually ${pts} at Sorcerer level ${entry.level}.`); chips.push('Long Rest recovery', 'Slot conversion'); }
    if(k.includes('eldritchinvocation')){ lines.unshift(`Invocation progression: ${warlockInvocationHint(entry.level)}.`); chips.push('Passive powers', 'Pact upgrades', 'Cantrip boosts'); }
    if(k.includes('combatsuperiority') || k.includes('maneuver')){ chips.push('Superiority Dice', 'Short Rest resource'); moreKey = 'maneuvers'; }
    if(k.includes('infuseitem')){ chips.push('Known vs Active', 'Magic item support'); moreKey = 'infusions'; }
    if(!lines.length && kind==='subclass'){
      lines.push(`Level ${featureLevel} ${entry.subclass || 'subclass'} feature for ${entry.className || 'the selected class'}.`);
      lines.push('Track action cost, target/range, save DC, uses, recovery, damage/healing dice, duration, concentration, and limits using the selected source version.');
      chips.push('Version-specific');
    } else if(!lines.length){
      lines.push(`Level ${featureLevel} ${entry.className || 'class'} feature.`);
      lines.push('Track action cost, resource cost, uses, recovery, scaling dice, save DC, target/range, duration, and restrictions using the selected source version.');
      chips.push('Version-specific');
    }
    if(k.includes('spellcasting')) chips.push('DC / attack', 'Slots', 'Prepared / known');
    if(k.includes('asifeat')) chips.push('Stats', 'Feat choice', 'Recalculate sheet');
    if(k.includes('weaponmastery')) chips.push('2024', 'Weapon properties');
    if(!chips.some(ch=>/action/i.test(ch))) {
      if(/cunningaction|secondwind|layonhands|fontofmagic|rage/i.test(k)) chips.unshift('Bonus Action / action note');
      else if(/uncannydodge|flashofgenius|protection|interception/i.test(k)) chips.unshift('Reaction');
      else if(/aura|unarmored|evasion|reliable|mastery/i.test(k)) chips.unshift('Passive');
    }
    chips.push(rulesVersion()==='2014' ? '2014 / SRD-style' : '2024 / Free Rules-style');
    return {title:cleanName, lines, chips, moreKey};
  }
  function featureButton(item, active, index){
    return `<button type="button" role="tab" class="deck-v155-feature-button ${item.id===active.id?'is-active':''} ${item.locked?'is-next':''}" data-v155-feature-entry="${index}" data-v155-feature-id="${esc(item.id)}"><span>${esc(item.name)}</span><small>${item.locked?'Unlocks':'Level'} ${esc(item.lvl)}</small></button>`;
  }
  function card(entry, index){
    window.deckV155Kind = window.deckV155Kind || {};
    window.deckV155Feature = window.deckV155Feature || {};
    const kind = window.deckV155Kind[index] || 'class';
    const items = levelItems(entry, kind, index);
    const activeId = window.deckV155Feature[index];
    const active = items.find(i=>i.id===activeId) || items[0];
    const title = (active.realName || active.name || 'Feature').replace(/^Next\s+L\d+:\s*/i,'');
    const info = featureInfo(title, entry, kind, active);
    const sourceLabel = `${rulesVersion()==='2014'?'5e / 2014':'5.5e / 2024'} · ${entry.primary?'Main Class':'Multiclass'} · Level ${entry.level}`;
    return `<article class="deck-v155-class-card" data-v155-class-card="${index}">
      <div class="deck-v155-name-stack" aria-label="Class and subclass selector">
        <button type="button" class="deck-v155-name-button ${kind==='class'?'is-active':''}" data-v155-kind="class" data-v155-entry="${index}"><strong>${esc(entry.className||'Class')}</strong><span>${esc(sourceLabel)}</span></button>
        <button type="button" class="deck-v155-name-button ${kind==='subclass'?'is-active':''}" data-v155-kind="subclass" data-v155-entry="${index}"><strong>${esc(entry.subclass || 'Choose Subclass')}</strong><span>${entry.subclass ? 'Subclass features' : 'No subclass selected'}</span></button>
      </div>
      <div class="deck-v155-feature-list" role="tablist" aria-label="${esc(kind==='subclass'?(entry.subclass||'Subclass'):(entry.className||'Class'))} features">${items.map(item=>featureButton(item, active, index)).join('')}</div>
      <section class="deck-v155-feature-detail" role="tabpanel">
        <div class="deck-v155-detail-kicker">${esc(kind==='subclass'?'Subclass':'Class')} feature · ${active.locked?`unlocks at level ${active.lvl}`:`level ${active.lvl}`}</div>
        <h5>${esc(info.title)}</h5>
        ${info.lines.map(line=>`<p>${esc(line)}</p>`).join('')}
        ${info.chips.length?`<div class="deck-v155-chip-row">${info.chips.map(chip=>`<span>${esc(chip)}</span>`).join('')}</div>`:''}
        ${info.moreKey?`<button type="button" class="button button--primary deck-v155-more" data-v155-more="${esc(info.moreKey)}" data-v155-more-title="${esc(info.title)}">More</button>`:''}
      </section>
    </article>`;
  }
  function findSection(){
    const sheet = document.getElementById('characterSheet'); if(!sheet) return null;
    return [...sheet.querySelectorAll('.character-feature-section-v96')].find(el => /Class Progression|Class & Subclass Browser|Feature Browser/i.test(el.querySelector('h4')?.textContent || '')) || null;
  }
  function enhance(){
    
    const section = findSection(); if(!section) return;
    const h4 = section.querySelector('h4'); if(h4) h4.textContent = 'Class & Subclass Browser';
    const grid = section.querySelector('.character-feature-class-grid-v96, .deck-v155-progression-grid'); if(!grid) return;
    // v200 foundation: preserve the v155 layout class, but v133/v167 remains the canonical feature-card renderer.
    grid.classList.add('deck-v155-progression-grid');
  }
  function showMore(key, sourceTitle){
    const data = OPTIONS[key]; if(!data) return;
    let dialog = document.getElementById('deckV155MoreDialog');
    if(!dialog){ dialog = document.createElement('dialog'); dialog.id = 'deckV155MoreDialog'; dialog.className = 'deck-v155-dialog'; document.body.appendChild(dialog); }
    const entries = Object.entries(data.items);
    const first = entries[0];
    dialog.innerHTML = `<form method="dialog" class="deck-v155-dialog-shell"><div class="dialog-title-row deck-v155-dialog-title"><h2>${esc(data.title)}</h2><button class="dialog-x-button" value="cancel" aria-label="Close">×</button></div><p class="deck-v155-dialog-intro">${esc(data.intro)}</p><div class="deck-v155-dialog-grid"><div class="deck-v155-option-list">${entries.map(([name,detail],i)=>`<button type="button" class="deck-v155-option-button ${i===0?'is-active':''}" data-v155-option-name="${esc(name)}" data-v155-option-detail="${esc(detail)}">${esc(name)}</button>`).join('')}</div><article class="deck-v155-option-detail"><small>${esc(sourceTitle||data.title)}</small><h3>${esc(first[0])}</h3><p>${esc(first[1])}</p></article></div><div class="dialog-actions"><button class="button" value="default">Close</button></div></form>`;
    try { dialog.showModal(); } catch(_) { dialog.setAttribute('open',''); }
  }
  document.addEventListener('click', event => {
    const kind = event.target.closest?.('#characterSheet [data-v155-kind]');
    if(kind){ event.preventDefault(); event.stopPropagation(); if(event.stopImmediatePropagation) event.stopImmediatePropagation(); window.deckV155Kind = window.deckV155Kind || {}; window.deckV155Feature = window.deckV155Feature || {}; window.deckV155Kind[kind.dataset.v155Entry] = kind.dataset.v155Kind; delete window.deckV155Feature[kind.dataset.v155Entry]; enhance(); return; }
    const feature = event.target.closest?.('#characterSheet [data-v155-feature-id]');
    if(feature){ event.preventDefault(); event.stopPropagation(); if(event.stopImmediatePropagation) event.stopImmediatePropagation(); window.deckV155Feature = window.deckV155Feature || {}; window.deckV155Feature[feature.dataset.v155FeatureEntry] = feature.dataset.v155FeatureId; enhance(); return; }
    const more = event.target.closest?.('#characterSheet [data-v155-more]');
    if(more){ event.preventDefault(); event.stopPropagation(); if(event.stopImmediatePropagation) event.stopImmediatePropagation(); showMore(more.dataset.v155More, more.dataset.v155MoreTitle); return; }
    const opt = event.target.closest?.('#deckV155MoreDialog [data-v155-option-name]');
    if(opt){ event.preventDefault(); const dlg=opt.closest('dialog'); dlg.querySelectorAll('.deck-v155-option-button').forEach(btn=>btn.classList.toggle('is-active', btn===opt)); const panel=dlg.querySelector('.deck-v155-option-detail'); if(panel) panel.innerHTML = `<small>Option detail</small><h3>${esc(opt.dataset.v155OptionName)}</h3><p>${esc(opt.dataset.v155OptionDetail)}</p>`; return; }
  }, true);
  const style = document.createElement('style');
  style.id = 'deck-v155-class-progression-style';
  style.textContent = `
    #characterSheet .deck-v155-progression-grid{display:grid!important;grid-template-columns:1fr!important;gap:16px!important;width:100%!important;max-width:100%!important;overflow-x:hidden!important;}
    #characterSheet .deck-v155-class-card{display:grid!important;grid-template-columns:minmax(220px,.75fr) minmax(220px,1fr) minmax(280px,1.35fr)!important;gap:14px!important;align-items:stretch!important;padding:15px!important;border-radius:22px!important;border:1px solid rgba(185,167,255,.22)!important;background:radial-gradient(circle at 8% 0%,rgba(126,215,255,.13),transparent 36%),linear-gradient(145deg,rgba(16,13,27,.95),rgba(8,12,22,.94))!important;box-shadow:0 18px 40px rgba(0,0,0,.27), inset 0 1px 0 rgba(255,255,255,.06)!important;max-width:100%!important;overflow:hidden!important;}
    #characterSheet .deck-v155-name-stack{display:grid!important;grid-template-columns:1fr!important;align-content:start!important;gap:10px!important;min-width:0!important;}
    #characterSheet .deck-v155-name-button{width:100%!important;min-height:70px!important;border:1px solid rgba(255,255,255,.13)!important;border-radius:18px!important;background:linear-gradient(145deg,rgba(255,255,255,.05),rgba(126,215,255,.035))!important;color:#f8f1ff!important;padding:12px!important;text-align:left!important;display:grid!important;gap:5px!important;align-content:center!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)!important;}
    #characterSheet .deck-v155-name-button strong{font-size:1.04rem!important;line-height:1.08!important;color:#fff4ce!important;overflow-wrap:anywhere!important;}
    #characterSheet .deck-v155-name-button span{font-size:.74rem!important;line-height:1.24!important;color:rgba(230,224,255,.74)!important;font-weight:850!important;}
    #characterSheet .deck-v155-name-button.is-active{border-color:rgba(255,215,137,.52)!important;background:linear-gradient(145deg,rgba(255,215,137,.15),rgba(126,215,255,.07))!important;box-shadow:0 0 0 1px rgba(255,215,137,.10),0 0 22px rgba(255,215,137,.08)!important;}
    #characterSheet .deck-v155-feature-list{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(132px,1fr))!important;gap:8px!important;align-content:start!important;min-width:0!important;max-height:360px!important;overflow:auto!important;padding-right:2px!important;}
    #characterSheet .deck-v155-feature-button{border:1px solid rgba(255,255,255,.13)!important;border-radius:15px!important;background:rgba(255,255,255,.052)!important;color:#f8f2ff!important;padding:9px!important;text-align:left!important;display:grid!important;gap:4px!important;min-height:54px!important;align-content:center!important;white-space:normal!important;}
    #characterSheet .deck-v155-feature-button span{font-size:.78rem!important;line-height:1.14!important;font-weight:950!important;overflow-wrap:anywhere!important;}
    #characterSheet .deck-v155-feature-button small{font-size:.63rem!important;color:rgba(219,236,255,.70)!important;font-weight:900!important;text-transform:uppercase!important;letter-spacing:.04em!important;}
    #characterSheet .deck-v155-feature-button.is-active{border-color:rgba(126,215,255,.56)!important;background:rgba(126,215,255,.14)!important;color:#fff!important;}
    #characterSheet .deck-v155-feature-button.is-next{border-style:dashed!important;color:#d9d0ff!important;background:rgba(185,167,255,.06)!important;}
    #characterSheet .deck-v155-feature-detail{min-height:285px!important;border:1px solid rgba(185,167,255,.22)!important;border-radius:20px!important;background:radial-gradient(circle at 100% 0%,rgba(255,215,137,.08),transparent 34%),linear-gradient(145deg,rgba(4,7,14,.78),rgba(23,17,34,.65))!important;padding:18px!important;display:grid!important;gap:10px!important;align-content:start!important;min-width:0!important;}
    #characterSheet .deck-v155-detail-kicker{color:#9bdcff!important;font-size:.68rem!important;font-weight:950!important;text-transform:uppercase!important;letter-spacing:.08em!important;}
    #characterSheet .deck-v155-feature-detail h5{margin:0!important;color:#fff0c8!important;font-size:1.35rem!important;line-height:1.08!important;}
    #characterSheet .deck-v155-feature-detail p{margin:0!important;color:rgba(245,241,255,.90)!important;line-height:1.52!important;font-size:.96rem!important;}
    #characterSheet .deck-v155-chip-row{display:flex!important;flex-wrap:wrap!important;gap:7px!important;margin-top:3px!important;}
    #characterSheet .deck-v155-chip-row span{border:1px solid rgba(126,215,255,.20)!important;border-radius:999px!important;background:rgba(126,215,255,.075)!important;color:#dff6ff!important;padding:5px 8px!important;font-size:.68rem!important;font-weight:900!important;letter-spacing:.04em!important;text-transform:uppercase!important;}
    #characterSheet .deck-v155-more{justify-self:start!important;margin-top:4px!important;}
    #characterSheet .deck-v155-empty{border:1px solid rgba(255,255,255,.12)!important;border-radius:18px!important;padding:16px!important;color:#efe8ff!important;background:rgba(255,255,255,.045)!important;}
    .deck-v155-dialog{width:min(900px,calc(100vw - 24px))!important;max-width:calc(100vw - 24px)!important;max-height:calc(100vh - 24px)!important;overflow:auto!important;border:1px solid rgba(185,167,255,.32)!important;border-radius:24px!important;background:linear-gradient(145deg,rgba(12,14,24,.98),rgba(25,18,37,.98))!important;color:#f8f2ff!important;box-shadow:0 30px 90px rgba(0,0,0,.55)!important;padding:0!important;}
    .deck-v155-dialog::backdrop{background:rgba(3,4,10,.72)!important;backdrop-filter:blur(5px)!important;}
    .deck-v155-dialog-shell{padding:18px!important;display:grid!important;gap:12px!important;min-width:0!important;}
    .deck-v155-dialog-title h2{font-size:1.25rem!important;color:#fff0c8!important;margin:0!important;}
    .deck-v155-dialog-intro{margin:0!important;color:rgba(245,241,255,.82)!important;line-height:1.42!important;}
    .deck-v155-dialog-grid{display:grid!important;grid-template-columns:minmax(190px,.8fr) minmax(0,1.25fr)!important;gap:12px!important;min-width:0!important;}
    .deck-v155-option-list{display:grid!important;grid-template-columns:1fr!important;gap:7px!important;max-height:54vh!important;overflow:auto!important;padding-right:2px!important;}
    .deck-v155-option-button{border:1px solid rgba(255,255,255,.13)!important;border-radius:14px!important;background:rgba(255,255,255,.05)!important;color:#f8f2ff!important;padding:9px 10px!important;text-align:left!important;font-weight:900!important;white-space:normal!important;}
    .deck-v155-option-button.is-active{border-color:rgba(255,215,137,.45)!important;background:rgba(255,215,137,.13)!important;color:#fff6d6!important;}
    .deck-v155-option-detail{border:1px solid rgba(126,215,255,.18)!important;border-radius:18px!important;background:rgba(4,7,14,.62)!important;padding:14px!important;min-height:210px!important;}
    .deck-v155-option-detail small{color:#9bdcff!important;font-weight:900!important;text-transform:uppercase!important;letter-spacing:.06em!important;}
    .deck-v155-option-detail h3{color:#fff0c8!important;margin:.35rem 0!important;font-size:1.16rem!important;}
    .deck-v155-option-detail p{color:rgba(245,241,255,.90)!important;line-height:1.5!important;margin:0!important;}
    #characterSheet .deck-v155-class-card{grid-template-columns:1fr!important;}#characterSheet .deck-v155-feature-list{max-height:none!important;overflow:visible!important;}.deck-v155-dialog-grid{grid-template-columns:1fr!important;}.deck-v155-option-list{grid-template-columns:repeat(auto-fit,minmax(145px,1fr))!important;max-height:none!important;}
    #characterSheet .deck-v155-class-card{padding:12px!important;border-radius:18px!important;}#characterSheet .deck-v155-name-button{min-height:60px!important;}#characterSheet .deck-v155-feature-list{grid-template-columns:repeat(2,minmax(0,1fr))!important;}#characterSheet .deck-v155-feature-detail{min-height:260px!important;padding:14px!important;}#characterSheet .deck-v155-feature-detail h5{font-size:1.18rem!important;}.deck-v155-dialog{width:calc(100vw - 14px)!important;max-width:calc(100vw - 14px)!important;}.deck-v155-dialog-shell{padding:13px!important;}.deck-v155-option-list{grid-template-columns:1fr!important;}
  `;
  document.head.appendChild(style);
  function schedule(){
    const run=()=>{try{enhance();}catch(e){console.warn('[v155] class progression enhancement failed',e);}};
    const core=window.DeckCoreV199;
    if(core) core.frame('v155-progression-style',run); else requestAnimationFrame(run);
  }
  const prev = typeof renderCharacterCreator === 'function' ? renderCharacterCreator : null;
  if(prev && !prev.__deckV155Progression){ const wrapped = function(){ const out = prev.apply(this, arguments); schedule(); return out; }; wrapped.__deckV155Progression = true; try { renderCharacterCreator = wrapped; window.renderCharacterCreator = wrapped; } catch(_) { window.renderCharacterCreator = wrapped; } }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule, {once:true}); else schedule();
  // v200 foundation: no whole-Character repair listeners or timer fan-out; v155 now only preserves its styling marker.
})();

