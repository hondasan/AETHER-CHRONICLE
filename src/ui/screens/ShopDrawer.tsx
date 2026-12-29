import { useState } from 'react';
import { X, Wrench, ArrowUpCircle, Check, Lock } from 'lucide-react';
import { MACHINES, UPGRADES } from '../../data/upgrades';
import {
  getMachineBulkCost,
  getMachineMultiplier,
} from '../../game/economy';
import { useGameStore } from '../../game/store';
import { soundEngine } from '../../audio/soundEngine';
import { formatRate, formatYen } from '../../utils/format';

export function ShopDrawer() {
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const money = useGameStore((s) => s.money);
  const machines = useGameStore((s) => s.machines);
  const upgrades = useGameStore((s) => s.upgrades);
  const buyMachine = useGameStore((s) => s.buyMachine);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);

  const [tab, setTab] = useState<'machines' | 'upgrades'>('machines');
  const [qty, setQty] = useState<1 | 10>(1);

  if (activeDrawer !== 'shop') return null;

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-stretch sm:justify-end bg-black/35 backdrop-blur-[1px]">
      <div
        className="absolute inset-0"
        onClick={() => setActiveDrawer('none')}
      />
      <div className="relative z-10 w-full sm:w-[430px] max-h-[82vh] sm:max-h-full bg-[#f7f7f5] border-t-2 sm:border-t-0 sm:border-l-2 border-[#111315] flex flex-col shadow-2xl">
        {/* ヘッダー */}
        <div className="bg-[#111315] text-white px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono-tech text-yellow-400 tracking-widest">
              FACILITY PROCUREMENT
            </div>
            <h2 className="text-base font-black tracking-wide">設備・アルバイト・強化</h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-[10px] font-mono-tech text-neutral-400">FUNDS</div>
              <div className="text-sm font-mono-tech font-bold text-yellow-400">
                {formatYen(money)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveDrawer('none')}
              className="p-1.5 bg-white/10 hover:bg-white/20 rounded cursor-pointer"
              aria-label="閉じる"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* タブ */}
        <div className="flex border-b-2 border-[#111315] bg-white">
          <button
            type="button"
            onClick={() => setTab('machines')}
            className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              tab === 'machines'
                ? 'bg-yellow-400 text-[#111315]'
                : 'text-neutral-600 hover:bg-neutral-100'
            }`}
          >
            <Wrench className="w-4 h-4" />
            自動化設備・バイト ({MACHINES.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('upgrades')}
            className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              tab === 'upgrades'
                ? 'bg-yellow-400 text-[#111315]'
                : 'text-neutral-600 hover:bg-neutral-100'
            }`}
          >
            <ArrowUpCircle className="w-4 h-4" />
            アップグレード ({upgrades.length}/{UPGRADES.length})
          </button>
        </div>

        {/* 数量切替（設備タブ） */}
        {tab === 'machines' && (
          <div className="px-3 py-2 bg-neutral-100 border-b border-neutral-300 flex items-center justify-between">
            <span className="text-[11px] font-bold text-neutral-600">購入数量</span>
            <div className="flex gap-1">
              {([1, 10] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQty(n)}
                  className={`px-3 py-1 text-xs font-mono-tech font-bold border cursor-pointer ${
                    qty === n
                      ? 'bg-[#111315] text-yellow-400 border-[#111315]'
                      : 'bg-white text-neutral-700 border-neutral-300'
                  }`}
                >
                  ×{n}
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
              const cost = getMachineBulkCost(m.id, owned, qty);
              const affordable = money >= cost;
              const mul = getMachineMultiplier(m.id, upgrades);
              const unitRate = m.baseRate * mul;
              return (
                <div
                  key={m.id}
                  className={`p-3 border-2 transition ${
                    affordable
                      ? 'bg-white border-[#111315] shadow-[3px_3px_0px_#111315]'
                      : 'bg-neutral-100 border-neutral-300 opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 text-[9px] font-mono-tech font-bold bg-[#111315] text-yellow-400">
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
                    <div className="text-[10px] font-mono-tech text-neutral-500">
                      合計稼働: <strong className="text-[#111315]">{formatRate(unitRate * owned)} pack/s</strong>
                    </div>
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => {
                        soundEngine.unlock();
                        if (buyMachine(m.id, qty)) {
                          soundEngine.playPurchase();
                        }
                      }}
                      className={`px-3.5 py-2 text-xs font-mono-tech font-black border-2 transition ${
                        affordable
                          ? 'bg-yellow-400 hover:bg-yellow-300 text-[#111315] border-[#111315] cursor-pointer active:translate-y-0.5'
                          : 'bg-neutral-200 text-neutral-500 border-neutral-300 cursor-not-allowed'
                      }`}
                    >
                      購入 {formatYen(cost)}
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

              return (
                <div
                  key={u.id}
                  className={`p-3 border-2 transition ${
                    owned
                      ? 'bg-emerald-50 border-emerald-600'
                      : affordable
                        ? 'bg-white border-[#111315] shadow-[3px_3px_0px_#111315]'
                        : 'bg-neutral-100 border-neutral-300 opacity-75'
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
                  <div className="mt-2.5 flex justify-end">
                    {owned ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <Check className="w-4 h-4" />
                        導入済み
                      </span>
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
                        className={`px-3.5 py-1.5 text-xs font-mono-tech font-black border-2 transition ${
                          affordable
                            ? 'bg-[#111315] hover:bg-neutral-800 text-yellow-400 border-[#111315] cursor-pointer'
                            : 'bg-neutral-200 text-neutral-500 border-neutral-300 cursor-not-allowed'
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
