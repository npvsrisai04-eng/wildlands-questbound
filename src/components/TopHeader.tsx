import React from 'react';
import { User } from 'firebase/auth';
import { NavSection } from '../types/voxel';

interface TopHeaderProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  coins: number;
  level: number;
  readyMissionsCount: number;
  unspentSkillPoints: number;
  user: User | null;
  authLoading: boolean;
  onQuickGoogleSignIn: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: 'realm-canvas', label: 'Realm' },
  { id: 'missions', label: 'Missions' },
  { id: 'characters', label: 'Characters' },
  { id: 'skills', label: 'Skills' },
  { id: 'inventory-trade', label: 'Inventory & Trade' },
  { id: 'world-catalog', label: 'World & Forge' },
];

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeSection,
  onSelectSection,
  coins,
  level,
  readyMissionsCount,
  unspentSkillPoints,
  user,
  authLoading,
  onQuickGoogleSignIn,
}) => {
  return (
    <header className="fixed top-0 left-0 w-full z-50 bg-[#0d150c]/95 border-b border-[#3c4b39]/60 shadow-[0_1px_12px_rgba(0,0,0,0.45)]">
      <div className="h-16 w-full px-4 md:px-6 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection('realm-canvas')}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7cff7b] rounded"
        >
          <div className="w-9 h-9 bg-[#232c21] border border-[#3c4b39] rounded flex items-center justify-center text-[#7cff7b] shadow-[0_0_12px_rgba(56,229,77,0.22)]">
            <span className="material-symbols-outlined text-[20px]">view_in_ar</span>
          </div>
          <span
            className="text-[19px] font-semibold tracking-wider uppercase text-[#dbe6d5] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            VoxelCraft
          </span>
        </button>

        {/* Zone 2: Primary Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            const showMissionCount = item.id === 'missions' && readyMissionsCount > 0;
            const showSkillCount = item.id === 'skills' && unspentSkillPoints > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`px-3 py-2 text-[11px] font-bold uppercase tracking-wider rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7cff7b] ${
                  isActive
                    ? 'bg-[#2e372c] text-[#7cff7b]'
                    : 'text-[#bbcbb5] hover:text-[#dbe6d5] hover:bg-[#232c21]'
                }`}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                <span>{item.label}</span>
                {showMissionCount && (
                  <span className="px-1.5 py-0.5 text-[10px] rounded bg-[#7cff7b] text-[#003908] font-bold tabular-nums">
                    {readyMissionsCount}
                  </span>
                )}
                {showSkillCount && (
                  <span className="px-1.5 py-0.5 text-[10px] rounded bg-[#7bd0ff] text-[#00354a] font-bold tabular-nums">
                    +{unspentSkillPoints}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Suncoins + Google Account / Profile */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onSelectSection('inventory-trade')}
            title="Suncoins Balance — Open Trading Post"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#232c21] hover:bg-[#2e372c] border border-[#3c4b39] text-[#ffddcb] text-[11px] font-bold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span className="material-symbols-outlined text-[16px] text-[#ffb88e]">monetization_on</span>
            <span>{coins.toLocaleString()}</span>
          </button>

          {authLoading ? (
            <div
              className="px-3 py-1.5 bg-[#232c21] border border-[#3c4b39] text-[#bbcbb5] text-[11px] rounded whitespace-nowrap"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Checking account...
            </div>
          ) : user ? (
            <button
              type="button"
              onClick={() => onSelectSection('profile')}
              title="Open Explorer Profile & Cloud Sync"
              className={`flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeSection === 'profile'
                  ? 'bg-[#2e372c] border-[#7cff7b] text-[#dbe6d5]'
                  : 'bg-[#232c21] hover:bg-[#2e372c] border-[#3c4b39] text-[#dbe6d5]'
              }`}
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Explorer'}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-[#7cff7b] text-[#003908] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[15px]">person</span>
                </div>
              )}
              <span
                className="text-[11px] font-bold max-w-[110px] truncate"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Lv.{level} {user.displayName?.split(' ')[0] || 'Profile'}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onQuickGoogleSignIn}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] text-[11px] font-bold uppercase tracking-wider rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                <span className="material-symbols-outlined text-[16px]">login</span>
                <span>Google Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectSection('profile')}
                title="Explorer Profile (Guest)"
                aria-label="Open Explorer Profile"
                className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                  activeSection === 'profile'
                    ? 'bg-[#2e372c] border-[#7cff7b] text-[#7cff7b]'
                    : 'bg-[#232c21] border-[#3c4b39] text-[#dbe6d5] hover:bg-[#2e372c]'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">person</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile / Tablet Compact Nav Bar */}
      <div className="flex lg:hidden items-center justify-start gap-1 overflow-x-auto border-t border-[#3c4b39]/40 px-2 py-1.5 bg-[#0d150c]">
        {[...NAV_ITEMS, { id: 'profile' as NavSection, label: 'Profile' }].map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded whitespace-nowrap shrink-0 ${
                isActive ? 'bg-[#2e372c] text-[#7cff7b]' : 'text-[#bbcbb5]'
              }`}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {item.label}
              {item.id === 'missions' && readyMissionsCount > 0 ? ` (${readyMissionsCount})` : ''}
            </button>
          );
        })}
      </div>
    </header>
  );
};
