import {
  CharacterDefinition,
  CharacterId,
  GameplayModifiers,
  GearId,
  GearItem,
  InventoryCounts,
  MissionDefinition,
  MissionProgressState,
  NpcDefinition,
  NpcId,
  PlayerStats,
  SkillDefinition,
  SkillId,
  TradeOffer,
  WorldLocationId,
  WorldLocationInfo,
} from '../types/voxel';

export const WORLD_LOCATIONS: WorldLocationInfo[] = [
  {
    id: 'village',
    name: 'Meadowbrook Village',
    subtitle: 'Friendly Hearth & Trading Post',
    description: 'Timber cottages, glowing lantern posts, cobblestone market square, and welcoming guides.',
    icon: 'holiday_village',
    accentClass: 'text-[#7cff7b]',
    center: { x: 0, z: 0 },
    radius: 11,
  },
  {
    id: 'river',
    name: 'Azure River',
    subtitle: 'Winding Crystal Waterway',
    description: 'A sparkling channel winding past the village footbridge with sandy banks and river deer.',
    icon: 'water',
    accentClass: 'text-[#7bd0ff]',
    center: { x: -12, z: 4 },
    radius: 9,
  },
  {
    id: 'forest',
    name: 'Emerald Woods',
    subtitle: 'Ancient Timber Canopy',
    description: 'Tall woodland groves rich with hardwood timber, woodland foxes, and forest gatherers.',
    icon: 'forest',
    accentClass: 'text-[#71ff73]',
    center: { x: -18, z: -15 },
    radius: 12,
  },
  {
    id: 'mountains',
    name: 'Frostpeak Mountains',
    subtitle: 'Glacial Stone Highlands',
    description: 'Snow-capped granite cliffs overlooking the entire valley and rare high-altitude snow.',
    icon: 'landscape',
    accentClass: 'text-[#dbe6d5]',
    center: { x: 19, z: 18 },
    radius: 12,
  },
  {
    id: 'caves',
    name: 'Crystal Cavern',
    subtitle: 'Subterranean Geode Grotto',
    description: 'A carved mountain hollow brimming with luminescent crystal gems and volcanic magma veins.',
    icon: 'diamond',
    accentClass: 'text-[#7bd0ff]',
    center: { x: 18, z: -4 },
    radius: 9,
  },
  {
    id: 'ruins',
    name: 'Sunstone Ruins',
    subtitle: 'Weathered Skyward Sanctuary',
    description: 'Ancient stone arches, fallen pillars, and a glowing crystal altar studied by archaeologists.',
    icon: 'temple_hindu',
    accentClass: 'text-[#ffddcb]',
    center: { x: 15, z: -19 },
    radius: 11,
  },
];

