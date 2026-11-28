import React, { useRef } from 'react';
import { MISSION_DEFINITIONS, xpRequiredForLevel } from '../data/gameContent';
import {
  BLOCK_DEFINITIONS,
  BlockType,
  HOTBAR_ORDER,
  InventoryCounts,
  MissionProgressState,
  NpcId,
  TelemetryState,
  ToastMessage,
  WeatherType,
} from '../types/voxel';

interface HudOverlayProps {
  telemetry: TelemetryState;
  currentSeed: number;
  level: number;
  xp: number;
  coins: number;
  skillPoints: number;
  activeSlot: number;
  inventory: InventoryCounts;
  missionStates: Record<string, MissionProgressState>;
  cameraMode: '1st' | '3rd';
  soundEnabled: boolean;
  craftingOpen: boolean;
  toast: ToastMessage | null;
  onSelectSlot: (slotIndex: number) => void;
  onToggleCamera: () => void;
  onToggleSound: () => void;
  onCycleWeather: () => void;
  onOpenMenu: () => void;
  onOpenMissions: () => void;
  onInteractNpc: (npcId: NpcId) => void;
  onSaveWorld: () => void;
  onExportWorld: () => void;
  onImportWorld: (file: File) => void;
  onToggleCrafting: () => void;
  onCraftRecipe: (recipeId: 'wood-to-brick' | 'sand-to-crystal' | 'crystal-beacon') => void;
  onTouchMove: (fx: number, fz: number) => void;
  onTouchJump: () => void;
  onTouchPlace: () => void;
  onTouchBreak: () => void;
}

const WEATHER_META: Record<WeatherType, { label: string; icon: string }> = {
  clear: { label: 'Clear', icon: 'wb_sunny' },
  rain: { label: 'Rain', icon: 'rainy' },
  snow: { label: 'Snow', icon: 'weather_snowy' },
  mist: { label: 'Mist', icon: 'foggy' },
};

