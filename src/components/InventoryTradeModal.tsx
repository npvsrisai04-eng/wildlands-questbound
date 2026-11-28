import React, { useState } from 'react';
import {
  GEAR_ITEMS,
  getAdjustedTradeCoins,
  TRADE_OFFERS,
} from '../data/gameContent';
import {
  BLOCK_DEFINITIONS,
  BlockType,
  GearId,
  InventoryCounts,
  TradeOffer,
} from '../types/voxel';

interface InventoryTradeModalProps {
  isOpen: boolean;
  initialTab?: 'inventory' | 'trade';
  coins: number;
  inventory: InventoryCounts;
  ownedGear: GearId[];
  equippedGearId: GearId | '';
  tradeDiscount: number;
  craftBonus: number;
  onEquipGear: (gearId: GearId) => void;
  onConfirmTrade: (offer: TradeOffer, adjustedCoins: number) => void;
  onCraftRecipe: (recipeId: 'wood-to-brick' | 'sand-to-crystal' | 'crystal-beacon') => void;
  onClose: () => void;
}

const ALL_BLOCK_TYPES: Exclude<BlockType, BlockType.AIR>[] = [
  BlockType.GRASS,
  BlockType.DIRT,
  BlockType.STONE,
  BlockType.SAND,
  BlockType.WATER,
  BlockType.WOOD,
  BlockType.LEAVES,
  BlockType.SNOW,
  BlockType.CRYSTAL,
  BlockType.BRICK,
  BlockType.MAGMA,
];

const GEAR_ORDER: GearId[] = ['oak-staff', 'copper-hammer', 'sunstone-blade', 'aegis-wand'];

