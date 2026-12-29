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
} from 'lucide-react';
import { getManualGrabCount, getTotalPacksPerSecond } from '../../game/economy';
import { useGameStore } from '../../game/store';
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
  const omegaPending = useGameStore((s) => s.omegaPending);
  const cleared = useGameStore((s) => s.cleared);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const setCameraPreset = useGameStore((s) => s.setCameraPreset);
  const continueGame = useGameStore((s) => s.continueGame);

  const debugAddMoney = useGameStore((s) => s.debugAddMoney);
  const debugJumpNearOmega = useGameStore((s) => s.debugJumpNearOmega);
  const debugSetRemaining = useGameStore((s) => s.debugSetRemaining);

  const remaining = Math.max(0, TOTAL_PACKS - openedPacks);
  const rate = omegaPending ? 0 : getTotalPacksPerSecond(machines, upgrades);
  const grabCount = getManualGrabCount(upgrades);
  const hasQuickSell = upgrades.includes('quick_sell_all');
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
    hintText = 'カードを右下へフリックして売却ボックスへ投擲 / タップで保護';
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
                FUNDS
              </div>
              <div className="text-sm sm:text-lg font-mono-tech font-bold text-white leading-tight mt-0.5">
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
          <div className="pointer-events-auto bg-white/92 text-[#111315] border-2 border-[#111315] px-2.5 sm:px-4 py-1.5 backdrop-blur-sm shadow flex flex-col justify-center min-w-[130px] sm:min-w-[230px]">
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
              {discoveredCount}
              <span className="text-[10px] text-neutral-400">/1000</span>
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

      {/* 検証用デバッグバー (?debug=1 時のみ表示) */}
      {isDebug && (
        <div className="fixed top-20 left-2 z-30 bg-black/85 text-white p-2 text-[10px] font-mono-tech border border-yellow-400 flex flex-col gap-1 pointer-events-auto">
          <div className="text-yellow-400 font-bold">DEBUG</div>
          <button
            type="button"
            onClick={() => debugAddMoney(10_000_000)}
            className="px-2 py-1 bg-white/15 hover:bg-white/25 cursor-pointer text-left"
          >
            +¥10M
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

      {/* 下部コンテキスト操作ガイド & アクションバー */}
      <div className="fixed bottom-0 left-0 right-0 z-20 pb-safe px-2 sm:px-4 pointer-events-none flex flex-col items-center gap-2">
        {/* ガイドピル */}
        {hintText && activeDrawer === 'none' && (
          <div className="bg-[#111315]/86 text-yellow-300 border border-yellow-400/70 px-3 py-1 text-[11px] sm:text-xs font-bold backdrop-blur-sm shadow text-center">
            {hintText}
          </div>
        )}

        {/* 手動アクション（ワンタップパック取得 / 一括売却） */}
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

            {manualPhase === 'revealed' && currentHand.length > 0 && (
              <button
                type="button"
                onClick={onSellAll}
                className={`px-4 py-2.5 font-black text-xs sm:text-sm border-2 border-[#111315] shadow-[3px_3px_0px_#111315] flex items-center gap-2 cursor-pointer transition active:translate-y-0.5 ${
                  hasQuickSell
                    ? 'bg-emerald-400 hover:bg-emerald-300 text-[#111315]'
                    : 'bg-white hover:bg-neutral-100 text-[#111315]'
                }`}
              >
                <Send className="w-4 h-4" />
                {hasQuickSell ? '一括で売却ボックスへ' : '残りを売却ボックスへ'}
              </button>
            )}
          </div>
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
        <div className="w-full max-w-2xl flex items-center justify-between gap-1.5 bg-white/92 border-2 border-[#111315] p-1.5 backdrop-blur-sm shadow-[4px_4px_0px_rgba(17,19,21,0.85)] pointer-events-auto">
          {/* 左: ショップ・図鑑・設定 */}
          <div className="flex items-center gap-1">
            {!cleared && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  setActiveDrawer(activeDrawer === 'shop' ? 'none' : 'shop');
                }}
                className={`px-2.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-black border-2 flex items-center gap-1.5 cursor-pointer transition ${
                  activeDrawer === 'shop'
                    ? 'bg-yellow-400 text-[#111315] border-[#111315]'
                    : 'bg-[#111315] text-yellow-400 border-[#111315] hover:bg-neutral-800'
                }`}
              >
                <ShoppingCart className="w-4 h-4 shrink-0" />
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
              className={`px-2.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-black border-2 flex items-center gap-1.5 cursor-pointer transition ${
                activeDrawer === 'collection'
                  ? 'bg-yellow-400 text-[#111315] border-[#111315]'
                  : 'bg-white text-[#111315] border-neutral-400 hover:border-[#111315]'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>図鑑</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                setActiveDrawer(activeDrawer === 'settings' ? 'none' : 'settings');
              }}
              className="p-2 bg-white text-[#111315] border-2 border-neutral-400 hover:border-[#111315] cursor-pointer"
              aria-label="設定"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>

          {/* 右: 視点プリセット */}
          <div className="flex items-center gap-1 overflow-x-auto">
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
                  className={`px-2 py-2 text-[10px] sm:text-[11px] font-bold border flex items-center gap-1 cursor-pointer transition shrink-0 ${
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
