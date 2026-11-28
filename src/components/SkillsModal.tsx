import React from 'react';
import { SKILL_DEFINITIONS } from '../data/gameContent';
import { SkillBranch, SkillDefinition, SkillId } from '../types/voxel';

interface SkillsModalProps {
  isOpen: boolean;
  level: number;
  skillPoints: number;
  unlockedSkills: SkillId[];
  onUnlockSkill: (skillId: SkillId) => void;
  onClose: () => void;
}

const BRANCH_META: { id: SkillBranch; title: string; subtitle: string; icon: string; color: string }[] = [
  {
    id: 'exploration',
    title: 'Exploration',
    subtitle: 'Speed, Agility & Reach',
    icon: 'explore',
    color: '#7cff7b',
  },
  {
    id: 'gathering',
    title: 'Gathering & Craft',
    subtitle: 'Yields, Forge & Blueprints',
    icon: 'handyman',
    color: '#ffb88e',
  },
  {
    id: 'adventure',
    title: 'Adventure & Trade',
    subtitle: 'Commerce, Coins & Aura',
    icon: 'auto_awesome',
    color: '#7bd0ff',
  },
];

export const SkillsModal: React.FC<SkillsModalProps> = ({
  isOpen,
  level,
  skillPoints,
  unlockedSkills,
  onUnlockSkill,
  onClose,
}) => {
  if (!isOpen) return null;

  const getSkillName = (id?: SkillId) =>
    SKILL_DEFINITIONS.find((s) => s.id === id)?.name ?? '';

  const renderSkillCard = (skill: SkillDefinition) => {
    const isUnlocked = unlockedSkills.includes(skill.id);
    const hasPrereq =
      !skill.prerequisiteSkillId || unlockedSkills.includes(skill.prerequisiteSkillId);
    const meetsLevel = level >= skill.minLevel;
    const hasPoints = skillPoints >= skill.cost;
    const canUnlock = !isUnlocked && hasPrereq && meetsLevel && hasPoints;

    return (
      <div
        key={skill.id}
        className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
          isUnlocked
            ? 'bg-[#232c21] border-[#7cff7b]'
            : canUnlock
              ? 'bg-[#081007]/90 border-[#7bd0ff]/75'
              : 'bg-[#081007]/75 border-[#3c4b39]/55'
        }`}
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${
                  isUnlocked
                    ? 'bg-[#7cff7b]/15 border-[#7cff7b] text-[#7cff7b]'
                    : 'bg-[#192217] border-[#3c4b39] text-[#bbcbb5]'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">{skill.icon}</span>
              </div>
              <div>
                <div
                  className="text-[10px] uppercase text-[#869580]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Tier {skill.tier}
                </div>
                <h4
                  className="text-[15px] font-bold text-[#dbe6d5] leading-tight"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {skill.name}
                </h4>
              </div>
            </div>

            <span
              className={`text-[10px] font-bold uppercase shrink-0 tabular-nums ${
                isUnlocked ? 'text-[#7cff7b]' : 'text-[#ffddcb]'
              }`}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {isUnlocked ? 'Learned' : `${skill.cost} SP`}
            </span>
          </div>

          <p className="text-[12px] text-[#bbcbb5] leading-snug">{skill.description}</p>

          <div
            className="text-[11px] font-bold text-[#7bd0ff] bg-[#192217] border border-[#3c4b39]/50 rounded-md px-2.5 py-1.5"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {skill.effectSummary}
          </div>

          {!isUnlocked && (
            <div
              className="flex flex-col gap-1 text-[10px] tabular-nums pt-1"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <div className={meetsLevel ? 'text-[#7cff7b]' : 'text-[#bbcbb5]'}>
                {meetsLevel ? '✓ ' : '○ '}
                Level {Math.min(level, skill.minLevel)} / {skill.minLevel}
              </div>
              {skill.prerequisiteSkillId && (
                <div className={hasPrereq ? 'text-[#7cff7b]' : 'text-[#bbcbb5]'}>
                  {hasPrereq ? '✓ ' : '○ '}
                  Requires: {getSkillName(skill.prerequisiteSkillId)}
                </div>
              )}
              <div className={hasPoints ? 'text-[#7cff7b]' : 'text-[#ffddcb]'}>
                {hasPoints ? '✓ ' : '○ '}
                Skill Points: {Math.min(skillPoints, skill.cost)} / {skill.cost}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={!canUnlock}
          onClick={() => onUnlockSkill(skill.id)}
          className={`w-full py-2 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors ${
            isUnlocked
              ? 'bg-[#2e372c] text-[#7cff7b] cursor-default'
              : canUnlock
                ? 'bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] cursor-pointer'
                : 'bg-[#192217] border border-[#3c4b39]/50 text-[#869580] cursor-not-allowed'
          }`}
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {isUnlocked
            ? 'Active Skill'
            : canUnlock
              ? `Unlock (${skill.cost} SP)`
              : !hasPrereq
                ? 'Unlock Previous Tier'
                : !meetsLevel
                  ? `Reach Level ${skill.minLevel}`
                  : `Need ${skill.cost} Skill Pt${skill.cost > 1 ? 's' : ''}`}
        </button>
      </div>
    );
  };

  return (
    <div className="absolute inset-0 bg-[#081007]/88 z-40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-5xl bg-[#192217] border border-[#3c4b39] rounded-2xl shadow-2xl p-6 md:p-8 flex flex-col gap-6 max-h-[86vh] overflow-y-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#3c4b39]/60 pb-4">
          <div>
            <h2
              className="text-[24px] font-bold text-[#dbe6d5]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Explorer Skill Tree
            </h2>
            <p className="text-[13px] text-[#bbcbb5]">
              Level up and complete missions to earn Skill Points. Each unlocked skill immediately enhances your abilities in the realm.
            </p>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-center">
            <div
              className="px-3.5 py-1.5 rounded-lg bg-[#081007] border border-[#3c4b39] text-[12px] font-bold text-[#7bd0ff] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {skillPoints} Skill Point{skillPoints === 1 ? '' : 's'} · Lv.{level}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-[#2e372c] hover:bg-[#323c30] text-[#dbe6d5] text-[12px] font-bold uppercase cursor-pointer"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Back to Realm
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {BRANCH_META.map((branch) => {
            const branchSkills = SKILL_DEFINITIONS.filter((s) => s.branch === branch.id).sort(
              (a, b) => a.tier - b.tier
            );
            const learnedInBranch = branchSkills.filter((s) => unlockedSkills.includes(s.id)).length;
            return (
              <div
                key={branch.id}
                className="bg-[#0d150c] border border-[#3c4b39]/70 rounded-2xl p-4 flex flex-col gap-3.5"
              >
                <div className="flex items-center justify-between border-b border-[#3c4b39]/50 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="material-symbols-outlined text-[22px]"
                      style={{ color: branch.color }}
                    >
                      {branch.icon}
                    </span>
                    <div>
                      <h3
                        className="text-[16px] font-bold text-[#dbe6d5]"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {branch.title}
                      </h3>
                      <p className="text-[11px] text-[#869580]">{branch.subtitle}</p>
                    </div>
                  </div>
                  <span
                    className="text-[11px] font-bold text-[#bbcbb5] tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {learnedInBranch}/{branchSkills.length}
                  </span>
                </div>

                <div className="flex flex-col gap-3">{branchSkills.map(renderSkillCard)}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
