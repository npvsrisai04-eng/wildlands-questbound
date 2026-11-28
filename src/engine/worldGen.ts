import { WORLD_LOCATIONS } from '../data/gameContent';
import { BlockType, BlueprintSchematic, NpcId, WorldLocationId } from '../types/voxel';

export const WORLD_HALF_SIZE = 32; // -32 to +32 (65x65 rich realm)
export const CHUNK_HEIGHT = 30;
export const WATER_LEVEL = 6;
export const SNOW_LEVEL = 17;

export function makeKey(x: number, y: number, z: number): string {
  return `${Math.round(x)},${Math.round(y)},${Math.round(z)}`;
}

export function parseKey(key: string): [number, number, number] {
  const parts = key.split(',');
  return [Number(parts[0]), Number(parts[1]), Number(parts[2])];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface NpcSpawnPoint {
  id: NpcId;
  x: number;
  y: number;
  z: number;
  patrolRadius: number;
}

export interface SurfacePropPoint {
  x: number;
  y: number;
  z: number;
  kind: 'flower' | 'tuft' | 'crystal-shard';
  color: number;
}

export interface GeneratedWorld {
  blocks: Map<string, BlockType>;
  spawnY: number;
  biomeAtOrigin: string;
  npcSpawns: NpcSpawnPoint[];
  lanternPositions: [number, number, number][];
  surfaceProps: SurfacePropPoint[];
}

export function getLocationAt(x: number, z: number): { id: WorldLocationId | null; name: string } {
  let bestId: WorldLocationId | null = null;
  let bestName = 'Emerald Valley';
  let bestDist = Infinity;

  for (const loc of WORLD_LOCATIONS) {
    const dist = Math.hypot(x - loc.center.x, z - loc.center.z);
    if (dist <= loc.radius && dist < bestDist) {
      bestDist = dist;
      bestId = loc.id;
      bestName = loc.name;
    }
  }
  return { id: bestId, name: bestName };
}

export function getBiomeNameAt(x: number, y: number, groundY: number, z = 0): string {
  const loc = getLocationAt(x, z);
  if (loc.id) return loc.name;
  if (groundY > SNOW_LEVEL) return 'Frostpeak Mountains';
  if (groundY <= WATER_LEVEL + 1) return 'Azure Riverbank';
  if (y < 5) return 'Crystal Cavern';
  if (x < -8 && z < -4) return 'Emerald Woods';
  return 'Meadowbrook Plains';
}

export function generateProceduralWorld(seed: number): GeneratedWorld {
  const rand = mulberry32(seed);
  const blocks = new Map<string, BlockType>();
  const s = (seed % 10000) * 0.013;

  const set = (x: number, y: number, z: number, type: BlockType) => {
    if (x < -WORLD_HALF_SIZE || x > WORLD_HALF_SIZE || z < -WORLD_HALF_SIZE || z > WORLD_HALF_SIZE) {
      return;
    }
    if (y < 0 || y > CHUNK_HEIGHT + 4) return;
    if (type === BlockType.AIR) {
      blocks.delete(makeKey(x, y, z));
    } else {
      blocks.set(makeKey(x, y, z), type);
    }
  };

  const get = (x: number, y: number, z: number): BlockType => {
    return blocks.get(makeKey(x, y, z)) ?? BlockType.AIR;
  };

  const groundHeights = new Map<string, number>();

  const riverCenterXAt = (z: number) => -12 + Math.sin(z * 0.14 + s * 0.3) * 3.4;

  // 1. Base Multi-Biome Heightmap + River Carving + Mountains + Village Terrace
  for (let x = -WORLD_HALF_SIZE; x <= WORLD_HALF_SIZE; x++) {
    for (let z = -WORLD_HALF_SIZE; z <= WORLD_HALF_SIZE; z++) {
      const n1 = Math.sin(x * 0.1 + s) * Math.cos(z * 0.1 + s) * 2.8;
      const n2 = Math.sin(x * 0.05 - s * 0.4) * Math.cos(z * 0.05 + s * 0.4) * 3.6;

      let height = 9.5 + n1 + n2;

      // Meadowbrook Village flat terrace around (0, 0)
      const distVillage = Math.hypot(x, z);
      if (distVillage < 11) {
        const blend = Math.max(0, 1 - distVillage / 11);
        height = height * (1 - blend) + 9 * blend;
      }

      // Sunstone Ruins elevated plateau around (15, -19)
      const distRuins = Math.hypot(x - 15, z + 19);
      if (distRuins < 9) {
        const blend = Math.max(0, 1 - distRuins / 9);
        height = height * (1 - blend) + 12 * blend;
      }

      // Frostpeak Mountains rise in the southeast (+x, +z)
      const distMtn = Math.hypot(x - 20, z - 19);
      if (distMtn < 16) {
        const peak = Math.pow(1 - distMtn / 16, 1.55) * 14.5;
        height += peak;
      }

      // Crystal Cavern rocky hill around (18, -4)
      const distCaveHill = Math.hypot(x - 18, z + 4);
      if (distCaveHill < 10) {
        const mound = Math.pow(1 - distCaveHill / 10, 1.3) * 7.5;
        height += mound;
      }

      // Azure River channel winding north-south around x ≈ -12
      const riverDist = Math.abs(x - riverCenterXAt(z));
      if (riverDist < 3.8) {
        const carve = Math.cos((riverDist / 3.8) * (Math.PI / 2)) * 6.5;
        height -= carve;
      }

      let groundY = Math.round(height);
      if (groundY < 2) groundY = 2;
      if (groundY > CHUNK_HEIGHT - 5) groundY = CHUNK_HEIGHT - 5;

      // Guarantee flat central plaza height = 9
      if (distVillage <= 6.5) {
        groundY = 9;
      }
      // Guarantee flat ruins sanctuary platform = 12
      if (distRuins <= 5.5) {
        groundY = 12;
      }

      groundHeights.set(`${x},${z}`, groundY);

      for (let y = 0; y <= Math.max(groundY, WATER_LEVEL); y++) {
        let bType = BlockType.STONE;
        if (y === 0) {
          bType = BlockType.STONE;
        } else if (y <= groundY - 3) {
          const vein = Math.sin(x * 0.7 + y * 0.9 + s) * Math.cos(z * 0.7 - y * 0.5);
          if (y <= 2 && vein > 0.7) {
            bType = BlockType.MAGMA;
          } else if (y >= 3 && vein < -0.75) {
            bType = BlockType.CRYSTAL;
          } else {
            bType = BlockType.STONE;
          }
        } else if (y < groundY) {
          bType = groundY <= WATER_LEVEL + 1 ? BlockType.SAND : BlockType.DIRT;
        } else if (y === groundY) {
          if (groundY >= SNOW_LEVEL) {
            bType = BlockType.SNOW;
          } else if (groundY >= SNOW_LEVEL - 2 && distMtn < 14) {
            bType = BlockType.STONE;
          } else if (groundY <= WATER_LEVEL + 1) {
            bType = BlockType.SAND;
          } else {
            bType = BlockType.GRASS;
          }
        } else if (y <= WATER_LEVEL) {
          bType = BlockType.WATER;
        } else {
          bType = BlockType.AIR;
        }

        if (bType !== BlockType.AIR) {
          set(x, y, z, bType);
        }
      }
    }
  }

  const getGroundY = (x: number, z: number): number => {
    return groundHeights.get(`${Math.round(x)},${Math.round(z)}`) ?? 9;
  };

  // 2. Carve Walkable Crystal Cavern at (18, -4) with Entrance Facing Village (-X)
  const caveCx = 18;
  const caveCz = -4;
  for (let dx = -6; dx <= 5; dx++) {
    for (let dz = -4; dz <= 4; dz++) {
      for (let dy = 6; dy <= 12; dy++) {
        const distFromCenter = Math.hypot(dx * 0.85, (dy - 8.8) * 1.15, dz);
        const isTunnel = dx >= -8 && dx <= -1 && Math.abs(dz) <= 1 && dy >= 8 && dy <= 10;
        if (distFromCenter < 3.8 || isTunnel) {
          set(caveCx + dx, dy, caveCz + dz, BlockType.AIR);
        }
      }
    }
  }
  // Place glowing Crystal Gems & Magma accents inside the cavern
  const cavernCrystals: [number, number, number][] = [
    [19, 6, -4],
    [20, 7, -3],
    [18, 6, -6],
    [17, 6, -2],
    [21, 8, -5],
    [16, 7, -4],
  ];
  cavernCrystals.forEach(([cx, cy, cz]) => {
    set(cx, cy - 1, cz, BlockType.STONE);
    set(cx, cy, cz, BlockType.CRYSTAL);
  });
  set(20, 6, -5, BlockType.MAGMA);
  set(21, 6, -4, BlockType.MAGMA);

  // 3. Build Meadowbrook Village (Plaza, Cottages, Market Stall, Well, Lanterns)
  const vY = 9;
  // Cobblestone plaza & crossroads
  for (let x = -6; x <= 6; x++) {
    for (let z = -6; z <= 6; z++) {
      if (Math.abs(x) <= 1 || Math.abs(z) <= 1 || Math.hypot(x, z) <= 3.6) {
        set(x, vY, z, BlockType.STONE);
      }
    }
  }

  // Helper to build a charming timber & brick cottage
  const buildCottage = (cx: number, cz: number, doorSide: 'south' | 'west' | 'east') => {
    const baseY = vY;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        set(cx + dx, baseY, cz + dz, BlockType.STONE);
        const isWall = Math.abs(dx) === 2 || Math.abs(dz) === 2;
        const isCorner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
        const isDoor =
          (doorSide === 'south' && dx === 0 && dz === 2) ||
          (doorSide === 'west' && dx === -2 && dz === 0) ||
          (doorSide === 'east' && dx === 2 && dz === 0);

        for (let h = 1; h <= 3; h++) {
          if (isWall && !(isDoor && h <= 2)) {
            const isWindow = !isCorner && h === 2 && (dx === 0 || dz === 0) && !isDoor;
            if (!isWindow) {
              set(
                cx + dx,
                baseY + h,
                cz + dz,
                isCorner ? BlockType.WOOD : BlockType.BRICK
              );
            } else {
              set(cx + dx, baseY + h, cz + dz, BlockType.AIR);
            }
          } else {
            set(cx + dx, baseY + h, cz + dz, BlockType.AIR);
          }
        }
        // Pitched wood roof layer 1
        set(cx + dx, baseY + 4, cz + dz, BlockType.WOOD);
      }
    }
    // Pitched roof crest
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        set(cx + dx, baseY + 5, cz + dz, BlockType.BRICK);
      }
    }
    set(cx, baseY + 6, cz, BlockType.WOOD);
  };

  buildCottage(5, -5, 'south');
  buildCottage(-5, -5, 'south');
  buildCottage(6, 5, 'west');

  // Village Market Stall for Mira the Merchant at (-4, 4)
  for (let dx = -2; dx <= 1; dx++) {
    set(-4 + dx, vY + 1, 5, BlockType.WOOD); // Counter
    set(-4 + dx, vY + 3, 4, dx % 2 === 0 ? BlockType.BRICK : BlockType.SNOW); // Awning
    set(-4 + dx, vY + 3, 5, dx % 2 === 0 ? BlockType.SNOW : BlockType.BRICK);
  }
  set(-6, vY + 1, 4, BlockType.WOOD);
  set(-6, vY + 2, 4, BlockType.WOOD);
  set(-3, vY + 1, 4, BlockType.WOOD);
  set(-3, vY + 2, 4, BlockType.WOOD);

  // Village Fountain / Stone Well at (0, -2)
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      if (dx === 0 && dz === 0) {
        set(dx, vY, -2 + dz, BlockType.WATER);
      } else {
        set(dx, vY + 1, -2 + dz, BlockType.STONE);
      }
    }
  }
  set(-1, vY + 2, -2, BlockType.WOOD);
  set(1, vY + 2, -2, BlockType.WOOD);
  set(-1, vY + 3, -2, BlockType.WOOD);
  set(0, vY + 3, -2, BlockType.WOOD);
  set(1, vY + 3, -2, BlockType.WOOD);

  // Village Lantern Posts (crystal lantern tops)
  const lanternPositions: [number, number, number][] = [
    [2, vY + 3, 2],
    [-2, vY + 3, 2],
    [15, 16, -19], // Sunstone Ruins altar crystal
  ];
  const buildLantern = (lx: number, lz: number, baseH: number) => {
    set(lx, baseH + 1, lz, BlockType.WOOD);
    set(lx, baseH + 2, lz, BlockType.WOOD);
    set(lx, baseH + 3, lz, BlockType.CRYSTAL);
  };
  buildLantern(2, 2, vY);
  buildLantern(-2, 2, vY);

  // 4. Wooden Footbridge across Azure River at z = 1..2
  const bridgeZ = 1;
  const riverX = Math.round(riverCenterXAt(bridgeZ));
  for (let bx = riverX - 5; bx <= riverX + 5; bx++) {
    set(bx, WATER_LEVEL + 1, bridgeZ, BlockType.WOOD);
    set(bx, WATER_LEVEL + 1, bridgeZ + 1, BlockType.WOOD);
    // Clear headroom above bridge
    for (let hy = WATER_LEVEL + 2; hy <= WATER_LEVEL + 5; hy++) {
      set(bx, hy, bridgeZ, BlockType.AIR);
      set(bx, hy, bridgeZ + 1, BlockType.AIR);
    }
    if (bx % 3 === 0) {
      set(bx, WATER_LEVEL + 2, bridgeZ - 1, BlockType.WOOD);
      set(bx, WATER_LEVEL + 2, bridgeZ + 2, BlockType.WOOD);
    }
  }

  // 5. Build Sunstone Ruins at (15, -19)
  const rX = 15;
  const rZ = -19;
  const rY = 12;
  for (let dx = -4; dx <= 4; dx++) {
    for (let dz = -4; dz <= 4; dz++) {
      if (Math.abs(dx) <= 3 && Math.abs(dz) <= 3) {
        set(rX + dx, rY, rZ + dz, (dx + dz) % 2 === 0 ? BlockType.STONE : BlockType.SAND);
      }
    }
  }
  // Four weathered corner columns & broken archways
  const pillars: [number, number, number][] = [
    [-3, -3, 5],
    [3, -3, 5],
    [-3, 3, 4],
    [3, 3, 3],
  ];
  pillars.forEach(([px, pz, height]) => {
    for (let h = 1; h <= height; h++) {
      set(rX + px, rY + h, rZ + pz, h === height ? BlockType.BRICK : BlockType.STONE);
    }
  });
  // Connecting stone arch lintel along north edge
  for (let ax = -3; ax <= 3; ax++) {
    set(rX + ax, rY + 5, rZ - 3, BlockType.STONE);
  }
  // Central Sunstone Altar + glowing crystal spire
  set(rX, rY + 1, rZ, BlockType.BRICK);
  set(rX, rY + 2, rZ, BlockType.STONE);
  set(rX, rY + 3, rZ, BlockType.CRYSTAL);
  set(rX, rY + 4, rZ, BlockType.CRYSTAL);

  // 6. Populate Emerald Woods & Temperate Groves with Lush Multi-Size Trees
  const createTree = (tx: number, ty: number, tz: number, tall: boolean) => {
    const trunkHeight = tall ? 5 + Math.floor(rand() * 3) : 4 + Math.floor(rand() * 2);
    for (let i = 0; i < trunkHeight; i++) {
      set(tx, ty + i, tz, BlockType.WOOD);
    }
    const top = ty + trunkHeight;
    const rad = tall ? 2 : 2;
    for (let lx = -rad; lx <= rad; lx++) {
      for (let lz = -rad; lz <= rad; lz++) {
        for (let ly = -1; ly <= 2; ly++) {
          const manhattan = Math.abs(lx) + Math.abs(lz) + Math.abs(ly);
          if (manhattan <= (tall ? 4 : 3)) {
            if (get(tx + lx, top + ly, tz + lz) === BlockType.AIR) {
              set(tx + lx, top + ly, tz + lz, BlockType.LEAVES);
            }
          }
        }
      }
    }
  };

  const surfaceProps: SurfacePropPoint[] = [];

  for (let x = -WORLD_HALF_SIZE + 2; x <= WORLD_HALF_SIZE - 2; x++) {
    for (let z = -WORLD_HALF_SIZE + 2; z <= WORLD_HALF_SIZE - 2; z++) {
      const gy = getGroundY(x, z);
      const distVillage = Math.hypot(x, z);
      const distRuins = Math.hypot(x - rX, z - rZ);
      const distCave = Math.hypot(x - caveCx, z - caveCz);
      const riverDist = Math.abs(x - riverCenterXAt(z));

      if (distVillage < 10.5 || distRuins < 6.5 || distCave < 6 || riverDist < 4.2) {
        continue;
      }

      const inForest = x < -8 && z < -4;
      const treeHash = Math.sin(x * 8.7 + z * 5.3 + s * 2.1);

      if (gy > WATER_LEVEL + 1 && gy < SNOW_LEVEL - 2) {
        const threshold = inForest ? 0.72 : 0.91;
        if (treeHash > threshold) {
          createTree(x, gy + 1, z, inForest);
          continue;
        }

        // Surface wildflowers & grass tufts for living environmental detail
        const propHash = Math.cos(x * 13.1 - z * 7.9 + s);
        if (propHash > 0.84 && surfaceProps.length < 220) {
          const isFlower = propHash > 0.92;
          const flowerPalette = [0xffdd88, 0xff8fab, 0x7bd0ff, 0xfff5d6];
          surfaceProps.push({
            x,
            y: gy + 0.5,
            z,
            kind: isFlower ? 'flower' : 'tuft',
            color: isFlower
              ? flowerPalette[Math.abs(x + z) % flowerPalette.length]
              : 0x4db83b,
          });
        }
      } else if (gy >= SNOW_LEVEL - 2 && Math.cos(x * 6.3 + z * 4.7) > 0.95 && surfaceProps.length < 240) {
        surfaceProps.push({
          x,
          y: gy + 0.5,
          z,
          kind: 'crystal-shard',
          color: 0x7bd0ff,
        });
      }
    }
  }

  // 7. Compute grounded NPC Spawn Points
  const npcSpawns: NpcSpawnPoint[] = [
    { id: 'elder-rowan', x: 1, y: vY + 0.5, z: 1, patrolRadius: 3.5 },
    { id: 'mira-merchant', x: -4, y: vY + 0.5, z: 3, patrolRadius: 1.5 },
    {
      id: 'bram-gatherer',
      x: -17,
      y: getGroundY(-17, -12) + 0.5,
      z: -12,
      patrolRadius: 4.5,
    },
    {
      id: 'lyra-archaeologist',
      x: rX - 2,
      y: rY + 0.5,
      z: rZ + 3,
      patrolRadius: 3.2,
    },
  ];

  return {
    blocks,
    spawnY: vY + 1.5,
    biomeAtOrigin: 'Meadowbrook Village',
    npcSpawns,
    lanternPositions,
    surfaceProps,
  };
}