export const NPC_DEFINITIONS: Record<NpcId, NpcDefinition> = {
  'elder-rowan': {
    id: 'elder-rowan',
    name: 'Elder Rowan',
    role: 'Village Chronicler',
    locationId: 'village',
    behavior: 'guide',
    greeting:
      'Welcome to Meadowbrook, traveler! Explore our river, forests, caves, and ruins—every landmark strengthens your craft.',
    tips: [
      'Walk near the Azure River west of the square or follow the timber path north toward Sunstone Ruins.',
      'Complete missions to earn XP, Suncoins, Skill Points, and recruit new specialist characters.',
      'Press [F] anytime to admire your unlocked character in third-person view.',
    ],
    canTrade: false,
    offerMissionIds: ['welcome-meadowbrook', 'cartographers-call'],
    palette: {
      tunic: 0x2d6a4f,
      cloak: 0xd8b26e,
      skin: 0xf1c29b,
      hat: 0x4a3728,
      boots: 0x2b2d2f,
      hexAccent: '#7cff7b',
    },
    icon: 'auto_stories',
  },
  'mira-merchant': {
    id: 'mira-merchant',
    name: 'Mira the Merchant',
    role: 'Quartermaster & Trader',
    locationId: 'village',
    behavior: 'merchant',
    greeting:
      'Finest adventure gear and fair resource exchanges in the realm! Every tool I forge is soulbound so you will never lose it.',
    tips: [
      'Sell surplus cobblestone or timber for Suncoins, then invest in the Copper Pick-Hammer or Sunstone Lantern Blade.',
      'Unlock the Shrewd Negotiator skill to enjoy 15% better trading rates on every deal.',
    ],
    canTrade: true,
    offerMissionIds: ['fair-exchange', 'master-architect'],
    palette: {
      tunic: 0x1e6091,
      cloak: 0xffb88e,
      skin: 0xe3b18a,
      hat: 0x7bd0ff,
      boots: 0x2a3327,
      hexAccent: '#7bd0ff',
    },
    icon: 'storefront',
  },
  'bram-gatherer': {
    id: 'bram-gatherer',
    name: 'Bram the Gatherer',
    role: 'Forester & Quarryman',
    locationId: 'forest',
    behavior: 'gatherer',
    greeting:
      'Good timber and solid granite keep Meadowbrook standing! Lend a hand harvesting supplies and I will share my mason craft.',
    tips: [
      'Left-click blocks to harvest materials—each block goes straight into your satchel.',
      'Use Quick Forge (E) to refine Hardwood Timber into Brick Masonry or fuse Golden Sand into Crystal Gems.',
    ],
    canTrade: true,
    offerMissionIds: ['brams-timber-supply', 'quarry-artisan'],
    palette: {
      tunic: 0x9c4a1a,
      cloak: 0x558b2f,
      skin: 0xdeb089,
      hat: 0x5c3d2e,
      boots: 0x3b2f2f,
      hexAccent: '#ffb88e',
    },
    icon: 'carpenter',
  },
  'lyra-archaeologist': {
    id: 'lyra-archaeologist',
    name: 'Lyra the Archaeologist',
    role: 'Ruin Seeker',
    locationId: 'ruins',
    behavior: 'researcher',
    greeting:
      'These Sunstone arches hum with ancient crystal resonance! Help me chart the Crystal Cavern and uncover the ruins.',
    tips: [
      'Look for glowing teal Crystal Gems inside Crystal Cavern and atop the Sunstone altar.',
      'Completing my ruins expedition unlocks the Crystal Mystic character once you reach Level 4.',
    ],
    canTrade: false,
    offerMissionIds: ['secrets-of-sunstone', 'cavern-geologist'],
    palette: {
      tunic: 0x5b3e96,
      cloak: 0x38e5b0,
      skin: 0xf0c7a4,
      hat: 0x2b2342,
      boots: 0x282338,
      hexAccent: '#ffddcb',
    },
    icon: 'explore',
  },
};

