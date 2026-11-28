import React, { useState } from 'react';
import { MISSION_DEFINITIONS, NPC_DEFINITIONS } from '../data/gameContent';
import { MissionProgressState, NpcId } from '../types/voxel';

interface NpcDialogueModalProps {
  npcId: NpcId | null;
  missionStates: Record<string, MissionProgressState>;
  onClose: () => void;
  onAcceptMission: (missionId: string) => void;
  onClaimMission: (missionId: string) => void;
  onOpenTrade: () => void;
}

export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = ({
  npcId,
  missionStates,
  onClose,
  onAcceptMission,
  onClaimMission,
  onOpenTrade,
}) => {
  const [tipIndex, setTipIndex] = useState(0);

  if (!npcId) return null;
  const npc = NPC_DEFINITIONS[npcId];
  if (!npc) return null;

  const npcMissions = MISSION_DEFINITIONS.filter((m) => m.giverNpcId === npcId);

  return (
    <div className="absolute inset-0 bg-[#081007]/80 z-40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#192217] border border-[#3c4b39] rounded-2xl shadow-2xl p-6 md:p-7 flex flex-col gap-5 max-h-[86vh] overflow-y-auto">
        {/* NPC Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#3c4b39]/60 pb-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-13 h-13 rounded-2xl bg-[#232c21] border border-[#3c4b39] flex items-center justify-center shrink-0"
              style={{ color: npc.palette.hexAccent }}
            >
              <span className="material-symbols-outlined text-[28px]">{npc.icon}</span>
            </div>
            <div>
              <h2
                className="text-[22px] font-bold text-[#dbe6d5] leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {npc.name}
              </h2>
              <p
                className="text-[11px] uppercase tracking-wider mt-0.5"
                style={{ fontFamily: 'var(--font-mono)', color: npc.palette.hexAccent }}
              >
                {npc.role}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-[#2e372c] hover:bg-[#323c30] text-[#dbe6d5] text-[11px] font-bold uppercase cursor-pointer"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Close
          </button>
        </div>

        {/* Dialogue Speech Box */}
        <div className="bg-[#081007]/90 border border-[#3c4b39]/70 rounded-xl p-4 flex flex-col gap-3">
          <p className="text-[15px] text-[#dbe6d5] leading-relaxed">“{npc.greeting}”</p>
          <div className="pt-2 border-t border-[#3c4b39]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-[12px] text-[#bbcbb5]">
              <strong className="text-[#7bd0ff]">Field Tip:</strong>{' '}
              {npc.tips[tipIndex % npc.tips.length]}
            </p>
            {npc.tips.length > 1 && (
              <button
                type="button"
                onClick={() => setTipIndex((i) => (i + 1) % npc.tips.length)}
                className="text-[11px] font-bold uppercase text-[#7cff7b] hover:underline shrink-0 cursor-pointer self-start sm:self-center"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Next Tip
              </button>
            )}
          </div>
        </div>

        {/* Activity Actions (Trade if merchant/gatherer) */}
        {npc.canTrade && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#232c21] border border-[#3c4b39] rounded-xl p-4">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[24px] text-[#7bd0ff]">storefront</span>
              <div>
                <div className="text-[14px] font-bold text-[#dbe6d5]">Trading Post Available</div>
                <div className="text-[12px] text-[#bbcbb5]">
                  Exchange resources for Suncoins or acquire protected adventure gear.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenTrade}
              className="px-4 py-2 rounded-lg bg-[#7bd0ff] hover:bg-[#00a6e0] text-[#00354a] text-[11px] font-bold uppercase cursor-pointer whitespace-nowrap"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Open Trading Post
            </button>
          </div>
        )}

        {/* Missions Offered by this NPC */}
        <div className="flex flex-col gap-2.5">
          <h3
            className="text-[12px] font-bold uppercase tracking-wider text-[#bbcbb5]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Missions from {npc.name}
          </h3>
          {npcMissions.map((m) => {
            const state = missionStates[m.id];
            const status = state?.status ?? 'available';
            return (
              <div
                key={m.id}
                className="bg-[#081007]/85 border border-[#3c4b39]/65 rounded-xl p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div
                      className="text-[15px] font-bold text-[#dbe6d5]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {m.title}
                    </div>
                    <p className="text-[12px] text-[#bbcbb5] mt-0.5">{m.description}</p>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase shrink-0 ${
                      status === 'completed'
                        ? 'text-[#869580]'
                        : status === 'ready'
                          ? 'text-[#7cff7b]'
                          : status === 'active'
                            ? 'text-[#7bd0ff]'
                            : 'text-[#ffddcb]'
                    }`}
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {status === 'ready' ? 'Ready to Claim' : status}
                  </span>
                </div>

                {/* Objective checklist */}
                <div className="flex flex-col gap-1">
                  {m.objectives.map((obj) => {
                    const count = Math.min(obj.targetCount, state?.objectiveCounts[obj.id] ?? 0);
                    const done = count >= obj.targetCount;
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
                          {count}/{obj.targetCount}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Rewards + Action Button */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#3c4b39]/40">
                  <div
                    className="text-[11px] text-[#ffddcb] tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    Reward: +{m.rewards.xp} XP · +{m.rewards.coins} Suncoins
                    {m.rewards.skillPoints ? ` · +${m.rewards.skillPoints} Skill Pt` : ''}
                  </div>
                  {status === 'available' && (
                    <button
                      type="button"
                      onClick={() => onAcceptMission(m.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] text-[11px] font-bold uppercase cursor-pointer"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      Accept Mission
                    </button>
                  )}
                  {status === 'ready' && (
                    <button
                      type="button"
                      onClick={() => onClaimMission(m.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] text-[11px] font-bold uppercase cursor-pointer"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      Claim Reward
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