export const CURATED_REALMS = [
  {
    id: 'realm-meadowbrook',
    name: 'Meadowbrook Valley',
    seed: 84920481,
    biome: 'Village · River · Woods · Ruins',
    description: 'Balanced frontier with Meadowbrook square, Emerald Woods, Azure River, and Sunstone Ruins.',
  },
  {
    id: 'realm-frostpeak',
    name: 'Frostpeak Spire',
    seed: 41739205,
    biome: 'Alpine Peaks & Timber Valley',
    description: 'High snow-capped ridges overlooking frozen caves and forested banks.',
  },
  {
    id: 'realm-caldera',
    name: 'Crystal Caldera',
    seed: 67291044,
    biome: 'Geothermal Crystalline Basin',
    description: 'Rich subterranean geodes, glowing crystal caverns, and ancient ruin sanctuaries.',
  },
  {
    id: 'realm-archipelago',
    name: 'Azure Riverlands',
    seed: 19384752,
    biome: 'Sunlit Waterways & Meadows',
    description: 'Meandering sandy rivers, sunlit footbridges, and lively woodland wildlife.',
  },
];

export const BLUEPRINT_SCHEMATICS: BlueprintSchematic[] = [
  {
    id: 'timber-outpost',
    name: 'Timber Outpost',
    category: 'Shelter',
    summary: 'Compact 5x5 explorer cabin with brick hearth and timber roof.',
    dimensions: '5 × 4 × 5',
    blockCount: 44,
    icon: 'cottage',
    accentClass: 'text-[#ffdbc8]',
    cost: { wood: 8, brick: 4 },
    blocks: (() => {
      const list: { dx: number; dy: number; dz: number; type: BlockType }[] = [];
      for (let x = -2; x <= 2; x++) {
        for (let z = -2; z <= 2; z++) {
          list.push({ dx: x, dy: 0, dz: z, type: BlockType.STONE });
          const isCorner = Math.abs(x) === 2 && Math.abs(z) === 2;
          const isWall = Math.abs(x) === 2 || Math.abs(z) === 2;
          const isDoor = x === 0 && z === 2;
          if (isWall && !isDoor) {
            list.push({ dx: x, dy: 1, dz: z, type: isCorner ? BlockType.WOOD : BlockType.BRICK });
            list.push({ dx: x, dy: 2, dz: z, type: isCorner ? BlockType.WOOD : BlockType.BRICK });
          }
          if (Math.abs(x) <= 2 && Math.abs(z) <= 2) {
            list.push({ dx: x, dy: 3, dz: z, type: BlockType.WOOD });
          }
        }
      }
      list.push({ dx: 0, dy: 4, dz: 0, type: BlockType.CRYSTAL });
      return list;
    })(),
  },
  {
    id: 'crystal-shrine',
    name: 'Crystal Beacon Spire',
    category: 'Monument',
    summary: 'Luminescent crystal obelisk framed by polished stone pillars.',
    dimensions: '3 × 6 × 3',
    blockCount: 18,
    icon: 'flare',
    accentClass: 'text-[#7bd0ff]',
    cost: { stone: 6, crystal: 2 },
    blocks: [
      { dx: -1, dy: 0, dz: -1, type: BlockType.STONE },
      { dx: 0, dy: 0, dz: -1, type: BlockType.STONE },
      { dx: 1, dy: 0, dz: -1, type: BlockType.STONE },
      { dx: -1, dy: 0, dz: 0, type: BlockType.STONE },
      { dx: 0, dy: 0, dz: 0, type: BlockType.BRICK },
      { dx: 1, dy: 0, dz: 0, type: BlockType.STONE },
      { dx: -1, dy: 0, dz: 1, type: BlockType.STONE },
      { dx: 0, dy: 0, dz: 1, type: BlockType.STONE },
      { dx: 1, dy: 0, dz: 1, type: BlockType.STONE },
      { dx: 0, dy: 1, dz: 0, type: BlockType.CRYSTAL },
      { dx: 0, dy: 2, dz: 0, type: BlockType.CRYSTAL },
      { dx: 0, dy: 3, dz: 0, type: BlockType.CRYSTAL },
      { dx: 0, dy: 4, dz: 0, type: BlockType.CRYSTAL },
      { dx: -1, dy: 1, dz: -1, type: BlockType.BRICK },
      { dx: 1, dy: 1, dz: -1, type: BlockType.BRICK },
      { dx: -1, dy: 1, dz: 1, type: BlockType.BRICK },
      { dx: 1, dy: 1, dz: 1, type: BlockType.BRICK },
      { dx: 0, dy: 5, dz: 0, type: BlockType.SNOW },
    ],
  },
  {
    id: 'watchtower',
    name: 'Emerald Watchtower',
    category: 'Fortification',
    summary: 'Elevated lookout tower with crenellated parapet and beacon crest.',
    dimensions: '3 × 7 × 3',
    blockCount: 34,
    icon: 'castle',
    accentClass: 'text-[#7cff7b]',
    cost: { stone: 12, wood: 4 },
    blocks: (() => {
      const list: { dx: number; dy: number; dz: number; type: BlockType }[] = [];
      for (let y = 0; y < 5; y++) {
        for (let x = -1; x <= 1; x++) {
          for (let z = -1; z <= 1; z++) {
            if (x === 0 && z === 0 && y > 0 && y < 4) continue;
            if (y === 1 && x === 0 && z === 1) continue;
            list.push({
              dx: x,
              dy: y,
              dz: z,
              type: y === 4 ? BlockType.WOOD : BlockType.STONE,
            });
          }
        }
      }
      list.push({ dx: -1, dy: 5, dz: -1, type: BlockType.BRICK });
      list.push({ dx: 1, dy: 5, dz: -1, type: BlockType.BRICK });
      list.push({ dx: -1, dy: 5, dz: 1, type: BlockType.BRICK });
      list.push({ dx: 1, dy: 5, dz: 1, type: BlockType.BRICK });
      list.push({ dx: 0, dy: 5, dz: 0, type: BlockType.CRYSTAL });
      return list;
    })(),
  },
  {
    id: 'magma-forge',
    name: 'Volcanic Altar',
    category: 'Industrial',
    summary: 'Granite and brick crucible cradling a glowing magma core.',
    dimensions: '3 × 3 × 3',
    blockCount: 14,
    icon: 'local_fire_department',
    accentClass: 'text-[#ffb4ab]',
    cost: { stone: 8, brick: 6 },
    blocks: [
      { dx: -1, dy: 0, dz: -1, type: BlockType.STONE },
      { dx: 0, dy: 0, dz: -1, type: BlockType.STONE },
      { dx: 1, dy: 0, dz: -1, type: BlockType.STONE },
      { dx: -1, dy: 0, dz: 0, type: BlockType.STONE },
      { dx: 0, dy: 0, dz: 0, type: BlockType.MAGMA },
      { dx: 1, dy: 0, dz: 0, type: BlockType.STONE },
      { dx: -1, dy: 0, dz: 1, type: BlockType.STONE },
      { dx: 0, dy: 0, dz: 1, type: BlockType.STONE },
      { dx: 1, dy: 0, dz: 1, type: BlockType.STONE },
      { dx: -1, dy: 1, dz: -1, type: BlockType.BRICK },
      { dx: 1, dy: 1, dz: -1, type: BlockType.BRICK },
      { dx: -1, dy: 1, dz: 1, type: BlockType.BRICK },
      { dx: 1, dy: 1, dz: 1, type: BlockType.BRICK },
      { dx: 0, dy: 1, dz: 0, type: BlockType.MAGMA },
    ],
  },
];
