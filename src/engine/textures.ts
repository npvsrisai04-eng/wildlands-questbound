import * as THREE from 'three';
import { BLOCK_DEFINITIONS, BlockType } from '../types/voxel';

function seededPixelNoise(x: number, y: number, salt: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + salt * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function adjustHex(hex: number, delta: number): string {
  const r = Math.max(0, Math.min(255, ((hex >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((hex >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (hex & 255) + delta));
  return `rgb(${r},${g},${b})`;
}

function createVoxelCanvasTexture(
  type: Exclude<BlockType, BlockType.AIR>,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const baseColor = BLOCK_DEFINITIONS[type].color;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = seededPixelNoise(x, y, type);
      let delta = Math.floor((n - 0.5) * 28);

      // Subtle border bevel for crisp voxel block silhouette
      const isEdge = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      if (isEdge) {
        delta -= 12;
      }

      if (type === BlockType.BRICK) {
        const isMortarRow = y % 4 === 0;
        const brickShift = Math.floor(y / 4) % 2 === 0 ? 0 : 4;
        const isMortarCol = (x + brickShift) % 8 === 0;
        if (isMortarRow || isMortarCol) {
          ctx.fillStyle = '#9aa1a6';
          ctx.fillRect(x, y, 1, 1);
          continue;
        }
      } else if (type === BlockType.WOOD) {
        const grain = Math.sin(x * 1.6 + seededPixelNoise(x, Math.floor(y / 3), 9) * 1.5);
        delta += Math.floor(grain * 14);
      } else if (type === BlockType.CRYSTAL) {
        const facet = ((x + y) % 5 === 0) || (x - y + 16) % 7 === 0;
        if (facet) delta += 42;
      } else if (type === BlockType.MAGMA) {
        const crack = Math.sin(x * 0.8 + y * 0.7) * Math.cos(x * 0.4 - y * 0.9);
        if (crack > 0.45) {
          ctx.fillStyle = '#ffd166';
          ctx.fillRect(x, y, 1, 1);
          continue;
        }
      } else if (type === BlockType.WATER) {
        const ripple = Math.sin(x * 0.9 + y * 0.6) > 0.55;
        if (ripple) delta += 28;
      } else if (type === BlockType.GRASS && n > 0.78) {
        delta += 20;
      }

      ctx.fillStyle = adjustHex(baseColor, delta);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.needsUpdate = true;
  return texture;
}

export interface MaterialBundle {
  materials: Record<Exclude<BlockType, BlockType.AIR>, THREE.MeshStandardMaterial>;
  textures: THREE.CanvasTexture[];
  dispose: () => void;
}

export function createBlockMaterials(maxAnisotropy: number): MaterialBundle {
  const textures: THREE.CanvasTexture[] = [];
  const materials = {} as Record<Exclude<BlockType, BlockType.AIR>, THREE.MeshStandardMaterial>;

  (Object.keys(BLOCK_DEFINITIONS) as unknown as Exclude<BlockType, BlockType.AIR>[]).forEach(
    (rawType) => {
      const type = Number(rawType) as Exclude<BlockType, BlockType.AIR>;
      const tex = createVoxelCanvasTexture(type, maxAnisotropy);
      textures.push(tex);

      const isWater = type === BlockType.WATER;
      const isCrystal = type === BlockType.CRYSTAL;
      const isMagma = type === BlockType.MAGMA;
      const isSnow = type === BlockType.SNOW;

      materials[type] = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: isWater ? 0.15 : isCrystal ? 0.2 : isSnow ? 0.55 : 0.88,
        metalness: isCrystal ? 0.25 : 0.04,
        transparent: isWater,
        opacity: isWater ? 0.72 : 1.0,
        depthWrite: !isWater,
        emissive: isMagma
          ? new THREE.Color(0xff3300)
          : isCrystal
            ? new THREE.Color(0x0b7a5e)
            : new THREE.Color(0x000000),
        emissiveIntensity: isMagma ? 0.65 : isCrystal ? 0.42 : 0,
      });
    }
  );

  return {
    materials,
    textures,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    },
  };
}
