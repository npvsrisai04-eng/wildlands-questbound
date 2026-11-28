import React from 'react';
import { CHARACTER_DEFINITIONS, evaluateCharacterUnlock } from '../data/gameContent';
import {
  CharacterId,
  MissionProgressState,
  PlayerStats,
  WorldLocationId,
} from '../types/voxel';

interface CharactersModalProps {
  isOpen: boolean;
  activeCharacterId: CharacterId;
  unlockedCharacters: CharacterId[];
  level: number;
  missionStates: Record<string, MissionProgressState>;
  discoveredLocations: WorldLocationId[];
  stats: PlayerStats;
  onSelectCharacter: (id: CharacterId) => void;
  onClose: () => void;
}

function toHexColor(num: number): string {
  return `#${num.toString(16).padStart(6, '0')}`;
}

export const CharactersModal: React.FC<CharactersModalProps> = ({
  isOpen,
  activeCharacterId,
  unlockedCharacters,
  level,
  missionStates,
  discoveredLocations,
  stats,
  onSelectCharacter,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="absolute inset-0 bg-[#081007]/88 z-40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#192217] border border-[#3c4b39] rounded-2xl shadow-2xl p-6 md:p-8 flex flex-col gap-6 max-h-[86vh] overflow-y-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#3c4b39]/60 pb-4">
          <div>
            <h2
              className="text-[24px] font-bold text-[#dbe6d5]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Explorer Roster
            </h2>
            <p className="text-[13px] text-[#bbcbb5]">
              Switch between unlocked specialists for distinct 3D appearances and passive realm abilities. Press [F] in-world to inspect your character in 3rd-person view.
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CHARACTER_DEFINITIONS.map((char) => {
            const evalResult = evaluateCharacterUnlock(char, {
              level,
              missionStates,
              discoveredLocations,
              stats,
            });
            const isUnlocked = unlockedCharacters.includes(char.id) || evalResult.unlocked;
            const isActive = activeCharacterId === char.id;
            const metCount = evalResult.requirementProgress.filter((r) => r.met).length;
            const progressPct = Math.round(
              (metCount / Math.max(1, evalResult.requirementProgress.length)) * 100
            );

            return (
              <div
                key={char.id}
                className={`p-5 rounded-xl border flex flex-col justify-between gap-4 transition-colors ${
                  isActive
                    ? 'bg-[#232c21] border-[#7cff7b] shadow-[0_0_20px_rgba(56,229,77,0.14)]'
                    : isUnlocked
                      ? 'bg-[#081007]/85 border-[#3c4b39]/75 hover:border-[#869580]'
                      : 'bg-[#081007]/75 border-[#3c4b39]/50'
                }`}
              >
                <div className="flex flex-col gap-3">
                  {/* Character Header + Styled Voxel Portrait Preview */}
                  <div className="flex items-start gap-4">
                    <div
                      className="w-16 h-16 rounded-xl border border-[#3c4b39] flex flex-col items-center justify-center shrink-0 relative overflow-hidden"
                      style={{ backgroundColor: toHexColor(char.palette.tunic) }}
                    >
                      <div
                        className="w-7 h-6 rounded-sm mb-0.5 flex items-center justify-center"
                        style={{ backgroundColor: toHexColor(char.palette.skin) }}
                      >
                        <div
                          className="w-5 h-1.5 rounded-xs"
                          style={{ backgroundColor: toHexColor(char.palette.visor) }}
                        />
                      </div>
                      <div
                        className="w-9 h-4 rounded-t-sm"
                        style={{ backgroundColor: toHexColor(char.palette.accent) }}
                      />
                      {!isUnlocked && (
                        <div className="absolute inset-0 bg-[#081007]/70 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[24px] text-[#bbcbb5]">
                            lock
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3
                          className="text-[18px] font-bold text-[#dbe6d5] truncate"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {char.name}
                        </h3>
                        <span
                          className={`text-[10px] font-bold uppercase shrink-0 ${
                            isActive
                              ? 'text-[#7cff7b]'
                              : isUnlocked
                                ? 'text-[#7bd0ff]'
                                : 'text-[#869580]'
                          }`}
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {isActive ? 'Equipped' : isUnlocked ? 'Unlocked' : 'Locked'}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] font-bold uppercase tracking-wider ${char.badgeClass}`}
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {char.title}
                      </div>
                      <p className="text-[12px] text-[#bbcbb5] mt-1 leading-snug">{char.bio}</p>
                    </div>
                  </div>

                  {/* Passive Ability Box */}
                  <div className="bg-[#192217] border border-[#3c4b39]/60 rounded-lg p-3">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="material-symbols-outlined text-[16px]"
                        style={{ color: char.accentHex }}
                      >
                        {char.icon}
                      </span>
                      <span
                        className="text-[11px] font-bold uppercase text-[#dbe6d5]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        Ability: {char.abilityName}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#bbcbb5] mt-1">{char.abilityDescription}</p>
                  </div>

                  {/* Unlock Requirements & Live Progress */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px] uppercase text-[#869580] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                      <span>Unlock Requirements</span>
                      <span>{isUnlocked ? '100%' : `${progressPct}%`}</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#192217] rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${isUnlocked ? 100 : progressPct}%`,
                          backgroundColor: isUnlocked ? '#7cff7b' : '#7bd0ff',
                        }}
                      />
                    </div>
                    <div className="flex flex-col gap-1 mt-1">
                      {evalResult.requirementProgress.map((req) => (
                        <div
                          key={req.label}
                          className={`flex items-center justify-between gap-2 text-[11px] tabular-nums ${
                            req.met ? 'text-[#7cff7b]' : 'text-[#bbcbb5]'
                          }`}
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          <span className="truncate">
                            {req.met ? '✓ ' : '○ '}
                            {req.label}
                          </span>
                          <span className="shrink-0 font-bold">{req.progressText}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Action Button */}
                <button
                  type="button"
                  disabled={!isUnlocked || isActive}
                  onClick={() => onSelectCharacter(char.id)}
                  className={`w-full py-2.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors ${
                    isActive
                      ? 'bg-[#2e372c] text-[#7cff7b] cursor-default'
                      : isUnlocked
                        ? 'bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] cursor-pointer'
                        : 'bg-[#192217] border border-[#3c4b39]/60 text-[#869580] cursor-not-allowed'
                  }`}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {isActive
                    ? 'Active Explorer'
                    : isUnlocked
                      ? `Select ${char.name}`
                      : 'Complete Requirements to Unlock'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