export const MISSION_DEFINITIONS: MissionDefinition[] = [
  {
    id: 'welcome-meadowbrook',
    title: 'Greeting the Hearth',
    category: 'npc',
    giverNpcId: 'elder-rowan',
    description: 'Speak with Elder Rowan in Meadowbrook Village and greet Mira at the market stall.',
    objectives: [
      { id: 'talk-rowan', label: 'Speak with Elder Rowan', kind: 'talk_npc', targetId: 'elder-rowan', targetCount: 1 },
      { id: 'talk-mira', label: 'Visit Mira the Merchant', kind: 'talk_npc', targetId: 'mira-merchant', targetCount: 1 },
    ],
    rewards: {
      xp: 90,
      coins: 60,
      skillPoints: 1,
      items: { wood: 6, brick: 4 },
    },
  },
  {
    id: 'brams-timber-supply',
    title: "Bram's Timber Supply",
    category: 'gathering',
    giverNpcId: 'bram-gatherer',
    description: 'Explore Emerald Woods, talk to Bram, and harvest 8 voxels to restock the village workshop.',
    objectives: [
      { id: 'visit-forest', label: 'Discover Emerald Woods', kind: 'discover_location', targetId: 'forest', targetCount: 1 },
      { id: 'mine-blocks', label: 'Mine any 8 blocks', kind: 'mine_any', targetCount: 8 },
    ],
    rewards: {
      xp: 130,
      coins: 85,
      skillPoints: 1,
      items: { brick: 8, stone: 12 },
      characterHint: 'Helps unlock Kael (Stone Mason)',
    },
  },
  {
    id: 'fair-exchange',
    title: 'Market Day Exchange',
    category: 'npc',
    giverNpcId: 'mira-merchant',
    description: 'Complete a trade with Mira the Merchant and forge at least 1 batch in the Quick Synthesizer.',
    objectives: [
      { id: 'do-trade', label: 'Complete 1 NPC trade', kind: 'complete_trade', targetCount: 1 },
      { id: 'do-craft', label: 'Forge 1 recipe in Quick Forge', kind: 'craft_any', targetCount: 1 },
    ],
    rewards: {
      xp: 120,
      coins: 95,
      items: { crystal: 2, sand: 8 },
    },
  },
  {
    id: 'cartographers-call',
    title: "Cartographer's Call",
    category: 'exploration',
    giverNpcId: 'elder-rowan',
    description: 'Journey across the realm and chart at least 4 distinct world locations.',
    objectives: [
      { id: 'chart-4', label: 'Discover 4 world landmarks', kind: 'discover_count', targetCount: 4 },
    ],
    rewards: {
      xp: 180,
      coins: 120,
      skillPoints: 1,
      items: { crystal: 3 },
      characterHint: 'Unlocks Sera (Sky Strider)',
    },
  },
  {
    id: 'quarry-artisan',
    title: 'Village Mason',
    category: 'crafting',
    giverNpcId: 'bram-gatherer',
    description: 'Place 10 blocks in the realm to fortify a structure or deploy a blueprint schematic.',
    objectives: [
      { id: 'place-10', label: 'Place 10 blocks', kind: 'place_any', targetCount: 10 },
      { id: 'deploy-1', label: 'Deploy 1 Blueprint Schematic', kind: 'deploy_schematic', targetCount: 1 },
    ],
    rewards: {
      xp: 170,
      coins: 110,
      skillPoints: 1,
      items: { brick: 12, wood: 10 },
    },
  },
  {
    id: 'cavern-geologist',
    title: 'Echoes of Crystal Cavern',
    category: 'exploration',
    giverNpcId: 'lyra-archaeologist',
    description: 'Venture into the Crystal Cavern and mine 3 Luminescent Crystal Gems or Granite blocks.',
    objectives: [
      { id: 'visit-caves', label: 'Discover Crystal Cavern', kind: 'discover_location', targetId: 'caves', targetCount: 1 },
      { id: 'mine-crystal', label: 'Mine 2 Crystal Gems', kind: 'mine_block', targetId: 'crystal', targetCount: 2 },
    ],
    rewards: {
      xp: 190,
      coins: 140,
      items: { crystal: 3, magma: 2 },
    },
  },
  {
    id: 'secrets-of-sunstone',
    title: 'Secrets of Sunstone Ruins',
    category: 'exploration',
    giverNpcId: 'lyra-archaeologist',
    description: 'Reach Sunstone Ruins, confer with Lyra the Archaeologist, and survey Frostpeak Mountains.',
    objectives: [
      { id: 'visit-ruins', label: 'Discover Sunstone Ruins', kind: 'discover_location', targetId: 'ruins', targetCount: 1 },
      { id: 'talk-lyra', label: 'Speak with Lyra the Archaeologist', kind: 'talk_npc', targetId: 'lyra-archaeologist', targetCount: 1 },
      { id: 'visit-mountains', label: 'Climb Frostpeak Mountains', kind: 'discover_location', targetId: 'mountains', targetCount: 1 },
    ],
    rewards: {
      xp: 260,
      coins: 180,
      skillPoints: 2,
      items: { crystal: 4, snow: 12 },
      characterHint: 'Helps unlock Orin (Crystal Mystic)',
    },
  },
  {
    id: 'master-architect',
    title: 'Grand Realm Steward',
    category: 'crafting',
    giverNpcId: 'mira-merchant',
    description: 'Discover all 6 realm locations and complete 3 trades to establish full trade routes.',
    objectives: [
      { id: 'chart-all-6', label: 'Discover all 6 world locations', kind: 'discover_count', targetCount: 6 },
      { id: 'trade-3', label: 'Complete 3 trades with NPCs', kind: 'complete_trade', targetCount: 3 },
    ],
    rewards: {
      xp: 340,
      coins: 250,
      skillPoints: 2,
      gearUnlock: 'sunstone-blade',
    },
  },
];

