import { useState } from 'react';
import { Play, Sparkles, BookOpen, Shuffle, Layers } from 'lucide-react';
import { useGameStore } from '../../game/store';
import { soundEngine } from '../../audio/soundEngine';
import type { GameMode } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { TOTAL_PACKS } from '../../types/game';

export function TitleScreen() {
  const hasSavedGame = useGameStore((s) => s.hasSavedGame);
  const cleared = useGameStore((s) => s.cleared);
  const openedPacks = useGameStore((s) => s.openedPacks);
  const discoveredCount = useGameStore((s) => s.discovered.length);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const continueGame = useGameStore((s) => s.continueGame);
  const openCollectionFromClear = useGameStore((s) => s.openCollectionFromClear);

  const [selectedMode, setSelectedMode] = useState<GameMode>('standard');

  const handleStart = () => {
    soundEngine.unlock();
    soundEngine.playPurchase();
    startNewGame(selectedMode);
  };

  const handleContinue = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    continueGame();
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between p-5 sm:p-8 bg-gradient-to-b from-white/55 via-white/30 to-black/35 backdrop-blur-[2px]">
      {/* 上部施設ヘッダー */}
      <div className="w-full max-w-4xl flex items-center justify-between">
        <div className="flex items-center gap-2 bg-[#111315] text-white px-3 py-1.5 text-[11px] font-mono-tech tracking-widest uppercase">
          <span className="inline-block w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
          UNDERGROUND ARCHIVE // LOT 01
        </div>
        <div className="hidden sm:flex items-center gap-2 bg-yellow-400 text-[#111315] px-3 py-1.5 text-[11px] font-mono-tech font-bold tracking-wider">
          TARGET: OMEGA 0001 / 0001
        </div>
      </div>

      {/* 中央ロゴ＆モード選択 */}
      <div className="w-full max-w-xl bg-white/92 backdrop-blur-md border-2 border-[#111315] shadow-[10px_10px_0px_rgba(17,19,21,0.9)] overflow-hidden">
        <div className="h-2.5 hazard-stripe w-full" />

        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-mono-tech font-bold tracking-[0.22em] text-neutral-500 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            AETHER CHRONICLE // 1,000 CARDS
          </div>

          <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight text-[#111315] leading-none">
            PACK <span className="text-amber-500">//</span> 0001
          </h1>

          <p className="mt-3 text-sm sm:text-base text-neutral-700 leading-relaxed">
            1,000,000パックの山から、世界に1枚だけの
            <br className="hidden sm:block" />
            超ウルトラレアを発掘せよ。
            <br />
            手動開封、売却、設備投資、そして極致のコレクションへ。
          </p>

          {/* モード選択 */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                setSelectedMode('standard');
              }}
              className={`text-left p-3 border-2 transition cursor-pointer ${
                selectedMode === 'standard'
                  ? 'border-[#111315] bg-yellow-300/65 shadow-[3px_3px_0px_#111315]'
                  : 'border-neutral-300 bg-white hover:border-neutral-500'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs text-[#111315]">
                <Layers className="w-3.5 h-3.5" />
                標準モード（推奨）
              </div>
              <div className="mt-1 text-[11px] text-neutral-700 leading-snug">
                65万〜98.5万パック目に封入。手動→自動化のインフレを濃密に体験。
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                setSelectedMode('random');
              }}
              className={`text-left p-3 border-2 transition cursor-pointer ${
                selectedMode === 'random'
                  ? 'border-[#111315] bg-sky-200/80 shadow-[3px_3px_0px_#111315]'
                  : 'border-neutral-300 bg-white hover:border-neutral-500'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs text-[#111315]">
                <Shuffle className="w-3.5 h-3.5" />
                完全ランダムモード
              </div>
              <div className="mt-1 text-[11px] text-neutral-700 leading-snug">
                1〜100万パック目の完全一様抽選。序盤に奇跡が起きるガチ仕様。
              </div>
            </button>
          </div>

          {/* アクションボタン */}
          <div className="mt-6 flex flex-col gap-2.5">
            {hasSavedGame && !cleared && (
              <button
                type="button"
                onClick={handleContinue}
                className="w-full py-3.5 px-5 bg-yellow-400 hover:bg-yellow-300 active:translate-y-0.5 text-[#111315] font-black text-base tracking-wider border-2 border-[#111315] shadow-[4px_4px_0px_#111315] flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Play className="w-5 h-5 fill-current" />
                業務再開（残り {formatNumber(TOTAL_PACKS - openedPacks)} パック）
              </button>
            )}

            <button
              type="button"
              onClick={handleStart}
              className={`w-full py-3.5 px-5 font-black text-base tracking-wider border-2 border-[#111315] flex items-center justify-center gap-2 cursor-pointer transition active:translate-y-0.5 ${
                hasSavedGame && !cleared
                  ? 'bg-white hover:bg-neutral-100 text-[#111315]'
                  : 'bg-[#111315] hover:bg-neutral-800 text-yellow-400 shadow-[4px_4px_0px_#facc15]'
              }`}
            >
              <Play className="w-5 h-5 fill-current" />
              {hasSavedGame ? '新しいロットで開始（NEW GAME）' : '業務開始（START）'}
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
                className="w-full py-2.5 px-4 bg-neutral-100 hover:bg-neutral-200 text-[#111315] font-bold text-xs tracking-wider border border-neutral-400 flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <BookOpen className="w-4 h-4" />
                {cleared
                  ? `クリア証明書 / コレクション鑑賞（${discoveredCount}/1,000）`
                  : `図鑑を見る（${discoveredCount}/1,000）`}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 下部クレジット */}
      <div className="text-[11px] font-mono-tech text-white/90 drop-shadow tracking-wider text-center">
        PC & MOBILE RESPONSIVE // THREE.JS + GLSL HOLOGRAM // STATIC BUILD
      </div>
    </div>
  );
}