export const HudOverlay: React.FC<HudOverlayProps> = ({
  telemetry,
  currentSeed,
  level,
  xp,
  coins,
  skillPoints,
  activeSlot,
  inventory,
  missionStates,
  cameraMode,
  soundEnabled,
  craftingOpen,
  toast,
  onSelectSlot,
  onToggleCamera,
  onToggleSound,
  onCycleWeather,
  onOpenMenu,
  onOpenMissions,
  onInteractNpc,
  onSaveWorld,
  onExportWorld,
  onImportWorld,
  onToggleCrafting,
  onCraftRecipe,
  onTouchMove,
  onTouchJump,
  onTouchPlace,
  onTouchBreak,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectedType = HOTBAR_ORDER[activeSlot] ?? BlockType.GRASS;
  const selectedDef = BLOCK_DEFINITIONS[selectedType];

  const xpNeeded = xpRequiredForLevel(level);
  const xpPct = Math.min(100, Math.round((xp / Math.max(1, xpNeeded)) * 100));

  // Find primary tracked mission (prefer 'ready' first, then first 'active')
  const trackedMission =
    MISSION_DEFINITIONS.find((m) => missionStates[m.id]?.status === 'ready') ??
    MISSION_DEFINITIONS.find((m) => missionStates[m.id]?.status === 'active');
  const trackedState = trackedMission ? missionStates[trackedMission.id] : undefined;

  const weatherMeta = WEATHER_META[telemetry.weather] ?? WEATHER_META.clear;

  return (
    <>
      {/* Radial Vignette for Depth */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_48%,rgba(8,16,7,0.68)_100%)] z-10" />

      {/* 1. Center Crosshair Reticle */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
        <div className="relative w-7 h-7 flex items-center justify-center">
          <span className="w-[2px] h-3.5 bg-[#7cff7b]/85 absolute rounded-full shadow-[0_0_8px_#38e54d]" />
          <span className="h-[2px] w-3.5 bg-[#7cff7b]/85 absolute rounded-full shadow-[0_0_8px_#38e54d]" />
          <div className="w-1.5 h-1.5 rounded-full bg-[#7bd0ff] shadow-[0_0_6px_#7bd0ff]" />
        </div>
      </div>

      {/* 2. Top-Left Telemetry + XP + Active Mission & Top-Right Action Bar */}
      <div className="absolute top-0 left-0 w-full p-3 md:p-5 flex items-start justify-between pointer-events-none z-30 gap-3">
        {/* Left Column: Explorer Telemetry + Tracked Mission */}
        <div className="flex flex-col gap-2 max-w-[290px]">
          <div className="pointer-events-auto flex flex-col gap-1.5 bg-[#192217]/94 border border-[#3c4b39]/80 px-3.5 py-2.5 rounded-xl shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-[#7cff7b]">
                <span className="material-symbols-outlined text-[17px]">explore</span>
                <span
                  className="text-[11px] font-bold uppercase tracking-wider text-[#dbe6d5] tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {telemetry.compassDir} ({String(telemetry.headingDeg).padStart(3, '0')}°)
                </span>
              </div>
              <span
                className="text-[10px] font-bold text-[#7cff7b] bg-[#081007] px-2 py-0.5 rounded border border-[#3c4b39]/50 tabular-nums"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {telemetry.fps} FPS
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded bg-[#081007] flex items-center justify-center text-[#7bd0ff] shrink-0">
                <span className="material-symbols-outlined text-[18px]">
                  {telemetry.isDay ? weatherMeta.icon : 'nightlight'}
                </span>
              </div>
              <div className="flex flex-col min-w-0">
                <span
                  className="text-[13px] font-bold text-[#dbe6d5] leading-tight truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {telemetry.currentLocationName}
                </span>
                <span
                  className="text-[10px] text-[#bbcbb5] tabular-nums truncate"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {weatherMeta.label} · {telemetry.timeLabel} · #{String(currentSeed).slice(0, 6)}
                </span>
              </div>
            </div>

            <div
              className="flex items-center justify-between text-[10px] text-[#bbcbb5] pt-1 border-t border-[#3c4b39]/40 tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <span>
                <span className="text-[#7bd0ff] font-bold">
                  X:{telemetry.x} Y:{telemetry.y} Z:{telemetry.z}
                </span>
              </span>
              <span className="text-[#ffddcb] font-bold">{telemetry.elevationZone}</span>
            </div>

            {/* Player Level, XP Bar & Suncoins */}
            <div className="flex flex-col gap-1 pt-1 border-t border-[#3c4b39]/40">
              <div
                className="flex justify-between items-center text-[10px] tabular-nums"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                <span className="text-[#7cff7b] font-bold">LEVEL {level}</span>
                <span className="text-[#bbcbb5]">
                  XP {xp}/{xpNeeded}
                </span>
              </div>
              <div className="w-full bg-[#081007] h-2 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#38e54d] to-[#7bd0ff] transition-all duration-300"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <div
                className="flex justify-between items-center text-[10px] text-[#bbcbb5] tabular-nums"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                <span className="text-[#ffddcb] font-bold">{coins.toLocaleString()} Suncoins</span>
                <span>{skillPoints} Skill Pt{skillPoints === 1 ? '' : 's'}</span>
              </div>
            </div>
          </div>

          {/* Active Mission Mini-Tracker */}
          {trackedMission && trackedState && (
            <button
              type="button"
              onClick={onOpenMissions}
              className="pointer-events-auto text-left bg-[#192217]/92 hover:bg-[#232c21] border border-[#3c4b39]/80 px-3.5 py-2 rounded-xl shadow-xl transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    trackedState.status === 'ready' ? 'text-[#7cff7b]' : 'text-[#7bd0ff]'
                  }`}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {trackedState.status === 'ready' ? 'Mission Ready to Claim' : 'Active Mission'}
                </span>
                <span className="material-symbols-outlined text-[14px] text-[#bbcbb5]">open_in_new</span>
              </div>
              <div
                className="text-[12px] font-bold text-[#dbe6d5] truncate mt-0.5"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {trackedMission.title}
              </div>
              <div className="mt-1 flex flex-col gap-0.5">
                {trackedMission.objectives.slice(0, 2).map((obj) => {
                  const cur = Math.min(obj.targetCount, trackedState.objectiveCounts[obj.id] ?? 0);
                  const done = cur >= obj.targetCount;
                  return (
                    <div
                      key={obj.id}
                      className={`flex items-center justify-between gap-2 text-[10px] tabular-nums ${
                        done ? 'text-[#7cff7b]' : 'text-[#bbcbb5]'
                      }`}
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      <span className="truncate">{obj.label}</span>
                      <span className="shrink-0 font-bold">
                        {cur}/{obj.targetCount}
                      </span>
                    </div>
                  );
                })}
              </div>
            </button>
          )}
        </div>

        {/* Top-Right Actions & Utilities */}
        <div className="pointer-events-auto flex items-center gap-1 bg-[#192217]/94 border border-[#3c4b39]/80 p-1.5 rounded-xl shadow-2xl">
          <button
            type="button"
            onClick={onCycleWeather}
            title={`Weather: ${weatherMeta.label} (Click to change)`}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#dbe6d5] hover:text-[#7bd0ff] hover:bg-[#2e372c] transition-colors text-[10px] uppercase font-bold cursor-pointer whitespace-nowrap"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span className="material-symbols-outlined text-[17px] text-[#7bd0ff]">
              {weatherMeta.icon}
            </span>
            <span className="hidden md:inline">{weatherMeta.label}</span>
          </button>

          <button
            type="button"
            onClick={onSaveWorld}
            title="Save Realm & Progress"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#dbe6d5] hover:text-[#7cff7b] hover:bg-[#2e372c] transition-colors text-[10px] uppercase font-bold cursor-pointer whitespace-nowrap"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span className="material-symbols-outlined text-[17px] text-[#7cff7b]">save</span>
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={onExportWorld}
            title="Export .json World Backup"
            className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-lg text-[#dbe6d5] hover:text-[#7bd0ff] hover:bg-[#2e372c] transition-colors text-[10px] uppercase font-bold cursor-pointer whitespace-nowrap"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span className="material-symbols-outlined text-[17px] text-[#7bd0ff]">file_download</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import World JSON"
            className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-lg text-[#dbe6d5] hover:text-[#ffddcb] hover:bg-[#2e372c] transition-colors text-[10px] uppercase font-bold cursor-pointer whitespace-nowrap"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span className="material-symbols-outlined text-[17px] text-[#ffddcb]">file_upload</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportWorld(file);
                e.target.value = '';
              }
            }}
          />

          <button
            type="button"
            onClick={onToggleCamera}
            title="Toggle 1st / 3rd Person [F]"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#dbe6d5] hover:bg-[#2e372c] transition-colors text-[10px] uppercase font-bold cursor-pointer whitespace-nowrap"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span className="material-symbols-outlined text-[17px]">photo_camera</span>
            <span className="hidden md:inline">{cameraMode} [F]</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title="Toggle Sound Engine"
            aria-label="Toggle Audio"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#dbe6d5] hover:bg-[#2e372c] transition-colors cursor-pointer"
          >
            <span
              className={`material-symbols-outlined text-[18px] ${
                soundEnabled ? 'text-[#dbe6d5]' : 'text-[#ffb4ab]'
              }`}
            >
              {soundEnabled ? 'volume_up' : 'volume_off'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMenu}
            title="Pause / Menu [Esc]"
            aria-label="Pause Menu"
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#2e372c] text-[#7cff7b] hover:bg-[#7cff7b] hover:text-[#003908] transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">pause</span>
          </button>
        </div>
      </div>

      {/* 3. Contextual Nearby NPC Interaction Prompt + Bottom Hotbar */}
      <div className="absolute bottom-4 left-0 w-full flex flex-col items-center pointer-events-none z-30 px-4">
        {telemetry.nearbyNpc && (
          <button
            type="button"
            onClick={() => onInteractNpc(telemetry.nearbyNpc!.id)}
            className="pointer-events-auto mb-2.5 flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#232c21] hover:bg-[#2e372c] border border-[#7cff7b] shadow-[0_0_16px_rgba(56,229,77,0.3)] transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-[#7cff7b]">chat</span>
            <span
              className="text-[12px] font-bold text-[#dbe6d5]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Press [T] or Click to Talk to {telemetry.nearbyNpc.name}
            </span>
            <span className="text-[11px] text-[#bbcbb5]">({telemetry.nearbyNpc.role})</span>
          </button>
        )}

        <div
          className="text-[11px] font-bold uppercase tracking-wider text-[#7cff7b] bg-[#081007]/92 border border-[#3c4b39]/70 px-3.5 py-0.5 rounded-full mb-1.5 shadow-md"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {selectedDef.name}
        </div>

        <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 p-1.5 bg-[#192217]/94 border border-[#3c4b39]/80 rounded-2xl shadow-2xl max-w-full overflow-x-auto">
          {HOTBAR_ORDER.map((blockType, idx) => {
            const def = BLOCK_DEFINITIONS[blockType];
            const isSelected = idx === activeSlot;
            const count = inventory[def.slug] ?? 0;

            return (
              <button
                key={def.slug}
                type="button"
                onClick={() => onSelectSlot(idx)}
                title={`${def.name} [${idx + 1}]`}
                className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex flex-col items-center justify-center bg-[#081007] hover:bg-[#232c21] transition-all active:scale-95 group cursor-pointer shrink-0 ${
                  isSelected
                    ? 'ring-2 ring-[#7cff7b] shadow-[0_0_14px_rgba(56,229,77,0.4)]'
                    : 'border border-[#3c4b39]/50'
                }`}
              >
                <span
                  className={`material-symbols-outlined ${def.iconColorClass} text-[24px] sm:text-[28px] group-hover:scale-110 transition-transform`}
                >
                  {def.icon}
                </span>
                <span
                  className="absolute top-1 left-1.5 text-[10px] text-[#bbcbb5] font-bold tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {idx + 1}
                </span>
                <span
                  className="absolute bottom-1 right-1.5 text-[11px] text-[#dbe6d5] font-bold tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Bottom-Right Quick Crafting & Forge Trigger */}
      <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 pointer-events-auto z-30 flex flex-col items-end gap-2">
        {craftingOpen && (
          <div className="flex flex-col gap-2 bg-[#192217]/96 border border-[#3c4b39] p-4 rounded-2xl shadow-2xl w-72">
            <div className="flex items-center justify-between pb-1 border-b border-[#3c4b39]/50">
              <span
                className="text-[14px] font-bold text-[#dbe6d5] uppercase tracking-wide"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Instant Synthesizer
              </span>
              <button
                type="button"
                onClick={onToggleCrafting}
                aria-label="Close Synthesizer"
                className="text-[#bbcbb5] hover:text-[#dbe6d5] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-[#081007] hover:bg-[#232c21] transition-colors">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#ffdbc8] text-[20px]">forest</span>
                <span className="material-symbols-outlined text-[14px] text-[#869580]">arrow_forward</span>
                <span className="material-symbols-outlined text-[#ffb88e] text-[20px]">view_compact</span>
                <div className="flex flex-col">
                  <span className="text-[11px] font-bold text-[#dbe6d5]">4× Brick Masonry</span>
                  <span className="text-[10px] text-[#bbcbb5]">Cost: 2 Timber ({inventory.wood})</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCraftRecipe('wood-to-brick')}
                className="px-2.5 py-1 bg-[#7cff7b] text-[#003908] text-[10px] uppercase font-bold rounded hover:bg-[#38e54d] active:scale-95 transition-all cursor-pointer"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Forge
              </button>
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-[#081007] hover:bg-[#232c21] transition-colors">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#ffddcb] text-[20px]">blur_on</span>
                <span className="material-symbols-outlined text-[14px] text-[#869580]">arrow_forward</span>
                <span className="material-symbols-outlined text-[#7bd0ff] text-[20px]">diamond</span>
                <div className="flex flex-col">
                  <span className="text-[11px] font-bold text-[#dbe6d5]">1× Crystal Gem</span>
                  <span className="text-[10px] text-[#bbcbb5]">Cost: 4 Sand ({inventory.sand})</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCraftRecipe('sand-to-crystal')}
                className="px-2.5 py-1 bg-[#7cff7b] text-[#003908] text-[10px] uppercase font-bold rounded hover:bg-[#38e54d] active:scale-95 transition-all cursor-pointer"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Forge
              </button>
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-[#081007] hover:bg-[#232c21] transition-colors">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#7bd0ff] text-[20px]">diamond</span>
                <span className="material-symbols-outlined text-[14px] text-[#869580]">arrow_forward</span>
                <span className="material-symbols-outlined text-[#7cff7b] text-[20px]">flare</span>
                <div className="flex flex-col">
                  <span className="text-[11px] font-bold text-[#dbe6d5]">Beacon Core</span>
                  <span className="text-[10px] text-[#bbcbb5]">Cost: 1 Crystal ({inventory.crystal})</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCraftRecipe('crystal-beacon')}
                className="px-2.5 py-1 bg-[#7cff7b] text-[#003908] text-[10px] uppercase font-bold rounded hover:bg-[#38e54d] active:scale-95 transition-all cursor-pointer"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Forge
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleCrafting}
          className="hidden sm:flex items-center gap-2 bg-[#192217]/94 hover:bg-[#2e372c] border border-[#3c4b39] px-4 py-2 rounded-xl shadow-xl text-[#dbe6d5] hover:text-[#7cff7b] transition-colors group cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px] text-[#7cff7b] group-hover:rotate-45 transition-transform">
            handyman
          </span>
          <span
            className="text-[12px] font-bold uppercase tracking-wider whitespace-nowrap"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Quick Forge (E)
          </span>
        </button>
      </div>

      {/* 5. Mobile & Touch Screen HUD Controls */}
      <div className="lg:hidden absolute bottom-24 left-4 pointer-events-auto z-30">
        <div className="grid grid-cols-3 gap-1 bg-[#192217]/90 border border-[#3c4b39] p-2 rounded-2xl shadow-xl w-36 h-36">
          <div />
          <button
            type="button"
            onPointerDown={() => onTouchMove(0, 1)}
            onPointerUp={() => onTouchMove(0, 0)}
            onPointerLeave={() => onTouchMove(0, 0)}
            className="flex items-center justify-center bg-[#081007] active:bg-[#7cff7b] active:text-[#003908] text-[#dbe6d5] rounded-xl"
            aria-label="Move Forward"
          >
            <span className="material-symbols-outlined">arrow_upward</span>
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => onTouchMove(-1, 0)}
            onPointerUp={() => onTouchMove(0, 0)}
            onPointerLeave={() => onTouchMove(0, 0)}
            className="flex items-center justify-center bg-[#081007] active:bg-[#7cff7b] active:text-[#003908] text-[#dbe6d5] rounded-xl"
            aria-label="Move Left"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <button
            type="button"
            onClick={onTouchJump}
            className="flex items-center justify-center bg-[#2e372c] active:bg-[#38e54d] text-[#7cff7b] rounded-xl font-bold text-[10px]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            JUMP
          </button>
          <button
            type="button"
            onPointerDown={() => onTouchMove(1, 0)}
            onPointerUp={() => onTouchMove(0, 0)}
            onPointerLeave={() => onTouchMove(0, 0)}
            className="flex items-center justify-center bg-[#081007] active:bg-[#7cff7b] active:text-[#003908] text-[#dbe6d5] rounded-xl"
            aria-label="Move Right"
          >
            <span className="material-symbols-outlined">arrow_forward</span>
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => onTouchMove(0, -1)}
            onPointerUp={() => onTouchMove(0, 0)}
            onPointerLeave={() => onTouchMove(0, 0)}
            className="flex items-center justify-center bg-[#081007] active:bg-[#7cff7b] active:text-[#003908] text-[#dbe6d5] rounded-xl"
            aria-label="Move Backward"
          >
            <span className="material-symbols-outlined">arrow_downward</span>
          </button>
          <div />
        </div>
      </div>

      {/* Mobile Action Buttons (Right) */}
      <div className="lg:hidden absolute bottom-24 right-4 pointer-events-auto z-30 flex flex-col gap-2">
        {telemetry.nearbyNpc && (
          <button
            type="button"
            onClick={() => onInteractNpc(telemetry.nearbyNpc!.id)}
            aria-label="Talk to NPC"
            className="w-14 h-14 rounded-2xl bg-[#7bd0ff] text-[#00354a] flex items-center justify-center shadow-lg active:scale-95 transition-transform"
          >
            <span className="material-symbols-outlined text-[26px]">chat</span>
          </button>
        )}
        <button
          type="button"
          onClick={onTouchPlace}
          aria-label="Place Voxel"
          className="w-14 h-14 rounded-2xl bg-[#7cff7b] text-[#003908] flex items-center justify-center shadow-lg active:scale-95 transition-transform"
        >
          <span className="material-symbols-outlined text-[28px]">add</span>
        </button>
        <button
          type="button"
          onClick={onTouchBreak}
          aria-label="Break Voxel"
          className="w-14 h-14 rounded-2xl bg-[#232c21] border border-[#3c4b39] text-[#ffb4ab] flex items-center justify-center shadow-lg active:scale-95 transition-transform"
        >
          <span className="material-symbols-outlined text-[26px]">gavel</span>
        </button>
      </div>

      {/* 6. Non-Intrusive Notification Toaster (Mission updates, discoveries, unlocks) */}
      <div
        className={`absolute top-20 left-1/2 -translate-x-1/2 pointer-events-none z-50 flex items-center gap-2 px-4 py-2 rounded-full bg-[#192217]/96 border shadow-2xl transition-all duration-200 max-w-[90vw] ${
          toast?.isError
            ? 'border-[#ffb4ab]'
            : toast?.accent === 'secondary'
              ? 'border-[#7bd0ff]'
              : toast?.accent === 'tertiary'
                ? 'border-[#ffddcb]'
                : 'border-[#7cff7b]/80'
        } ${toast ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3'}`}
      >
        <span
          className={`material-symbols-outlined text-[18px] shrink-0 ${
            toast?.isError
              ? 'text-[#ffb4ab]'
              : toast?.accent === 'secondary'
                ? 'text-[#7bd0ff]'
                : toast?.accent === 'tertiary'
                  ? 'text-[#ffddcb]'
                  : 'text-[#7cff7b]'
          }`}
        >
          {toast?.icon ?? 'check_circle'}
        </span>
        <span
          className="text-[11px] font-bold tracking-wider uppercase text-[#dbe6d5] truncate"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {toast?.message ?? ''}
        </span>
      </div>
    </>
  );
};
