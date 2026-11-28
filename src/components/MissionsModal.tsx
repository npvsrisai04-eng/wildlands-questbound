import React, { useState } from 'react';
import { MISSION_DEFINITIONS, NPC_DEFINITIONS } from '../data/gameContent';
import { MissionProgressState } from '../types/voxel';

interface MissionsModalProps {
  isOpen: boolean;
  missionStates: Record<string, MissionProgressState>;
  onClose: () => void;
  onAcceptMission: (missionId: string) => void;
  onClaimMission: (missionId: string) => void;
}

type MissionTab = 'active' | 'available' | 'completed';

export const MissionsModal: React.FC<MissionsModalProps> = ({
  isOpen,
  missionStates,
  onClose,
  onAcceptMission,
  onClaimMission,
}) => {
  const [tab, setTab] = useState<MissionTab>('active');

  if (!isOpen) return null;

  const grouped = {
    active: MISSION_DEFINITIONS.filter((m) => {
      const s = missionStates[m.id]?.status;
      return s === 'active' || s === 'ready';
    }),
    available: MISSION_DEFINITIONS.filter((m) => (missionStates[m.id]?.status ?? 'available') === 'available'),
    completed: MISSION_DEFINITIONS.filter((m) => missionStates[m.id]?.status === 'completed'),
  };

  const list = grouped[tab];

  return (
    <div className="absolute inset-0 bg-[#081007]/88 z-40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#192217] border border-[#3c4b39] rounded-2xl shadow-2xl p-6 md:p-8 flex flex-col gap-6 max-h-[86vh] overflow-y-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#3c4b39]/60 pb-4">
          <div>
            <h2
              className="text-[24px] font-bold text-[#dbe6d5]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Mission Log
            </h2>
            <p className="text-[13px] text-[#bbcbb5]">
              Complete exploration, gathering, crafting, and villager tasks to earn XP, Suncoins, Skill Points, and unlocks.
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

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-[#081007] border border-[#3c4b39]/60 rounded-xl self-start">
          {(
            [
              { id: 'active', label: `Active (${grouped.active.length})` },
              { id: 'available', label: `Available (${grouped.available.length})` },
              { id: 'completed', label: `Completed (${grouped.completed.length})` },
            ] as { id: MissionTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#2e372c] text-[#7cff7b]'
                  : 'text-[#bbcbb5] hover:text-[#dbe6d5]'
              }`}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Mission List */}
        {list.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#081007]/80 border border-[#3c4b39]/50 text-center text-[13px] text-[#bbcbb5]">
            {tab === 'active'
              ? 'No active missions right now. Check the Available tab or speak with villagers!'
              : tab === 'available'
                ? 'All available missions have been accepted or completed!'
                : 'No completed missions yet. Complete objectives and claim rewards to build your chronicle.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {list.map((mission) => {
              const state = missionStates[mission.id];
              const status = state?.status ?? 'available';
              const giver = NPC_DEFINITIONS[mission.giverNpcId];

              const totalTarget = mission.objectives.reduce((acc, o) => acc + o.targetCount, 0);
              const totalCur = mission.objectives.reduce(
                (acc, o) => acc + Math.min(o.targetCount, state?.objectiveCounts[o.id] ?? 0),
                0
              );
              const pct = Math.min(100, Math.round((totalCur / Math.max(1, totalTarget)) * 100));

              return (
                <div
                  key={mission.id}
                  className={`p-5 rounded-xl border flex flex-col justify-between gap-4 ${
                    status === 'ready'
                      ? 'bg-[#232c21] border-[#7cff7b]'
                      : 'bg-[#081007]/85 border-[#3c4b39]/65'
                  }`}
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div
                          className="text-[11px] text-[#869580] uppercase"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {mission.category} · {giver.name}
                        </div>
                        <h3
                          className="text-[17px] font-bold text-[#dbe6d5] mt-0.5"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {mission.title}
                        </h3>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase shrink-0 ${
                          status === 'ready'
                            ? 'text-[#7cff7b]'
                            : status === 'completed'
                              ? 'text-[#869580]'
                              : status === 'active'
                                ? 'text-[#7bd0ff]'
                                : 'text-[#ffddcb]'
                        }`}
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {status === 'ready' ? 'Ready' : status}
                      </span>
                    </div>

                    <p className="text-[13px] text-[#bbcbb5] leading-snug">{mission.description}</p>

                    {/* Progress bar */}
                    <div>
                      <div className="w-full h-1.5 bg-[#192217] rounded-full overflow-hidden mb-2">
                        <div
                          className="h-full bg-[#7cff7b] transition-all duration-300"
                          style={{ width: `${status === 'completed' ? 100 : pct}%` }}
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        {mission.objectives.map((obj) => {
                          const cur = Math.min(obj.targetCount, state?.objectiveCounts[obj.id] ?? 0);
                          const done = status === 'completed' || cur >= obj.targetCount;
                          return (
                            <div
                              key={obj.id}
                              className={`flex items-center justify-between text-[11px] tabular-nums ${
                                done ? 'text-[#7cff7b]' : 'text-[#bbcbb5]'
                              }`}
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              <span>
                                {done ? '✓ ' : '○ '}
                                {obj.label}
                              </span>
                              <span className="font-bold">
                                {status === 'completed' ? obj.targetCount : cur}/{obj.targetCount}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Rewards & Button */}
                  <div className="pt-3 border-t border-[#3c4b39]/45 flex flex-col gap-2.5">
                    <div
                      className="text-[11px] text-[#ffddcb] leading-relaxed tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      +{mission.rewards.xp} XP · +{mission.rewards.coins} Suncoins
                      {mission.rewards.skillPoints ? ` · +${mission.rewards.skillPoints} Skill Pt` : ''}
                      {mission.rewards.items
                        ? ` · ${Object.entries(mission.rewards.items)
                            .map(([k, v]) => `${v} ${k}`)
                            .join(', ')}`
                        : ''}
                      {mission.rewards.gearUnlock ? ' · Unlocks Sunstone Lantern Blade' : ''}
                      {mission.rewards.characterHint ? ` · ${mission.rewards.characterHint}` : ''}
                    </div>

                    {status === 'available' && (
                      <button
                        type="button"
                        onClick={() => onAcceptMission(mission.id)}
                        className="w-full py-2 rounded-lg bg-[#2e372c] hover:bg-[#7cff7b] text-[#dbe6d5] hover:text-[#003908] text-[11px] font-bold uppercase transition-colors cursor-pointer"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        Accept Mission
                      </button>
                    )}

                    {status === 'ready' && (
                      <button
                        type="button"
                        onClick={() => onClaimMission(mission.id)}
                        className="w-full py-2 rounded-lg bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] text-[11px] font-bold uppercase transition-colors cursor-pointer"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        Claim Mission Reward
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