export const CHARACTER_DEFINITIONS: CharacterDefinition[] = [
  {
    id: 'aiden',
    name: 'Aiden',
    title: 'Meadow Ranger',
    bio: 'An agile frontier scout raised in Meadowbrook Village, equally comfortable across woods and river crossings.',
    abilityName: 'Pathfinder Stride',
    abilityDescription: '+10% movement speed across all biomes.',
    accentHex: '#7cff7b',
    badgeClass: 'text-[#7cff7b]',
    icon: 'hiking',
    palette: {
      tunic: 0x2563eb,
      accent: 0x38e54d,
      skin: 0xf1c29b,
      visor: 0x7bd0ff,
      boots: 0x2a3327,
    },
    modifiers: {
      speedMult: 1.1,
      jumpMult: 1.0,
      reachBonus: 0,
      miningBonusChance: 0.05,
      xpMult: 1.0,
    },
    requirements: [{ label: 'Starter Explorer', type: 'default' }],
  },
  {
    id: 'kael',
    name: 'Kael',
    title: 'Stone Mason',
    bio: 'Veteran builder of Meadowbrook’s stone bridges and brick hearths. Extracts extra building materials with every strike.',
    abilityName: 'Master Quarryman',
    abilityDescription: '+25% chance for bonus mined blocks and +0.8 block reach.',
    accentHex: '#ffb88e',
    badgeClass: 'text-[#ffb88e]',
    icon: 'construction',
    palette: {
      tunic: 0xb45309,
      accent: 0xd97706,
      skin: 0xd8a37f,
      visor: 0xffddcb,
      boots: 0x332b26,
    },
    modifiers: {
      speedMult: 1.0,
      jumpMult: 1.0,
      reachBonus: 0.8,
      miningBonusChance: 0.25,
      xpMult: 1.05,
    },
    requirements: [
      { label: 'Reach Explorer Level 2', type: 'level', targetValue: 2 },
      { label: 'Complete "Bram\'s Timber Supply"', type: 'mission', targetId: 'brams-timber-supply' },
    ],
  },
  {
    id: 'sera',
    name: 'Sera',
    title: 'Sky Strider',
    bio: 'Daring alpine cartographer who bounds effortlessly up Frostpeak ledges and across wide river channels.',
    abilityName: 'Windstep Leap',
    abilityDescription: '+22% jump height and +16% movement speed.',
    accentHex: '#7bd0ff',
    badgeClass: 'text-[#7bd0ff]',
    icon: 'air',
    palette: {
      tunic: 0x0284c7,
      accent: 0x7bd0ff,
      skin: 0xf5cba7,
      visor: 0xe0f2fe,
      boots: 0x1e293b,
    },
    modifiers: {
      speedMult: 1.16,
      jumpMult: 1.22,
      reachBonus: 0.4,
      miningBonusChance: 0.05,
      xpMult: 1.1,
    },
    requirements: [
      { label: 'Discover 4 World Locations', type: 'locations', targetValue: 4 },
      { label: 'Complete "Cartographer\'s Call"', type: 'mission', targetId: 'cartographers-call' },
    ],
  },
  {
    id: 'orin',
    name: 'Orin',
    title: 'Crystal Mystic',
    bio: 'Keeper of the Sunstone Sanctuary who channels geode light to accelerate wisdom and crystal discovery.',
    abilityName: 'Crystal Resonance',
    abilityDescription: '+35% XP earned from all activities and +15% crystal discovery bonus.',
    accentHex: '#38e5b0',
    badgeClass: 'text-[#38e5b0]',
    icon: 'auto_awesome',
    palette: {
      tunic: 0x4c1d95,
      accent: 0x38e5b0,
      skin: 0xe8be9e,
      visor: 0x7cff7b,
      boots: 0x1f1638,
    },
    modifiers: {
      speedMult: 1.08,
      jumpMult: 1.1,
      reachBonus: 1.0,
      miningBonusChance: 0.15,
      xpMult: 1.35,
    },
    requirements: [
      { label: 'Reach Explorer Level 4', type: 'level', targetValue: 4 },
      { label: 'Complete "Secrets of Sunstone Ruins"', type: 'mission', targetId: 'secrets-of-sunstone' },
    ],
  },
];

