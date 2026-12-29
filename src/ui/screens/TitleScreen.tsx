import { Play, Sparkles, BookOpen, Shuffle, Crown } from 'lucide-react';
import { useGameStore } from '../../game/store';
import { soundEngine } from '../../audio/soundEngine';
import { formatNumber } from '../../utils/format';
import { OMEGA_TOTAL_COUNT, TOTAL_PACKS } from '../../types/game';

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

      {/* 中央ロゴ */}
      <div className="w-full max-w-xl bg-white/92 backdrop-blur-md border-2 border-[#111315] shadow-[10px_10px_0px_rgba(17,19,21,0.9)] overflow-hidden">
        <div className="h-2.5 hazard-stripe w-full" />

        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-mono-tech font-bold tracking-[0.22em] text-neutral-500 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            AETHER CHRONICLE // 10,000 CARDS
          </div>

          <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight text-[#111315] leading-none">
            PACK <span className="text-amber-500">//</span> 0001
          </h1>

          <p className="mt-3 text-sm sm:text-base text-neutral-700 leading-relaxed">
            10,000,000パックの山から、世界に1枚だけの
            <br className="hidden sm:block" />
            超ウルトラレアを発掘せよ。
            <br />
            最初は自分の手で剥き、売却ボックスで資金を稼ぎ、
            <br className="hidden sm:block" />
            やがて巨大な自動ラインを築き上げろ。
          </p>

          {/* 完全ランダム一本化バッジ */}
          <div className="mt-4 p-3 bg-neutral-100 border-2 border-[#111315] flex items-center gap-2.5 text-xs">
            <div className="shrink-0 w-8 h-8 bg-[#111315] text-yellow-400 flex items-center justify-center">
              <Shuffle className="w-4 h-4" />
            </div>
            <div className="leading-snug text-neutral-700">
              <div className="font-black text-[#111315]">完全ランダム封入（1 / 10,000,000）</div>
              <div className="text-[11px]">
                あたりパックは1〜1,000万パック目の完全ランダムな位置に1パックだけ封入されています。
              </div>
            </div>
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

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                setShowOmegaDex(true);
              }}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-[#111315] via-[#1e1b4b] to-[#111315] hover:brightness-110 text-yellow-300 font-black text-xs tracking-wider border-2 border-yellow-400 shadow-[3px_3px_0px_#111315] flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Crown className="w-4 h-4 text-yellow-400" />
              超ウルトラレア図鑑（{omegaFound} / {OMEGA_TOTAL_COUNT} 種）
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
                  ? `クリア証明書 / コレクション鑑賞（${discoveredCount.toLocaleString()}/10,000）`
                  : `図鑑を見る（${discoveredCount.toLocaleString()}/10,000）`}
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
