import { useState } from 'react';
import { X, Wrench, ArrowUpCircle, Check, Lock } from 'lucide-react';
import { MACHINES, UPGRADES } from '../../data/upgrades';
import {
  estimateExpectedMoneyPerPack,
  getMachineBulkCost,
  getMachineCost,
  getMachineMultiplier,
  getMaxAffordableMachineCount,
  getTotalPacksPerSecond,
} from '../../game/economy';
import { useGameStore } from '../../game/store';
import { soundEngine } from '../../audio/soundEngine';
import { formatEta, formatRate, formatYen } from '../../utils/format';

export function ShopDrawer() {
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const money = useGameStore((s) => s.money);
  const discoveredCount = useGameStore((s) => s.discovered.length);
  const machines = useGameStore((s) => s.machines);
  const upgrades = useGameStore((s) => s.upgrades);
  const buyMachine = useGameStore((s) => s.buyMachine);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);
  const autoProtectSR = useGameStore((s) => s.autoProtectSR);
  const toggleAutoProtectSR = useGameStore((s) => s.toggleAutoProtectSR);

  const [tab, setTab] = useState<'machines' | 'upgrades'>('machines');
  const [qty, setQty] = useState<1 | 10 | 'MAX'>(1);

  if (activeDrawer !== 'shop') return null;

  const totalRate = getTotalPacksPerSecond(machines, upgrades);
  const incomePerSec = totalRate * estimateExpectedMoneyPerPack(discoveredCount, upgrades);

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-stretch sm:justify-end bg-black/35 backdrop-blur-[1px]">
      <div
        className="absolute inset-0"
        onClick={() => setActiveDrawer('none')}
      />
      <div className="relative z-10 w-full sm:w-[430px] max-h-[84vh] sm:max-h-full arch-surface rounded-t-2xl sm:rounded-t-none sm:rounded-l-2xl flex flex-col overflow-hidden">
        {/* ヘッダー */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white px-4 py-3.5 flex items-center justify-between border-b border-white/10">
          <div>
            <div className="text-[9px] font-mono-tech text-amber-300/90 tracking-[0.2em]">
              FACILITY PROCUREMENT
            </div>
            <h2 className="text-base font-bold tracking-wide">設備・アルバイト・強化</h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-[9px] font-mono-tech text-slate-400">FUNDS</div>
              <div className="text-sm font-mono-tech font-bold text-amber-300">
                {formatYen(money)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveDrawer('none')}
              className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg cursor-pointer transition"
              aria-label="閉じる"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* タブ */}
        <div className="flex border-b border-slate-900/10 bg-white/75 p-1 gap-1">
          <button
            type="button"
            onClick={() => setTab('machines')}
            className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              tab === 'machines'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            自動化設備・バイト ({MACHINES.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('upgrades')}
            className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              tab === 'upgrades'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ArrowUpCircle className="w-3.5 h-3.5" />
            アップグレード ({upgrades.length}/{UPGRADES.length})
          </button>
        </div>

        {/* 数量切替（設備タブ） */}
        {tab === 'machines' && (
          <div className="px-3.5 py-2 bg-slate-50/90 border-b border-slate-900/10 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-600">購入数量</span>
            <div className="flex gap-1 bg-slate-900/[0.06] p-0.5 rounded-lg">
              {([1, 10, 'MAX'] as const).map((n) => (
                <button
                  key={String(n)}
                  type="button"
                  onClick={() => setQty(n)}
                  className={`px-3 py-1 rounded-md text-xs font-mono-tech font-bold cursor-pointer transition ${
                    qty === n
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {n === 'MAX' ? 'MAX' : `×${n}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* リスト本体 */}
        <div className="flex-1 overflow-y-auto facility-scroll p-3 space-y-2.5 pb-safe">
          {tab === 'machines' ? (
            MACHINES.map((m) => {
              const owned = machines[m.id] ?? 0;
              const maxInfo = getMaxAffordableMachineCount(m.id, owned, money);
              const buyQty = qty === 'MAX' ? Math.max(1, maxInfo.count) : qty;
              const cost =
                qty === 'MAX'
                  ? maxInfo.count > 0
                    ? maxInfo.totalCost
                    : getMachineCost(m.id, owned)
                  : getMachineBulkCost(m.id, owned, qty);
              const affordable = qty === 'MAX' ? maxInfo.count > 0 : money >= cost;
              const eta =
                !affordable && incomePerSec > 0
                  ? formatEta((cost - money) / incomePerSec)
                  : '';
              const mul = getMachineMultiplier(m.id, upgrades);
              const unitRate = m.baseRate * mul;
              return (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl transition ${
                    affordable
                      ? 'arch-card border-slate-900/15'
                      : 'bg-slate-100/80 border border-slate-900/8 opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-mono-tech font-bold bg-slate-900 text-amber-300">
                          T{m.tier}
                        </span>
                        <span className="font-black text-sm text-[#111315] truncate">
                          {m.nameJa}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono-tech text-neutral-500 mt-0.5">
                        {m.nameEn}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono-tech font-black text-[#111315]">
                        保有 {owned}
                      </div>
                      <div className="text-[10px] font-mono-tech text-sky-700 font-bold">
                        +{formatRate(unitRate)} /s
                      </div>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-neutral-600 leading-snug">
                    {m.descriptionJa}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="text-[10px] font-mono-tech text-slate-500 min-w-0">
                      <div>
                        合計: <strong className="text-slate-900">{formatRate(unitRate * owned)}/s</strong>
                      </div>
                      {eta && (
                        <div className="text-amber-600 font-semibold mt-0.5">{eta}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => {
                        soundEngine.unlock();
                        if (buyMachine(m.id, buyQty)) {
                          soundEngine.playPurchase();
                        }
                      }}
                      className={`px-3.5 py-2 rounded-lg text-xs font-mono-tech font-bold transition shrink-0 ${
                        affordable
                          ? 'arch-btn-primary hover:brightness-105 cursor-pointer active:scale-[0.98]'
                          : 'bg-slate-200/80 text-slate-500 border border-slate-300/80 cursor-not-allowed'
                      }`}
                    >
                      {qty === 'MAX' && maxInfo.count > 0
                        ? `×${maxInfo.count} 購入 ${formatYen(cost)}`
                        : `購入 ${formatYen(cost)}`}
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            UPGRADES.map((u) => {
              const owned = upgrades.includes(u.id);
              const reqUpOk = !u.requires || upgrades.includes(u.requires);
              const reqMachOk =
                !u.requiresMachine || (machines[u.requiresMachine.id] ?? 0) >= u.requiresMachine.count;
              const unlocked = reqUpOk && reqMachOk;
              const affordable = unlocked && !owned && money >= u.cost;
              const eta =
                unlocked && !owned && !affordable && incomePerSec > 0
                  ? formatEta((u.cost - money) / incomePerSec)
                  : '';

              return (
                <div
                  key={u.id}
                  className={`p-3 rounded-xl transition ${
                    owned
                      ? 'bg-emerald-50/90 border border-emerald-400/50'
                      : affordable
                        ? 'arch-card border-slate-900/15'
                        : 'bg-slate-100/80 border border-slate-900/8 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 text-[9px] font-mono-tech font-bold bg-neutral-200 text-[#111315] uppercase">
                          {u.category}
                        </span>
                        <span className="font-black text-sm text-[#111315]">{u.nameJa}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-neutral-600">{u.descriptionJa}</p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="text-[10px] font-mono-tech text-amber-600 font-semibold">
                      {eta}
                    </div>
                    {owned ? (
                      <div className="flex items-center gap-2">
                        {u.id === 'auto_protect_sr' && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.unlock();
                              soundEngine.playClick();
                              toggleAutoProtectSR();
                            }}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 cursor-pointer transition border ${
                              autoProtectSR
                                ? 'bg-emerald-600 text-white border-emerald-500'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <Lock className="w-3 h-3" />
                            自動保護ロック: {autoProtectSR ? 'ON' : 'OFF'}
                          </button>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <Check className="w-4 h-4" />
                          導入済み
                        </span>
                      </div>
                    ) : !unlocked ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500">
                        <Lock className="w-3.5 h-3.5" />
                        前提条件未達成
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => {
                          soundEngine.unlock();
                          if (buyUpgrade(u.id)) {
                            soundEngine.playPurchase();
                          }
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-mono-tech font-bold transition ${
                          affordable
                            ? 'arch-btn-dark hover:brightness-110 text-amber-300 cursor-pointer'
                            : 'bg-slate-200/80 text-slate-500 border border-slate-300/80 cursor-not-allowed'
                        }`}
                      >
                        導入 {formatYen(u.cost)}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