export const SKILL_DEFINITIONS: SkillDefinition[] = [
  // Exploration Branch
  {
    id: 'swift-stride',
    name: 'Swift Stride',
    branch: 'exploration',
    tier: 1,
    cost: 1,
    minLevel: 1,
    description: 'Lighten your pack and pace smoothly across trails and hills.',
    effectSummary: '+12% movement speed',
    icon: 'directions_run',
  },
  {
    id: 'cloud-leap',
    name: 'Cloud Leap',
    branch: 'exploration',
    tier: 2,
    cost: 1,
    prerequisiteSkillId: 'swift-stride',
    minLevel: 2,
    description: 'Harness mountain footing to vault higher ledges effortlessly.',
    effectSummary: '+18% jump height',
    icon: 'flight_takeoff',
  },
  {
    id: 'eagle-sight',
    name: 'Eagle Sight',
    branch: 'exploration',
    tier: 3,
    cost: 2,
    prerequisiteSkillId: 'cloud-leap',
    minLevel: 3,
    description: 'Survey distant ridges and sculpt blocks from further away.',
    effectSummary: '+1.5 block mining & placement reach',
    icon: 'visibility',
  },
  // Gathering & Craft Branch
  {
    id: 'keen-harvester',
    name: 'Keen Harvester',
    branch: 'gathering',
    tier: 1,
    cost: 1,
    minLevel: 1,
    description: 'Clean fracture lines yield extra raw materials when mining.',
    effectSummary: '+25% chance for double mined blocks',
    icon: 'hardware',
  },
  {
    id: 'master-forger',
    name: 'Master Forger',
    branch: 'gathering',
    tier: 2,
    cost: 1,
    prerequisiteSkillId: 'keen-harvester',
    minLevel: 2,
    description: 'Refine synthesizer heat to extract extra output per recipe.',
    effectSummary: '+1 bonus item when crafting',
    icon: 'handyman',
  },
  {
    id: 'architect-reach',
    name: 'Architect Blueprint',
    branch: 'gathering',
    tier: 3,
    cost: 2,
    prerequisiteSkillId: 'master-forger',
    minLevel: 3,
    description: 'Optimize structural framing to construct schematics more efficiently.',
    effectSummary: '25% lower blueprint material costs',
    icon: 'architecture',
  },
  // Adventure & Trade Branch
  {
    id: 'shrewd-negotiator',
    name: 'Shrewd Negotiator',
    branch: 'adventure',
    tier: 1,
    cost: 1,
    minLevel: 1,
    description: 'Trusted reputation with Meadowbrook merchants unlocks fair discounts.',
    effectSummary: '15% cheaper buys & +15% higher sells',
    icon: 'handshake',
  },
  {
    id: 'lucky-prospector',
    name: 'Lucky Prospector',
    branch: 'adventure',
    tier: 2,
    cost: 1,
    prerequisiteSkillId: 'shrewd-negotiator',
    minLevel: 2,
    description: 'Uncover stray Suncoin nuggets while mining and exploring.',
    effectSummary: '+20% chance for bonus Suncoins on mining',
    icon: 'monetization_on',
  },
  {
    id: 'radiant-aura',
    name: 'Radiant Aura',
    branch: 'adventure',
    tier: 3,
    cost: 2,
    prerequisiteSkillId: 'lucky-prospector',
    minLevel: 3,
    description: 'Carry a warm crystal lantern glow that lights dark caverns and night trails.',
    effectSummary: 'Personal warm light & +15% XP gain',
    icon: 'wb_twilight',
  },
];