export const InventoryTradeModal: React.FC<InventoryTradeModalProps> = ({
  isOpen,
  initialTab = 'inventory',
  coins,
  inventory,
  ownedGear,
  equippedGearId,
  tradeDiscount,
  craftBonus,
  onEquipGear,
  onConfirmTrade,
  onCraftRecipe,
  onClose,
}) => {
  const [tab, setTab] = useState<'inventory' | 'trade'>(initialTab);
  const [pendingTrade, setPendingTrade] = useState<{
    offer: TradeOffer;
    adjustedCoins: number;
  } | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setPendingTrade(null);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const gearOffers = TRADE_OFFERS.filter((o) => o.kind === 'gear');
  const buyResourceOffers = TRADE_OFFERS.filter(
    (o) => o.kind === 'resource' && o.direction === 'buy'
  );
  const sellResourceOffers = TRADE_OFFERS.filter(
    (o) => o.kind === 'resource' && o.direction === 'sell'
  );

  const canAffordOffer = (offer: TradeOffer, adjustedCoins: number): boolean => {
    if (offer.kind === 'gear' && offer.gearId) {
      if (ownedGear.includes(offer.gearId)) return false;
      return coins >= adjustedCoins;
    }
    if (offer.direction === 'buy') {
      return coins >= adjustedCoins;
    }
    if (offer.direction === 'sell' && offer.blockSlug) {
      return (inventory[offer.blockSlug] ?? 0) >= offer.quantity;
    }
    return false;
  };

  return (
    <div className="absolute inset-0 bg-[#081007]/88 z-40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-[#192217] border border-[#3c4b39] rounded-2xl shadow-2xl p-6 md:p-8 flex flex-col gap-6 max-h-[86vh] overflow-y-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#3c4b39]/60 pb-4">
          <div>
            <h2
              className="text-[24px] font-bold text-[#dbe6d5]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Inventory & Trading Post
            </h2>
            <p className="text-[13px] text-[#bbcbb5]">
              Manage harvested resources, equip protected adventure gear, and exchange goods with Meadowbrook merchants.
            </p>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-center">
            <div
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#081007] border border-[#3c4b39] text-[12px] font-bold text-[#ffddcb] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <span className="material-symbols-outlined text-[16px] text-[#ffb88e]">
                monetization_on
              </span>
              <span>{coins.toLocaleString()} Suncoins</span>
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

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 bg-[#081007] border border-[#3c4b39]/60 rounded-xl">
            <button
              type="button"
              onClick={() => setTab('inventory')}
              className={`px-4 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                tab === 'inventory'
                  ? 'bg-[#2e372c] text-[#7cff7b]'
                  : 'text-[#bbcbb5] hover:text-[#dbe6d5]'
              }`}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Satchel & Protected Gear
            </button>
            <button
              type="button"
              onClick={() => setTab('trade')}
              className={`px-4 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                tab === 'trade'
                  ? 'bg-[#2e372c] text-[#7bd0ff]'
                  : 'text-[#bbcbb5] hover:text-[#dbe6d5]'
              }`}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Trading Post (Mira)
            </button>
          </div>

          {tradeDiscount > 0 && (
            <span
              className="text-[11px] font-bold text-[#7cff7b] bg-[#081007] border border-[#7cff7b]/40 px-3 py-1 rounded-lg"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Shrewd Negotiator Active: 15% Better Rates
            </span>
          )}
        </div>

        {/* TAB 1: INVENTORY & PROTECTED GEAR */}
        {tab === 'inventory' && (
          <div className="flex flex-col gap-6">
            {/* Protected Adventure Tools & Friendly Weapons */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-3">
                <h3
                  className="text-[12px] font-bold uppercase tracking-wider text-[#7cff7b]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Protected Adventure Gear ({ownedGear.length}/{GEAR_ORDER.length})
                </h3>
                <span className="text-[12px] text-[#bbcbb5]">
                  Soulbound equipment cannot be dropped, broken, or accidentally sold.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {GEAR_ORDER.map((id) => {
                  const gear = GEAR_ITEMS[id];
                  const owned = ownedGear.includes(id);
                  const equipped = equippedGearId === id;

                  return (
                    <div
                      key={id}
                      className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                        equipped
                          ? 'bg-[#232c21] border-[#7cff7b]'
                          : owned
                            ? 'bg-[#081007]/85 border-[#3c4b39]/75'
                            : 'bg-[#081007]/60 border-[#3c4b39]/40'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="w-11 h-11 rounded-xl bg-[#192217] border border-[#3c4b39] flex items-center justify-center shrink-0"
                          style={{ color: gear.colorHex }}
                        >
                          <span className="material-symbols-outlined text-[24px]">{gear.icon}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div
                              className="text-[15px] font-bold text-[#dbe6d5] truncate"
                              style={{ fontFamily: 'var(--font-display)' }}
                            >
                              {gear.name}
                            </div>
                            <span
                              className="text-[10px] font-bold uppercase text-[#7bd0ff] shrink-0"
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              Protected
                            </span>
                          </div>
                          <div className="text-[11px] text-[#869580]">{gear.category}</div>
                          <p className="text-[12px] text-[#bbcbb5] mt-1">{gear.description}</p>
                          <div
                            className="text-[11px] text-[#7cff7b] mt-1.5"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {gear.bonusText}
                          </div>
                        </div>
                      </div>

                      {owned ? (
                        <button
                          type="button"
                          disabled={equipped}
                          onClick={() => onEquipGear(id)}
                          className={`w-full py-2 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors ${
                            equipped
                              ? 'bg-[#2e372c] text-[#7cff7b] cursor-default'
                              : 'bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] cursor-pointer'
                          }`}
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {equipped ? 'Equipped in Hand' : 'Equip Gear'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setTab('trade')}
                          className="w-full py-2 rounded-lg bg-[#2e372c] hover:bg-[#323c30] text-[#7bd0ff] text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          Available at Trading Post ({gear.costCoins} Suncoins)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Resource Satchel */}
            <div>
              <h3
                className="text-[12px] font-bold uppercase tracking-wider text-[#bbcbb5] mb-3"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Harvested Materials Satchel
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {ALL_BLOCK_TYPES.map((bt) => {
                  const def = BLOCK_DEFINITIONS[bt];
                  const qty = inventory[def.slug] ?? 0;
                  return (
                    <div
                      key={def.slug}
                      className="p-3 rounded-xl bg-[#081007]/85 border border-[#3c4b39]/60 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`material-symbols-outlined text-[22px] shrink-0 ${def.iconColorClass}`}
                        >
                          {def.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[12px] font-bold text-[#dbe6d5] truncate">
                            {def.name}
                          </div>
                          <div
                            className="text-[10px] text-[#869580] uppercase"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {def.slug}
                          </div>
                        </div>
                      </div>
                      <span
                        className="text-[14px] font-bold text-[#7cff7b] tabular-nums shrink-0"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {qty}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Synthesizer Shortcut */}
            <div className="bg-[#081007]/80 border border-[#3c4b39]/60 rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3
                  className="text-[12px] font-bold uppercase tracking-wider text-[#ffddcb]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Quick Material Forge {craftBonus > 0 ? `(+${craftBonus} Master Forger Bonus)` : ''}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => onCraftRecipe('wood-to-brick')}
                  className="p-3 rounded-lg bg-[#192217] hover:bg-[#232c21] border border-[#3c4b39] text-left transition-colors cursor-pointer"
                >
                  <div className="text-[12px] font-bold text-[#dbe6d5]">
                    Forge {4 + craftBonus}× Brick Masonry
                  </div>
                  <div className="text-[11px] text-[#bbcbb5] mt-0.5">
                    Cost: 2 Timber (Have {inventory.wood})
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onCraftRecipe('sand-to-crystal')}
                  className="p-3 rounded-lg bg-[#192217] hover:bg-[#232c21] border border-[#3c4b39] text-left transition-colors cursor-pointer"
                >
                  <div className="text-[12px] font-bold text-[#dbe6d5]">
                    Forge {1 + craftBonus}× Crystal Gem
                  </div>
                  <div className="text-[11px] text-[#bbcbb5] mt-0.5">
                    Cost: 4 Sand (Have {inventory.sand})
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onCraftRecipe('crystal-beacon')}
                  className="p-3 rounded-lg bg-[#192217] hover:bg-[#232c21] border border-[#3c4b39] text-left transition-colors cursor-pointer"
                >
                  <div className="text-[12px] font-bold text-[#dbe6d5]">Deploy Beacon Shrine</div>
                  <div className="text-[11px] text-[#bbcbb5] mt-0.5">
                    Cost: 1 Crystal (Have {inventory.crystal})
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TRADING POST */}
        {tab === 'trade' && (
          <div className="flex flex-col gap-6">
            {/* Protected Adventure Gear Store */}
            <div>
              <h3
                className="text-[12px] font-bold uppercase tracking-wider text-[#ffddcb] mb-3"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Friendly Adventure Gear (Protected · Buy Once)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {gearOffers.map((offer) => {
                  const adjusted = getAdjustedTradeCoins(offer, tradeDiscount);
                  const alreadyOwned = offer.gearId ? ownedGear.includes(offer.gearId) : false;
                  const affordable = canAffordOffer(offer, adjusted);
                  return (
                    <div
                      key={offer.id}
                      className="p-4 rounded-xl bg-[#081007]/85 border border-[#3c4b39]/70 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <span className={`material-symbols-outlined text-[26px] ${offer.accentClass}`}>
                          {offer.icon}
                        </span>
                        <div>
                          <div className="text-[14px] font-bold text-[#dbe6d5]">{offer.title}</div>
                          <p className="text-[12px] text-[#bbcbb5] mt-0.5">{offer.description}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#3c4b39]/40">
                        <span
                          className="text-[12px] font-bold text-[#ffddcb] tabular-nums"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {alreadyOwned ? 'Owned' : `${adjusted} Suncoins`}
                        </span>
                        <button
                          type="button"
                          disabled={alreadyOwned || !affordable}
                          onClick={() => setPendingTrade({ offer, adjustedCoins: adjusted })}
                          className={`px-3.5 py-1.5 rounded-lg text-[11px] font-bold uppercase ${
                            alreadyOwned
                              ? 'bg-[#2e372c] text-[#7cff7b] cursor-default'
                              : affordable
                                ? 'bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] cursor-pointer'
                                : 'bg-[#2e372c] text-[#869580] cursor-not-allowed'
                          }`}
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {alreadyOwned ? 'Protected' : 'Review Trade'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Buy & Sell Resources */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Buy Materials */}
              <div className="flex flex-col gap-2.5">
                <h3
                  className="text-[12px] font-bold uppercase tracking-wider text-[#7bd0ff]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Buy Resource Bundles
                </h3>
                {buyResourceOffers.map((offer) => {
                  const adjusted = getAdjustedTradeCoins(offer, tradeDiscount);
                  const affordable = canAffordOffer(offer, adjusted);
                  return (
                    <div
                      key={offer.id}
                      className="p-3.5 rounded-xl bg-[#081007]/85 border border-[#3c4b39]/65 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`material-symbols-outlined text-[24px] ${offer.accentClass}`}>
                          {offer.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold text-[#dbe6d5] truncate">
                            {offer.quantity}× {offer.title}
                          </div>
                          <div className="text-[11px] text-[#bbcbb5] truncate">
                            Cost: {adjusted} Suncoins
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => setPendingTrade({ offer, adjustedCoins: adjusted })}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase shrink-0 ${
                          affordable
                            ? 'bg-[#7bd0ff] hover:bg-[#00a6e0] text-[#00354a] cursor-pointer'
                            : 'bg-[#2e372c] text-[#869580] cursor-not-allowed'
                        }`}
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        Buy
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Sell Materials */}
              <div className="flex flex-col gap-2.5">
                <h3
                  className="text-[12px] font-bold uppercase tracking-wider text-[#7cff7b]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Sell Surplus Resources for Suncoins
                </h3>
                {sellResourceOffers.map((offer) => {
                  const adjusted = getAdjustedTradeCoins(offer, tradeDiscount);
                  const haveQty = offer.blockSlug ? inventory[offer.blockSlug] ?? 0 : 0;
                  const affordable = canAffordOffer(offer, adjusted);
                  return (
                    <div
                      key={offer.id}
                      className="p-3.5 rounded-xl bg-[#081007]/85 border border-[#3c4b39]/65 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`material-symbols-outlined text-[24px] ${offer.accentClass}`}>
                          {offer.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold text-[#dbe6d5] truncate">
                            {offer.title} ({offer.quantity}×)
                          </div>
                          <div className="text-[11px] text-[#bbcbb5] tabular-nums">
                            Earn +{adjusted} Suncoins · In Satchel: {haveQty}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => setPendingTrade({ offer, adjustedCoins: adjusted })}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase shrink-0 ${
                          affordable
                            ? 'bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] cursor-pointer'
                            : 'bg-[#2e372c] text-[#869580] cursor-not-allowed'
                        }`}
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        Sell
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Mandatory Pre-Trade Confirmation Overlay */}
        {pendingTrade && (
          <div className="fixed inset-0 bg-[#081007]/85 z-50 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#232c21] border-2 border-[#7cff7b] rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[26px] text-[#7cff7b]">
                  receipt_long
                </span>
                <h3
                  className="text-[20px] font-bold text-[#dbe6d5]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Confirm Trade Details
                </h3>
              </div>

              <div className="bg-[#081007]/90 border border-[#3c4b39] rounded-xl p-4 flex flex-col gap-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#869580]">Transaction</span>
                  <span
                    className="font-bold uppercase text-[#7bd0ff]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {pendingTrade.offer.direction === 'buy' ? 'Purchase' : 'Sell Resource'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#869580]">Item Name</span>
                  <span className="font-bold text-[#dbe6d5] text-right">
                    {pendingTrade.offer.title}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#869580]">Quantity</span>
                  <span
                    className="font-bold text-[#dbe6d5] tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {pendingTrade.offer.quantity}×
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#3c4b39]/60">
                  <span className="text-[#869580]">
                    {pendingTrade.offer.direction === 'buy' ? 'Total Cost' : 'You Receive'}
                  </span>
                  <span
                    className="font-bold text-[#ffddcb] tabular-nums text-[15px]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {pendingTrade.offer.direction === 'buy' ? '-' : '+'}
                    {pendingTrade.adjustedCoins} Suncoins
                  </span>
                </div>
                {pendingTrade.offer.kind === 'gear' && (
                  <p className="text-[11px] text-[#7cff7b] pt-1">
                    Protected Item: Permanently bound to your explorer and cannot be lost.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPendingTrade(null)}
                  className="py-2.5 rounded-lg bg-[#2e372c] hover:bg-[#323c30] text-[#dbe6d5] text-[11px] font-bold uppercase cursor-pointer"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onConfirmTrade(pendingTrade.offer, pendingTrade.adjustedCoins);
                    setPendingTrade(null);
                  }}
                  className="py-2.5 rounded-lg bg-[#7cff7b] hover:bg-[#38e54d] text-[#003908] text-[11px] font-bold uppercase cursor-pointer"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Confirm Trade
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
