import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { CharactersModal } from './components/CharactersModal';
import { HudOverlay } from './components/HudOverlay';
import { InventoryTradeModal } from './components/InventoryTradeModal';
import { MissionsModal } from './components/MissionsModal';
import { NpcDialogueModal } from './components/NpcDialogueModal';
import { ProfileModal } from './components/ProfileModal';
import { RealmModal } from './components/RealmModal';
import { SkillsModal } from './components/SkillsModal';
import { TopHeader } from './components/TopHeader';
import { WorldArchivesModal } from './components/WorldArchivesModal';
import {
  CHARACTER_DEFINITIONS,
  computeGameplayModifiers,
  createInitialMissionStates,
  evaluateCharacterUnlock,
  GEAR_ITEMS,
  getAdjustedSchematicCost,
  MISSION_DEFINITIONS,
  NPC_DEFINITIONS,
  SKILL_DEFINITIONS,
  WORLD_LOCATIONS,
  xpRequiredForLevel,
} from './data/gameContent';
import { soundEngine } from './engine/audio';
import { VoxelEngine } from './engine/VoxelEngine';
import { BLUEPRINT_SCHEMATICS } from './engine/worldGen';
import {
  createCloudWorldSave,
  deleteCloudWorldSave,
  listCloudWorldSaves,
  loadCloudUserProfile,
  mapAuthErrorMessage,
  saveCloudUserProfile,
  signInWithGooglePopup,
  signOutExplorer,
  subscribeToAuth,
} from './firebase';
import {
  BLOCK_DEFINITIONS,
  BlockSlug,
  BlockType,
  BlueprintSchematic,
  CharacterId,
  ChronicleEntry,
  GearId,
  HOTBAR_ORDER,
  InventoryCounts,
  MissionObjectiveKind,
  MissionProgressState,
  NavSection,
  NpcId,
  PersistedPlayerState,
  SavedRealmEntry,
  SkillId,
  TelemetryState,
  ToastMessage,
  TradeOffer,
  WorldLocationId,
} from './types/voxel';

const STORAGE_SNAPSHOTS_KEY = 'voxelcraft_saved_realms_v1';
const STORAGE_QUICK_SAVE_KEY = 'voxelcraft_world_save';
const STORAGE_PLAYER_PROGRESS_KEY = 'voxelcraft_player_progress_v2';

const INITIAL_INVENTORY: InventoryCounts = {
  grass: BLOCK_DEFINITIONS[BlockType.GRASS].initialCount,
  dirt: BLOCK_DEFINITIONS[BlockType.DIRT].initialCount,
  stone: BLOCK_DEFINITIONS[BlockType.STONE].initialCount,
  sand: BLOCK_DEFINITIONS[BlockType.SAND].initialCount,
  water: BLOCK_DEFINITIONS[BlockType.WATER].initialCount,
  wood: BLOCK_DEFINITIONS[BlockType.WOOD].initialCount,
  leaves: BLOCK_DEFINITIONS[BlockType.LEAVES].initialCount,
  snow: BLOCK_DEFINITIONS[BlockType.SNOW].initialCount,
  crystal: BLOCK_DEFINITIONS[BlockType.CRYSTAL].initialCount,
  brick: BLOCK_DEFINITIONS[BlockType.BRICK].initialCount,
  magma: BLOCK_DEFINITIONS[BlockType.MAGMA].initialCount,
};

function createDefaultPlayerState(): PersistedPlayerState {
  return {
    level: 1,
    xp: 0,
    coins: 85,
    skillPoints: 1,
    activeCharacterId: 'aiden',
    unlockedCharacters: ['aiden'],
    unlockedSkills: [],
    discoveredLocations: ['village'],
    ownedGear: ['oak-staff'],
    equippedGearId: 'oak-staff',
    inventory: { ...INITIAL_INVENTORY },
    missionStates: createInitialMissionStates(),
    stats: {
      blocksMined: 0,
      blocksPlaced: 0,
      craftedCount: 0,
      schematicsDeployed: 0,
      tradesCompleted: 0,
      npcsTalked: 0,
    },
    activeSeed: 84920481,
    worldDeltas: {},
  };
}

function hydratePlayerState(raw: Partial<PersistedPlayerState> | null | undefined): PersistedPlayerState {
  const base = createDefaultPlayerState();
  if (!raw || typeof raw !== 'object') return base;

  // Merge mission states so newly added missions always exist
  const mergedMissions: Record<string, MissionProgressState> = { ...base.missionStates };
  if (raw.missionStates && typeof raw.missionStates === 'object') {
    for (const def of MISSION_DEFINITIONS) {
      const saved = raw.missionStates[def.id];
      if (saved && typeof saved === 'object') {
        const counts: Record<string, number> = {};
        def.objectives.forEach((o) => {
          counts[o.id] = Number(saved.objectiveCounts?.[o.id] ?? 0);
        });
        mergedMissions[def.id] = {
          status: saved.status ?? mergedMissions[def.id].status,
          objectiveCounts: counts,
        };
      }
    }
  }

  const ownedGear: GearId[] = Array.isArray(raw.ownedGear) && raw.ownedGear.length > 0
    ? (Array.from(new Set(['oak-staff', ...raw.ownedGear])) as GearId[])
    : ['oak-staff'];

  const unlockedChars: CharacterId[] = Array.isArray(raw.unlockedCharacters) && raw.unlockedCharacters.length > 0
    ? (Array.from(new Set(['aiden', ...raw.unlockedCharacters])) as CharacterId[])
    : ['aiden'];

  const discovered: WorldLocationId[] = Array.isArray(raw.discoveredLocations) && raw.discoveredLocations.length > 0
    ? (Array.from(new Set(['village', ...raw.discoveredLocations])) as WorldLocationId[])
    : ['village'];

  return {
    level: typeof raw.level === 'number' && raw.level >= 1 ? raw.level : base.level,
    xp: typeof raw.xp === 'number' && raw.xp >= 0 ? raw.xp : base.xp,
    coins: typeof raw.coins === 'number' && raw.coins >= 0 ? raw.coins : base.coins,
    skillPoints: typeof raw.skillPoints === 'number' && raw.skillPoints >= 0 ? raw.skillPoints : base.skillPoints,
    activeCharacterId: unlockedChars.includes(raw.activeCharacterId as CharacterId)
      ? (raw.activeCharacterId as CharacterId)
      : 'aiden',
    unlockedCharacters: unlockedChars,
    unlockedSkills: Array.isArray(raw.unlockedSkills) ? (raw.unlockedSkills as SkillId[]) : [],
    discoveredLocations: discovered,
    ownedGear,
    equippedGearId:
      raw.equippedGearId && ownedGear.includes(raw.equippedGearId as GearId)
        ? (raw.equippedGearId as GearId)
        : 'oak-staff',
    inventory: { ...base.inventory, ...(raw.inventory ?? {}) },
    missionStates: mergedMissions,
    stats: { ...base.stats, ...(raw.stats ?? {}) },
    activeSeed: typeof raw.activeSeed === 'number' && raw.activeSeed > 0 ? raw.activeSeed : base.activeSeed,
    worldDeltas: raw.worldDeltas && typeof raw.worldDeltas === 'object' ? { ...raw.worldDeltas } : {},
  };
}

function loadInitialLocalPlayerState(): PersistedPlayerState {
  try {
    const rawV2 = localStorage.getItem(STORAGE_PLAYER_PROGRESS_KEY);
    if (rawV2) {
      return hydratePlayerState(JSON.parse(rawV2) as Partial<PersistedPlayerState>);
    }
    // Preserve legacy Turn 1 quick-save inventory & seed if present
    const legacy = localStorage.getItem(STORAGE_QUICK_SAVE_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as { inventory?: InventoryCounts; seed?: number };
      return hydratePlayerState({
        inventory: parsed.inventory,
        activeSeed: parsed.seed,
      });
    }
  } catch {
    // Fallback to clean defaults
  }
  return createDefaultPlayerState();
}

