import React, { useState } from 'react';
import { getAdjustedSchematicCost } from '../data/gameContent';
import { BLUEPRINT_SCHEMATICS, CURATED_REALMS } from '../engine/worldGen';
import { BlueprintSchematic, InventoryCounts, SavedRealmEntry } from '../types/voxel';

interface WorldArchivesModalProps {
  isOpen: boolean;
  currentSeed: number;
  savedRealms: SavedRealmEntry[];
  inventory: InventoryCounts;
  schematicDiscount: number;
  isSignedIn: boolean;
  onClose: () => void;
  onLoadCuratedSeed: (seed: number, name: string) => void;
  onSaveSnapshot: (name: string) => void;
  onLoadSnapshot: (entry: SavedRealmEntry) => void;
  onDeleteSnapshot: (entry: SavedRealmEntry) => void;
  onExportWorld: () => void;
  onDeploySchematic: (schematic: BlueprintSchematic) => void;
}

export const WorldArchivesModal: React.FC<WorldArchivesModalProps> = ({
  isOpen,
  currentSeed,
  savedRealms,
  inventory,
  schematicDiscount,
  isSignedIn,
  onClose,
  onLoadCuratedSeed,
  onSaveSnapshot,
  onLoadSnapshot,
  onDeleteSnapshot,
  onExportWorld,
  onDeploySchematic,
}) => {
  const [activeTab, setActiveTab] = useState<'archives' | 'schematics'>('archives');
  const [realmName, setRealmName] = useState('');
  const [customSeed, setCustomSeed] = useState('');

  if (!isOpen) return null;

  const handleCreateSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = realmName.trim() || `Realm #${currentSeed}`;
    onSaveSnapshot(trimmed);
    setRealmName('');
  };

  const handleLoadCustomSeed = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customSeed.trim(), 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      onLoadCuratedSeed(parsed, `Seed #${parsed}`);
      setCustomSeed('');
    }
  };

  return (
    <div className="absolute inset-0 bg-[#081007]/88 z-40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#192217] border border-[#3c4b39] rounded-2xl shadow-2xl p-6 md:p-8 flex flex-col gap-6 max-h-[86vh] overflow-y-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#3c4b39]/60 pb-4">
          <div>
            <h2
              className="text-[24px] font-bold text-[#dbe6d5]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              World Archives & Blueprint Forge
            </h2>
            <p className="text-[13px] text-[#bbcbb5]">
              Deploy pre-engineered blueprint schematics, switch realm seeds, or manage your saved world snapshots.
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

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 bg-[#081007] border border-[#3c4b39]/60 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('archives')}
              className={`px-4 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                activeTab === 'archives'
                  ? 'bg-[#2e372c] text-[#7cff7b]'
                  : 'text-[#bbcbb5] hover:text-[#dbe6d5]'
              }`}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              World Archives & Saves
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('schematics')}
              className={`px-4 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                activeTab === 'schematics'
                  ? 'bg-[#2e372c] text-[#7bd0ff]'
                  : 'text-[#bbcbb5] hover:text-[#dbe6d5]'
              }`}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Blueprint Schematics ({BLUEPRINT_SCHEMATICS.length})
            </button>
          </div>

          {activeTab === 'schematics' && schematicDiscount > 0 && (
            <span
              className="text-[11px] font-bold text-[#7cff7b] bg-[#081007] border border-[#7cff7b]/40 px-3 py-1 rounded-lg"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Architect Blueprint Active: -25% Cost
            </span>
          )}
        </div>

        {activeTab === 'archives' ? (
          <>
            {/* Save Current & Custom Seed Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <form
                onSubmit={handleCreateSnapshot}
                className="bg-[#081007] border border-[#3c4b39]/60 rounded-xl p-4 flex flex-col gap-2.5"
              >
                <label
                  htmlFor="snapshot-name-input"
                  className="text-[11px] font-bold uppercase text-[#7cff7b]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Save Snapshot ({isSignedIn ? 'Cloud + Local' : 'Local'} · Seed #{currentSeed})
                </label>
                <div className="flex gap-2">
                  <input
                    id="snapshot-name-input"
                    type="text"
                    value={realmName}
                    onChange={(e) => setRealmName(e.target.value)}
                    placeholder="Name this realm snapshot..."
                    className="flex-1 bg-[#192217] border border-[#3c4b39] rounded-lg px-3 py-2 text-[13px] text-[#dbe6d5] placeholder-[#869580] focus:outline-none focus:border-[#7cff7b]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] text-[11px] font-bold uppercase rounded-lg cursor-pointer whitespace-nowrap"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    Save Slot
                  </button>
                </div>
              </form>

              <form
                onSubmit={handleLoadCustomSeed}
                className="bg-[#081007] border border-[#3c4b39]/60 rounded-xl p-4 flex flex-col gap-2.5"
              >
                <label
                  htmlFor="custom-seed-input"
                  className="text-[11px] font-bold uppercase text-[#7bd0ff]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Generate from Custom Seed
                </label>
                <div className="flex gap-2">
                  <input
                    id="custom-seed-input"
                    type="number"
                    value={customSeed}
                    onChange={(e) => setCustomSeed(e.target.value)}
                    placeholder="e.g. 52910482"
                    className="flex-1 bg-[#192217] border border-[#3c4b39] rounded-lg px-3 py-2 text-[13px] text-[#dbe6d5] placeholder-[#869580] focus:outline-none focus:border-[#7bd0ff]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#2e372c] hover:bg-[#323c30] border border-[#3c4b39] text-[#dbe6d5] text-[11px] font-bold uppercase rounded-lg cursor-pointer whitespace-nowrap"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    Load Seed
                  </button>
                </div>
              </form>
            </div>

            {/* Curated Realms */}
            <div>
              <h3
                className="text-[12px] font-bold uppercase tracking-wider text-[#bbcbb5] mb-3"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Curated Realm Seeds
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CURATED_REALMS.map((realm) => {
                  const isCurrent = realm.seed === currentSeed;
                  return (
                    <div
                      key={realm.id}
                      className={`p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                        isCurrent
                          ? 'bg-[#232c21] border-[#7cff7b]'
                          : 'bg-[#081007]/80 border-[#3c4b39]/60 hover:border-[#869580]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[16px] font-bold text-[#dbe6d5]"
                            style={{ fontFamily: 'var(--font-display)' }}
                          >
                            {realm.name}
                          </span>
                          <span
                            className="text-[11px] text-[#7bd0ff] tabular-nums"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            #{realm.seed}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#7cff7b] mt-0.5">{realm.biome}</p>
                        <p className="text-[12px] text-[#bbcbb5] mt-1">{realm.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onLoadCuratedSeed(realm.seed, realm.name)}
                        className="w-full py-2 rounded-lg bg-[#2e372c] hover:bg-[#7cff7b] text-[#dbe6d5] hover:text-[#003908] text-[11px] font-bold uppercase transition-colors cursor-pointer"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {isCurrent ? 'Regenerate Realm' : 'Travel to Realm'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Saved Snapshots */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3
                  className="text-[12px] font-bold uppercase tracking-wider text-[#bbcbb5]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Saved World Snapshots ({savedRealms.length})
                </h3>
                <button
                  type="button"
                  onClick={onExportWorld}
                  className="text-[11px] font-bold uppercase text-[#7bd0ff] hover:underline cursor-pointer"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Export Current as JSON
                </button>
              </div>

              {savedRealms.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#081007]/70 border border-[#3c4b39]/40 text-center text-[13px] text-[#869580]">
                  No archived world snapshots yet. Use “Save Slot” above to store your sculpted terrain.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {savedRealms.map((entry) => (
                    <div
                      key={`${entry.source}-${entry.id}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#081007]/85 border border-[#3c4b39]/60"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-bold text-[#dbe6d5]">{entry.name}</span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                              entry.source === 'cloud'
                                ? 'bg-[#7bd0ff]/15 text-[#7bd0ff]'
                                : 'bg-[#2e372c] text-[#bbcbb5]'
                            }`}
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {entry.source === 'cloud' ? 'Cloud' : 'Local'}
                          </span>
                        </div>
                        <div
                          className="text-[11px] text-[#bbcbb5] tabular-nums mt-0.5"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          Seed #{entry.seed} · {entry.biome} · {entry.blockCount.toLocaleString()} blocks · {entry.savedAt}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onLoadSnapshot(entry)}
                          className="px-3 py-1.5 rounded-lg bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] text-[11px] font-bold uppercase cursor-pointer"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSnapshot(entry)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#2e372c] hover:bg-[#93000a] text-[#ffb4ab] text-[11px] font-bold uppercase cursor-pointer"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          /* BLUEPRINT SCHEMATICS TAB */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {BLUEPRINT_SCHEMATICS.map((blueprint) => {
              const adjustedCost = getAdjustedSchematicCost(blueprint.cost, schematicDiscount);
              const costEntries = Object.entries(adjustedCost) as [
                keyof InventoryCounts,
                number,
              ][];
              const canAfford = costEntries.every(
                ([slug, amount]) => (inventory[slug] ?? 0) >= amount
              );

              return (
                <div
                  key={blueprint.id}
                  className="bg-[#081007]/85 border border-[#3c4b39]/65 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-12 h-12 rounded-xl bg-[#232c21] border border-[#3c4b39] flex items-center justify-center shrink-0">
                      <span
                        className={`material-symbols-outlined text-[26px] ${blueprint.accentClass}`}
                      >
                        {blueprint.icon}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3
                          className="text-[17px] font-bold text-[#dbe6d5] truncate"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {blueprint.name}
                        </h3>
                        <span
                          className="text-[11px] text-[#869580] shrink-0"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {blueprint.category}
                        </span>
                      </div>
                      <p className="text-[13px] text-[#bbcbb5] mt-1 leading-snug">
                        {blueprint.summary}
                      </p>
                      <div
                        className="flex items-center gap-3 mt-2.5 text-[11px] text-[#869580] tabular-nums"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        <span>Size: {blueprint.dimensions}</span>
                        <span>·</span>
                        <span>{blueprint.blockCount} blocks</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#3c4b39]/40">
                    <div
                      className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {costEntries.map(([slug, amount]) => {
                        const hasEnough = (inventory[slug] ?? 0) >= amount;
                        return (
                          <span
                            key={slug}
                            className={hasEnough ? 'text-[#bbcbb5]' : 'text-[#ffb4ab]'}
                          >
                            {amount} {slug} ({inventory[slug] ?? 0})
                          </span>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onDeploySchematic(blueprint)}
                      className={`px-4 py-2 rounded-lg text-[11px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
                        canAfford
                          ? 'bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] cursor-pointer'
                          : 'bg-[#2e372c] text-[#869580] cursor-not-allowed'
                      }`}
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      Deploy Structure
                    </button>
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
