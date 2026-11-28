import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  CHARACTER_DEFINITIONS,
  GEAR_ITEMS,
  WORLD_LOCATIONS,
  xpRequiredForLevel,
} from '../data/gameContent';
import { FIREBASE_AUTH_DOMAIN, FIREBASE_PROJECT_ID } from '../firebase';
import {
  CharacterId,
  ChronicleEntry,
  GearId,
  PlayerStats,
  TelemetryState,
  WorldLocationId,
} from '../types/voxel';

interface ProfileModalProps {
  isOpen: boolean;
  user: User | null;
  authLoading: boolean;
  signingIn: boolean;
  authError: string | null;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  level: number;
  xp: number;
  coins: number;
  skillPoints: number;
  activeCharacterId: CharacterId;
  equippedGearId: GearId | '';
  discoveredLocations: WorldLocationId[];
  stats: PlayerStats;
  telemetry: TelemetryState;
  currentSeed: number;
  chronicles: ChronicleEntry[];
  onSignInWithGoogle: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onFastTravel: (locationId: WorldLocationId) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  user,
  authLoading,
  signingIn,
  authError,
  cloudSyncStatus,
  level,
  xp,
  coins,
  skillPoints,
  activeCharacterId,
  equippedGearId,
  discoveredLocations,
  stats,
  telemetry,
  currentSeed,
  chronicles,
  onSignInWithGoogle,
  onSignOut,
  onSyncNow,
  onFastTravel,
  onClose,
}) => {
  const [showConfigNotes, setShowConfigNotes] = useState(false);

  if (!isOpen) return null;

  const xpNeeded = xpRequiredForLevel(level);
  const xpPct = Math.min(100, Math.round((xp / Math.max(1, xpNeeded)) * 100));
  const activeChar =
    CHARACTER_DEFINITIONS.find((c) => c.id === activeCharacterId) ?? CHARACTER_DEFINITIONS[0];
  const equippedGear = equippedGearId ? GEAR_ITEMS[equippedGearId] : null;

  return (
    <div className="absolute inset-0 bg-[#081007]/88 z-40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#192217] border border-[#3c4b39] rounded-2xl shadow-2xl p-6 md:p-8 flex flex-col gap-6 max-h-[86vh] overflow-y-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#3c4b39]/60 pb-4">
          <div>
            <h2
              className="text-[24px] font-bold text-[#dbe6d5]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Explorer Profile & Cloud Account
            </h2>
            <p className="text-[13px] text-[#bbcbb5]">
              Sign in with Google to save your progress, missions, unlocked characters, skills, and world builds privately to your account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="self-start sm:self-center px-3.5 py-1.5 rounded-lg bg-[#2e372c] hover:bg-[#323c30] text-[#dbe6d5] text-[12px] font-bold uppercase cursor-pointer"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Back to Realm
          </button>
        </div>

        {/* Google Account & Cloud Sync Panel */}
        <div className="bg-[#081007]/90 border border-[#3c4b39]/80 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {authLoading ? (
              <div className="flex items-center gap-3 text-[#bbcbb5] text-[13px]">
                <span className="material-symbols-outlined animate-spin text-[#7bd0ff]">
                  progress_activity
                </span>
                <span>Checking Google account session...</span>
              </div>
            ) : user ? (
              <div className="flex items-center gap-3.5 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Explorer'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full border-2 border-[#7cff7b] object-cover shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#7cff7b] text-[#003908] flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[26px]">person</span>
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-[16px] font-bold text-[#dbe6d5] truncate">
                    {user.displayName || 'Realm Explorer'}
                  </div>
                  <div
                    className="text-[11px] text-[#bbcbb5] truncate"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {user.email}
                  </div>
                  <div
                    className="text-[10px] text-[#7cff7b] uppercase mt-0.5"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {cloudSyncStatus === 'syncing'
                      ? 'Syncing save to cloud...'
                      : cloudSyncStatus === 'error'
                        ? 'Cloud sync paused (saved locally)'
                        : 'Private Cloud Save Active'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-full bg-[#232c21] border border-[#3c4b39] text-[#bbcbb5] flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[24px]">account_circle</span>
                </div>
                <div>
                  <div className="text-[15px] font-bold text-[#dbe6d5]">Guest Explorer Mode</div>
                  <p className="text-[12px] text-[#bbcbb5]">
                    Progress is saved on this browser. Sign in with Google to link saves to your private account.
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {user ? (
                <>
                  <button
                    type="button"
                    disabled={cloudSyncStatus === 'syncing'}
                    onClick={onSyncNow}
                    className="px-3.5 py-2 rounded-lg bg-[#2e372c] hover:bg-[#323c30] text-[#7bd0ff] text-[11px] font-bold uppercase cursor-pointer"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    Sync Now
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-3.5 py-2 rounded-lg bg-[#2e372c] hover:bg-[#93000a] text-[#ffb4ab] text-[11px] font-bold uppercase cursor-pointer"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={authLoading || signingIn}
                  onClick={onSignInWithGoogle}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#7cff7b] hover:bg-[#38e54d] disabled:opacity-60 text-[#003908] text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  <span className="material-symbols-outlined text-[18px]">login</span>
                  <span>{signingIn ? 'Opening Google...' : 'Sign in with Google'}</span>
                </button>
              )}
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-[#2b1514] border border-[#ffb4ab]/60 text-[12px] text-[#ffb4ab] flex items-start gap-2">
              <span className="material-symbols-outlined text-[18px] shrink-0">info</span>
              <span>{authError}</span>
            </div>
          )}

          {/* Setup / Security Transparency Drawer */}
          <div className="pt-2 border-t border-[#3c4b39]/40">
            <button
              type="button"
              onClick={() => setShowConfigNotes((v) => !v)}
              className="text-[11px] font-bold uppercase text-[#7bd0ff] hover:underline cursor-pointer flex items-center gap-1"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <span className="material-symbols-outlined text-[15px]">
                {showConfigNotes ? 'expand_less' : 'expand_more'}
              </span>
              <span>Google Sign-In & Firebase Configuration Info</span>
            </button>
            {showConfigNotes && (
              <div className="mt-2.5 text-[12px] text-[#bbcbb5] bg-[#192217] border border-[#3c4b39]/60 rounded-lg p-3.5 flex flex-col gap-1.5">
                <p>
                  Official Google Authentication runs via Firebase Auth popup — VoxelCraft never asks for or sees your Google password.
                </p>
                <p style={{ fontFamily: 'var(--font-mono)' }} className="text-[11px] text-[#dbe6d5]">
                  Project ID: {FIREBASE_PROJECT_ID} · Auth Domain: {FIREBASE_AUTH_DOMAIN}
                </p>
                <p className="text-[11px] text-[#869580]">
                  If self-hosting on a custom domain, add that domain under Firebase Console → Authentication → Settings → Authorized domains, and keep Google provider enabled.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Progression & Loadout Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="p-4 rounded-xl bg-[#081007]/85 border border-[#3c4b39]/65 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[11px] uppercase" style={{ fontFamily: 'var(--font-mono)' }}>
              <span className="text-[#7cff7b] font-bold">Level {level}</span>
              <span className="text-[#bbcbb5] tabular-nums">
                {xp}/{xpNeeded} XP
              </span>
            </div>
            <div className="w-full h-2 bg-[#192217] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#38e54d] to-[#7bd0ff]"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            <div
              className="text-[11px] text-[#ffddcb] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {coins.toLocaleString()} Suncoins · {skillPoints} Skill Pt{skillPoints === 1 ? '' : 's'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#081007]/85 border border-[#3c4b39]/65 flex flex-col justify-between">
            <span
              className="text-[10px] uppercase text-[#869580]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Active Character
            </span>
            <div
              className="text-[16px] font-bold text-[#dbe6d5]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {activeChar.name} — {activeChar.title}
            </div>
            <div className="text-[11px] text-[#7cff7b]">{activeChar.abilityName}</div>
          </div>

          <div className="p-4 rounded-xl bg-[#081007]/85 border border-[#3c4b39]/65 flex flex-col justify-between">
            <span
              className="text-[10px] uppercase text-[#869580]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Equipped Adventure Gear
            </span>
            <div
              className="text-[16px] font-bold text-[#dbe6d5]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {equippedGear ? equippedGear.name : 'None'}
            </div>
            <div className="text-[11px] text-[#7bd0ff]">
              {equippedGear ? 'Protected · Soulbound' : 'Visit Inventory to equip'}
            </div>
          </div>
        </div>

        {/* Explorable World Landmarks & Fast Travel */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3
              className="text-[12px] font-bold uppercase tracking-wider text-[#bbcbb5]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              World Atlas ({discoveredLocations.length}/{WORLD_LOCATIONS.length} Locations Charted)
            </h3>
            <span
              className="text-[11px] text-[#869580] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Seed #{currentSeed} · {telemetry.currentLocationName}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {WORLD_LOCATIONS.map((loc) => {
              const discovered = discoveredLocations.includes(loc.id);
              return (
                <div
                  key={loc.id}
                  className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                    discovered
                      ? 'bg-[#232c21]/85 border-[#3c4b39]'
                      : 'bg-[#081007]/70 border-[#3c4b39]/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`material-symbols-outlined text-[18px] ${loc.accentClass}`}>
                          {loc.icon}
                        </span>
                        <span
                          className="text-[14px] font-bold text-[#dbe6d5] truncate"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {loc.name}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase shrink-0 ${
                          discovered ? 'text-[#7cff7b]' : 'text-[#869580]'
                        }`}
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {discovered ? 'Charted' : 'Uncharted'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#bbcbb5] mt-1 leading-snug">{loc.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onFastTravel(loc.id)}
                    className="w-full py-1.5 rounded-lg bg-[#2e372c] hover:bg-[#7cff7b] text-[#dbe6d5] hover:text-[#003908] text-[10px] font-bold uppercase transition-colors cursor-pointer"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    Travel to {loc.name}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Lifetime Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          {[
            { label: 'Mined', val: stats.blocksMined, color: 'text-[#7cff7b]' },
            { label: 'Placed', val: stats.blocksPlaced, color: 'text-[#7bd0ff]' },
            { label: 'Forged', val: stats.craftedCount, color: 'text-[#ffddcb]' },
            { label: 'Blueprints', val: stats.schematicsDeployed, color: 'text-[#ffb88e]' },
            { label: 'Trades', val: stats.tradesCompleted, color: 'text-[#7bd0ff]' },
            { label: 'NPC Chats', val: stats.npcsTalked, color: 'text-[#7cff7b]' },
          ].map((item) => (
            <div
              key={item.label}
              className="p-3 rounded-xl bg-[#081007]/85 border border-[#3c4b39]/60"
            >
              <div
                className="text-[10px] uppercase text-[#869580]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {item.label}
              </div>
              <div
                className={`text-[20px] font-bold tabular-nums mt-0.5 ${item.color}`}
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {item.val}
              </div>
            </div>
          ))}
        </div>

        {/* Recent Chronicles */}
        <div>
          <h3
            className="text-[12px] font-bold uppercase tracking-wider text-[#bbcbb5] mb-2.5"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Recent Expedition Log
          </h3>
          <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
            {chronicles.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg bg-[#081007]/80 border border-[#3c4b39]/50"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-[16px] text-[#7cff7b] shrink-0">
                    {entry.icon}
                  </span>
                  <div className="text-[12px] truncate">
                    <span className="font-bold text-[#dbe6d5]">{entry.action}</span>
                    <span className="text-[#bbcbb5]"> — {entry.detail}</span>
                  </div>
                </div>
                <span
                  className="text-[10px] text-[#869580] tabular-nums shrink-0"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {entry.timestamp}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