export const GEAR_ITEMS: Record<GearId, GearItem> = {
  'oak-staff': {
    id: 'oak-staff',
    name: 'Oak Wayfarer Staff',
    category: 'Friendly Weapon',
    description: 'Carved from Emerald Woods hardwood. Steady balance for trailblazing and harvesting.',
    bonusText: '+0.4 block reach · Protected Item',
    costCoins: 0,
    protected: true,
    icon: 'sports_martial_arts',
    colorHex: '#ffdbc8',
    modelColor: 0x8b5a2b,
    bonus: { reachBonus: 0.4 },
  },
  'copper-hammer': {
    id: 'copper-hammer',
    name: 'Copper Pick-Hammer',
    category: 'Adventure Tool',
    description: 'Well-balanced village smithy tool ideal for crisp stone and timber harvesting.',
    bonusText: '+18% bonus mining yield · Protected Item',
    costCoins: 90,
    protected: true,
    icon: 'gavel',
    colorHex: '#ffb88e',
    modelColor: 0xd97736,
    bonus: { miningBonusChance: 0.18, reachBonus: 0.3 },
  },
  'sunstone-blade': {
    id: 'sunstone-blade',
    name: 'Sunstone Lantern Blade',
    category: 'Friendly Weapon',
    description: 'Ceremonial adventure light-blade infused with warm ruin amber to illuminate caves.',
    bonusText: 'Warm cavern glow & +12% crystal find · Protected Item',
    costCoins: 185,
    protected: true,
    icon: 'flare',
    colorHex: '#ffddcb',
    modelColor: 0xf59e0b,
    bonus: { crystalChance: 0.12, warmLight: true, reachBonus: 0.6 },
  },
  'aegis-wand': {
    id: 'aegis-wand',
    name: 'Aegis Crystal Wand',
    category: 'Friendly Weapon',
    description: 'Harmonious crystalline focus prized by Sunstone scholars for swift terrain sculpting.',
    bonusText: '+1.1 reach & +20% crystal find · Protected Item',
    costCoins: 260,
    protected: true,
    icon: 'auto_fix_high',
    colorHex: '#7bd0ff',
    modelColor: 0x38e5b0,
    bonus: { reachBonus: 1.1, crystalChance: 0.2, miningBonusChance: 0.12, warmLight: true },
  },
};

