import { Play, Sparkles, BookOpen, Shuffle, Crown } from 'lucide-react';
import { useGameStore } from '../../game/store';
import { soundEngine } from '../../audio/soundEngine';
import { formatNumber } from '../../utils/format';
import { APP_VERSION, OMEGA_TOTAL_COUNT, TOTAL_PACKS } from '../../types/game';

export function TitleScreen() {
  const hasSavedGame = useGameStore((s) => s.hasSavedGame);
  const cleared = useGameStore((s) => s.cleared);
  const openedPacks = useGameStore((s) => s.openedPacks);
  const discoveredCount = useGameStore((s) => s.discovered.length);
  const omegaArchive = useGameStore((s) => s.omegaArchive);
  const setShowOmegaDex = useGameStore((s) => s.setShowOmegaDex);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const continueGame = useGameStore((s) => s.continueGame);
  const openCollectionFromClear = useGameStore((s) => s.openCollectionFromClear);

  const omegaFound = Object.values(omegaArchive.collected).filter((e) => e.count > 0).length;

  const handleStart = () => {
    soundEngine.unlock();
    soundEngine.playPurchase();
    startNewGame('random');
  };

  const handleContinue = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    continueGame();
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between p-5 sm:p-8 bg-gradient-to-b from-white/25 via-transparent to-slate-900/25 pointer-events-auto">
      {/* 上部施設ヘッダー（建築ギャラリー風） */}
      <div className="w-full max-w-5xl flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="arch-glass-dark rounded-full px-3.5 py-1.5 flex items-center gap-2 text-[10px] font-mono-tech text-slate-200 tracking-[0.18em] uppercase">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 text-emerald-400 led-dot animate-pulse" />
            UNDERGROUND ARCHIVE // LOT 01
          </div>
          <div className="arch-glass rounded-full px-2.5 py-1 text-[10px] font-mono-tech font-bold text-slate-800 tracking-wider">
            {APP_VERSION}
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2 arch-glass rounded-full px-3.5 py-1.5 text-[10px] font-mono-tech font-semibold text-slate-700 tracking-[0.16em]">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500 text-amber-500 led-dot" />
          TARGET: OMEGA 0001 / 0001
        </div>
      </div>

      {/* 中央フロストガラス パネル（背後のパックの山をクリアに活かす） */}
      <div className="w-full max-w-lg arch-glass rounded-2xl overflow-hidden">
        <div className="h-[3px] w-full bg-gradient-to-r from-amber-500/80 via-yellow-300/90 to-sky-400/70" />

        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[10px] font-mono-tech font-semibold tracking-[0.24em] text-slate-500 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            AETHER CHRONICLE // 10,000 CARDS
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight text-slate-900 leading-none">
            PACK <span className="text-amber-500 font-light">//</span> 0001
          </h1>

          <p className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
            1,000,000,000,000パック（1兆）の山から、世界に1枚だけの超ウルトラレアを発掘せよ。
            最初は自分の手で剥き、売却ボックスで資金を稼ぎ、やがて超巨大物流ラインを築き上げろ。
          </p>

          {/* 完全ランダム封入プレート */}
          <div className="mt-4 p-3 rounded-xl bg-white/65 border border-slate-900/10 flex items-center gap-3 text-xs">
            <div className="shrink-0 w-9 h-9 rounded-lg bg-slate-900 text-amber-300 flex items-center justify-center shadow-sm">
              <Shuffle className="w-4 h-4" />
            </div>
            <div className="leading-snug text-slate-600">
              <div className="font-bold text-slate-900 text-xs">完全ランダム封入（1 / 1,000,000,000,000）</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                あたりは1〜1兆パック目の完全ランダムな位置に1パックだけ封入されています。
              </div>
            </div>
          </div>

          {/* アクションボタン */}
          <div className="mt-5 flex flex-col gap-2.5">
            {hasSavedGame && !cleared && (
              <button
                type="button"
                onClick={handleContinue}
                className="w-full py-3.5 px-5 rounded-xl arch-btn-primary hover:brightness-105 active:scale-[0.99] font-bold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Play className="w-4 h-4 fill-current" />
                業務再開（残り {formatNumber(TOTAL_PACKS - openedPacks)} パック）
              </button>
            )}

            <button
              type="button"
              onClick={handleStart}
              className={`w-full py-3.5 px-5 rounded-xl font-bold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 cursor-pointer transition active:scale-[0.99] ${
                hasSavedGame && !cleared
                  ? 'arch-btn-light hover:bg-white'
                  : 'arch-btn-dark hover:brightness-110'
              }`}
            >
              <Play className="w-4 h-4 fill-current text-amber-400" />
              {hasSavedGame ? '新しいロットで開始（NEW GAME）' : '業務開始（START）'}
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  setShowOmegaDex(true);
                }}
                className={`py-2.5 px-3.5 rounded-xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 hover:brightness-115 text-amber-200 font-semibold text-xs tracking-wide border border-amber-300/35 shadow-sm flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  hasSavedGame ? '' : 'sm:col-span-2'
                }`}
              >
                <Crown className="w-3.5 h-3.5 text-amber-300" />
                超UR図鑑（{omegaFound} / {OMEGA_TOTAL_COUNT}）
              </button>

              {hasSavedGame && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    if (cleared) continueGame();
                    else openCollectionFromClear();
                  }}
                  className="py-2.5 px-3.5 rounded-xl arch-btn-light hover:bg-white text-slate-700 font-semibold text-xs tracking-wide flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                  {cleared
                    ? `証明 / 鑑賞（${discoveredCount.toLocaleString()}）`
                    : `図鑑（${discoveredCount.toLocaleString()}/10,000）`}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 下部クレジット */}
      <div className="px-3 py-1 rounded-full bg-slate-900/45 backdrop-blur-sm text-[10px] font-mono-tech text-slate-200/90 tracking-[0.18em] text-center">
        {APP_VERSION} // PC & MOBILE // THREE.JS + PMREM + GLSL
      </div>
    </div>
  );
}
