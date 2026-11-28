export enum BlockType {
  AIR = 0,
  GRASS = 1,
  DIRT = 2,
  STONE = 3,
  SAND = 4,
  WATER = 5,
  WOOD = 6,
  LEAVES = 7,
  SNOW = 8,
  CRYSTAL = 9,
  BRICK = 10,
  MAGMA = 11,
}

export type BlockSlug =
  | 'grass'
  | 'dirt'
  | 'stone'
  | 'sand'
  | 'water'
  | 'wood'
  | 'leaves'
  | 'snow'
  | 'crystal'
  | 'brick'
  | 'magma';

export interface BlockDefinition {
  type: BlockType;
  slug: BlockSlug;
  name: string;
  color: number;
  hex: string;
  icon: string;
  iconColorClass: string;
  initialCount: number;
}

export const BLOCK_DEFINITIONS: Record<Exclude<BlockType, BlockType.AIR>, BlockDefinition> = {
  [BlockType.GRASS]: {
    type: BlockType.GRASS,
    slug: 'grass',
    name: 'Grass Turf Block',
    color: 0x55b838,
    hex: '#55b838',
    icon: 'grass',
    iconColorClass: 'text-[#7cff7b]',
    initialCount: 64,
  },
  [BlockType.DIRT]: {
    type: BlockType.DIRT,
    slug: 'dirt',
    name: 'Rich Loam Dirt',
    color: 0x8a5d3b,
    hex: '#8a5d3b',
    icon: 'terrain',
    iconColorClass: 'text-[#ffb68b]',
    initialCount: 48,
  },
  [BlockType.STONE]: {
    type: BlockType.STONE,
    slug: 'stone',
    name: 'Granite Cobblestone',
    color: 0x7c858d,
    hex: '#7c858d',
    icon: 'square',
    iconColorClass: 'text-[#869580]',
    initialCount: 99,
  },
  [BlockType.SAND]: {
    type: BlockType.SAND,
    slug: 'sand',
    name: 'Golden Dune Sand',
    color: 0xe5ce81,
    hex: '#e5ce81',
    icon: 'blur_on',
    iconColorClass: 'text-[#ffddcb]',
    initialCount: 32,
  },
  [BlockType.WATER]: {
    type: BlockType.WATER,
    slug: 'water',
    name: 'Azure Spring Water',
    color: 0x3b8beb,
    hex: '#3b8beb',
    icon: 'water_drop',
    iconColorClass: 'text-[#7bd0ff]',
    initialCount: 16,
  },
  [BlockType.WOOD]: {
    type: BlockType.WOOD,
    slug: 'wood',
    name: 'Hardwood Timber',
    color: 0x6e4526,
    hex: '#6e4526',
    icon: 'forest',
    iconColorClass: 'text-[#ffdbc8]',
    initialCount: 18,
  },
  [BlockType.LEAVES]: {
    type: BlockType.LEAVES,
    slug: 'leaves',
    name: 'Canopy Foliage',
    color: 0x2e8b38,
    hex: '#2e8b38',
    icon: 'eco',
    iconColorClass: 'text-[#71ff73]',
    initialCount: 64,
  },
  [BlockType.SNOW]: {
    type: BlockType.SNOW,
    slug: 'snow',
    name: 'Permafrost Glacial Snow',
    color: 0xedf4f8,
    hex: '#edf4f8',
    icon: 'ac_unit',
    iconColorClass: 'text-[#dbe6d5]',
    initialCount: 12,
  },
  [BlockType.CRYSTAL]: {
    type: BlockType.CRYSTAL,
    slug: 'crystal',
    name: 'Luminescent Crystal Gem',
    color: 0x38e5b0,
    hex: '#38e5b0',
    icon: 'diamond',
    iconColorClass: 'text-[#7bd0ff]',
    initialCount: 7,
  },
  [BlockType.BRICK]: {
    type: BlockType.BRICK,
    slug: 'brick',
    name: 'Refined Brick Masonry',
    color: 0xbd4b32,
    hex: '#bd4b32',
    icon: 'view_compact',
    iconColorClass: 'text-[#ffb88e]',
    initialCount: 24,
  },
  [BlockType.MAGMA]: {
    type: BlockType.MAGMA,
    slug: 'magma',
    name: 'Volcanic Magma Core',
    color: 0xff5124,
    hex: '#ff5124',
    icon: 'local_fire_department',
    iconColorClass: 'text-[#ffb4ab]',
    initialCount: 4,
  },
};