export const TRADE_OFFERS: TradeOffer[] = [
  // Adventure Gear (Protected, Buy Once)
  {
    id: 'buy-copper-hammer',
    direction: 'buy',
    kind: 'gear',
    gearId: 'copper-hammer',
    title: 'Copper Pick-Hammer',
    description: 'Protected smithy tool (+18% mining bonus). Never lost.',
    quantity: 1,
    coinAmount: 90,
    icon: 'gavel',
    accentClass: 'text-[#ffb88e]',
  },
  {
    id: 'buy-sunstone-blade',
    direction: 'buy',
    kind: 'gear',
    gearId: 'sunstone-blade',
    title: 'Sunstone Lantern Blade',
    description: 'Friendly glowing light-blade for caverns & ruins (+12% crystal bonus).',
    quantity: 1,
    coinAmount: 185,
    icon: 'flare',
    accentClass: 'text-[#ffddcb]',
  },
  {
    id: 'buy-aegis-wand',
    direction: 'buy',
    kind: 'gear',
    gearId: 'aegis-wand',
    title: 'Aegis Crystal Wand',
    description: 'Master adventure sculpting focus (+1.1 reach, cavern glow, +20% crystal find).',
    quantity: 1,
    coinAmount: 260,
    icon: 'auto_fix_high',
    accentClass: 'text-[#7bd0ff]',
  },
  // Buy Resources
  {
    id: 'buy-bricks-bundle',
    direction: 'buy',
    kind: 'resource',
    blockSlug: 'brick',
    title: 'Refined Brick Masonry Bundle',
    description: 'Kiln-fired village masonry blocks for cottages and towers.',
    quantity: 12,
    coinAmount: 35,
    icon: 'view_compact',
    accentClass: 'text-[#ffb88e]',
  },
  {
    id: 'buy-crystal-bundle',
    direction: 'buy',
    kind: 'resource',
    blockSlug: 'crystal',
    title: 'Luminescent Crystal Gems',
    description: 'Glowing teal crystals mined from subterranean geodes.',
    quantity: 3,
    coinAmount: 65,
    icon: 'diamond',
    accentClass: 'text-[#7bd0ff]',
  },
  {
    id: 'buy-wood-bundle',
    direction: 'buy',
    kind: 'resource',
    blockSlug: 'wood',
    title: 'Seasoned Hardwood Timber',
    description: 'Sturdy timber planks ready for bridges and workshops.',
    quantity: 16,
    coinAmount: 30,
    icon: 'forest',
    accentClass: 'text-[#ffdbc8]',
  },
  {
    id: 'buy-snow-bundle',
    direction: 'buy',
    kind: 'resource',
    blockSlug: 'snow',
    title: 'Frostpeak Glacial Snow',
    description: 'Crisp alpine snow blocks harvested from high mountain passes.',
    quantity: 16,
    coinAmount: 28,
    icon: 'ac_unit',
    accentClass: 'text-[#dbe6d5]',
  },
  // Sell Resources
  {
    id: 'sell-stone-crate',
    direction: 'sell',
    kind: 'resource',
    blockSlug: 'stone',
    title: 'Sell Granite Cobblestone',
    description: 'Exchange surplus quarried granite for Meadowbrook Suncoins.',
    quantity: 10,
    coinAmount: 24,
    icon: 'square',
    accentClass: 'text-[#869580]',
  },
  {
    id: 'sell-wood-crate',
    direction: 'sell',
    kind: 'resource',
    blockSlug: 'wood',
    title: 'Sell Hardwood Timber',
    description: 'Supply village carpenters with harvested forest logs.',
    quantity: 8,
    coinAmount: 28,
    icon: 'forest',
    accentClass: 'text-[#ffdbc8]',
  },
  {
    id: 'sell-sand-crate',
    direction: 'sell',
    kind: 'resource',
    blockSlug: 'sand',
    title: 'Sell Golden Dune Sand',
    description: 'Riverbank sand prized by village glassmakers.',
    quantity: 10,
    coinAmount: 26,
    icon: 'blur_on',
    accentClass: 'text-[#ffddcb]',
  },
  {
    id: 'sell-crystal-single',
    direction: 'sell',
    kind: 'resource',
    blockSlug: 'crystal',
    title: 'Sell Luminescent Crystal',
    description: 'High-value geode gem sought by Sunstone researchers.',
    quantity: 2,
    coinAmount: 55,
    icon: 'diamond',
    accentClass: 'text-[#7bd0ff]',
  },
];

export function xpRequiredForLevel(level: number): number {
  return Math.floor(120 + (level - 1) * 75 + Math.pow(level - 1, 1.35) * 20);
}

export function createInitialMissionStates(): Record<string, MissionProgressState> {
  const map: Record<string, MissionProgressState> = {};
  MISSION_DEFINITIONS.forEach((m, idx) => {
    const counts: Record<string, number> = {};
    m.objectives.forEach((o) => {
      counts[o.id] = 0;
    });
    // Start with the first two starter missions active so players have clear immediate goals
    map[m.id] = {
      status: idx < 2 ? 'active' : 'available',
      objectiveCounts: counts,
    };
  });
  return map;
}