function loadLocalSnapshots(): SavedRealmEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<SavedRealmEntry>[];
    return parsed.map((item, i) => ({
      id: item.id || `local-${i}`,
      name: item.name || 'Saved Realm',
      seed: Number(item.seed || 84920481),
      savedAt: item.savedAt || 'Local',
      blockCount: Number(item.blockCount || 0),
      biome: item.biome || 'Meadowbrook Village',
      payload: item.payload,
      deltas: item.deltas,
      source: 'local',
    }));
  } catch {
    return [];
  }
}

function formatNowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(
    d.getSeconds()
  ).padStart(2, '0')}`;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<VoxelEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const cloudSaveTimerRef = useRef<number | null>(null);

  const [playerState, setPlayerState] = useState<PersistedPlayerState>(() =>
    loadInitialLocalPlayerState()
  );
  const playerStateRef = useRef(playerState);
  playerStateRef.current = playerState;

  // Navigation & Modal UI State
  const [activeSection, setActiveSection] = useState<NavSection>('realm-canvas');
  const [inventoryInitialTab, setInventoryInitialTab] = useState<'inventory' | 'trade'>('inventory');
  const [activeNpcId, setActiveNpcId] = useState<NpcId | null>(null);
  const [menuOpen, setMenuOpen] = useState(true);
  const [craftingOpen, setCraftingOpen] = useState(false);
  const [activeSlot, setActiveSlot] = useState(0);
  const [cameraMode, setCameraMode] = useState<'1st' | '3rd'>('1st');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Firebase Auth & Cloud Sync State
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudDocExists, setCloudDocExists] = useState(false);
  const cloudDocExistsRef = useRef(false);
  cloudDocExistsRef.current = cloudDocExists;
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const isHydratingCloudRef = useRef(false);

  const [localSnapshots, setLocalSnapshots] = useState<SavedRealmEntry[]>(() => loadLocalSnapshots());
  const [cloudSnapshots, setCloudSnapshots] = useState<SavedRealmEntry[]>([]);

  const [telemetry, setTelemetry] = useState<TelemetryState>({
    x: 0,
    y: 12,
    z: 4,
    headingDeg: 0,
    compassDir: 'NORTH',
    fps: 60,
    biomeName: 'Meadowbrook Village',
    currentLocationId: 'village',
    currentLocationName: 'Meadowbrook Village',
    elevationZone: 'SURFACE',
    timeLabel: '09:00',
    isDay: true,
    weather: 'clear',
    totalBlocks: 0,
    nearbyNpc: null,
  });

  const [chronicles, setChronicles] = useState<ChronicleEntry[]>([
    {
      id: 'init-1',
      timestamp: formatNowTime(),
      action: 'Realm Awakened',
      detail: 'Entered Meadowbrook Village across 6 explorable landmarks',
      icon: 'public',
    },
  ]);

  const modifiers = useMemo(
    () =>
      computeGameplayModifiers(
        playerState.activeCharacterId,
        playerState.unlockedSkills,
        playerState.equippedGearId
      ),
    [playerState.activeCharacterId, playerState.unlockedSkills, playerState.equippedGearId]
  );
  const modifiersRef = useRef(modifiers);
  modifiersRef.current = modifiers;

  const readyMissionsCount = useMemo(
    () =>
      MISSION_DEFINITIONS.filter((m) => playerState.missionStates[m.id]?.status === 'ready').length,
    [playerState.missionStates]
  );

  const activeCharacter = useMemo(
    () =>
      CHARACTER_DEFINITIONS.find((c) => c.id === playerState.activeCharacterId) ??
      CHARACTER_DEFINITIONS[0],
    [playerState.activeCharacterId]
  );

  const combinedSnapshots = useMemo(
    () => [...cloudSnapshots, ...localSnapshots],
    [cloudSnapshots, localSnapshots]
  );

  const showToast = useCallback(
    (
      message: string,
      icon = 'check_circle',
      isError = false,
      accent: ToastMessage['accent'] = 'primary'
    ) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), message, icon, isError, accent });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 2800);
    },
    []
  );

  const appendChronicle = useCallback((action: string, detail: string, icon: string) => {
    setChronicles((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: formatNowTime(),
        action,
        detail,
        icon,
      },
      ...prev.slice(0, 34),
    ]);
  }, []);

  // Helper: Apply XP + Level Ups + Auto Character Unlocks inside a state updater
  const applyProgressionUpdates = useCallback(
    (
      prev: PersistedPlayerState,
      options: {
        rawXp?: number;
        coinsDelta?: number;
        skillPointsDelta?: number;
        missionEvent?: { kind: MissionObjectiveKind; targetId?: string; amount?: number };
      }
    ): {
      next: PersistedPlayerState;
      leveledUpTo: number | null;
      newlyReadyMissions: string[];
      newlyUnlockedChars: string[];
    } => {
      let level = prev.level;
      let xp = prev.xp;
      let skillPoints = prev.skillPoints + (options.skillPointsDelta ?? 0);
      const coins = Math.max(0, prev.coins + (options.coinsDelta ?? 0));
      let leveledUpTo: number | null = null;

      if (options.rawXp && options.rawXp > 0) {
        xp += Math.round(options.rawXp * modifiersRef.current.xpMult);
        let needed = xpRequiredForLevel(level);
        while (xp >= needed && level < 100) {
          xp -= needed;
          level += 1;
          skillPoints += 1;
          leveledUpTo = level;
          needed = xpRequiredForLevel(level);
        }
      }

      // Advance matching active mission objectives
      const missionStates: Record<string, MissionProgressState> = { ...prev.missionStates };
      const newlyReadyMissions: string[] = [];

      if (options.missionEvent) {
        const { kind, targetId, amount = 1 } = options.missionEvent;
        for (const def of MISSION_DEFINITIONS) {
          const cur = missionStates[def.id];
          if (!cur || cur.status !== 'active') continue;

          let changed = false;
          const nextCounts = { ...cur.objectiveCounts };

          for (const obj of def.objectives) {
            if (obj.kind !== kind) continue;
            if (obj.targetId && obj.targetId !== targetId) continue;

            if (kind === 'discover_count') {
              const discCount = prev.discoveredLocations.length;
              if (discCount > (nextCounts[obj.id] ?? 0)) {
                nextCounts[obj.id] = Math.min(obj.targetCount, discCount);
                changed = true;
              }
            } else {
              const updatedVal = Math.min(obj.targetCount, (nextCounts[obj.id] ?? 0) + amount);
              if (updatedVal !== (nextCounts[obj.id] ?? 0)) {
                nextCounts[obj.id] = updatedVal;
                changed = true;
              }
            }
          }

          if (changed) {
            const allDone = def.objectives.every((o) => (nextCounts[o.id] ?? 0) >= o.targetCount);
            missionStates[def.id] = {
              status: allDone ? 'ready' : 'active',
              objectiveCounts: nextCounts,
            };
            if (allDone) {
              newlyReadyMissions.push(def.title);
            }
          }
        }
      }

      // Evaluate automatic character unlocks
      const unlockedCharacters = [...prev.unlockedCharacters];
      const newlyUnlockedChars: string[] = [];
      for (const char of CHARACTER_DEFINITIONS) {
        if (unlockedCharacters.includes(char.id)) continue;
        const evalRes = evaluateCharacterUnlock(char, {
          level,
          missionStates,
          discoveredLocations: prev.discoveredLocations,
          stats: prev.stats,
        });
        if (evalRes.unlocked) {
          unlockedCharacters.push(char.id);
          newlyUnlockedChars.push(char.name);
        }
      }

      return {
        next: {
          ...prev,
          level,
          xp,
          coins,
          skillPoints,
          missionStates,
          unlockedCharacters,
        },
        leveledUpTo,
        newlyReadyMissions,
        newlyUnlockedChars,
      };
    },
    []
  );

  const notifyProgressionOutcomes = useCallback(
    (leveledUpTo: number | null, newlyReadyMissions: string[], newlyUnlockedChars: string[]) => {
      if (leveledUpTo !== null) {
        soundEngine.playLevelUp();
        appendChronicle('Level Up!', `Reached Explorer Level ${leveledUpTo} (+1 Skill Point)`, 'military_tech');
        showToast(`Level ${leveledUpTo} Reached! +1 Skill Point`, 'military_tech', false, 'primary');
      } else if (newlyUnlockedChars.length > 0) {
        soundEngine.playLevelUp();
        appendChronicle('Hero Unlocked', `${newlyUnlockedChars.join(', ')} joined your roster`, 'person_add');
        showToast(`Character Unlocked: ${newlyUnlockedChars[0]}!`, 'person_add', false, 'secondary');
      } else if (newlyReadyMissions.length > 0) {
        soundEngine.playDiscovery();
        appendChronicle('Mission Ready', `Claim rewards for "${newlyReadyMissions[0]}"`, 'task_alt');
        showToast(`Mission Ready: ${newlyReadyMissions[0]}`, 'task_alt', false, 'secondary');
      }
    },
    [appendChronicle, showToast]
  );

  // Persist locally on every playerState change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PLAYER_PROGRESS_KEY, JSON.stringify(playerState));
    } catch {
      // Ignore storage quota errors
    }
  }, [playerState]);

  // Debounced Cloud Sync when signed in with Google
  useEffect(() => {
    if (!user || isHydratingCloudRef.current) return;
    if (cloudSaveTimerRef.current) {
      window.clearTimeout(cloudSaveTimerRef.current);
    }
    cloudSaveTimerRef.current = window.setTimeout(async () => {
      setCloudSyncStatus('syncing');
      try {
        await saveCloudUserProfile(user, playerStateRef.current, cloudDocExistsRef.current);
        setCloudDocExists(true);
        setCloudSyncStatus('synced');
      } catch {
        setCloudSyncStatus('error');
      }
    }, 1400);

    return () => {
      if (cloudSaveTimerRef.current) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
    };
  }, [user, playerState]);

  // Subscribe to Firebase Auth changes
  useEffect(() => {
    const unsubscribe = subscribeToAuth(async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);

      if (!firebaseUser) {
        setCloudDocExists(false);
        setCloudSnapshots([]);
        setCloudSyncStatus('idle');
        return;
      }

      setAuthError(null);
      setCloudSyncStatus('syncing');
      isHydratingCloudRef.current = true;
      try {
        const cloudProfile = await loadCloudUserProfile(firebaseUser.uid);
        if (cloudProfile) {
          const hydrated = hydratePlayerState(cloudProfile);
          setCloudDocExists(true);
          setPlayerState(hydrated);
          if (engineRef.current) {
            engineRef.current.generateNewWorld(hydrated.activeSeed, hydrated.worldDeltas);
          }
          appendChronicle(
            'Cloud Account Loaded',
            `Restored progress for ${firebaseUser.displayName || firebaseUser.email}`,
            'cloud_done'
          );
          showToast(
            `Welcome back, ${firebaseUser.displayName?.split(' ')[0] || 'Explorer'}!`,
            'cloud_done',
            false,
            'secondary'
          );
        } else {
          // First time signing in — persist current local progress to create /users/{uid}
          await saveCloudUserProfile(firebaseUser, playerStateRef.current, false);
          setCloudDocExists(true);
          appendChronicle(
            'Cloud Account Linked',
            `Synced explorer progress to ${firebaseUser.email}`,
            'cloud_upload'
          );
          showToast('Google account linked · Progress saved to cloud', 'cloud_done', false, 'primary');
        }

        const saves = await listCloudWorldSaves(firebaseUser.uid);
        setCloudSnapshots(saves);
        setCloudSyncStatus('synced');
      } catch {
        setCloudSyncStatus('error');
        showToast('Signed in — cloud sync will retry shortly', 'cloud_off', true);
      } finally {
        window.setTimeout(() => {
          isHydratingCloudRef.current = false;
        }, 250);
      }
    });

    return () => unsubscribe();
  }, [appendChronicle, showToast]);

  // Sync character, gear & skill modifiers into Three.js VoxelEngine
  useEffect(() => {
    engineRef.current?.setCharacterAndGear(
      playerState.activeCharacterId,
      playerState.equippedGearId,
      modifiers
    );
  }, [playerState.activeCharacterId, playerState.equippedGearId, modifiers]);

  const handleSelectSlot = useCallback((slotIndex: number) => {
    if (slotIndex < 0 || slotIndex >= HOTBAR_ORDER.length) return;
    setActiveSlot(slotIndex);
    const blockType = HOTBAR_ORDER[slotIndex];
    engineRef.current?.setSelectedBlock(blockType);
    soundEngine.playUiClick();
  }, []);

  // Engine callbacks
  const handleEngineBlockBreak = useCallback(
    (blockType: BlockType) => {
      const def = BLOCK_DEFINITIONS[blockType as Exclude<BlockType, BlockType.AIR>];
      if (!def) return;

      const mods = modifiersRef.current;
      const bonusYield = Math.random() < mods.miningBonusChance ? 1 : 0;
      const totalHarvest = 1 + bonusYield;
      const foundBonusCrystal =
        def.slug !== 'crystal' && mods.crystalChance > 0 && Math.random() < mods.crystalChance;
      const foundBonusCoins =
        mods.bonusCoinChance > 0 && Math.random() < mods.bonusCoinChance ? 4 : 0;

      let outcomeLevel: number | null = null;
      let outcomeMissions: string[] = [];
      let outcomeChars: string[] = [];

      setPlayerState((prev) => {
        const nextInv: InventoryCounts = {
          ...prev.inventory,
          [def.slug]: (prev.inventory[def.slug] ?? 0) + totalHarvest,
          ...(foundBonusCrystal ? { crystal: (prev.inventory.crystal ?? 0) + 1 } : {}),
        };
        const updatedBase: PersistedPlayerState = {
          ...prev,
          inventory: nextInv,
          stats: { ...prev.stats, blocksMined: prev.stats.blocksMined + 1 },
        };

        // First advance mine_any
        const step1 = applyProgressionUpdates(updatedBase, {
          rawXp: def.slug === 'crystal' ? 18 : 6,
          coinsDelta: foundBonusCoins,
          missionEvent: { kind: 'mine_any', amount: 1 },
        });
        // Then advance specific mine_block (e.g. crystal)
        const step2 = applyProgressionUpdates(step1.next, {
          missionEvent: { kind: 'mine_block', targetId: def.slug, amount: 1 },
        });

        outcomeLevel = step2.leveledUpTo ?? step1.leveledUpTo;
        outcomeMissions = [...step1.newlyReadyMissions, ...step2.newlyReadyMissions];
        outcomeChars = [...step1.newlyUnlockedChars, ...step2.newlyUnlockedChars];
        return step2.next;
      });

      if (outcomeLevel !== null || outcomeMissions.length > 0 || outcomeChars.length > 0) {
        notifyProgressionOutcomes(outcomeLevel, outcomeMissions, outcomeChars);
      } else if (foundBonusCrystal) {
        showToast(`Mined ${def.name} + Bonus Crystal Gem!`, 'diamond', false, 'secondary');
      } else if (foundBonusCoins > 0) {
        showToast(`Mined ${totalHarvest}× ${def.name} (+${foundBonusCoins} Suncoins)`, 'monetization_on', false, 'tertiary');
      } else if (bonusYield > 0) {
        showToast(`Mined ${totalHarvest}× ${def.name} (Bonus Yield!)`, 'gavel');
      } else {
        showToast(`Mined ${def.name}`, 'gavel');
      }
    },
    [applyProgressionUpdates, notifyProgressionOutcomes, showToast]
  );

  const handleEngineBlockPlace = useCallback(
    (blockType: BlockType) => {
      const def = BLOCK_DEFINITIONS[blockType as Exclude<BlockType, BlockType.AIR>];
      if (!def) return;

      let outcomeLevel: number | null = null;
      let outcomeMissions: string[] = [];
      let outcomeChars: string[] = [];

      setPlayerState((prev) => {
        const updatedBase: PersistedPlayerState = {
          ...prev,
          inventory: {
            ...prev.inventory,
            [def.slug]: Math.max(0, (prev.inventory[def.slug] ?? 0) - 1),
          },
          stats: { ...prev.stats, blocksPlaced: prev.stats.blocksPlaced + 1 },
        };
        const res = applyProgressionUpdates(updatedBase, {
          rawXp: 3,
          missionEvent: { kind: 'place_any', amount: 1 },
        });
        outcomeLevel = res.leveledUpTo;
        outcomeMissions = res.newlyReadyMissions;
        outcomeChars = res.newlyUnlockedChars;
        return res.next;
      });

      if (outcomeLevel !== null || outcomeMissions.length > 0 || outcomeChars.length > 0) {
        notifyProgressionOutcomes(outcomeLevel, outcomeMissions, outcomeChars);
      }
    },
    [applyProgressionUpdates, notifyProgressionOutcomes]
  );

  const handleInteractNpc = useCallback(
    (npcId: NpcId) => {
      setActiveNpcId(npcId);
      setCraftingOpen(false);
      const npc = NPC_DEFINITIONS[npcId];

      let outcomeLevel: number | null = null;
      let outcomeMissions: string[] = [];
      let outcomeChars: string[] = [];

      setPlayerState((prev) => {
        const updatedBase: PersistedPlayerState = {
          ...prev,
          stats: { ...prev.stats, npcsTalked: prev.stats.npcsTalked + 1 },
        };
        const res = applyProgressionUpdates(updatedBase, {
          rawXp: 5,
          missionEvent: { kind: 'talk_npc', targetId: npcId, amount: 1 },
        });
        outcomeLevel = res.leveledUpTo;
        outcomeMissions = res.newlyReadyMissions;
        outcomeChars = res.newlyUnlockedChars;
        return res.next;
      });

      if (npc) {
        appendChronicle(`Spoke with ${npc.name}`, `${npc.role} in the realm`, npc.icon);
      }
      if (outcomeLevel !== null || outcomeMissions.length > 0 || outcomeChars.length > 0) {
        notifyProgressionOutcomes(outcomeLevel, outcomeMissions, outcomeChars);
      }
    },
    [appendChronicle, applyProgressionUpdates, notifyProgressionOutcomes]
  );

  const handleDiscoverLocation = useCallback(
    (locationId: WorldLocationId) => {
      const locInfo = WORLD_LOCATIONS.find((l) => l.id === locationId);
      if (!locInfo) return;

      let wasNew = false;
      let outcomeLevel: number | null = null;
      let outcomeMissions: string[] = [];
      let outcomeChars: string[] = [];

      setPlayerState((prev) => {
        wasNew = !prev.discoveredLocations.includes(locationId);
        const nextLocations = wasNew
          ? [...prev.discoveredLocations, locationId]
          : prev.discoveredLocations;
        const base: PersistedPlayerState = {
          ...prev,
          discoveredLocations: nextLocations,
        };
        const step1 = applyProgressionUpdates(base, {
          rawXp: wasNew ? 35 : 0,
          missionEvent: { kind: 'discover_location', targetId: locationId, amount: 1 },
        });
        const step2 = applyProgressionUpdates(step1.next, {
          missionEvent: { kind: 'discover_count', amount: 1 },
        });
        outcomeLevel = step2.leveledUpTo ?? step1.leveledUpTo;
        outcomeMissions = [...step1.newlyReadyMissions, ...step2.newlyReadyMissions];
        outcomeChars = [...step1.newlyUnlockedChars, ...step2.newlyUnlockedChars];
        return step2.next;
      });

      if (wasNew) {
        soundEngine.playDiscovery();
        appendChronicle('Location Discovered', `Charted ${locInfo.name} (+35 XP)`, locInfo.icon);
        if (outcomeLevel !== null || outcomeMissions.length > 0 || outcomeChars.length > 0) {
          notifyProgressionOutcomes(outcomeLevel, outcomeMissions, outcomeChars);
        } else {
          showToast(`Discovered ${locInfo.name}! (+35 XP)`, locInfo.icon, false, 'secondary');
        }
      } else if (outcomeMissions.length > 0) {
        notifyProgressionOutcomes(outcomeLevel, outcomeMissions, outcomeChars);
      }
    },
    [appendChronicle, applyProgressionUpdates, notifyProgressionOutcomes, showToast]
  );

  const handleWorldDeltaChange = useCallback((deltas: Record<string, number>) => {
    setPlayerState((prev) => ({
      ...prev,
      worldDeltas: deltas,
    }));
  }, []);

  const callbacksRef = useRef({
    showToast,
    handleSelectSlot,
    handleEngineBlockBreak,
    handleEngineBlockPlace,
    handleInteractNpc,
    handleDiscoverLocation,
    handleWorldDeltaChange,
  });
  callbacksRef.current = {
    showToast,
    handleSelectSlot,
    handleEngineBlockBreak,
    handleEngineBlockPlace,
    handleInteractNpc,
    handleDiscoverLocation,
    handleWorldDeltaChange,
  };

  // Mount Three.js VoxelEngine once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const initialState = playerStateRef.current;
    const engine = new VoxelEngine(
      mountEl,
      {
        onTelemetry: (snap) => setTelemetry(snap),
        onBlockBreak: (blockType) => callbacksRef.current.handleEngineBlockBreak(blockType),
        onBlockPlace: (blockType) => callbacksRef.current.handleEngineBlockPlace(blockType),
        onCameraChange: (isThird) => {
          setCameraMode(isThird ? '3rd' : '1st');
          callbacksRef.current.showToast(
            isThird ? 'Camera: 3rd Person View' : 'Camera: 1st Person Perspective',
            isThird ? 'photo_camera' : 'videocam'
          );
        },
        onHotbarKey: (idx) => callbacksRef.current.handleSelectSlot(idx),
        onPointerLockChange: () => {},
        onInteractNpc: (npcId) => callbacksRef.current.handleInteractNpc(npcId),
        onDiscoverLocation: (locId) => callbacksRef.current.handleDiscoverLocation(locId),
        onWorldDeltaChange: (deltas) => callbacksRef.current.handleWorldDeltaChange(deltas),
        onToast: (msg, icon, isErr) => callbacksRef.current.showToast(msg, icon, isErr),
      },
      initialState.activeSeed,
      initialState.worldDeltas
    );

    engineRef.current = engine;
    engine.setCharacterAndGear(
      initialState.activeCharacterId,
      initialState.equippedGearId,
      modifiersRef.current
    );
    setTelemetry(engine.getTelemetrySnapshot());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync game active state with overlays & NPC modal
  useEffect(() => {
    const isPlaying = activeSection === 'realm-canvas' && !menuOpen && activeNpcId === null;
    engineRef.current?.setGameActive(isPlaying);
  }, [activeSection, menuOpen, activeNpcId]);

  // Global keyboard shortcuts (E Quick Forge, Escape close/pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'KeyE') {
        if (activeSection === 'realm-canvas' && !menuOpen && activeNpcId === null) {
          setCraftingOpen((prev) => !prev);
          soundEngine.playUiClick();
        }
      } else if (e.code === 'Escape') {
        if (activeNpcId !== null) {
          setActiveNpcId(null);
        } else if (activeSection !== 'realm-canvas') {
          setActiveSection('realm-canvas');
        } else {
          setMenuOpen((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSection, menuOpen, activeNpcId]);

  // --- Google Authentication Handlers ---
  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGooglePopup();
    } catch (error) {
      const msg = mapAuthErrorMessage(error);
      setAuthError(msg);
      showToast(msg, 'info', true);
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthError(null);
    try {
      await signOutExplorer();
      appendChronicle('Signed Out', 'Switched to local guest explorer session', 'logout');
      showToast('Signed out · Local progress kept safely', 'logout');
    } catch (error) {
      const msg = mapAuthErrorMessage(error);
      setAuthError(msg);
      showToast(msg, 'error', true);
    }
  };

  const handleManualCloudSync = async () => {
    if (!user) return;
    setCloudSyncStatus('syncing');
    try {
      await saveCloudUserProfile(user, playerStateRef.current, cloudDocExistsRef.current);
      setCloudDocExists(true);
      setCloudSyncStatus('synced');
      showToast('Progress synced to your Google account', 'cloud_done', false, 'primary');
    } catch {
      setCloudSyncStatus('error');
      showToast('Cloud sync failed — local save is safe', 'cloud_off', true);
    }
  };

  // --- Mission Handlers ---
  const handleAcceptMission = (missionId: string) => {
    const def = MISSION_DEFINITIONS.find((m) => m.id === missionId);
    if (!def) return;
    soundEngine.playUiClick();

    setPlayerState((prev) => {
      const counts: Record<string, number> = {};
      def.objectives.forEach((o) => {
        if (o.kind === 'discover_location' && o.targetId) {
          counts[o.id] = prev.discoveredLocations.includes(o.targetId as WorldLocationId) ? 1 : 0;
        } else if (o.kind === 'discover_count') {
          counts[o.id] = Math.min(o.targetCount, prev.discoveredLocations.length);
        } else {
          counts[o.id] = 0;
        }
      });
      const alreadyDone = def.objectives.every((o) => (counts[o.id] ?? 0) >= o.targetCount);
      return {
        ...prev,
        missionStates: {
          ...prev.missionStates,
          [missionId]: {
            status: alreadyDone ? 'ready' : 'active',
            objectiveCounts: counts,
          },
        },
      };
    });

    appendChronicle('Mission Accepted', def.title, 'assignment');
    showToast(`Mission Accepted: ${def.title}`, 'assignment', false, 'secondary');
  };

  const handleClaimMission = (missionId: string) => {
    const def = MISSION_DEFINITIONS.find((m) => m.id === missionId);
    if (!def) return;

    let outcomeLevel: number | null = null;
    let outcomeChars: string[] = [];

    setPlayerState((prev) => {
      const current = prev.missionStates[missionId];
      if (!current || current.status !== 'ready') return prev;

      const nextInv = { ...prev.inventory };
      if (def.rewards.items) {
        (Object.entries(def.rewards.items) as [BlockSlug, number][]).forEach(([slug, qty]) => {
          nextInv[slug] = (nextInv[slug] ?? 0) + qty;
        });
      }

      const nextOwnedGear = [...prev.ownedGear];
      if (def.rewards.gearUnlock && !nextOwnedGear.includes(def.rewards.gearUnlock)) {
        nextOwnedGear.push(def.rewards.gearUnlock);
      }

      const completedBase: PersistedPlayerState = {
        ...prev,
        inventory: nextInv,
        ownedGear: nextOwnedGear,
        missionStates: {
          ...prev.missionStates,
          [missionId]: { ...current, status: 'completed' },
        },
      };

      const res = applyProgressionUpdates(completedBase, {
        rawXp: def.rewards.xp,
        coinsDelta: def.rewards.coins,
        skillPointsDelta: def.rewards.skillPoints ?? 0,
      });

      outcomeLevel = res.leveledUpTo;
      outcomeChars = res.newlyUnlockedChars;
      return res.next;
    });

    soundEngine.playLevelUp();
    appendChronicle(
      'Mission Completed',
      `${def.title} (+${def.rewards.xp} XP, +${def.rewards.coins} Suncoins)`,
      'emoji_events'
    );
    if (outcomeLevel !== null || outcomeChars.length > 0) {
      notifyProgressionOutcomes(outcomeLevel, [], outcomeChars);
    } else {
      showToast(
        `Claimed "${def.title}" (+${def.rewards.coins} Suncoins!)`,
        'emoji_events',
        false,
        'tertiary'
      );
    }
  };

  // --- Character & Skill Handlers ---
  const handleSelectCharacter = (charId: CharacterId) => {
    const char = CHARACTER_DEFINITIONS.find((c) => c.id === charId);
    if (!char) return;
    setPlayerState((prev) => {
      if (!prev.unlockedCharacters.includes(charId)) return prev;
      return { ...prev, activeCharacterId: charId };
    });
    soundEngine.playUiClick();
    appendChronicle('Explorer Switched', `Active character: ${char.name} (${char.title})`, char.icon);
    showToast(`Playing as ${char.name} — ${char.title}`, char.icon, false, 'primary');
  };

  const handleUnlockSkill = (skillId: SkillId) => {
    const skill = SKILL_DEFINITIONS.find((s) => s.id === skillId);
    if (!skill) return;

    const current = playerStateRef.current;
    if (current.unlockedSkills.includes(skillId)) return;
    if (skill.prerequisiteSkillId && !current.unlockedSkills.includes(skill.prerequisiteSkillId)) {
      showToast('Unlock the prerequisite tier first', 'lock', true);
      return;
    }
    if (current.level < skill.minLevel) {
      showToast(`Reach Level ${skill.minLevel} to unlock ${skill.name}`, 'lock', true);
      return;
    }
    if (current.skillPoints < skill.cost) {
      showToast('Not enough Skill Points', 'error', true);
      return;
    }

    setPlayerState((prev) => ({
      ...prev,
      skillPoints: prev.skillPoints - skill.cost,
      unlockedSkills: [...prev.unlockedSkills, skillId],
    }));

    soundEngine.playLevelUp();
    appendChronicle('Skill Unlocked', `${skill.name}: ${skill.effectSummary}`, skill.icon);
    showToast(`Skill Learned: ${skill.name}!`, skill.icon, false, 'secondary');
  };

  // --- Gear & Trading Handlers ---
  const handleEquipGear = (gearId: GearId) => {
    const gear = GEAR_ITEMS[gearId];
    if (!gear) return;
    setPlayerState((prev) => {
      if (!prev.ownedGear.includes(gearId)) return prev;
      return { ...prev, equippedGearId: gearId };
    });
    soundEngine.playUiClick();
    showToast(`Equipped ${gear.name} (Protected)`, gear.icon, false, 'secondary');
  };

  const handleConfirmTrade = (offer: TradeOffer, adjustedCoins: number) => {
    const cur = playerStateRef.current;

    if (offer.kind === 'gear' && offer.gearId) {
      if (cur.ownedGear.includes(offer.gearId)) {
        showToast('You already own this protected gear', 'shield', true);
        return;
      }
      if (cur.coins < adjustedCoins) {
        showToast('Not enough Suncoins for this gear', 'error', true);
        return;
      }
    } else if (offer.direction === 'buy') {
      if (cur.coins < adjustedCoins) {
        showToast('Not enough Suncoins', 'error', true);
        return;
      }
    } else if (offer.direction === 'sell' && offer.blockSlug) {
      if ((cur.inventory[offer.blockSlug] ?? 0) < offer.quantity) {
        showToast(`Need ${offer.quantity}× ${offer.blockSlug} to sell`, 'error', true);
        return;
      }
    }

    let outcomeLevel: number | null = null;
    let outcomeMissions: string[] = [];
    let outcomeChars: string[] = [];

    setPlayerState((prev) => {
      let nextCoins = prev.coins;
      const nextInv = { ...prev.inventory };
      const nextOwnedGear = [...prev.ownedGear];
      let nextEquipped = prev.equippedGearId;

      if (offer.kind === 'gear' && offer.gearId) {
        nextCoins = Math.max(0, nextCoins - adjustedCoins);
        if (!nextOwnedGear.includes(offer.gearId)) {
          nextOwnedGear.push(offer.gearId);
        }
        nextEquipped = offer.gearId;
      } else if (offer.direction === 'buy' && offer.blockSlug) {
        nextCoins = Math.max(0, nextCoins - adjustedCoins);
        nextInv[offer.blockSlug] = (nextInv[offer.blockSlug] ?? 0) + offer.quantity;
      } else if (offer.direction === 'sell' && offer.blockSlug) {
        nextCoins += adjustedCoins;
        nextInv[offer.blockSlug] = Math.max(0, (nextInv[offer.blockSlug] ?? 0) - offer.quantity);
      }

      const tradedBase: PersistedPlayerState = {
        ...prev,
        coins: nextCoins,
        inventory: nextInv,
        ownedGear: nextOwnedGear,
        equippedGearId: nextEquipped,
        stats: { ...prev.stats, tradesCompleted: prev.stats.tradesCompleted + 1 },
      };

      const res = applyProgressionUpdates(tradedBase, {
        rawXp: 20,
        missionEvent: { kind: 'complete_trade', amount: 1 },
      });
      outcomeLevel = res.leveledUpTo;
      outcomeMissions = res.newlyReadyMissions;
      outcomeChars = res.newlyUnlockedChars;
      return res.next;
    });

    soundEngine.playTrade();
    appendChronicle(
      offer.direction === 'buy' ? 'Purchased at Market' : 'Sold at Market',
      `${offer.quantity}× ${offer.title} (${offer.direction === 'buy' ? '-' : '+'}${adjustedCoins} Suncoins)`,
      'storefront'
    );

    if (outcomeLevel !== null || outcomeMissions.length > 0 || outcomeChars.length > 0) {
      notifyProgressionOutcomes(outcomeLevel, outcomeMissions, outcomeChars);
    } else {
      showToast(
        offer.direction === 'buy'
          ? `Acquired ${offer.quantity}× ${offer.title}`
          : `Sold ${offer.quantity}× ${offer.title} (+${adjustedCoins} Suncoins)`,
        'storefront',
        false,
        'tertiary'
      );
    }
  };

  // --- Crafting & Schematics Handlers ---
  const handleCraftRecipe = (recipeId: 'wood-to-brick' | 'sand-to-crystal' | 'crystal-beacon') => {
    const inv = playerStateRef.current.inventory;
    const bonus = modifiersRef.current.craftBonus;

    let outcomeLevel: number | null = null;
    let outcomeMissions: string[] = [];
    let outcomeChars: string[] = [];

    if (recipeId === 'wood-to-brick') {
      if (inv.wood < 2) {
        showToast('Need 2 Hardwood Timber to forge', 'error', true);
        return;
      }
      const produced = 4 + bonus;
      setPlayerState((prev) => {
        const base: PersistedPlayerState = {
          ...prev,
          inventory: { ...prev.inventory, wood: prev.inventory.wood - 2, brick: prev.inventory.brick + produced },
          stats: { ...prev.stats, craftedCount: prev.stats.craftedCount + produced },
        };
        const res = applyProgressionUpdates(base, {
          rawXp: 16,
          missionEvent: { kind: 'craft_any', amount: 1 },
        });
        outcomeLevel = res.leveledUpTo;
        outcomeMissions = res.newlyReadyMissions;
        outcomeChars = res.newlyUnlockedChars;
        return res.next;
      });
      soundEngine.playCraft();
      appendChronicle('Synthesized Bricks', `Forged ${produced} Refined Bricks from 2 Timber`, 'build');
      if (outcomeLevel !== null || outcomeMissions.length > 0 || outcomeChars.length > 0) {
        notifyProgressionOutcomes(outcomeLevel, outcomeMissions, outcomeChars);
      } else {
        showToast(`Synthesized ${produced} Refined Bricks`, 'build');
      }
    } else if (recipeId === 'sand-to-crystal') {
      if (inv.sand < 4) {
        showToast('Need 4 Golden Sand to forge', 'error', true);
        return;
      }
      const produced = 1 + bonus;
      setPlayerState((prev) => {
        const base: PersistedPlayerState = {
          ...prev,
          inventory: { ...prev.inventory, sand: prev.inventory.sand - 4, crystal: prev.inventory.crystal + produced },
          stats: { ...prev.stats, craftedCount: prev.stats.craftedCount + produced },
        };
        const res = applyProgressionUpdates(base, {
          rawXp: 24,
          missionEvent: { kind: 'craft_any', amount: 1 },
        });
        outcomeLevel = res.leveledUpTo;
        outcomeMissions = res.newlyReadyMissions;
        outcomeChars = res.newlyUnlockedChars;
        return res.next;
      });
      soundEngine.playCraft();
      appendChronicle('Forged Crystal Gem', `Fused 4 Sand into ${produced} Crystal Gem(s)`, 'diamond');
      if (outcomeLevel !== null || outcomeMissions.length > 0 || outcomeChars.length > 0) {
        notifyProgressionOutcomes(outcomeLevel, outcomeMissions, outcomeChars);
      } else {
        showToast(`Forged ${produced} Luminescent Crystal`, 'diamond', false, 'secondary');
      }
    } else if (recipeId === 'crystal-beacon') {
      if (inv.crystal < 1) {
        showToast('Need 1 Crystal Gem to deploy Beacon', 'error', true);
        return;
      }
      const beaconBlueprint = BLUEPRINT_SCHEMATICS.find((b) => b.id === 'crystal-shrine');
      if (beaconBlueprint && engineRef.current) {
        const res = engineRef.current.deploySchematic(beaconBlueprint);
        const deltas = engineRef.current.getWorldDeltas();
        setPlayerState((prev) => {
          const base: PersistedPlayerState = {
            ...prev,
            inventory: { ...prev.inventory, crystal: prev.inventory.crystal - 1 },
            worldDeltas: deltas,
            stats: {
              ...prev.stats,
              craftedCount: prev.stats.craftedCount + 1,
              schematicsDeployed: prev.stats.schematicsDeployed + 1,
            },
          };
          const s1 = applyProgressionUpdates(base, {
            rawXp: 30,
            missionEvent: { kind: 'craft_any', amount: 1 },
          });
          const s2 = applyProgressionUpdates(s1.next, {
            missionEvent: { kind: 'deploy_schematic', amount: 1 },
          });
          outcomeLevel = s2.leveledUpTo ?? s1.leveledUpTo;
          outcomeMissions = [...s1.newlyReadyMissions, ...s2.newlyReadyMissions];
          outcomeChars = [...s1.newlyUnlockedChars, ...s2.newlyUnlockedChars];
          return s2.next;
        });
        appendChronicle('Beacon Deployed', `Crystal Shrine constructed at X:${res.x} Z:${res.z}`, 'flare');
        if (outcomeLevel !== null || outcomeMissions.length > 0 || outcomeChars.length > 0) {
          notifyProgressionOutcomes(outcomeLevel, outcomeMissions, outcomeChars);
        } else {
          showToast(`Deployed Beacon Shrine at X:${res.x} Z:${res.z}`, 'flare');
        }
      }
    }
  };

  const handleDeploySchematic = (schematic: BlueprintSchematic) => {
    if (!engineRef.current) return;
    const adjustedCost = getAdjustedSchematicCost(schematic.cost, modifiers.schematicDiscount);
    const costEntries = Object.entries(adjustedCost) as [keyof InventoryCounts, number][];
    const canAfford = costEntries.every(
      ([slug, amt]) => (playerState.inventory[slug] ?? 0) >= amt
    );
    if (!canAfford) {
      showToast('Insufficient materials for schematic', 'error', true);
      return;
    }

    const deployed = engineRef.current.deploySchematic(schematic);
    const deltas = engineRef.current.getWorldDeltas();

    let outcomeLevel: number | null = null;
    let outcomeMissions: string[] = [];
    let outcomeChars: string[] = [];

    setPlayerState((prev) => {
      const nextInv = { ...prev.inventory };
      costEntries.forEach(([slug, amt]) => {
        nextInv[slug] = Math.max(0, (nextInv[slug] ?? 0) - amt);
      });
      const base: PersistedPlayerState = {
        ...prev,
        inventory: nextInv,
        worldDeltas: deltas,
        stats: { ...prev.stats, schematicsDeployed: prev.stats.schematicsDeployed + 1 },
      };
      const res = applyProgressionUpdates(base, {
        rawXp: 40,
        missionEvent: { kind: 'deploy_schematic', amount: 1 },
      });
      outcomeLevel = res.leveledUpTo;
      outcomeMissions = res.newlyReadyMissions;
      outcomeChars = res.newlyUnlockedChars;
      return res.next;
    });

    setActiveSection('realm-canvas');
    setMenuOpen(false);
    appendChronicle(
      `Built ${schematic.name}`,
      `Placed ${deployed.placed} blocks at X:${deployed.x} Y:${deployed.y} Z:${deployed.z}`,
      schematic.icon
    );
    if (outcomeLevel !== null || outcomeMissions.length > 0 || outcomeChars.length > 0) {
      notifyProgressionOutcomes(outcomeLevel, outcomeMissions, outcomeChars);
    } else {
      showToast(`Deployed ${schematic.name} (+40 XP)`, schematic.icon);
    }
  };

  // --- World, Weather & Snapshot Handlers ---
  const handleEnterRealm = () => {
    setActiveSection('realm-canvas');
    setMenuOpen(false);
    setActiveNpcId(null);
    engineRef.current?.setGameActive(true);
    engineRef.current?.requestPointerLock();
    soundEngine.playUiClick();
    showToast('Voxel Realm Active · Press [T] near villagers to talk', 'sports_esports');
  };

  const handleGenerateNewSeed = (seed?: number, label?: string) => {
    const newSeed = engineRef.current?.generateNewWorld(seed) ?? 84920481;
    setPlayerState((prev) => ({
      ...prev,
      activeSeed: newSeed,
      worldDeltas: {},
    }));
    appendChronicle('Terrain Generated', `${label ? `${label} · ` : ''}Seed #${newSeed}`, 'casino');
    showToast(`Generated ${label ?? `Seed #${newSeed}`}`, 'cached');
  };

  const handleSaveWorld = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    try {
      const deltas = engine.getWorldDeltas();
      const updatedState: PersistedPlayerState = {
        ...playerStateRef.current,
        worldDeltas: deltas,
      };
      localStorage.setItem(STORAGE_PLAYER_PROGRESS_KEY, JSON.stringify(updatedState));
      localStorage.setItem(
        STORAGE_QUICK_SAVE_KEY,
        JSON.stringify({
          worldJson: engine.exportWorldJson(),
          inventory: updatedState.inventory,
          seed: updatedState.activeSeed,
        })
      );

      if (user) {
        setCloudSyncStatus('syncing');
        await saveCloudUserProfile(user, updatedState, cloudDocExistsRef.current);
        setCloudDocExists(true);
        setCloudSyncStatus('synced');
        appendChronicle('Cloud & Local Save', `Synced Seed #${updatedState.activeSeed}`, 'cloud_done');
        showToast('Saved to LocalStorage & Google Cloud', 'cloud_done', false, 'primary');
      } else {
        appendChronicle('Progress Saved', `Saved Seed #${updatedState.activeSeed} locally`, 'save');
        showToast('Progress & World Saved Locally', 'save');
      }
    } catch {
      showToast('Saved locally — cloud sync unavailable', 'save');
    }
  };

  const handleExportWorld = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const json = engine.exportWorldJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `voxelcraft_realm_${playerState.activeSeed}_${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    appendChronicle('Realm Exported', `Downloaded .json snapshot (${telemetry.totalBlocks} voxels)`, 'file_download');
    showToast('Realm file exported (.json)', 'file_download');
  };

  const handleImportWorld = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result ?? '');
      const ok = engineRef.current?.importWorldJson(content) ?? false;
      if (ok && engineRef.current) {
        const importedSeed = engineRef.current.getCurrentSeed();
        const deltas = engineRef.current.getWorldDeltas();
        setPlayerState((prev) => ({ ...prev, activeSeed: importedSeed, worldDeltas: deltas }));
        appendChronicle('Realm Imported', `Loaded ${file.name} (Seed #${importedSeed})`, 'file_upload');
        showToast(`Imported world: ${file.name}`, 'file_upload');
      } else {
        showToast('Invalid JSON realm file', 'error', true);
      }
    };
    reader.readAsText(file);
  };

  const handleSaveSnapshot = async (name: string) => {
    if (!engineRef.current) return;
    const deltas = engineRef.current.getWorldDeltas();
    const payload = engineRef.current.exportWorldJson();
    const id = `realm_${Date.now()}`;
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const localEntry: SavedRealmEntry = {
      id,
      name,
      seed: playerState.activeSeed,
      savedAt: timeStr,
      blockCount: telemetry.totalBlocks,
      biome: telemetry.currentLocationName,
      payload,
      deltas,
      source: 'local',
    };

    const nextLocal = [localEntry, ...localSnapshots];
    setLocalSnapshots(nextLocal);
    try {
      localStorage.setItem(STORAGE_SNAPSHOTS_KEY, JSON.stringify(nextLocal));
    } catch {
      // Ignore quota errors
    }

    if (user) {
      try {
        // Ensure parent user profile exists first (Master Gate)
        if (!cloudDocExistsRef.current) {
          await saveCloudUserProfile(user, playerStateRef.current, false);
          setCloudDocExists(true);
        }
        await createCloudWorldSave(user.uid, id, {
          name,
          seed: playerState.activeSeed,
          biome: telemetry.currentLocationName,
          blockCount: telemetry.totalBlocks,
          deltas,
        });
        const saves = await listCloudWorldSaves(user.uid);
        setCloudSnapshots(saves);
        showToast(`Archived "${name}" to Cloud & Local`, 'cloud_done');
      } catch {
        showToast(`Archived "${name}" locally`, 'save');
      }
    } else {
      showToast(`Archived "${name}" locally`, 'save');
    }

    appendChronicle('Snapshot Archived', `Saved "${name}" (${telemetry.totalBlocks} voxels)`, 'save');
  };

  const handleLoadSnapshot = (entry: SavedRealmEntry) => {
    const engine = engineRef.current;
    if (!engine) return;

    let ok = false;
    if (entry.deltas) {
      engine.generateNewWorld(entry.seed, entry.deltas);
      ok = true;
    } else if (entry.payload) {
      ok = engine.importWorldJson(entry.payload);
    }

    if (ok) {
      setPlayerState((prev) => ({
        ...prev,
        activeSeed: engine.getCurrentSeed(),
        worldDeltas: engine.getWorldDeltas(),
      }));
      setActiveSection('realm-canvas');
      setMenuOpen(false);
      appendChronicle('Snapshot Restored', `Loaded "${entry.name}"`, 'folder_open');
      showToast(`Loaded "${entry.name}"`, 'check_circle');
    } else {
      showToast('Failed to load snapshot', 'error', true);
    }
  };

  const handleDeleteSnapshot = async (entry: SavedRealmEntry) => {
    if (entry.source === 'cloud' && user) {
      try {
        await deleteCloudWorldSave(user.uid, entry.id);
        setCloudSnapshots((prev) => prev.filter((s) => s.id !== entry.id));
        showToast('Cloud snapshot deleted', 'delete');
      } catch {
        showToast('Could not delete cloud snapshot', 'error', true);
      }
    } else {
      const updated = localSnapshots.filter((r) => r.id !== entry.id);
      setLocalSnapshots(updated);
      try {
        localStorage.setItem(STORAGE_SNAPSHOTS_KEY, JSON.stringify(updated));
      } catch {
        // Ignore
      }
      showToast('Local snapshot removed', 'delete');
    }
  };

  const handleCycleWeather = () => {
    const next = engineRef.current?.cycleWeather();
    if (next) {
      soundEngine.playUiClick();
      showToast(`Weather changed to ${next.toUpperCase()}`, 'cloud', false, 'secondary');
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEngine.setEnabled(next);
    if (next) {
      soundEngine.playUiClick();
      showToast('Procedural Audio: Active', 'volume_up');
    } else {
      showToast('Audio Muted', 'volume_off');
    }
  };

  const handleFastTravel = (locationId: WorldLocationId) => {
    engineRef.current?.teleportToLocation(locationId);
    setActiveSection('realm-canvas');
    setMenuOpen(false);
    const loc = WORLD_LOCATIONS.find((l) => l.id === locationId);
    soundEngine.playDiscovery();
    if (loc) {
      showToast(`Traveled to ${loc.name}`, loc.icon, false, 'secondary');
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0d150c] text-[#dbe6d5] flex flex-col">
      <TopHeader
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          setActiveNpcId(null);
          if (sec !== 'realm-canvas') {
            setCraftingOpen(false);
          }
          if (sec === 'inventory-trade') {
            setInventoryInitialTab('inventory');
          }
          soundEngine.playUiClick();
        }}
        coins={playerState.coins}
        level={playerState.level}
        readyMissionsCount={readyMissionsCount}
        unspentSkillPoints={playerState.skillPoints}
        user={user}
        authLoading={authLoading}
        onQuickGoogleSignIn={handleGoogleSignIn}
      />

      <main className="w-full pt-16 flex-1 flex flex-col bg-[#0d150c]">
        <div className="relative w-full h-[calc(100vh-4rem)] select-none overflow-hidden bg-[#081007]">
          {/* Dedicated Isolated Three.js Canvas Mount */}
          <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

          {/* Active Gameplay HUD */}
          <HudOverlay
            telemetry={telemetry}
            currentSeed={playerState.activeSeed}
            level={playerState.level}
            xp={playerState.xp}
            coins={playerState.coins}
            skillPoints={playerState.skillPoints}
            activeSlot={activeSlot}
            inventory={playerState.inventory}
            missionStates={playerState.missionStates}
            cameraMode={cameraMode}
            soundEnabled={soundEnabled}
            craftingOpen={craftingOpen}
            toast={toast}
            onSelectSlot={handleSelectSlot}
            onToggleCamera={() => engineRef.current?.toggleCameraMode()}
            onToggleSound={handleToggleSound}
            onCycleWeather={handleCycleWeather}
            onOpenMenu={() => setMenuOpen(true)}
            onOpenMissions={() => {
              setActiveSection('missions');
              soundEngine.playUiClick();
            }}
            onInteractNpc={handleInteractNpc}
            onSaveWorld={handleSaveWorld}
            onExportWorld={handleExportWorld}
            onImportWorld={handleImportWorld}
            onToggleCrafting={() => setCraftingOpen((prev) => !prev)}
            onCraftRecipe={handleCraftRecipe}
            onTouchMove={(fx, fz) => engineRef.current?.setTouchMove(fx, fz)}
            onTouchJump={() => engineRef.current?.jump()}
            onTouchPlace={() => engineRef.current?.triggerPlace()}
            onTouchBreak={() => engineRef.current?.triggerBreak()}
          />

          {/* Initial / Pause Menu Modal */}
          <RealmModal
            isOpen={activeSection === 'realm-canvas' && menuOpen && activeNpcId === null}
            currentSeed={playerState.activeSeed}
            totalBlocks={telemetry.totalBlocks}
            level={playerState.level}
            activeCharacterName={activeCharacter.name}
            user={user}
            onEnterRealm={handleEnterRealm}
            onGenerateNewSeed={() => handleGenerateNewSeed()}
            onOpenProfile={() => {
              setActiveSection('profile');
              setMenuOpen(false);
            }}
          />

          {/* NPC Dialogue & Activity Modal */}
          <NpcDialogueModal
            npcId={activeNpcId}
            missionStates={playerState.missionStates}
            onClose={() => setActiveNpcId(null)}
            onAcceptMission={handleAcceptMission}
            onClaimMission={handleClaimMission}
            onOpenTrade={() => {
              setActiveNpcId(null);
              setInventoryInitialTab('trade');
              setActiveSection('inventory-trade');
            }}
          />

          {/* Mission Log Modal */}
          <MissionsModal
            isOpen={activeSection === 'missions'}
            missionStates={playerState.missionStates}
            onClose={() => setActiveSection('realm-canvas')}
            onAcceptMission={handleAcceptMission}
            onClaimMission={handleClaimMission}
          />

          {/* Character Selection & Unlocks Modal */}
          <CharactersModal
            isOpen={activeSection === 'characters'}
            activeCharacterId={playerState.activeCharacterId}
            unlockedCharacters={playerState.unlockedCharacters}
            level={playerState.level}
            missionStates={playerState.missionStates}
            discoveredLocations={playerState.discoveredLocations}
            stats={playerState.stats}
            onSelectCharacter={handleSelectCharacter}
            onClose={() => setActiveSection('realm-canvas')}
          />

          {/* Skill Tree Modal */}
          <SkillsModal
            isOpen={activeSection === 'skills'}
            level={playerState.level}
            skillPoints={playerState.skillPoints}
            unlockedSkills={playerState.unlockedSkills}
            onUnlockSkill={handleUnlockSkill}
            onClose={() => setActiveSection('realm-canvas')}
          />

          {/* Inventory, Protected Gear & Trading Post Modal */}
          <InventoryTradeModal
            isOpen={activeSection === 'inventory-trade'}
            initialTab={inventoryInitialTab}
            coins={playerState.coins}
            inventory={playerState.inventory}
            ownedGear={playerState.ownedGear}
            equippedGearId={playerState.equippedGearId}
            tradeDiscount={modifiers.tradeDiscount}
            craftBonus={modifiers.craftBonus}
            onEquipGear={handleEquipGear}
            onConfirmTrade={handleConfirmTrade}
            onCraftRecipe={handleCraftRecipe}
            onClose={() => setActiveSection('realm-canvas')}
          />

          {/* World Archives & Blueprint Schematics Modal */}
          <WorldArchivesModal
            isOpen={activeSection === 'world-catalog'}
            currentSeed={playerState.activeSeed}
            savedRealms={combinedSnapshots}
            inventory={playerState.inventory}
            schematicDiscount={modifiers.schematicDiscount}
            isSignedIn={Boolean(user)}
            onClose={() => setActiveSection('realm-canvas')}
            onLoadCuratedSeed={(seed, name) => {
              handleGenerateNewSeed(seed, name);
              setActiveSection('realm-canvas');
              setMenuOpen(false);
            }}
            onSaveSnapshot={handleSaveSnapshot}
            onLoadSnapshot={handleLoadSnapshot}
            onDeleteSnapshot={handleDeleteSnapshot}
            onExportWorld={handleExportWorld}
            onDeploySchematic={handleDeploySchematic}
          />

          {/* Explorer Profile, World Atlas & Google Account Modal */}
          <ProfileModal
            isOpen={activeSection === 'profile'}
            user={user}
            authLoading={authLoading}
            signingIn={signingIn}
            authError={authError}
            cloudSyncStatus={cloudSyncStatus}
            level={playerState.level}
            xp={playerState.xp}
            coins={playerState.coins}
            skillPoints={playerState.skillPoints}
            activeCharacterId={playerState.activeCharacterId}
            equippedGearId={playerState.equippedGearId}
            discoveredLocations={playerState.discoveredLocations}
            stats={playerState.stats}
            telemetry={telemetry}
            currentSeed={playerState.activeSeed}
            chronicles={chronicles}
            onSignInWithGoogle={handleGoogleSignIn}
            onSignOut={handleGoogleSignOut}
            onSyncNow={handleManualCloudSync}
            onFastTravel={handleFastTravel}
            onClose={() => setActiveSection('realm-canvas')}
          />
        </div>
      </main>

      <footer className="w-full bg-[#081007] border-t border-[#3c4b39]/40 py-3.5 px-6">
        <div
          className="w-full flex flex-col sm:flex-row items-center justify-between gap-2 text-[#bbcbb5] text-[11px]"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[#7cff7b] font-bold">VOXELCRAFT</span>
            <span className="text-[#3c4b39]">|</span>
            <span>WASD Move · Left-Click Mine · Right-Click Place · T Talk NPC · E Forge · F Camera</span>
          </div>
          <p className="tracking-wider uppercase text-[#869580]">
            VoxelCraft Adventure Sandbox
          </p>
        </div>
      </footer>
    </div>
  );
}
