import React, { useState } from 'react';
import { User } from 'firebase/auth';

interface RealmModalProps {
  isOpen: boolean;
  currentSeed: number;
  totalBlocks: number;
  level: number;
  activeCharacterName: string;
  user: User | null;
  onEnterRealm: () => void;
  onGenerateNewSeed: () => void;
  onOpenProfile: () => void;
}

export const RealmModal: React.FC<RealmModalProps> = ({
  isOpen,
  currentSeed,
  totalBlocks,
  level,
  activeCharacterName,
  user,
  onEnterRealm,
  onGenerateNewSeed,
  onOpenProfile,
}) => {
  const [showGuide, setShowGuide] = useState(false);

  if (!isOpen) return null;

  return (
    <div className="absolute inset-0 bg-[#081007]/85 z-40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl bg-[#232c21] border border-[#3c4b39] p-7 md:p-9 rounded-2xl shadow-2xl flex flex-col items-center text-center">
        {/* Glowing Logo Badge */}
        <div className="w-16 h-16 rounded-2xl bg-[#2e372c] border border-[#3c4b39] flex items-center justify-center text-[#7cff7b] shadow-[0_0_24px_rgba(56,229,77,0.3)] mb-4">
          <span className="material-symbols-outlined text-[36px]">view_in_ar</span>
        </div>

        <span
          className="text-[11px] uppercase tracking-widest text-[#7cff7b] font-bold"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          Expanded Adventure Sandbox
        </span>
        <h1
          className="text-[40px] md:text-[46px] font-bold text-[#dbe6d5] mt-1 mb-2 tracking-tight leading-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          VoxelCraft
        </h1>
        <p className="text-[14px] text-[#bbcbb5] max-w-md mb-5 leading-relaxed">
          Explore Meadowbrook Village, Emerald Woods, Azure River, Frostpeak Mountains, Crystal Cavern, and Sunstone Ruins. Meet villagers, complete missions, trade fair gear, and unlock specialist heroes.
        </p>

        {/* Main Action Buttons */}
        <div className="w-full flex flex-col gap-3">
          <button
            type="button"
            onClick={onEnterRealm}
            className="w-full py-3 px-4 bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] text-[12px] uppercase tracking-wider font-bold rounded-lg shadow-[0_0_16px_rgba(56,229,77,0.4)] transition-all hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span className="material-symbols-outlined text-[20px]">sports_esports</span>
            <span>Enter Realm · Click to Play</span>
          </button>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onGenerateNewSeed}
              className="py-2.5 px-3 bg-[#2e372c] hover:bg-[#323c30] text-[#dbe6d5] text-[11px] uppercase tracking-wider font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <span className="material-symbols-outlined text-[#7bd0ff] text-[18px]">casino</span>
              <span>New Seed</span>
            </button>
            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              className="py-2.5 px-3 bg-[#2e372c] hover:bg-[#323c30] text-[#dbe6d5] text-[11px] uppercase tracking-wider font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <span className="material-symbols-outlined text-[#ffddcb] text-[18px]">keyboard</span>
              <span>Controls</span>
            </button>
            <button
              type="button"
              onClick={onOpenProfile}
              className="py-2.5 px-3 bg-[#2e372c] hover:bg-[#323c30] text-[#dbe6d5] text-[11px] uppercase tracking-wider font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <span className="material-symbols-outlined text-[#7cff7b] text-[18px]">
                {user ? 'cloud_done' : 'login'}
              </span>
              <span>{user ? 'Account' : 'Sign In'}</span>
            </button>
          </div>
        </div>

        {/* Collapsible PC Input Mapping */}
        {showGuide && (
          <div className="mt-4 w-full bg-[#081007]/90 border border-[#3c4b39]/60 p-4 rounded-xl text-left">
            <div
              className="text-[11px] font-bold text-[#7cff7b] uppercase mb-2"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Controls & Interactions
            </div>
            <div
              className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-[#bbcbb5]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <div>
                <span className="text-[#dbe6d5] font-bold">W, A, S, D</span> : Walk (Shift Sprint)
              </div>
              <div>
                <span className="text-[#dbe6d5] font-bold">Left-Click</span> : Break / Talk NPC
              </div>
              <div>
                <span className="text-[#dbe6d5] font-bold">Right-Click</span> : Place Voxel
              </div>
              <div>
                <span className="text-[#dbe6d5] font-bold">Key T</span> : Talk to Nearby NPC
              </div>
              <div>
                <span className="text-[#dbe6d5] font-bold">1 - 9 Keys</span> : Hotbar Select
              </div>
              <div>
                <span className="text-[#dbe6d5] font-bold">Spacebar</span> : Jump
              </div>
              <div>
                <span className="text-[#dbe6d5] font-bold">Key F</span> : 1st / 3rd Person Cam
              </div>
              <div>
                <span className="text-[#dbe6d5] font-bold">Key E / Esc</span> : Forge / Menu
              </div>
            </div>
          </div>
        )}

        {/* World Seed & Active Explorer Status */}
        <div
          className="w-full flex flex-wrap items-center justify-between gap-2 mt-5 pt-3 border-t border-[#3c4b39]/50 text-[11px] text-[#bbcbb5] tabular-nums"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          <span>
            LV.{level} {activeCharacterName.toUpperCase()} · SEED #{currentSeed}
          </span>
          <span className="text-[#7cff7b] font-bold">
            {totalBlocks.toLocaleString()} VOXELS · {user ? 'CLOUD SYNCED' : 'LOCAL SAVE'}
          </span>
        </div>
      </div>
    </div>
  );
};