export function evaluateCharacterUnlock(
  char: CharacterDefinition,
  state: {
    level: number;
    missionStates: Record<string, MissionProgressState>;
    discoveredLocations: WorldLocationId[];
    stats: PlayerStats;
  }
): {
  unlocked: boolean;
  requirementProgress: { label: string; met: boolean; progressText: string }[];
} {
  const requirementProgress = char.requirements.map((req) => {
    if (req.type === 'default') {
      return { label: req.label, met: true, progressText: 'Unlocked' };
    }
    if (req.type === 'level') {
      const target = req.targetValue ?? 1;
      const met = state.level >= target;
      return {
        label: req.label,
        met,
        progressText: `Level ${Math.min(state.level, target)} / ${target}`,
      };
    }
    if (req.type === 'locations') {
      const target = req.targetValue ?? 4;
      const count = state.discoveredLocations.length;
      const met = count >= target;
      return {
        label: req.label,
        met,
        progressText: `${Math.min(count, target)} / ${target} discovered`,
      };
    }
    if (req.type === 'mission' && req.targetId) {
      const ms = state.missionStates[req.targetId];
      const met = ms?.status === 'completed';
      return {
        label: req.label,
        met,
        progressText: met ? 'Completed' : ms?.status === 'ready' ? 'Ready to claim' : 'In progress',
      };
    }
    if (req.type === 'mined') {
      const target = req.targetValue ?? 10;
      const met = state.stats.blocksMined >= target;
      return {
        label: req.label,
        met,
        progressText: `${Math.min(state.stats.blocksMined, target)} / ${target}`,
      };
    }
    return { label: req.label, met: false, progressText: 'Locked' };
  });

  return {
    unlocked: requirementProgress.every((r) => r.met),
    requirementProgress,
  };
}

export function computeGameplayModifiers(
  activeCharacterId: CharacterId,
  unlockedSkills: SkillId[],
  equippedGearId: GearId | ''
): GameplayModifiers {
  const char =
    CHARACTER_DEFINITIONS.find((c) => c.id === activeCharacterId) ?? CHARACTER_DEFINITIONS[0];
  const gear = equippedGearId ? GEAR_ITEMS[equippedGearId] : undefined;
  const has = (id: SkillId) => unlockedSkills.includes(id);

  return {
    speedMult: char.modifiers.speedMult * (has('swift-stride') ? 1.12 : 1),
    jumpMult: char.modifiers.jumpMult * (has('cloud-leap') ? 1.18 : 1),
    reachBonus:
      char.modifiers.reachBonus +
      (has('eagle-sight') ? 1.5 : 0) +
      (gear?.bonus.reachBonus ?? 0),
    miningBonusChance:
      char.modifiers.miningBonusChance +
      (has('keen-harvester') ? 0.25 : 0) +
      (gear?.bonus.miningBonusChance ?? 0),
    xpMult: char.modifiers.xpMult * (has('radiant-aura') ? 1.15 : 1),
    craftBonus: has('master-forger') ? 1 : 0,
    schematicDiscount: has('architect-reach') ? 0.25 : 0,
    tradeDiscount: has('shrewd-negotiator') ? 0.15 : 0,
    bonusCoinChance: has('lucky-prospector') ? 0.2 : 0,
    crystalChance: (activeCharacterId === 'orin' ? 0.15 : 0) + (gear?.bonus.crystalChance ?? 0),
    hasAuraLight: has('radiant-aura') || Boolean(gear?.bonus.warmLight),
  };
}

export function getAdjustedTradeCoins(offer: TradeOffer, tradeDiscount: number): number {
  if (offer.direction === 'buy') {
    return Math.max(1, Math.round(offer.coinAmount * (1 - tradeDiscount)));
  }
  return Math.max(1, Math.round(offer.coinAmount * (1 + tradeDiscount)));
}

export function getAdjustedSchematicCost(
  cost: Partial<Record<keyof InventoryCounts, number>>,
  discount: number
): Partial<Record<keyof InventoryCounts, number>> {
  const result: Partial<Record<keyof InventoryCounts, number>> = {};
  (Object.entries(cost) as [keyof InventoryCounts, number][]).forEach(([k, v]) => {
    result[k] = Math.max(1, Math.round(v * (1 - discount)));
  });
  return result;
}
