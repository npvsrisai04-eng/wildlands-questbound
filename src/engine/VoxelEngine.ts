import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CHARACTER_DEFINITIONS,
  GEAR_ITEMS,
  NPC_DEFINITIONS,
  WORLD_LOCATIONS,
} from '../data/gameContent';
import {
  BLOCK_DEFINITIONS,
  BlockType,
  BlueprintSchematic,
  CharacterId,
  GameplayModifiers,
  GearId,
  NearbyNpcInfo,
  NpcId,
  TelemetryState,
  WeatherType,
  WorldLocationId,
} from '../types/voxel';
import { soundEngine } from './audio';
import { createBlockMaterials, MaterialBundle } from './textures';
import {
  generateProceduralWorld,
  getBiomeNameAt,
  getLocationAt,
  makeKey,
  NpcSpawnPoint,
  parseKey,
  SurfacePropPoint,
  WATER_LEVEL,
  WORLD_HALF_SIZE,
} from './worldGen';

// Pre-allocated math helpers for zero GC inside the render loop
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _inputDir = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _colorTmp = new THREE.Color();
const _dayColor = new THREE.Color(0x78c0f0);
const _duskColor = new THREE.Color(0xf09d6e);
const _nightColor = new THREE.Color(0x0b1528);
const _rainSkyColor = new THREE.Color(0x4b6274);
const _snowSkyColor = new THREE.Color(0x9fb8cc);
const _mistSkyColor = new THREE.Color(0xaec8b9);
const _skyWork = new THREE.Color();
const _centerNDC = new THREE.Vector2(0, 0);

interface ParticleItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface CreatureItem {
  group: THREE.Group;
  legs: THREE.Mesh[];
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  walkTimer: number;
  speed: number;
  kind: 'sheep' | 'fox' | 'deer' | 'bird';
  baseAltitude?: number;
}

interface NpcRuntimeItem {
  id: NpcId;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  beaconRing: THREE.Mesh;
  arms: [THREE.Mesh, THREE.Mesh];
  legs: [THREE.Mesh, THREE.Mesh];
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  patrolRadius: number;
  walkTimer: number;
  speed: number;
}

export interface VoxelEngineCallbacks {
  onTelemetry: (telemetry: TelemetryState) => void;
  onBlockBreak: (blockType: BlockType) => void;
  onBlockPlace: (blockType: BlockType) => void;
  onCameraChange: (isThirdPerson: boolean) => void;
  onHotbarKey: (slotIndex: number) => void;
  onPointerLockChange: (locked: boolean) => void;
  onInteractNpc: (npcId: NpcId) => void;
  onDiscoverLocation: (locationId: WorldLocationId) => void;
  onWorldDeltaChange: (deltas: Record<string, number>) => void;
  onToast: (message: string, icon: string, isError?: boolean) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class VoxelEngine {
  private container: HTMLElement;
  private callbacks: VoxelEngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;
  private materialBundle: MaterialBundle;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private playerAuraLight: THREE.PointLight;
  private lanternLights: THREE.PointLight[] = [];
  private sunDisc: THREE.Mesh;
  private cloudsGroup: THREE.Group;
  private propsGroup: THREE.Group;

  // Weather precipitation particles
  private weather: WeatherType = 'clear';
  private weatherTimer = 0;
  private weatherPoints: THREE.Points;
  private weatherPositions: Float32Array;
  private weatherMaterial: THREE.PointsMaterial;

  // Player avatar (rebuilt when active character or gear changes)
  private avatarGroup: THREE.Group;
  private avatarLimbs: { armL: THREE.Mesh; armR: THREE.Mesh; legL: THREE.Mesh; legR: THREE.Mesh };
  private selectOutline: THREE.LineSegments;

  private boxGeo: THREE.BoxGeometry;
  private partGeo: THREE.BoxGeometry;

  private worldData = new Map<string, BlockType>();
  private baseWorldData = new Map<string, BlockType>();
  private worldDeltas: Record<string, number> = {};
  private instancedMeshes = new Map<Exclude<BlockType, BlockType.AIR>, THREE.InstancedMesh>();
  private activeRayTargets: THREE.InstancedMesh[] = [];

  private creatures: CreatureItem[] = [];
  private npcs: NpcRuntimeItem[] = [];
  private npcHitMeshes: THREE.Mesh[] = [];
  private particles: ParticleItem[] = [];
  private particleMaterials = new Map<number, THREE.MeshStandardMaterial>();

  private keys: Record<string, boolean> = {};
  private raycaster = new THREE.Raycaster();
  private targetVoxel: { x: number; y: number; z: number; nx: number; ny: number; nz: number } | null =
    null;

  private player = {
    position: new THREE.Vector3(0, 11, 3),
    velocity: new THREE.Vector3(),
    pitch: -0.1,
    yaw: 0.25,
    height: 1.65,
    onGround: false,
    selectedBlock: BlockType.GRASS as Exclude<BlockType, BlockType.AIR>,
    isThirdPerson: false,
    baseSpeed: 6.2,
    baseJumpForce: 8.6,
    gravity: 24.0,
  };

  private activeCharacterId: CharacterId = 'aiden';
  private equippedGearId: GearId | '' = 'oak-staff';
  private modifiers: GameplayModifiers = {
    speedMult: 1.1,
    jumpMult: 1.0,
    reachBonus: 0.4,
    miningBonusChance: 0.05,
    xpMult: 1.0,
    craftBonus: 0,
    schematicDiscount: 0,
    tradeDiscount: 0,
    bonusCoinChance: 0,
    crystalChance: 0,
    hasAuraLight: false,
  };

  private touchMove = { x: 0, z: 0 };
  private gameActive = false;
  private isPointerLocked = false;
  private isDraggingLook = false;
  private dragMoved = false;
  private lastMousePos = { x: 0, y: 0 };

  private currentSeed = 84920481;
  private dayTime = 0.78; // Bright crisp morning light
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = performance.now();
  private fpsSamples = 60;
  private lastTelemetryTime = 0;
  private dirtyMesh = false;
  private lastReportedLocation: WorldLocationId | null = null;
  private nearbyNpc: NearbyNpcInfo | null = null;

  constructor(
    container: HTMLElement,
    callbacks: VoxelEngineCallbacks,
    initialSeed = 84920481,
    initialDeltas?: Record<string, number>
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentSeed = initialSeed;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x78c0f0);
    this.scene.fog = new THREE.FogExp2(0x78c0f0, 0.012);

    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.1, 280);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    // Studio environment reflection via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmremGenerator.dispose();

