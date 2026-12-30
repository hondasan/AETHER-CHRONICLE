import { useEffect } from 'react';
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
  Sparkles,
  Archive,
  Flag,
} from 'lucide-react';
import { getCardById } from '../../data/cardCatalog';
import { getManualGrabCount, getTotalPacksPerSecond } from '../../game/economy';
import { useGameStore } from '../../game/store';
import { FINISH_META, RARITY_META } from '../../types/card';
import { TOTAL_PACKS, type CameraPreset } from '../../types/game';
import { formatNumber, formatRate, formatYenCompact } from '../../utils/format';
import { soundEngine } from '../../audio/soundEngine';

interface Props {
  onGrabPack: () => void;
  onSellAll: () => void;
}

export function GameHUD({ onGrabPack, onSellAll }: Props) {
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
  const omegaPending = useGameStore((s) => s.omegaPending);
  const omegaFoundInRun = useGameStore((s) => s.omegaFoundInRun);
  const openFinishRunModal = useGameStore((s) => s.openFinishRunModal);
  const cleared = useGameStore((s) => s.cleared);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const setCameraPreset = useGameStore((s) => s.setCameraPreset);
  const continueGame = useGameStore((s) => s.continueGame);

  const debugAddMoney = useGameStore((s) => s.debugAddMoney);
  const debugJumpNearOmega = useGameStore((s) => s.debugJumpNearOmega);
  const debugSetRemaining = useGameStore((s) => s.debugSetRemaining);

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
  const allProtected =
    currentHand.length > 0 && currentHand.every((c) => c.protected);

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
      {/* 上部ステータスバー */}
      <div className="fixed top-0 left-0 right-0 z-20 pt-safe px-2 sm:px-4 pointer-events-none">
        <div className="max-w-6xl mx-auto flex items-stretch justify-between gap-2">
          {/* 所持金 & 速度 */}
          <div className="pointer-events-auto bg-[#111315]/92 text-white border-2 border-[#111315] px-2.5 sm:px-3.5 py-1.5 backdrop-blur-sm shadow flex items-center gap-3 sm:gap-5">
            <div>
              <div className="text-[9px] font-mono-tech text-yellow-400 tracking-wider leading-none">
                所持金 / FUNDS
              </div>
              <div className="text-sm sm:text-lg font-black text-white leading-tight mt-0.5 whitespace-nowrap">
                {formatYenCompact(money)}
              </div>
            </div>
            <div className="h-6 w-px bg-white/20 hidden sm:block" />
            <div className="hidden sm:block">
              <div className="text-[9px] font-mono-tech text-sky-300 tracking-wider leading-none">
                AUTO RATE
              </div>
              <div className="text-sm font-mono-tech font-bold text-sky-200 leading-tight mt-0.5">
                {formatRate(rate)} /s
              </div>
            </div>
          </div>

          {/* 残パック数 */}
          <div className="pointer-events-auto bg-white/92 text-[#111315] border-2 border-[#111315] px-2.5 sm:px-4 py-1.5 backdrop-blur-sm shadow flex flex-col justify-center min-w-[125px] sm:min-w-[230px]">
            <div className="flex items-center justify-between gap-2 text-[9px] font-mono-tech font-bold text-neutral-600 leading-none">
              <span>REMAINING</span>
              <span>{((openedPacks / TOTAL_PACKS) * 100).toFixed(2)}%</span>
            </div>
            <div className="text-sm sm:text-lg font-mono-tech font-black leading-tight mt-0.5">
              {formatNumber(remaining)}
            </div>
            <div className="h-1.5 bg-neutral-200 mt-1 overflow-hidden">
              <div
                className="h-full bg-yellow-400 transition-all duration-300"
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
            className="pointer-events-auto bg-[#111315]/92 hover:bg-neutral-800 text-white border-2 border-[#111315] px-2.5 sm:px-3.5 py-1.5 backdrop-blur-sm shadow text-right cursor-pointer"
          >
            <div className="text-[9px] font-mono-tech text-emerald-300 tracking-wider leading-none">
              DEX
            </div>
            <div className="text-sm sm:text-lg font-mono-tech font-bold leading-tight mt-0.5">
              {discoveredCount.toLocaleString()}
              <span className="text-[10px] text-neutral-400">/10000</span>
            </div>
          </button>
        </div>

        {/* OMEGA 緊急停止バナー */}
        {omegaPending && (
          <div className="max-w-xl mx-auto mt-2 hazard-stripe-animated p-1 border-2 border-[#111315] shadow-xl pointer-events-auto">
            <div className="bg-[#111315] text-yellow-300 px-3 py-1.5 flex items-center justify-center gap-2 text-xs sm:text-sm font-black">
              <AlertTriangle className="w-4 h-4 animate-pulse shrink-0" />
              OMEGA反応検出！全設備を緊急停止しました
            </div>
          </div>
        )}
      </div>

      {/* 売却ボックス付近フローティング金額ポップアップ */}
      {sellPopups.length > 0 && (
        <div className="fixed bottom-40 sm:bottom-48 right-6 sm:right-24 z-30 pointer-events-none flex flex-col items-end gap-1">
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
                className={`animate-popup-float font-black px-2.5 py-1 border-2 border-[#111315] shadow-[3px_3px_0px_#111315] flex items-center gap-1.5 whitespace-nowrap ${
                  isBig
                    ? 'bg-yellow-300 text-[#111315] text-base sm:text-lg'
                    : 'bg-emerald-400 text-[#111315] text-sm sm:text-base'
                }`}
              >
                <span>+{formatYenCompact(p.amount)}</span>
                {p.count > 1 && (
                  <span className="text-[10px] font-mono-tech bg-[#111315] text-white px-1 py-0.5 leading-none">
                    {p.count}枚
                  </span>
                )}
                {p.isNew && (
                  <span className="text-[10px] font-black bg-rose-500 text-white px-1 py-0.5 leading-none">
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
        {/* 展開カード査定チップバー（カードごとの価値・NEW+50%・保護ロックが一目でわかる） */}
        {activeDrawer === 'none' && manualPhase === 'revealed' && currentHand.length > 0 && (
          <div className="w-full max-w-3xl grid grid-cols-5 sm:flex sm:flex-wrap sm:items-center sm:justify-center gap-1 sm:gap-1.5 pb-0.5 pointer-events-auto">
            {currentHand.map((card) => {
              const def = getCardById(card.cardId);
              const meta = RARITY_META[def.rarity];
              const totalVal = card.sellPrice + card.firstDiscoveryBonus;
              return (
                <button
                  key={card.uid}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    toggleProtectCard(card.uid);
                  }}
                  className={`min-w-0 px-1.5 sm:px-2 py-1 border-2 text-left transition cursor-pointer sm:min-w-[108px] sm:max-w-[132px] shadow-sm ${
                    card.protected
                      ? 'bg-emerald-50 border-emerald-600'
                      : 'bg-white/95 border-[#111315] hover:bg-yellow-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-0.5">
                    <span
                      className="px-1 text-[8px] sm:text-[9px] font-mono-tech font-black leading-tight rounded-sm shrink-0"
                      style={{ backgroundColor: meta.bgColor, color: meta.color }}
                    >
                      {meta.label}
                    </span>
                    <div className="flex items-center gap-0.5 min-w-0">
                      {card.finish === 'ERROR' && (
                        <span className="text-[7px] font-black bg-rose-600 text-white px-0.5 leading-tight shrink-0">
                          ERR
                        </span>
                      )}
                      {card.finish === 'RELIEF' && (
                        <span className="text-[7px] font-black bg-fuchsia-600 text-white px-0.5 leading-tight shrink-0">
                          RLF
                        </span>
                      )}
                      {card.finish === 'PRISM' && (
                        <span className="text-[7px] font-black bg-cyan-600 text-white px-0.5 leading-tight shrink-0">
                          PRM
                        </span>
                      )}
                      {card.finish === 'FOIL' && (
                        <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-500 shrink-0" />
                      )}
                      {card.isNew && (
                        <span className="text-[7px] sm:text-[8px] font-black bg-rose-500 text-white px-0.5 leading-tight shrink-0">
                          N
                        </span>
                      )}
                      {card.protected && <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-700 shrink-0" />}
                    </div>
                  </div>
                  <div className="text-[8px] sm:text-[9px] font-bold text-neutral-700 truncate mt-0.5">
                    {def.nameJa}
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-black text-[#111315] leading-tight truncate">
                    {formatYenCompact(totalVal)}
                  </div>
                </button>
              );
            })}
          </div>
        )}
        {(() => { void FINISH_META; return null; })()}

        {/* ガイドピル */}
        {hintText && activeDrawer === 'none' && (
          <div className="bg-[#111315]/88 text-yellow-300 border border-yellow-400/70 px-3 py-1 text-[10px] sm:text-xs font-bold backdrop-blur-sm shadow text-center">
            {hintText}
          </div>
        )}

        {/* 手動アクション（ワンタップパック取得 / 段階解放された一括売却） */}
        {activeDrawer === 'none' && !cleared && (
          <div className="flex items-center gap-2 pointer-events-auto">
            {manualPhase === 'idle' && remaining > 0 && (cameraPreset === 'work' || cameraPreset === 'omega') && (
              <button
                type="button"
                onClick={onGrabPack}
                className="px-4 sm:px-6 py-2.5 bg-yellow-400 hover:bg-yellow-300 active:translate-y-0.5 text-[#111315] font-black text-xs sm:text-sm border-2 border-[#111315] shadow-[3px_3px_0px_#111315] flex items-center gap-2 cursor-pointer transition"
              >
                <Package className="w-4 h-4" />
                パックを取る {grabCount > 1 ? `(${grabCount})` : ''}
              </button>
            )}

            {/* 一括売却ボタンは「クイック一括売却スイッチ」解放後のみ表示（全部保護時は進行用ボタンを表示） */}
            {manualPhase === 'revealed' && currentHand.length > 0 && (hasQuickSell || allProtected) && (
              <button
                type="button"
                onClick={onSellAll}
                className={`px-4 py-2.5 font-black text-xs sm:text-sm border-2 border-[#111315] shadow-[3px_3px_0px_#111315] flex items-center gap-2 cursor-pointer transition active:translate-y-0.5 ${
                  allProtected
                    ? 'bg-sky-300 hover:bg-sky-200 text-[#111315]'
                    : 'bg-emerald-400 hover:bg-emerald-300 text-[#111315]'
                }`}
              >
                {allProtected ? <Archive className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                {allProtected ? '保護カードを図鑑にしまう' : '一括で売却ボックスへ'}
              </button>
            )}
          </div>
        )}

        {/* 超UR取得済みで続行中の「いつでも終了」ボタン */}
        {omegaFoundInRun && !cleared && activeDrawer === 'none' && (
          <button
            type="button"
            onClick={openFinishRunModal}
            className="pointer-events-auto px-4 py-1.5 bg-[#111315] hover:bg-neutral-800 text-yellow-300 font-black text-[11px] sm:text-xs border-2 border-yellow-400 shadow flex items-center gap-1.5 cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5 text-yellow-400" />
            業務終了（クリア確定）
          </button>
        )}

        {/* クリア後証明書ショートカット */}
        {cleared && activeDrawer === 'none' && (
          <button
            type="button"
            onClick={continueGame}
            className="pointer-events-auto px-4 py-2 bg-yellow-400 text-[#111315] font-black text-xs border-2 border-[#111315] shadow flex items-center gap-1.5 cursor-pointer"
          >
            <Award className="w-4 h-4" />
            クリア証明書を表示
          </button>
        )}

        {/* メインドック */}
        <div className="w-full max-w-2xl flex items-center justify-between gap-1 bg-white/92 border-2 border-[#111315] p-1 sm:p-1.5 backdrop-blur-sm shadow-[4px_4px_0px_rgba(17,19,21,0.85)] pointer-events-auto overflow-hidden">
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
                className={`px-2 sm:px-3.5 py-2 text-[10px] sm:text-xs font-black border-2 flex items-center gap-1 cursor-pointer transition ${
                  activeDrawer === 'shop'
                    ? 'bg-yellow-400 text-[#111315] border-[#111315]'
                    : 'bg-[#111315] text-yellow-400 border-[#111315] hover:bg-neutral-800'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>設備</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                setActiveDrawer(activeDrawer === 'collection' ? 'none' : 'collection');
              }}
              className={`px-2 sm:px-3.5 py-2 text-[10px] sm:text-xs font-black border-2 flex items-center gap-1 cursor-pointer transition ${
                activeDrawer === 'collection'
                  ? 'bg-yellow-400 text-[#111315] border-[#111315]'
                  : 'bg-white text-[#111315] border-neutral-400 hover:border-[#111315]'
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
              className="p-1.5 sm:p-2 bg-white text-[#111315] border-2 border-neutral-400 hover:border-[#111315] cursor-pointer"
              aria-label="設定"
            >
              <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          {/* 右: 視点プリセット */}
          <div className="flex items-center gap-1 min-w-0 overflow-x-auto justify-end">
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
                  className={`p-1.5 sm:px-2 sm:py-2 text-[10px] sm:text-[11px] font-bold border flex items-center gap-1 cursor-pointer transition shrink-0 ${
                    active
                      ? 'bg-[#111315] text-white border-[#111315]'
                      : 'bg-neutral-100 text-neutral-700 border-neutral-300 hover:border-[#111315]'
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