export const HOTBAR_ORDER: Exclude<BlockType, BlockType.AIR>[] = [
  BlockType.GRASS,
  BlockType.DIRT,
  BlockType.STONE,
  BlockType.SAND,
  BlockType.WOOD,
  BlockType.LEAVES,
  BlockType.BRICK,
  BlockType.CRYSTAL,
  BlockType.SNOW,
];

export type InventoryCounts = Record<BlockSlug, number>;

export type NavSection =
  | 'realm-canvas'
  | 'missions'
  | 'characters'
  | 'skills'
  | 'inventory-trade'
  | 'world-catalog'
  | 'profile';

export type WeatherType = 'clear' | 'rain' | 'snow' | 'mist';

export type WorldLocationId =
  | 'village'
  | 'forest'
  | 'river'
  | 'mountains'
  | 'caves'
  | 'ruins';

export interface WorldLocationInfo {
  id: WorldLocationId;
  name: string;
  subtitle: string;
  description: string;
  icon: string;
  accentClass: string;
  center: { x: number; z: number };
  radius: number;
}

export type NpcId = 'elder-rowan' | 'mira-merchant' | 'bram-gatherer' | 'lyra-archaeologist';

export interface NpcDefinition {
  id: NpcId;
  name: string;
  role: string;
  locationId: WorldLocationId;
  behavior: 'guide' | 'merchant' | 'gatherer' | 'researcher';
  greeting: string;
  tips: string[];
  canTrade: boolean;
  offerMissionIds: string[];
  palette: {
    tunic: number;
    cloak: number;
    skin: number;
    hat: number;
    boots: number;
    hexAccent: string;
  };
  icon: string;
}

export interface NearbyNpcInfo {
  id: NpcId;
  name: string;
  role: string;
  distance: number;
}

export type MissionCategory = 'exploration' | 'gathering' | 'crafting' | 'npc';
export type MissionStatus = 'available' | 'active' | 'ready' | 'completed';

export type MissionObjectiveKind =
  | 'talk_npc'
  | 'discover_location'
  | 'discover_count'
  | 'mine_block'
  | 'mine_any'
  | 'place_any'
  | 'craft_any'
  | 'deploy_schematic'
  | 'complete_trade';

export interface MissionObjective {
  id: string;
  label: string;
  kind: MissionObjectiveKind;
  targetId?: string;
  targetCount: number;
}

export interface MissionReward {
  xp: number;
  coins: number;
  skillPoints?: number;
  items?: Partial<Record<BlockSlug, number>>;
  gearUnlock?: GearId;
  characterHint?: string;
}

export interface MissionDefinition {
  id: string;
  title: string;
  category: MissionCategory;
  giverNpcId: NpcId;
  description: string;
  objectives: MissionObjective[];
  rewards: MissionReward;
  prerequisiteMissionId?: string;
}

export interface MissionProgressState {
  status: MissionStatus;
  objectiveCounts: Record<string, number>;
}

export type CharacterId = 'aiden' | 'kael' | 'sera' | 'orin';

export interface CharacterRequirement {
  label: string;
  type: 'default' | 'level' | 'mission' | 'locations' | 'mined';
  targetValue?: number;
  targetId?: string;
}

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  title: string;
  bio: string;
  abilityName: string;
  abilityDescription: string;
  accentHex: string;
  badgeClass: string;
  icon: string;
  palette: {
    tunic: number;
    accent: number;
    skin: number;
    visor: number;
    boots: number;
  };
  modifiers: {
    speedMult: number;
    jumpMult: number;
    reachBonus: number;
    miningBonusChance: number;
    xpMult: number;
  };
  requirements: CharacterRequirement[];
}