    // Rich outdoor lighting rig (1 shadow caster for smooth desktop + mobile FPS)
    this.hemiLight = new THREE.HemisphereLight(0xa4deff, 0x3b4d35, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3d1, 1.38);
    this.sunLight.position.set(44, 72, 30);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 200;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    // Subtle visual sun/moon disc in the sky
    this.sunDisc = new THREE.Mesh(
      new THREE.BoxGeometry(6, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    this.scene.add(this.sunDisc);

    // Personal warm aura light (active when Radiant Aura skill or Sunstone Blade equipped)
    this.playerAuraLight = new THREE.PointLight(0xffcf82, 0, 14, 1.5);
    this.scene.add(this.playerAuraLight);

    // Procedural block textures & PBR materials
    this.materialBundle = createBlockMaterials(this.renderer.capabilities.getMaxAnisotropy());
    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.partGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);

    // Selection wireframe highlight
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.015, 1.015, 1.015));
    const lineMat = new THREE.LineBasicMaterial({ color: 0x7cff7b, transparent: true, opacity: 0.92 });
    this.selectOutline = new THREE.LineSegments(edges, lineMat);
    this.selectOutline.visible = false;
    this.scene.add(this.selectOutline);

    // Clouds & Environmental Props container
    this.cloudsGroup = this.buildClouds();
    this.scene.add(this.cloudsGroup);

    this.propsGroup = new THREE.Group();
    this.scene.add(this.propsGroup);

    // Weather precipitation particles
    const weatherCount = 320;
    this.weatherPositions = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.weatherPositions[i * 3 + 1] = Math.random() * 24;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const weatherGeo = new THREE.BufferGeometry();
    weatherGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    this.weatherMaterial = new THREE.PointsMaterial({
      color: 0xcbe8ff,
      size: 0.16,
      transparent: true,
      opacity: 0.75,
    });
    this.weatherPoints = new THREE.Points(weatherGeo, this.weatherMaterial);
    this.weatherPoints.visible = false;
    this.weatherPoints.frustumCulled = false;
    this.scene.add(this.weatherPoints);

    // Player Avatar (3rd person)
    const avatar = this.buildPlayerAvatar(this.activeCharacterId, this.equippedGearId);
    this.avatarGroup = avatar.group;
    this.avatarLimbs = avatar.limbs;
    this.avatarGroup.visible = false;
    this.scene.add(this.avatarGroup);

    this.raycaster.far = 7.5 + this.modifiers.reachBonus;

    // Generate initial terrain, apply saved deltas, spawn NPCs & wildlife
    this.generateNewWorld(initialSeed, initialDeltas);
    this.updateCameraTransform();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private buildClouds(): THREE.Group {
    const group = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.86,
    });
    for (let c = 0; c < 14; c++) {
      const cluster = new THREE.Group();
      const parts = 3 + (c % 4);
      for (let b = 0; b < parts; b++) {
        const sx = 3.5 + ((c * 7 + b * 3) % 4);
        const sy = 1.2 + ((c + b) % 2) * 0.5;
        const sz = 3.0 + ((c * 5 + b * 2) % 4);
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), cloudMat);
        mesh.position.set(((b % 3) - 1) * 2.2, (b % 2) * 0.6, ((b % 2) - 0.5) * 2.3);
        cluster.add(mesh);
      }
      cluster.position.set(
        ((c * 19) % 100) - 50,
        28 + (c % 5) * 1.5,
        ((c * 31) % 100) - 50
      );
      group.add(cluster);
    }
    return group;
  }

  private buildPlayerAvatar(characterId: CharacterId, gearId: GearId | '') {
    const charDef =
      CHARACTER_DEFINITIONS.find((c) => c.id === characterId) ?? CHARACTER_DEFINITIONS[0];
    const p = charDef.palette;

    const group = new THREE.Group();
    const tunicMat = new THREE.MeshStandardMaterial({ color: p.tunic, roughness: 0.72 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: p.accent,
      roughness: 0.35,
      metalness: 0.3,
    });
    const skinMat = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.85 });
    const visorMat = new THREE.MeshStandardMaterial({
      color: p.visor,
      roughness: 0.18,
      metalness: 0.45,
      emissive: new THREE.Color(p.visor),
      emissiveIntensity: 0.28,
    });
    const bootsMat = new THREE.MeshStandardMaterial({ color: p.boots, roughness: 0.9 });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.3), tunicMat);
    torso.position.y = 0.96;
    torso.castShadow = !this.isSoftwareGl;
    group.add(torso);

    // Character-specific backpack / shoulder crest
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.16), accentMat);
    pack.position.set(0, 0.98, 0.22);
    group.add(pack);

    if (characterId === 'sera') {
      // Sky Strider scarf / wing-cape
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.06), accentMat);
      cape.position.set(0, 0.95, 0.28);
      cape.rotation.x = 0.18;
      group.add(cape);
    } else if (characterId === 'orin') {
      // Crystal Mystic floating crystal crest
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), visorMat);
      crest.position.set(0, 1.92, 0);
      group.add(crest);
    } else if (characterId === 'kael') {
      // Stone Mason shoulder pauldrons
      const pGeo = new THREE.BoxGeometry(0.24, 0.16, 0.34);
      const pL = new THREE.Mesh(pGeo, accentMat);
      pL.position.set(-0.36, 1.26, 0);
      const pR = new THREE.Mesh(pGeo, accentMat);
      pR.position.set(0.36, 1.26, 0);
      group.add(pL, pR);
    }

    // Head + Visor/Goggles
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
    head.position.y = 1.52;
    head.castShadow = !this.isSoftwareGl;
    group.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.06), visorMat);
    visor.position.set(0, 1.54, -0.21);
    group.add(visor);

    // Arms
    const armGeo = new THREE.BoxGeometry(0.18, 0.62, 0.18);
    const armL = new THREE.Mesh(armGeo, tunicMat);
    armL.position.set(-0.36, 0.96, 0);
    const armR = new THREE.Mesh(armGeo, tunicMat);
    armR.position.set(0.36, 0.96, 0);
    group.add(armL, armR);

    // Equipped Adventure Weapon / Tool in right hand
    if (gearId && GEAR_ITEMS[gearId]) {
      const g = GEAR_ITEMS[gearId];
      const gearMat = new THREE.MeshStandardMaterial({
        color: g.modelColor,
        roughness: 0.35,
        metalness: 0.45,
        emissive: g.bonus.warmLight ? new THREE.Color(g.modelColor) : new THREE.Color(0x000000),
        emissiveIntensity: g.bonus.warmLight ? 0.45 : 0,
      });
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), gearMat);
      shaft.position.set(0, -0.28, -0.25);
      shaft.rotation.x = Math.PI / 3;
      armR.add(shaft);
    }

    // Legs
    const legGeo = new THREE.BoxGeometry(0.22, 0.62, 0.22);
    const legL = new THREE.Mesh(legGeo, bootsMat);
    legL.position.set(-0.13, 0.31, 0);
    const legR = new THREE.Mesh(legGeo, bootsMat);
    legR.position.set(0.13, 0.31, 0);
    group.add(legL, legR);

    return { group, limbs: { armL, armR, legL, legR } };
  }

  private buildNpcMesh(id: NpcId): {
    group: THREE.Group;
    hitMesh: THREE.Mesh;
    beaconRing: THREE.Mesh;
    arms: [THREE.Mesh, THREE.Mesh];
    legs: [THREE.Mesh, THREE.Mesh];
  } {
    const def = NPC_DEFINITIONS[id];
    const p = def.palette;
    const group = new THREE.Group();

    const tunicMat = new THREE.MeshStandardMaterial({ color: p.tunic, roughness: 0.78 });
    const cloakMat = new THREE.MeshStandardMaterial({ color: p.cloak, roughness: 0.65 });
    const skinMat = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.85 });
    const hatMat = new THREE.MeshStandardMaterial({ color: p.hat, roughness: 0.6, metalness: 0.1 });
    const bootsMat = new THREE.MeshStandardMaterial({ color: p.boots, roughness: 0.9 });

    // Torso & cloak/apron
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.32), tunicMat);
    torso.position.y = 0.96;
    torso.castShadow = !this.isSoftwareGl;
    group.add(torso);

    const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.1), cloakMat);
    cloak.position.set(0, 0.92, -0.18);
    group.add(cloak);

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
    head.position.y = 1.54;
    head.castShadow = !this.isSoftwareGl;
    group.add(head);

    // Eyes (subtle dark dots)
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 });
    const eyeGeo = new THREE.BoxGeometry(0.06, 0.06, 0.04);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.09, 1.56, 0.21);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.09, 1.56, 0.21);
    group.add(eyeL, eyeR);

    // Distinct Hat / Hood per NPC role
    const hatBrim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.62), hatMat);
    hatBrim.position.y = 1.76;
    const hatTop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.38), hatMat);
    hatTop.position.y = 1.88;
    group.add(hatBrim, hatTop);

    // Arms & Legs
    const armGeo = new THREE.BoxGeometry(0.18, 0.6, 0.18);
    const armL = new THREE.Mesh(armGeo, tunicMat);
    armL.position.set(-0.36, 0.96, 0);
    const armR = new THREE.Mesh(armGeo, tunicMat);
    armR.position.set(0.36, 0.96, 0);
    group.add(armL, armR);

    const legGeo = new THREE.BoxGeometry(0.22, 0.62, 0.22);
    const legL = new THREE.Mesh(legGeo, bootsMat);
    legL.position.set(-0.13, 0.31, 0);
    const legR = new THREE.Mesh(legGeo, bootsMat);
    legR.position.set(0.13, 0.31, 0);
    group.add(legL, legR);

    // Soft floating diamond indicator overhead
    const beaconRing = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color: p.hexAccent })
    );
    beaconRing.position.set(0, 2.38, 0);
    group.add(beaconRing);

    // Invisible simplified hitbox for responsive click raycasting
    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 2.2, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 1.1;
    hitMesh.userData.npcId = id;
    group.add(hitMesh);

    return { group, hitMesh, beaconRing, arms: [armL, armR], legs: [legL, legR] };
  }

  private createCreatureMesh(kind: 'sheep' | 'fox' | 'deer' | 'bird'): {
    group: THREE.Group;
    legs: THREE.Mesh[];
  } {
    const group = new THREE.Group();

    if (kind === 'bird') {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6 });
      const wingMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.65 });
      const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.46), bodyMat);
      group.add(body);
      const beak = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.16), beakMat);
      beak.position.set(0, 0, 0.28);
      group.add(beak);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.28), wingMat);
      wingL.position.set(-0.34, 0.04, 0);
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.28), wingMat);
      wingR.position.set(0.34, 0.04, 0);
      group.add(wingL, wingR);
      return { group, legs: [wingL, wingR, wingL, wingR] };
    }

    const isSheep = kind === 'sheep';
    const isDeer = kind === 'deer';

    const bodyMat = new THREE.MeshStandardMaterial({
      color: isSheep ? 0xf4f4f0 : isDeer ? 0x9b6b43 : 0xd35400,
      roughness: isSheep ? 0.92 : 0.75,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: isSheep ? 0xe7ccb3 : isDeer ? 0xb5835a : 0xe67e22,
      roughness: 0.7,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: isSheep ? 0x262626 : isDeer ? 0xe7d8c9 : 0xfdf6ec,
      roughness: 0.55,
    });

    const bodyH = isDeer ? 0.84 : 0.62;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(isDeer ? 0.68 : 0.76, isDeer ? 0.62 : 0.58, isDeer ? 1.28 : 1.12),
      bodyMat
    );
    body.position.y = bodyH;
    body.castShadow = !this.isSoftwareGl;
    group.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.46), headMat);
    head.position.set(0, isDeer ? 1.32 : 0.88, isDeer ? 0.68 : 0.62);
    head.castShadow = !this.isSoftwareGl;
    group.add(head);

    if (isDeer) {
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.28), bodyMat);
      neck.position.set(0, 1.08, 0.52);
      group.add(neck);
      const antlerMat = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.8 });
      const aL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), antlerMat);
      aL.position.set(-0.18, 1.66, 0.62);
      aL.rotation.z = 0.25;
      const aR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), antlerMat);
      aR.position.set(0.18, 1.66, 0.62);
      aR.rotation.z = -0.25;
      group.add(aL, aR);
    } else {
      const earGeo = new THREE.BoxGeometry(0.12, 0.18, 0.1);
      const earL = new THREE.Mesh(earGeo, accentMat);
      earL.position.set(-0.18, 1.15, 0.58);
      const earR = new THREE.Mesh(earGeo, accentMat);
      earR.position.set(0.18, 1.15, 0.58);
      group.add(earL, earR);
    }

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.34), accentMat);
    tail.position.set(0, bodyH + 0.06, -0.68);
    group.add(tail);

    const legHeight = isDeer ? 0.62 : 0.42;
    const legGeo = new THREE.BoxGeometry(0.17, legHeight, 0.17);
    const legs: THREE.Mesh[] = [];
    const offsets: [number, number, number][] = [
      [-0.22, legHeight / 2, 0.36],
      [0.22, legHeight / 2, 0.36],
      [-0.22, legHeight / 2, -0.36],
      [0.22, legHeight / 2, -0.36],
    ];
    offsets.forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(legGeo, accentMat);
      leg.position.set(lx, ly, lz);
      group.add(leg);
      legs.push(leg);
    });

    return { group, legs };
  }

  private spawnNpcs(spawns: NpcSpawnPoint[]): void {
    this.npcs.forEach((n) => this.scene.remove(n.group));
    this.npcs = [];
    this.npcHitMeshes = [];

    spawns.forEach((sp) => {
      const built = this.buildNpcMesh(sp.id);
      const groundY = this.findSurfaceHeight(sp.x, sp.z);
      const y = Math.max(groundY + 0.5, sp.y);
      built.group.position.set(sp.x, y, sp.z);
      this.scene.add(built.group);

      this.npcHitMeshes.push(built.hitMesh);
      this.npcs.push({
        id: sp.id,
        group: built.group,
        hitMesh: built.hitMesh,
        beaconRing: built.beaconRing,
        arms: built.arms,
        legs: built.legs,
        homePos: new THREE.Vector3(sp.x, y, sp.z),
        pos: new THREE.Vector3(sp.x, y, sp.z),
        targetPos: new THREE.Vector3(sp.x, y, sp.z),
        patrolRadius: sp.patrolRadius,
        walkTimer: 1.2 + Math.random() * 2,
        speed: sp.id === 'mira-merchant' ? 0.6 : 1.35,
      });
    });
  }

  private spawnInitialCreatures(): void {
    this.creatures.forEach((c) => this.scene.remove(c.group));
    this.creatures = [];

    const spots: [number, number, 'sheep' | 'fox' | 'deer' | 'bird'][] = [
      [7, 1, 'sheep'],
      [-8, -7, 'sheep'],
      [-16, -15, 'fox'],
      [-21, -10, 'fox'],
      [-9, 7, 'deer'],
      [-15, 2, 'deer'],
      [12, -13, 'sheep'],
      [4, 14, 'bird'],
      [-10, -14, 'bird'],
    ];

    spots.forEach(([sx, sz, kind]) => {
      const gy = this.findSurfaceHeight(sx, sz);
      const y = kind === 'bird' ? Math.max(gy + 8, 18) : gy + 0.5;
      if (kind !== 'bird' && gy <= WATER_LEVEL) return;

      const { group, legs } = this.createCreatureMesh(kind);
      group.position.set(sx, y, sz);
      this.scene.add(group);
      this.creatures.push({
        group,
        legs,
        pos: new THREE.Vector3(sx, y, sz),
        targetPos: new THREE.Vector3(sx, y, sz),
        walkTimer: 1.5,
        speed: kind === 'bird' ? 3.8 : kind === 'fox' ? 1.9 : kind === 'deer' ? 1.65 : 1.15,
        kind,
        baseAltitude: y,
      });
    });
  }

  private buildSurfaceProps(props: SurfacePropPoint[]): void {
    while (this.propsGroup.children.length > 0) {
      const child = this.propsGroup.children[0];
      this.propsGroup.remove(child);
      if (child instanceof THREE.InstancedMesh) {
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      }
    }

    if (props.length === 0) return;

    const propGeo = new THREE.BoxGeometry(0.18, 0.34, 0.18);
    const propMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.05 });
    const inst = new THREE.InstancedMesh(propGeo, propMat, props.length);

    props.forEach((p, idx) => {
      const scaleY = p.kind === 'crystal-shard' ? 1.5 : p.kind === 'flower' ? 0.95 : 0.75;
      _mat4.makeTranslation(p.x, p.y + 0.17 * scaleY, p.z);
      _mat4.scale(_vecA.set(1, scaleY, 1));
      inst.setMatrixAt(idx, _mat4);
      _colorTmp.setHex(p.color);
      inst.setColorAt(idx, _colorTmp);
    });

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    this.propsGroup.add(inst);
  }

  private buildLanternLights(positions: [number, number, number][]): void {
    this.lanternLights.forEach((l) => this.scene.remove(l));
    this.lanternLights = [];
    // Add up to 2 lightweight non-shadow-casting warm accent lights for village & ruins
    positions.slice(0, 2).forEach(([lx, ly, lz]) => {
      const pt = new THREE.PointLight(0xffcf82, 1.4, 14, 1.6);
      pt.position.set(lx, ly + 0.6, lz);
      this.scene.add(pt);
      this.lanternLights.push(pt);
    });
  }

  private findSurfaceHeight(x: number, z: number): number {
    for (let y = 28; y >= 0; y--) {
      const b = this.getBlock(x, y, z);
      if (b !== BlockType.AIR && b !== BlockType.WATER) {
        return y;
      }
    }
    return 9;
  }

  public getBlock(x: number, y: number, z: number): BlockType {
    return this.worldData.get(makeKey(x, y, z)) ?? BlockType.AIR;
  }

  public setBlock(x: number, y: number, z: number, type: BlockType, rebuild = true, trackDelta = true): void {
    const k = makeKey(x, y, z);
    if (type === BlockType.AIR) {
      this.worldData.delete(k);
    } else {
      this.worldData.set(k, type);
    }

    if (trackDelta) {
      const baseType = this.baseWorldData.get(k) ?? BlockType.AIR;
      if (baseType === type) {
        delete this.worldDeltas[k];
      } else {
        this.worldDeltas[k] = type;
      }
      this.callbacks.onWorldDeltaChange({ ...this.worldDeltas });
    }

    if (rebuild) {
      this.dirtyMesh = true;
    }
  }

  private isBlockExposed(x: number, y: number, z: number, selfType: BlockType): boolean {
    const dirs: [number, number, number][] = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ];
    for (let i = 0; i < 6; i++) {
      const neighbor = this.getBlock(x + dirs[i][0], y + dirs[i][1], z + dirs[i][2]);
      if (selfType === BlockType.WATER) {
        if (neighbor === BlockType.AIR) return true;
      } else {
        if (neighbor === BlockType.AIR || neighbor === BlockType.WATER) return true;
      }
    }
    return false;
  }

  private rebuildInstancedMeshes(): void {
    this.dirtyMesh = false;

    this.instancedMeshes.forEach((mesh) => {
      this.scene.remove(mesh);
      mesh.dispose();
    });
    this.instancedMeshes.clear();
    this.activeRayTargets = [];

    const buckets = new Map<Exclude<BlockType, BlockType.AIR>, { x: number; y: number; z: number }[]>();

    this.worldData.forEach((type, key) => {
      if (type === BlockType.AIR) return;
      const [x, y, z] = parseKey(key);
      if (!this.isBlockExposed(x, y, z, type)) return;

      const typed = type as Exclude<BlockType, BlockType.AIR>;
      let arr = buckets.get(typed);
      if (!arr) {
        arr = [];
        buckets.set(typed, arr);
      }
      arr.push({ x, y, z });
    });

    buckets.forEach((items, type) => {
      if (items.length === 0) return;
      const mat = this.materialBundle.materials[type];
      const mesh = new THREE.InstancedMesh(this.boxGeo, mat, items.length);
      mesh.castShadow = !this.isSoftwareGl && type !== BlockType.WATER;
      mesh.receiveShadow = type !== BlockType.WATER;

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        _mat4.makeTranslation(it.x, it.y, it.z);
        mesh.setMatrixAt(i, _mat4);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();

      this.scene.add(mesh);
      this.instancedMeshes.set(type, mesh);
      this.activeRayTargets.push(mesh);
    });
  }

  public generateNewWorld(seed?: number, savedDeltas?: Record<string, number>): number {
    this.currentSeed = seed ?? Math.floor(Math.random() * 90000000) + 10000000;
    const generated = generateProceduralWorld(this.currentSeed);
    this.baseWorldData = new Map(generated.blocks);
    this.worldData = new Map(generated.blocks);
    this.worldDeltas = {};

    if (savedDeltas) {
      Object.entries(savedDeltas).forEach(([key, blockVal]) => {
        const [bx, by, bz] = parseKey(key);
        this.setBlock(bx, by, bz, blockVal as BlockType, false, false);
        this.worldDeltas[key] = blockVal;
      });
    }

    this.rebuildInstancedMeshes();
    this.buildSurfaceProps(generated.surfaceProps);
    this.buildLanternLights(generated.lanternPositions);
    this.spawnNpcs(generated.npcSpawns);
    this.spawnInitialCreatures();

    this.player.position.set(0, generated.spawnY, 4);
    this.player.velocity.set(0, 0, 0);
    this.player.yaw = 0.1;
    this.player.pitch = -0.1;
    this.lastReportedLocation = null;
    this.updateCameraTransform();
    this.emitTelemetry(true);
    return this.currentSeed;
  }

  public getWorldDeltas(): Record<string, number> {
    return { ...this.worldDeltas };
  }

  public setCharacterAndGear(
    characterId: CharacterId,
    gearId: GearId | '',
    modifiers: GameplayModifiers
  ): void {
    const appearanceChanged =
      characterId !== this.activeCharacterId || gearId !== this.equippedGearId;
    this.activeCharacterId = characterId;
    this.equippedGearId = gearId;
    this.modifiers = modifiers;
    this.raycaster.far = 7.5 + modifiers.reachBonus;

    if (appearanceChanged) {
      const wasVisible = this.avatarGroup.visible;
      this.scene.remove(this.avatarGroup);
      const nextAvatar = this.buildPlayerAvatar(characterId, gearId);
      this.avatarGroup = nextAvatar.group;
      this.avatarLimbs = nextAvatar.limbs;
      this.avatarGroup.visible = wasVisible;
      this.scene.add(this.avatarGroup);
      this.updateCameraTransform();
    }
  }

  public setWeather(nextWeather: WeatherType): void {
    this.weather = nextWeather;
    this.weatherPoints.visible = nextWeather === 'rain' || nextWeather === 'snow';
    if (nextWeather === 'rain') {
      this.weatherMaterial.color.setHex(0xa8d8ff);
      this.weatherMaterial.size = 0.14;
      this.weatherMaterial.opacity = 0.72;
    } else if (nextWeather === 'snow') {
      this.weatherMaterial.color.setHex(0xffffff);
      this.weatherMaterial.size = 0.24;
      this.weatherMaterial.opacity = 0.9;
    }
    this.emitTelemetry(true);
  }

  public cycleWeather(): WeatherType {
    const order: WeatherType[] = ['clear', 'rain', 'snow', 'mist'];
    const next = order[(order.indexOf(this.weather) + 1) % order.length];
    this.setWeather(next);
    return next;
  }

  public teleportToLocation(locationId: WorldLocationId): void {
    const loc = WORLD_LOCATIONS.find((l) => l.id === locationId);
    if (!loc) return;
    const tx = loc.center.x;
    const tz = loc.center.z + (locationId === 'village' ? 4 : 2);
    const ty = this.findSurfaceHeight(tx, tz) + 1.5;
    this.player.position.set(tx, ty, tz);
    this.player.velocity.set(0, 0, 0);
    this.updateCameraTransform();
    this.checkLocationDiscovery();
    this.emitTelemetry(true);
  }

  public getCurrentSeed(): number {
    return this.currentSeed;
  }

  public setGameActive(active: boolean): void {
    this.gameActive = active;
    if (!active && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  public requestPointerLock(): void {
    if (this.renderer.domElement.requestPointerLock) {
      try {
        const promise = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (promise && typeof promise.catch === 'function') {
          promise.catch(() => {});
        }
      } catch {
        // Fallback drag-look stays available
      }
    }
  }

  public setSelectedBlock(type: Exclude<BlockType, BlockType.AIR>): void {
    this.player.selectedBlock = type;
  }

  public toggleCameraMode(): boolean {
    this.player.isThirdPerson = !this.player.isThirdPerson;
    this.callbacks.onCameraChange(this.player.isThirdPerson);
    this.updateCameraTransform();
    return this.player.isThirdPerson;
  }

  public triggerInteractNearbyNpc(): boolean {
    if (!this.nearbyNpc) return false;
    soundEngine.playNpcGreet();
    this.callbacks.onInteractNpc(this.nearbyNpc.id);
    return true;
  }

  public triggerBreak(): boolean {
    // Check if aiming directly at an NPC first
    this.raycaster.setFromCamera(_centerNDC, this.camera);
    const npcHits = this.raycaster.intersectObjects(this.npcHitMeshes, false);
    if (npcHits.length > 0 && npcHits[0].distance < 6.5) {
      const npcId = npcHits[0].object.userData.npcId as NpcId | undefined;
      if (npcId) {
        soundEngine.playNpcGreet();
        this.callbacks.onInteractNpc(npcId);
        return true;
      }
    }

    if (!this.targetVoxel) return false;
    const { x, y, z } = this.targetVoxel;
    const type = this.getBlock(x, y, z);
    if (type === BlockType.AIR || y <= 0) return false;

    this.setBlock(x, y, z, BlockType.AIR, true, true);
    this.spawnBreakParticles(
      x,
      y,
      z,
      BLOCK_DEFINITIONS[type as Exclude<BlockType, BlockType.AIR>]?.color ?? 0x888888
    );
    soundEngine.playBreak(type);
    this.callbacks.onBlockBreak(type);
    return true;
  }

  public triggerPlace(): boolean {
    if (!this.targetVoxel) return false;
    const px = this.targetVoxel.x + this.targetVoxel.nx;
    const py = this.targetVoxel.y + this.targetVoxel.ny;
    const pz = this.targetVoxel.z + this.targetVoxel.nz;

    if (py < 1 || py > 34) return false;
    const distHoriz = Math.hypot(this.player.position.x - px, this.player.position.z - pz);
    if (
      distHoriz < 0.75 &&
      py >= Math.floor(this.player.position.y) - 0.5 &&
      py <= Math.floor(this.player.position.y + 1.8)
    ) {
      return false;
    }

    const typeToPlace = this.player.selectedBlock;
    this.setBlock(px, py, pz, typeToPlace, true, true);
    soundEngine.playPlace(typeToPlace);
    this.callbacks.onBlockPlace(typeToPlace);
    return true;
  }

  public deploySchematic(schematic: BlueprintSchematic): { placed: number; x: number; y: number; z: number } {
    const forwardX = -Math.sin(this.player.yaw);
    const forwardZ = -Math.cos(this.player.yaw);
    const cx = Math.max(
      -WORLD_HALF_SIZE + 4,
      Math.min(WORLD_HALF_SIZE - 4, Math.round(this.player.position.x + forwardX * 5))
    );
    const cz = Math.max(
      -WORLD_HALF_SIZE + 4,
      Math.min(WORLD_HALF_SIZE - 4, Math.round(this.player.position.z + forwardZ * 5))
    );
    const baseY = this.findSurfaceHeight(cx, cz) + 1;

    schematic.blocks.forEach((b) => {
      this.setBlock(cx + b.dx, baseY + b.dy, cz + b.dz, b.type, false, true);
    });
    this.rebuildInstancedMeshes();
    soundEngine.playCraft();
    return { placed: schematic.blocks.length, x: cx, y: baseY, z: cz };
  }

  public setTouchMove(fx: number, fz: number): void {
    this.touchMove.x = fx;
    this.touchMove.z = fz;
  }

  public jump(): void {
    if (this.player.onGround) {
      this.player.velocity.y = this.player.baseJumpForce * this.modifiers.jumpMult;
      this.player.onGround = false;
      soundEngine.playJump();
    }
  }

  public exportWorldJson(): string {
    const blocks: { key: string; type: number }[] = [];
    this.worldData.forEach((type, key) => {
      blocks.push({ key, type });
    });
    return JSON.stringify(
      {
        version: 2,
        seed: this.currentSeed,
        exportedAt: new Date().toISOString(),
        deltas: this.worldDeltas,
        player: {
          x: Number(this.player.position.x.toFixed(2)),
          y: Number(this.player.position.y.toFixed(2)),
          z: Number(this.player.position.z.toFixed(2)),
          yaw: Number(this.player.yaw.toFixed(3)),
          pitch: Number(this.player.pitch.toFixed(3)),
        },
        blocks,
      },
      null,
      2
    );
  }

  public importWorldJson(jsonStr: string): boolean {
    try {
      const data = JSON.parse(jsonStr) as {
        seed?: number;
        deltas?: Record<string, number>;
        player?: { x: number; y: number; z: number; yaw?: number; pitch?: number };
        blocks?: { key: string; type: number }[];
      };
      if (data.deltas && typeof data.seed === 'number') {
        this.generateNewWorld(data.seed, data.deltas);
      } else if (Array.isArray(data.blocks)) {
        this.worldData.clear();
        for (const b of data.blocks) {
          if (b && typeof b.key === 'string' && typeof b.type === 'number' && b.type !== BlockType.AIR) {
            this.worldData.set(b.key, b.type as BlockType);
          }
        }
        if (typeof data.seed === 'number') {
          this.currentSeed = data.seed;
        }
        this.rebuildInstancedMeshes();
      } else {
        return false;
      }

      if (data.player) {
        this.player.position.set(data.player.x, data.player.y, data.player.z);
        if (typeof data.player.yaw === 'number') this.player.yaw = data.player.yaw;
        if (typeof data.player.pitch === 'number') this.player.pitch = data.player.pitch;
      }
      this.updateCameraTransform();
      this.emitTelemetry(true);
      return true;
    } catch {
      return false;
    }
  }

  public getTelemetrySnapshot(): TelemetryState {
    const px = Math.round(this.player.position.x);
    const py = Math.round(this.player.position.y);
    const pz = Math.round(this.player.position.z);
    const groundY = this.findSurfaceHeight(px, pz);
    const loc = getLocationAt(px, pz);

    const deg = (((-this.player.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const dirs = ['NORTH', 'NE', 'EAST', 'SE', 'SOUTH', 'SW', 'WEST', 'NW'];
    const compassDir = dirs[Math.round(deg / 45) % 8];

    const normalizedDay = ((this.dayTime % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const hoursFloat = (normalizedDay / (Math.PI * 2)) * 24;
    const hh = Math.floor((hoursFloat + 6) % 24);
    const mm = Math.floor((hoursFloat % 1) * 60);
    const timeLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

    const elevationZone: TelemetryState['elevationZone'] =
      py < groundY - 1
        ? 'CAVERN'
        : groundY >= 17
          ? 'PEAK'
          : groundY <= WATER_LEVEL + 1
            ? 'SHORE'
            : 'SURFACE';

    return {
      x: px,
      y: py,
      z: pz,
      headingDeg: Math.round(deg),
      compassDir,
      fps: Math.max(1, Math.round(this.fpsSamples)),
      biomeName: getBiomeNameAt(px, py, groundY, pz),
      currentLocationId: loc.id,
      currentLocationName: loc.name,
      elevationZone,
      timeLabel,
      isDay: Math.sin(this.dayTime) > -0.1,
      weather: this.weather,
      totalBlocks: this.worldData.size,
      nearbyNpc: this.nearbyNpc,
    };
  }

  private checkLocationDiscovery(): void {
    const loc = getLocationAt(this.player.position.x, this.player.position.z);
    if (loc.id && loc.id !== this.lastReportedLocation) {
      this.lastReportedLocation = loc.id;
      this.callbacks.onDiscoverLocation(loc.id);
    }
  }

  private emitTelemetry(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastTelemetryTime < 140) return;
    this.lastTelemetryTime = now;
    this.callbacks.onTelemetry(this.getTelemetrySnapshot());
  }

  private spawnBreakParticles(x: number, y: number, z: number, colorHex: number): void {
    let mat = this.particleMaterials.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85 });
      this.particleMaterials.set(colorHex, mat);
    }

    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(this.partGeo, mat);
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.55,
        y + (Math.random() - 0.5) * 0.55,
        z + (Math.random() - 0.5) * 0.55
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 4.5,
          1.8 + Math.random() * 3.5,
          (Math.random() - 0.5) * 4.5
        ),
        life: 0.55,
      });
    }
  }

  private updateRaycast(): void {
    if (this.activeRayTargets.length === 0) {
      this.targetVoxel = null;
      this.selectOutline.visible = false;
      return;
    }

    this.raycaster.setFromCamera(_centerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.activeRayTargets, false);
    const hit = hits[0];
    const face = hit?.face;
    if (hit && face) {
      _vecA.copy(face.normal).multiplyScalar(0.12);
      _vecB.copy(hit.point).sub(_vecA);
      const bx = Math.round(_vecB.x);
      const by = Math.round(_vecB.y);
      const bz = Math.round(_vecB.z);
      const nx = Math.round(face.normal.x);
      const ny = Math.round(face.normal.y);
      const nz = Math.round(face.normal.z);

      this.targetVoxel = { x: bx, y: by, z: bz, nx, ny, nz };
      this.selectOutline.position.set(bx, by, bz);
      this.selectOutline.visible = true;
    } else {
      this.targetVoxel = null;
      this.selectOutline.visible = false;
    }
  }

  private updatePlayerPhysics(dt: number): void {
    const moveX =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) +
      this.touchMove.x;
    const moveZ =
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) -
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      this.touchMove.z;

    _forward.set(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));
    _right.set(Math.cos(this.player.yaw), 0, -Math.sin(this.player.yaw));
    _inputDir
      .copy(_forward)
      .multiplyScalar(-moveZ)
      .addScaledVector(_right, moveX);

    if (_inputDir.lengthSq() > 0.001) {
      _inputDir.normalize();
      const sprint = this.keys['ShiftLeft'] ? 1.4 : 1.0;
      const speed = this.player.baseSpeed * this.modifiers.speedMult * sprint;
      this.player.velocity.x = _inputDir.x * speed;
      this.player.velocity.z = _inputDir.z * speed;
    } else {
      const damp = Math.exp(-12 * dt);
      this.player.velocity.x *= damp;
      this.player.velocity.z *= damp;
    }

    if (this.keys['Space'] && this.player.onGround) {
      this.player.velocity.y = this.player.baseJumpForce * this.modifiers.jumpMult;
      this.player.onGround = false;
      soundEngine.playJump();
    }

    this.player.velocity.y -= this.player.gravity * dt;

    // Vertical collision
    const nextY = this.player.position.y + this.player.velocity.y * dt;
    const footBlock = this.getBlock(
      Math.round(this.player.position.x),
      Math.floor(nextY - 0.05),
      Math.round(this.player.position.z)
    );

    if (footBlock !== BlockType.AIR && footBlock !== BlockType.WATER && this.player.velocity.y <= 0) {
      this.player.position.y = Math.floor(nextY - 0.05) + 0.55;
      this.player.velocity.y = 0;
      this.player.onGround = true;
    } else {
      this.player.position.y = nextY;
      this.player.onGround = false;
      if (this.player.position.y < -4) {
        this.player.position.set(0, this.findSurfaceHeight(0, 4) + 2, 4);
        this.player.velocity.set(0, 0, 0);
      }
    }

    // Horizontal collision with bounds clamping
    const nextX = THREE.MathUtils.clamp(
      this.player.position.x + this.player.velocity.x * dt,
      -WORLD_HALF_SIZE + 0.5,
      WORLD_HALF_SIZE - 0.5
    );
    const nextZ = THREE.MathUtils.clamp(
      this.player.position.z + this.player.velocity.z * dt,
      -WORLD_HALF_SIZE + 0.5,
      WORLD_HALF_SIZE - 0.5
    );

    const checkBodyY = Math.floor(this.player.position.y + 0.45);
    const checkHeadY = Math.floor(this.player.position.y + 1.35);

    const bXBody = this.getBlock(Math.round(nextX), checkBodyY, Math.round(this.player.position.z));
    const bXHead = this.getBlock(Math.round(nextX), checkHeadY, Math.round(this.player.position.z));
    if (
      (bXBody === BlockType.AIR || bXBody === BlockType.WATER) &&
      (bXHead === BlockType.AIR || bXHead === BlockType.WATER)
    ) {
      this.player.position.x = nextX;
    } else {
      this.player.velocity.x = 0;
    }

    const bZBody = this.getBlock(Math.round(this.player.position.x), checkBodyY, Math.round(nextZ));
    const bZHead = this.getBlock(Math.round(this.player.position.x), checkHeadY, Math.round(nextZ));
    if (
      (bZBody === BlockType.AIR || bZBody === BlockType.WATER) &&
      (bZHead === BlockType.AIR || bZHead === BlockType.WATER)
    ) {
      this.player.position.z = nextZ;
    } else {
      this.player.velocity.z = 0;
    }

    // Aura light follows player
    this.playerAuraLight.position.set(
      this.player.position.x,
      this.player.position.y + 1.8,
      this.player.position.z
    );
    this.playerAuraLight.intensity = this.modifiers.hasAuraLight ? 1.8 : 0;

    // Walking limb animation for 3rd person avatar
    const horizSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    if (this.player.isThirdPerson && horizSpeed > 0.25) {
      const swing = Math.sin(performance.now() * 0.012) * 0.55;
      this.avatarLimbs.legL.rotation.x = swing;
      this.avatarLimbs.legR.rotation.x = -swing;
      this.avatarLimbs.armL.rotation.x = -swing * 0.7;
      this.avatarLimbs.armR.rotation.x = swing * 0.7;
    } else {
      this.avatarLimbs.legL.rotation.x = 0;
      this.avatarLimbs.legR.rotation.x = 0;
      this.avatarLimbs.armL.rotation.x = 0;
      this.avatarLimbs.armR.rotation.x = 0;
    }

    this.checkLocationDiscovery();
    this.updateCameraTransform();
  }

  private updateCameraTransform(): void {
    if (!this.player.isThirdPerson) {
      this.avatarGroup.visible = false;
      this.camera.position.set(
        this.player.position.x,
        this.player.position.y + this.player.height,
        this.player.position.z
      );
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.player.yaw;
      this.camera.rotation.x = this.player.pitch;
    } else {
      this.avatarGroup.visible = true;
      this.avatarGroup.position.set(
        this.player.position.x,
        this.player.position.y,
        this.player.position.z
      );
      this.avatarGroup.rotation.y = this.player.yaw;

      const camDist = 4.2;
      const camY = Math.sin(-this.player.pitch) * camDist;
      const camH = Math.cos(this.player.pitch) * camDist;
      this.camera.position.set(
        this.player.position.x + Math.sin(this.player.yaw) * camH,
        this.player.position.y + this.player.height + 0.65 + camY,
        this.player.position.z + Math.cos(this.player.yaw) * camH
      );
      this.camera.lookAt(
        this.player.position.x,
        this.player.position.y + this.player.height * 0.85,
        this.player.position.z
      );
    }
  }

  private updateDayNightAndWeather(dt: number): void {
    this.dayTime += dt * 0.012;
    const sunAngle = this.dayTime;
    const sunX = Math.cos(sunAngle) * 78;
    const sunY = Math.sin(sunAngle) * 78;
    const sunZ = Math.sin(sunAngle * 0.5) * 34;
    this.sunLight.position.set(sunX, sunY, sunZ);
    this.sunDisc.position.set(sunX * 1.45, sunY * 1.45, sunZ * 1.45);

    const sinY = Math.sin(sunAngle);
    const t = THREE.MathUtils.clamp((sinY + 0.25) / 1.1, 0, 1);

    if (sinY > 0 && sinY < 0.35) {
      _skyWork.copy(_duskColor).lerp(_dayColor, sinY / 0.35);
    } else {
      _skyWork.copy(_nightColor).lerp(_dayColor, t);
    }

    // Weather atmospheric tint & fog density
    let fogDensity = 0.012;
    if (this.weather === 'rain') {
      _skyWork.lerp(_rainSkyColor, 0.58);
      fogDensity = 0.019;
    } else if (this.weather === 'snow') {
      _skyWork.lerp(_snowSkyColor, 0.5);
      fogDensity = 0.018;
    } else if (this.weather === 'mist') {
      _skyWork.lerp(_mistSkyColor, 0.55);
      fogDensity = 0.024;
    }

    (this.scene.background as THREE.Color).copy(_skyWork);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyWork);
      this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, fogDensity, 3, dt);
    }

    const weatherLightMult = this.weather === 'rain' ? 0.72 : this.weather === 'mist' ? 0.86 : 1;
    this.sunLight.intensity = Math.max(0.18, t * 1.38 * weatherLightMult);
    this.hemiLight.intensity = Math.max(0.3, t * 0.78);

    // Subtle natural weather cycling every ~75 seconds
    this.weatherTimer += dt;
    if (this.weatherTimer > 75) {
      this.weatherTimer = 0;
      const pool: WeatherType[] = ['clear', 'clear', 'mist', 'rain', 'snow'];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.setWeather(pick);
    }

    // Animate precipitation around player
    if (this.weatherPoints.visible) {
      const fallSpeed = this.weather === 'rain' ? 18 : 3.2;
      const driftX = this.weather === 'snow' ? Math.sin(performance.now() * 0.001) * 1.4 : 0.6;
      const attr = this.weatherPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.weatherPositions.length; i += 3) {
        this.weatherPositions[i] += driftX * dt;
        this.weatherPositions[i + 1] -= fallSpeed * dt;
        if (this.weatherPositions[i + 1] < 0) {
          this.weatherPositions[i] = this.player.position.x + (Math.random() - 0.5) * 40;
          this.weatherPositions[i + 1] = this.player.position.y + 14 + Math.random() * 10;
          this.weatherPositions[i + 2] = this.player.position.z + (Math.random() - 0.5) * 40;
        }
      }
      attr.needsUpdate = true;
    }
  }

  private updateNpcs(dt: number): void {
    const now = performance.now() * 0.006;
    let closest: NearbyNpcInfo | null = null;
    let closestDist = 6.2;

    for (const npc of this.npcs) {
      // Gentle bobbing indicator
      npc.beaconRing.rotation.y += dt * 2.1;
      npc.beaconRing.position.y = 2.38 + Math.sin(now * 0.8) * 0.08;

      const distToPlayer = npc.pos.distanceTo(this.player.position);
      if (distToPlayer < closestDist) {
        closestDist = distToPlayer;
        const def = NPC_DEFINITIONS[npc.id];
        closest = {
          id: npc.id,
          name: def.name,
          role: def.role,
          distance: Number(distToPlayer.toFixed(1)),
        };
      }

      if (distToPlayer < 5.0) {
        // Turn gently to greet the player when nearby
        const lookAng = Math.atan2(
          this.player.position.x - npc.pos.x,
          this.player.position.z - npc.pos.z
        );
        npc.group.rotation.y = lookAng;
        npc.legs[0].rotation.x = 0;
        npc.legs[1].rotation.x = 0;
        npc.arms[0].rotation.x = Math.sin(now) * 0.12;
        npc.arms[1].rotation.x = -Math.sin(now) * 0.12;
        continue;
      }

      // Otherwise wander/gather gently around home anchor
      npc.walkTimer -= dt;
      if (npc.walkTimer <= 0) {
        npc.walkTimer = 2.5 + Math.random() * 3.0;
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * npc.patrolRadius;
        npc.targetPos.set(
          npc.homePos.x + Math.cos(ang) * rad,
          npc.homePos.y,
          npc.homePos.z + Math.sin(ang) * rad
        );
      }

      _vecA.subVectors(npc.targetPos, npc.pos);
      _vecA.y = 0;
      if (_vecA.lengthSq() > 0.18) {
        _vecA.normalize();
        npc.pos.x += _vecA.x * npc.speed * dt;
        npc.pos.z += _vecA.z * npc.speed * dt;
        npc.group.rotation.y = Math.atan2(_vecA.x, _vecA.z);
        const surfY = this.findSurfaceHeight(Math.round(npc.pos.x), Math.round(npc.pos.z));
        if (surfY > WATER_LEVEL) {
          npc.pos.y = THREE.MathUtils.damp(npc.pos.y, surfY + 0.5, 10, dt);
        }
        npc.group.position.copy(npc.pos);

        const swing = Math.sin(now * 1.4) * 0.4;
        npc.legs[0].rotation.x = swing;
        npc.legs[1].rotation.x = -swing;
        npc.arms[0].rotation.x = -swing * 0.6;
        npc.arms[1].rotation.x = swing * 0.6;
      } else {
        npc.legs[0].rotation.x = 0;
        npc.legs[1].rotation.x = 0;
      }
    }

    this.nearbyNpc = closest;
  }

  private updateCreatures(dt: number): void {
    const now = performance.now() * 0.008;
    for (const c of this.creatures) {
      if (c.kind === 'bird') {
        const angle = now * 0.18 + (c.baseAltitude ?? 18);
        c.pos.x += Math.cos(angle) * c.speed * dt;
        c.pos.z += Math.sin(angle) * c.speed * dt;
        c.pos.y = (c.baseAltitude ?? 18) + Math.sin(now * 0.6) * 1.1;
        c.group.position.copy(c.pos);
        c.group.rotation.y = Math.atan2(Math.cos(angle), Math.sin(angle));
        const flap = Math.sin(now * 3.5) * 0.48;
        c.legs[0].rotation.z = flap;
        c.legs[1].rotation.z = -flap;
        continue;
      }

      c.walkTimer -= dt;
      if (c.walkTimer <= 0) {
        c.walkTimer = 1.8 + Math.random() * 2.8;
        const ang = Math.random() * Math.PI * 2;
        const rad = 2.5 + Math.random() * 5.0;
        const tx = THREE.MathUtils.clamp(c.pos.x + Math.cos(ang) * rad, -28, 28);
        const tz = THREE.MathUtils.clamp(c.pos.z + Math.sin(ang) * rad, -28, 28);
        c.targetPos.set(tx, c.pos.y, tz);
      }

      _vecA.subVectors(c.targetPos, c.pos);
      _vecA.y = 0;
      if (_vecA.lengthSq() > 0.14) {
        _vecA.normalize();
        const candX = c.pos.x + _vecA.x * c.speed * dt;
        const candZ = c.pos.z + _vecA.z * c.speed * dt;
        const surfaceY = this.findSurfaceHeight(Math.round(candX), Math.round(candZ));
        if (surfaceY > WATER_LEVEL) {
          c.pos.x = candX;
          c.pos.z = candZ;
          c.pos.y = THREE.MathUtils.damp(c.pos.y, surfaceY + 0.5, 10, dt);
        }
        c.group.rotation.y = Math.atan2(_vecA.x, _vecA.z);
        c.group.position.copy(c.pos);

        const swing = Math.sin(now) * 0.42;
        c.legs[0].rotation.x = swing;
        c.legs[1].rotation.x = -swing;
        c.legs[2].rotation.x = -swing;
        c.legs[3].rotation.x = swing;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 14 * dt;
      p.life -= dt;
      const scale = Math.max(0.01, p.life / 0.55);
      p.mesh.scale.setScalar(scale);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (rawDt > 0) {
      const instantFps = Math.min(120, 1 / rawDt);
      this.fpsSamples = this.fpsSamples * 0.9 + instantFps * 0.1;
    }

    if (this.dirtyMesh) {
      this.rebuildInstancedMeshes();
    }

    if (this.gameActive) {
      this.updatePlayerPhysics(dt);
      this.updateRaycast();
      this.updateDayNightAndWeather(dt);
      this.updateNpcs(dt);
      this.updateCreatures(dt);
      this.updateParticles(dt);

      for (const cloud of this.cloudsGroup.children) {
        cloud.position.x += dt * 0.75;
        if (cloud.position.x > 54) cloud.position.x = -54;
      }
      this.emitTelemetry(false);
    } else {
      for (const cloud of this.cloudsGroup.children) {
        cloud.position.x += dt * 0.4;
        if (cloud.position.x > 54) cloud.position.x = -54;
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    if (this.isSoftwareGl) {
      this.tick();
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
      return;
    }
    this.keys[e.code] = true;
    if (!this.gameActive) return;

    if (e.code === 'KeyF') {
      this.toggleCameraMode();
    }
    if (e.code === 'KeyT') {
      this.triggerInteractNearbyNpc();
    }
    if (e.code >= 'Digit1' && e.code <= 'Digit9') {
      const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
      this.callbacks.onHotbarKey(idx);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private onPointerLockChange = (): void => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.callbacks.onPointerLockChange(this.isPointerLocked);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (!this.gameActive) return;
    if (e.target !== this.renderer.domElement) return;

    if (this.isPointerLocked) {
      if (e.button === 0) this.triggerBreak();
      if (e.button === 2) this.triggerPlace();
      return;
    }

    if (e.button === 0) {
      this.isDraggingLook = true;
      this.dragMoved = false;
      this.lastMousePos.x = e.clientX;
      this.lastMousePos.y = e.clientY;
    } else if (e.button === 2) {
      this.triggerPlace();
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.gameActive) return;

    if (this.isPointerLocked) {
      const sens = 0.0023;
      this.player.yaw -= e.movementX * sens;
      this.player.pitch = THREE.MathUtils.clamp(
        this.player.pitch - e.movementY * sens,
        -Math.PI / 2.1,
        Math.PI / 2.1
      );
      return;
    }

    if (this.isDraggingLook) {
      const dx = e.clientX - this.lastMousePos.x;
      const dy = e.clientY - this.lastMousePos.y;
      if (Math.hypot(dx, dy) > 2) this.dragMoved = true;
      this.lastMousePos.x = e.clientX;
      this.lastMousePos.y = e.clientY;
      this.player.yaw -= dx * 0.0045;
      this.player.pitch = THREE.MathUtils.clamp(
        this.player.pitch - dy * 0.0045,
        -Math.PI / 2.1,
        Math.PI / 2.1
      );
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (!this.gameActive) return;
    if (e.button === 0 && this.isDraggingLook) {
      this.isDraggingLook = false;
      if (!this.dragMoved && !this.isPointerLocked && e.target === this.renderer.domElement) {
        // Also support clicking directly on an NPC using cursor coordinates when unlocked
        const rect = this.renderer.domElement.getBoundingClientRect();
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
        const npcHits = this.raycaster.intersectObjects(this.npcHitMeshes, false);
        if (npcHits.length > 0 && npcHits[0].distance < 9) {
          const npcId = npcHits[0].object.userData.npcId as NpcId | undefined;
          if (npcId) {
            soundEngine.playNpcGreet();
            this.callbacks.onInteractNpc(npcId);
            return;
          }
        }
        this.triggerBreak();
        this.requestPointerLock();
      }
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.callbacks.onToast('WebGL context paused — recovering...', 'warning', true);
  };

  private onContextRestored = (): void => {
    this.dirtyMesh = true;
    this.startLoop();
    this.callbacks.onToast('WebGL renderer restored', 'check_circle');
  };

  private bindEvents(): void {
    const canvas = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    canvas.removeEventListener('mousedown', this.onMouseDown);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.instancedMeshes.forEach((m) => {
      this.scene.remove(m);
      m.dispose();
    });
    this.boxGeo.dispose();
    this.partGeo.dispose();
    this.selectOutline.geometry.dispose();
    (this.selectOutline.material as THREE.Material).dispose();
    this.weatherPoints.geometry.dispose();
    this.weatherMaterial.dispose();
    this.materialBundle.dispose();
    this.particleMaterials.forEach((m) => m.dispose());
    this.envRT.dispose();
    this.renderer.dispose();

    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
