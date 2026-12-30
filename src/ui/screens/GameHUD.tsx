import { useEffect, useState } from 'react';
import {
  ShoppingCart,
  BookOpen,
  Settings,
  Compass,
  Eye,
  Frame,
  Wrench,
  Package,
  Send,
  AlertTriangle,
  Award,
  Lock,
  Unlock,
  Sparkles,
  Archive,
  Flag,
  Clock,
  X,
  Repeat,
} from 'lucide-react';
import { getCardById } from '../../data/cardCatalog';
import {
  getManualGrabCount,
  getTotalPacksPerSecond,
  hasAnyAffordableShopItem,
} from '../../game/economy';
import { useGameStore } from '../../game/store';
import { FINISH_META, RARITY_META } from '../../types/card';
import { TOTAL_PACKS, type CameraPreset } from '../../types/game';
import {
  formatDuration,
  formatNumber,
  formatPacksCompact,
  formatRate,
  formatYenCompact,
} from '../../utils/format';
import { soundEngine } from '../../audio/soundEngine';

interface Props {
  onPrimaryAction: () => void;
  onRapidHoldChange: (active: boolean) => void;
  onRapidToggleChange: (active: boolean) => void;
}

export function GameHUD({
  onPrimaryAction,
  onRapidHoldChange,
  onRapidToggleChange,
}: Props) {
  const money = useGameStore((s) => s.money);
  const openedPacks = useGameStore((s) => s.openedPacks);
  const machines = useGameStore((s) => s.machines);
  const upgrades = useGameStore((s) => s.upgrades);
  const discoveredCount = useGameStore((s) => s.discovered.length);
  const manualPhase = useGameStore((s) => s.manualPhase);
  const currentHand = useGameStore((s) => s.currentHand);
  const sellPopups = useGameStore((s) => s.sellPopups);
  const dismissSellPopup = useGameStore((s) => s.dismissSellPopup);
  const toggleProtectCard = useGameStore((s) => s.toggleProtectCard);
  const autoProtectSR = useGameStore((s) => s.autoProtectSR);
  const toggleAutoProtectSR = useGameStore((s) => s.toggleAutoProtectSR);
  const omegaPending = useGameStore((s) => s.omegaPending);
  const omegaFoundInRun = useGameStore((s) => s.omegaFoundInRun);
  const openFinishRunModal = useGameStore((s) => s.openFinishRunModal);
  const offlineReport = useGameStore((s) => s.offlineReport);
  const dismissOfflineReport = useGameStore((s) => s.dismissOfflineReport);
  const cleared = useGameStore((s) => s.cleared);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const setCameraPreset = useGameStore((s) => s.setCameraPreset);
  const continueGame = useGameStore((s) => s.continueGame);

  const debugAddMoney = useGameStore((s) => s.debugAddMoney);
  const debugJumpNearOmega = useGameStore((s) => s.debugJumpNearOmega);
  const debugSetRemaining = useGameStore((s) => s.debugSetRemaining);

  const [rapidAutoOn, setRapidAutoOn] = useState(false);

  // 古い売却ポップアップを自動消去
  useEffect(() => {
    if (sellPopups.length === 0) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      const s = useGameStore.getState();
      s.sellPopups.forEach((p) => {
        if (now - p.createdAt > 1350) {
          dismissSellPopup(p.id);
        }
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [sellPopups.length, dismissSellPopup]);

  const remaining = Math.max(0, TOTAL_PACKS - openedPacks);
  const rate = omegaPending ? 0 : getTotalPacksPerSecond(machines, upgrades);
  const grabCount = getManualGrabCount(upgrades);
  const hasBulkFlick = upgrades.includes('bulk_flick');
  const hasQuickSell = upgrades.includes('quick_sell_all');
  const canAffordShop =
    !cleared && hasAnyAffordableShopItem(money, machines, upgrades);
  const allProtected =
    currentHand.length > 0 && currentHand.every((c) => c.protected);

  // 安全停止条件（ドロワー開・OMEGA検出・クリア・別視点・全保護・残0）
  useEffect(() => {
    const mustStop =
      !hasQuickSell ||
      omegaPending ||
      cleared ||
      activeDrawer !== 'none' ||
      cameraPreset !== 'work' ||
      remaining === 0 ||
      (manualPhase === 'revealed' && allProtected);
    if (mustStop && rapidAutoOn) {
      setRapidAutoOn(false);
      onRapidToggleChange(false);
    }
    if (mustStop) {
      onRapidHoldChange(false);
    }
  }, [
    hasQuickSell,
    omegaPending,
    cleared,
    activeDrawer,
    cameraPreset,
    remaining,
    manualPhase,
    allProtected,
    rapidAutoOn,
    onRapidToggleChange,
    onRapidHoldChange,
  ]);

  const isDebug =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debug') === '1';

  const cameraButtons: Array<{ id: CameraPreset; label: string; icon: typeof Eye }> = [
    { id: 'work', label: '作業', icon: Package },
    { id: 'explore', label: '散策', icon: Compass },
    { id: 'overview', label: '全体', icon: Eye },
    { id: 'showcase', label: '展示', icon: Frame },
    { id: 'machines', label: '設備', icon: Wrench },
  ];

  // 操作オンボーディングガイド
  let hintText = '';
  if (omegaPending || manualPhase === 'omega_climax') {
    hintText = '黄金パック上部をスワイプ／タップして運命の1枚を開封！';
  } else if (manualPhase === 'holding') {
    hintText = 'パック上部を左右スワイプ（またはタップ）でビリッと開封！';
  } else if (manualPhase === 'revealed') {
    if (allProtected) {
      hintText = 'すべて保護済みです。下のボタンで図鑑にしまってください';
    } else if (hasBulkFlick) {
      hintText = '大きく右下へフリック（または売却ボックスタップ）でまとめて換金！';
    } else {
      hintText = 'カードを右下へフリック（または売却ボックスタップ）で1枚ずつ換金！';
    }
  } else if (openedPacks < 15 && cameraPreset === 'work') {
    hintText = '中央のパック山をタップ（または下のボタン）して開封開始';
  }

  return (
    <>
      {/* 上部精密計器ステータスバー */}
      <div className="fixed top-0 left-0 right-0 z-20 pt-safe px-2 sm:px-4 pointer-events-none">
        <div className="max-w-6xl mx-auto flex items-stretch justify-between gap-2">
          {/* 所持金 & 速度 */}
          <div className="pointer-events-auto arch-glass-dark rounded-xl text-white px-3 sm:px-4 py-2 flex items-center gap-3 sm:gap-5">
            <div>
              <div className="flex items-center gap-1.5 text-[9px] font-mono-tech text-slate-400 tracking-wider leading-none">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 text-amber-400 led-dot" />
                FUNDS
              </div>
              <div className="text-sm sm:text-lg font-bold text-white leading-tight mt-0.5 whitespace-nowrap font-mono-tech">
                {formatYenCompact(money)}
              </div>
            </div>
            <div className="h-7 w-px bg-white/12 hidden sm:block" />
            <div className="hidden sm:block">
              <div className="flex items-center gap-1.5 text-[9px] font-mono-tech text-slate-400 tracking-wider leading-none">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    rate > 0 ? 'bg-emerald-400 text-emerald-400 led-dot' : 'bg-slate-600'
                  }`}
                />
                AUTO RATE
              </div>
              <div className="text-sm font-mono-tech font-semibold text-sky-300 leading-tight mt-0.5">
                {formatRate(rate)} /s
              </div>
            </div>
          </div>

          {/* 残パック数 */}
          <div className="pointer-events-auto arch-glass rounded-xl text-slate-900 px-2.5 sm:px-4 py-2 flex flex-col justify-center min-w-[138px] sm:min-w-[270px]">
            <div className="flex items-center justify-between gap-2 text-[9px] font-mono-tech font-semibold text-slate-500 leading-none">
              <span>REMAINING</span>
              <span className="text-slate-700">{((openedPacks / TOTAL_PACKS) * 100).toFixed(2)}%</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <span className="text-[11px] sm:text-base font-mono-tech font-bold leading-tight text-slate-900 whitespace-nowrap">
                {formatNumber(remaining)}
              </span>
              <span className="hidden sm:inline text-[9px] font-mono-tech text-slate-500 whitespace-nowrap">
                開封 {formatPacksCompact(openedPacks)}
              </span>
            </div>
            <div className="h-1 rounded-full bg-slate-900/10 mt-1.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-sky-500 transition-all duration-300"
                style={{ width: `${Math.min(100, (openedPacks / TOTAL_PACKS) * 100)}%` }}
              />
            </div>
          </div>

          {/* 図鑑進捗 */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              setActiveDrawer(activeDrawer === 'collection' ? 'none' : 'collection');
            }}
            className="pointer-events-auto arch-glass-dark hover:brightness-110 rounded-xl text-white px-3 sm:px-4 py-2 text-right cursor-pointer transition"
          >
            <div className="text-[9px] font-mono-tech text-emerald-300/90 tracking-wider leading-none">
              ARCHIVE DEX
            </div>
            <div className="text-sm sm:text-lg font-mono-tech font-bold leading-tight mt-0.5">
              {discoveredCount.toLocaleString()}
              <span className="text-[10px] text-slate-400 font-normal">/10,000</span>
            </div>
          </button>
        </div>

        {/* バックグラウンド／放置進行復帰サマリー */}
        {offlineReport && !omegaPending && (
          <div className="max-w-lg mx-auto mt-2.5 arch-glass-dark rounded-xl text-white px-4 py-2.5 flex items-center justify-between gap-3 pointer-events-auto animate-toast-in border border-emerald-400/35">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="shrink-0 w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-mono-tech text-emerald-300 tracking-wider">
                  BACKGROUND REPORT // 経過 {formatDuration(offlineReport.elapsedSeconds)}
                </div>
                <div className="text-xs font-semibold text-slate-100 truncate mt-0.5">
                  開封 {formatPacksCompact(offlineReport.packsProcessed)} ・ +{formatYenCompact(offlineReport.earnedMoney)}
                  {offlineReport.newCards > 0 ? ` ・ 新規 ${offlineReport.newCards}種` : ''}
                  {offlineReport.hitOmega ? ' ・ OMEGA検出!' : ''}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissOfflineReport}
              className="p-1 rounded-md hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer shrink-0"
              aria-label="閉じる"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* OMEGA 緊急停止バナー */}
        {omegaPending && (
          <div className="max-w-xl mx-auto mt-2.5 rounded-xl overflow-hidden arch-glass-dark border border-amber-400/60 pointer-events-auto">
            <div className="h-1 hazard-stripe-animated w-full" />
            <div className="px-4 py-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-amber-300">
              <AlertTriangle className="w-4 h-4 animate-pulse shrink-0" />
              OMEGA反応検出！全設備を緊急停止しました
            </div>
          </div>
        )}
      </div>

      {/* 売却ボックス付近フローティング金額ポップアップ */}
      {sellPopups.length > 0 && (
        <div className="fixed bottom-40 sm:bottom-48 right-6 sm:right-24 z-30 pointer-events-none flex flex-col items-end gap-1.5">
          {sellPopups.map((p) => {
            const isBig =
              p.rarity === 'SR' ||
              p.rarity === 'SSR' ||
              p.rarity === 'UR' ||
              p.rarity === 'LR' ||
              p.rarity === 'SEC';
            return (
              <div
                key={p.id}
                className={`animate-popup-float font-bold px-3 py-1 rounded-full flex items-center gap-1.5 whitespace-nowrap backdrop-blur-md border shadow-lg ${
                  isBig
                    ? 'bg-amber-400/92 text-slate-950 border-amber-200/80 text-sm sm:text-base'
                    : 'bg-emerald-500/90 text-white border-emerald-200/50 text-xs sm:text-sm'
                }`}
              >
                <span className="font-mono-tech">+{formatYenCompact(p.amount)}</span>
                {p.count > 1 && (
                  <span className="text-[10px] font-mono-tech bg-black/20 px-1.5 py-0.5 rounded-full leading-none">
                    {p.count}枚
                  </span>
                )}
                {p.isNew && (
                  <span className="text-[9px] font-bold bg-rose-500 text-white px-1.5 py-0.5 rounded-full leading-none">
                    NEW +50%
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 検証用デバッグバー (?debug=1 時のみ表示) */}
      {isDebug && (
        <div className="fixed top-20 left-2 z-30 bg-black/85 text-white p-2 text-[10px] font-mono-tech border border-yellow-400 flex flex-col gap-1 pointer-events-auto">
          <div className="text-yellow-400 font-bold">DEBUG</div>
          <button
            type="button"
            onClick={() => debugAddMoney(100_000)}
            className="px-2 py-1 bg-white/15 hover:bg-white/25 cursor-pointer text-left"
          >
            +¥10万
          </button>
          <button
            type="button"
            onClick={() => debugAddMoney(1_000_000_000)}
            className="px-2 py-1 bg-white/15 hover:bg-white/25 cursor-pointer text-left"
          >
            +¥10億
          </button>
          <button
            type="button"
            onClick={() => debugAddMoney(100_000_000_000_000)}
            className="px-2 py-1 bg-white/15 hover:bg-white/25 cursor-pointer text-left"
          >
            +¥100兆
          </button>
          <button
            type="button"
            onClick={() => debugAddMoney(10_000_000_000_000_000_000)}
            className="px-2 py-1 bg-white/15 hover:bg-white/25 cursor-pointer text-left"
          >
            +¥1,000京
          </button>
          <button
            type="button"
            onClick={() => debugSetRemaining(500)}
            className="px-2 py-1 bg-white/15 hover:bg-white/25 cursor-pointer text-left"
          >
            残500パック
          </button>
          <button
            type="button"
            onClick={() => debugJumpNearOmega()}
            className="px-2 py-1 bg-amber-500 text-black font-bold hover:bg-amber-400 cursor-pointer text-left"
          >
            OMEGA直前
          </button>
        </div>
      )}

      {/* 下部コンテキスト操作ガイド & 査定チップ & アクションバー */}
      <div className="fixed bottom-0 left-0 right-0 z-20 pb-safe px-2 sm:px-4 pointer-events-none flex flex-col items-center gap-1.5 sm:gap-2">
        {/* SR+自動保護ロック ワンタップ切替（導入済み＆展開中） */}
        {activeDrawer === 'none' &&
          manualPhase === 'revealed' &&
          upgrades.includes('auto_protect_sr') && (
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                toggleAutoProtectSR();
              }}
              className={`pointer-events-auto px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition border backdrop-blur-md shadow-sm ${
                autoProtectSR
                  ? 'bg-emerald-500/90 text-white border-emerald-200/70'
                  : 'arch-glass text-slate-700 border-slate-900/15 hover:bg-white'
              }`}
            >
              <Lock className="w-3 h-3 shrink-0" />
              <span>SR+自動ロック: {autoProtectSR ? 'ON' : 'OFF'}</span>
              <span className="text-[9px] opacity-80 hidden sm:inline">
                （売却+25%・自動展示は常時有効）
              </span>
            </button>
          )}

        {/* 展開カード査定チップバー（誤爆防止：保護切替は右上の小さな🔒ボタン専用） */}
        {activeDrawer === 'none' && manualPhase === 'revealed' && currentHand.length > 0 && (
          <div className="w-full max-w-3xl grid grid-cols-5 sm:flex sm:flex-wrap sm:items-center sm:justify-center gap-1 sm:gap-1.5 pb-0.5 pointer-events-auto">
            {currentHand.map((card) => {
              const def = getCardById(card.cardId);
              const meta = RARITY_META[def.rarity];
              const totalVal = card.sellPrice + card.firstDiscoveryBonus;
              return (
                <div
                  key={card.uid}
                  className={`min-w-0 overflow-hidden px-1.5 sm:px-2.5 py-1.5 rounded-lg text-left transition sm:min-w-[118px] sm:max-w-[144px] backdrop-blur-md border ${
                    card.protected
                      ? 'bg-emerald-50/92 border-emerald-500/70 shadow-sm'
                      : 'arch-glass'
                  }`}
                >
                  <div className="flex items-center justify-between gap-0.5 min-w-0">
                    <div className="flex items-center gap-0.5 min-w-0 overflow-hidden">
                      <span
                        className="px-1 text-[8px] sm:text-[9px] font-mono-tech font-black leading-tight rounded-sm shrink-0"
                        style={{ backgroundColor: meta.bgColor, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                      {card.isNew && (
                        <span className="hidden sm:inline text-[8px] font-black bg-rose-500 text-white px-0.5 leading-tight shrink-0 rounded-[2px]">
                          N
                        </span>
                      )}
                      {card.finish !== 'NORMAL' && card.finish !== 'FOIL' && (
                        <span
                          className="hidden sm:inline text-[7px] font-black text-[#111315] px-0.5 leading-tight shrink-0 whitespace-nowrap rounded-[2px]"
                          style={{ backgroundColor: FINISH_META[card.finish].color }}
                        >
                          {FINISH_META[card.finish].shortJa}
                        </span>
                      )}
                      {card.finish === 'FOIL' && (
                        <Sparkles className="hidden sm:inline w-3 h-3 text-amber-500 shrink-0" />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.unlock();
                        soundEngine.playClick();
                        toggleProtectCard(card.uid);
                      }}
                      aria-label={card.protected ? '保護ロック解除' : '保護ロック'}
                      title={card.protected ? '保護ロック解除' : '保護ロック'}
                      className={`p-0.5 rounded cursor-pointer transition shrink-0 ${
                        card.protected
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-slate-700 hover:bg-slate-900/10'
                      }`}
                    >
                      {card.protected ? (
                        <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      ) : (
                        <Unlock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      )}
                    </button>
                  </div>
                  <div className="text-[8px] sm:text-[9px] font-bold text-neutral-700 truncate mt-0.5">
                    {def.nameJa}
                  </div>
                  <div className="flex items-center justify-between gap-0.5 min-w-0">
                    <span className="text-[10px] sm:text-[11px] font-black text-[#111315] leading-tight truncate">
                      {formatYenCompact(totalVal)}
                    </span>
                    <span className="flex sm:hidden items-center gap-0.5 shrink-0">
                      {card.isNew && (
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" title="NEW" />
                      )}
                      {card.finish !== 'NORMAL' && (
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: FINISH_META[card.finish].dotColor }}
                          title={FINISH_META[card.finish].shortJa}
                        />
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ガイドピル */}
        {hintText && activeDrawer === 'none' && (
          <div className="arch-glass-dark rounded-full text-slate-100 px-3.5 py-1.5 text-[10px] sm:text-xs font-medium text-center flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 text-amber-400 led-dot shrink-0" />
            <span>{hintText}</span>
          </div>
        )}

        {/* 超UR取得済みで続行中の「いつでも終了」ボタン */}
        {omegaFoundInRun && !cleared && activeDrawer === 'none' && (
          <button
            type="button"
            onClick={openFinishRunModal}
            className="pointer-events-auto px-4 py-1.5 rounded-full arch-glass-dark hover:brightness-115 text-amber-200 font-semibold text-[11px] sm:text-xs border border-amber-300/40 flex items-center gap-1.5 cursor-pointer transition"
          >
            <Flag className="w-3.5 h-3.5 text-amber-300" />
            業務終了（クリア確定）
          </button>
        )}

        {/* クリア後証明書ショートカット */}
        {cleared && activeDrawer === 'none' && (
          <button
            type="button"
            onClick={continueGame}
            className="pointer-events-auto px-4 py-2 rounded-full arch-btn-primary font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Award className="w-4 h-4" />
            クリア証明書を表示
          </button>
        )}

        {/* 固定位置メインアクションバー（連打してもボタン位置が絶対にズレない） */}
        {activeDrawer === 'none' &&
          !cleared &&
          (remaining > 0 || manualPhase !== 'idle') &&
          (cameraPreset === 'work' || cameraPreset === 'omega') && (
            <div className="flex items-center justify-center gap-2 pointer-events-auto min-h-[44px]">
              <button
                type="button"
                onClick={onPrimaryAction}
                onPointerDown={() => {
                  if (hasQuickSell) onRapidHoldChange(true);
                }}
                onPointerUp={() => onRapidHoldChange(false)}
                onPointerLeave={() => onRapidHoldChange(false)}
                onPointerCancel={() => onRapidHoldChange(false)}
                className={`px-5 sm:px-7 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer transition active:scale-[0.98] select-none touch-none ${
                  manualPhase === 'revealed'
                    ? allProtected
                      ? 'bg-sky-500/92 hover:bg-sky-400 text-white border border-sky-200/50 shadow-lg backdrop-blur-md'
                      : 'bg-emerald-500/92 hover:bg-emerald-400 text-white border border-emerald-200/50 shadow-lg backdrop-blur-md'
                    : 'arch-btn-primary hover:brightness-105'
                }`}
              >
                {manualPhase === 'revealed' ? (
                  allProtected ? (
                    <>
                      <Archive className="w-4 h-4" />
                      <span>保護カードを図鑑にしまう</span>
                    </>
                  ) : hasQuickSell ? (
                    <>
                      <Send className="w-4 h-4" />
                      <span>一括で売却ボックスへ</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>1枚売却（またはフリック）</span>
                    </>
                  )
                ) : manualPhase === 'holding' || manualPhase === 'omega_climax' ? (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>ビリッと開封！</span>
                  </>
                ) : (
                  <>
                    <Package className="w-4 h-4" />
                    <span>
                      パックを取る {grabCount > 1 ? `(${grabCount})` : ''}
                    </span>
                    {hasQuickSell && (
                      <span className="hidden sm:inline text-[10px] font-mono-tech opacity-75 ml-0.5">
                        長押し連打
                      </span>
                    )}
                  </>
                )}
              </button>

              {hasQuickSell && !omegaPending && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    const next = !rapidAutoOn;
                    setRapidAutoOn(next);
                    onRapidToggleChange(next);
                  }}
                  className={`px-3 sm:px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition border backdrop-blur-md shadow-sm ${
                    rapidAutoOn
                      ? 'bg-amber-400 text-slate-950 border-amber-200 animate-pulse'
                      : 'arch-glass-dark text-slate-100 border-white/15 hover:brightness-115'
                  }`}
                  aria-pressed={rapidAutoOn}
                >
                  <Repeat className="w-3.5 h-3.5 shrink-0" />
                  <span>連続開封 {rapidAutoOn ? 'ON' : 'OFF'}</span>
                </button>
              )}
            </div>
          )}

        {/* メインドック（すりガラス精密コントロールバー） */}
        <div className="w-full max-w-2xl flex items-center justify-between gap-1.5 arch-glass rounded-2xl p-1.5 pointer-events-auto overflow-hidden">
          {/* 左: ショップ・図鑑・設定 */}
          <div className="flex items-center gap-1 shrink-0">
            {!cleared && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  setActiveDrawer(activeDrawer === 'shop' ? 'none' : 'shop');
                }}
                className={`relative px-2.5 sm:px-3.5 py-2 rounded-xl text-[10px] sm:text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                  activeDrawer === 'shop'
                    ? 'arch-btn-primary'
                    : 'arch-btn-dark hover:brightness-110 text-amber-300'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>設備</span>
                {canAffordShop && activeDrawer !== 'shop' && (
                  <span
                    className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 text-emerald-400 led-dot animate-pulse border border-slate-900"
                    aria-label="購入可能な項目あり"
                  />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                setActiveDrawer(activeDrawer === 'collection' ? 'none' : 'collection');
              }}
              className={`px-2.5 sm:px-3.5 py-2 rounded-xl text-[10px] sm:text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                activeDrawer === 'collection'
                  ? 'arch-btn-primary'
                  : 'arch-btn-light hover:bg-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>図鑑</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                setActiveDrawer(activeDrawer === 'settings' ? 'none' : 'settings');
              }}
              className="p-2 rounded-xl arch-btn-light hover:bg-white cursor-pointer transition"
              aria-label="設定"
            >
              <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          {/* 右: 視点プリセット */}
          <div className="flex items-center gap-1 min-w-0 overflow-x-auto justify-end bg-slate-900/[0.05] rounded-xl p-0.5">
            {cameraButtons.map((btn) => {
              const Icon = btn.icon;
              const active = cameraPreset === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    setCameraPreset(btn.id);
                  }}
                  className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-[10px] sm:text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                  }`}
                  title={btn.label}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