export type SkillBranch = 'exploration' | 'gathering' | 'adventure';

export type SkillId =
  | 'swift-stride'
  | 'cloud-leap'
  | 'eagle-sight'
  | 'keen-harvester'
  | 'master-forger'
  | 'architect-reach'
  | 'shrewd-negotiator'
  | 'lucky-prospector'
  | 'radiant-aura';

export interface SkillDefinition {
  id: SkillId;
  name: string;
  branch: SkillBranch;
  tier: 1 | 2 | 3;
  cost: number;
  prerequisiteSkillId?: SkillId;
  minLevel: number;
  description: string;
  effectSummary: string;
  icon: string;
}

export type GearId = 'oak-staff' | 'copper-hammer' | 'sunstone-blade' | 'aegis-wand';

export interface GearItem {
  id: GearId;
  name: string;
  category: 'Adventure Tool' | 'Friendly Weapon';
  description: string;
  bonusText: string;
  costCoins: number;
  protected: true;
  icon: string;
  colorHex: string;
  modelColor: number;
  bonus: {
    miningBonusChance?: number;
    reachBonus?: number;
    crystalChance?: number;
    warmLight?: boolean;
  };
}

export interface TradeOffer {
  id: string;
  direction: 'buy' | 'sell';
  kind: 'resource' | 'gear';
  title: string;
  description: string;
  blockSlug?: BlockSlug;
  gearId?: GearId;
  quantity: number;
  coinAmount: number;
  icon: string;
  accentClass: string;
}

export interface PlayerStats {
  blocksMined: number;
  blocksPlaced: number;
  craftedCount: number;
  schematicsDeployed: number;
  tradesCompleted: number;
  npcsTalked: number;
}

export interface TelemetryState {
  x: number;
  y: number;
  z: number;
  headingDeg: number;
  compassDir: string;
  fps: number;
  biomeName: string;
  currentLocationId: WorldLocationId | null;
  currentLocationName: string;
  elevationZone: 'SURFACE' | 'PEAK' | 'SHORE' | 'CAVERN';
  timeLabel: string;
  isDay: boolean;
  weather: WeatherType;
  totalBlocks: number;
  nearbyNpc: NearbyNpcInfo | null;
}

export interface ToastMessage {
  id: number;
  message: string;
  icon: string;
  isError?: boolean;
  accent?: 'primary' | 'secondary' | 'tertiary' | 'error';
}

export interface ChronicleEntry {
  id: string;
  timestamp: string;
  action: string;
  detail: string;
  icon: string;
}

export interface SavedRealmEntry {
  id: string;
  name: string;
  seed: number;
  savedAt: string;
  blockCount: number;
  biome: string;
  payload?: string;
  deltas?: Record<string, number>;
  source: 'local' | 'cloud';
}

export interface SchematicBlockOffset {
  dx: number;
  dy: number;
  dz: number;
  type: BlockType;
}

export interface BlueprintSchematic {
  id: string;
  name: string;
  category: string;
  summary: string;
  dimensions: string;
  blockCount: number;
  icon: string;
  accentClass: string;
  cost: Partial<Record<BlockSlug, number>>;
  blocks: SchematicBlockOffset[];
}

export interface GameplayModifiers {
  speedMult: number;
  jumpMult: number;
  reachBonus: number;
  miningBonusChance: number;
  xpMult: number;
  craftBonus: number;
  schematicDiscount: number;
  tradeDiscount: number;
  bonusCoinChance: number;
  crystalChance: number;
  hasAuraLight: boolean;
}

export interface PersistedPlayerState {
  level: number;
  xp: number;
  coins: number;
  skillPoints: number;
  activeCharacterId: CharacterId;
  unlockedCharacters: CharacterId[];
  unlockedSkills: SkillId[];
  discoveredLocations: WorldLocationId[];
  ownedGear: GearId[];
  equippedGearId: GearId | '';
  inventory: InventoryCounts;
  missionStates: Record<string, MissionProgressState>;
  stats: PlayerStats;
  activeSeed: number;
  worldDeltas: Record<string, number>;
}
