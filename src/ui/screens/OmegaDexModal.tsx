import { X, Lock, Sparkles, Crown, Award } from 'lucide-react';
import { OMEGA_CATALOG } from '../../data/cardCatalog';
import { useGameStore } from '../../game/store';
import { ATTRIBUTE_META } from '../../types/card';
import { OMEGA_TOTAL_COUNT } from '../../types/game';
import { assetUrl } from '../../utils/assetUrl';
import { formatNumber } from '../../utils/format';
import { soundEngine } from '../../audio/soundEngine';

export function OmegaDexModal() {
  const showOmegaDex = useGameStore((s) => s.showOmegaDex);
  const setShowOmegaDex = useGameStore((s) => s.setShowOmegaDex);
  const omegaArchive = useGameStore((s) => s.omegaArchive);
  const openCardModal = useGameStore((s) => s.openCardModal);

  if (!showOmegaDex) return null;

  const collectedIds = Object.keys(omegaArchive.collected).filter(
    (k) => (omegaArchive.collected[Number(k)]?.count ?? 0) > 0
  );
  const collectedCount = collectedIds.length;

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-2 sm:p-5 bg-black/78 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={() => setShowOmegaDex(false)} />

      <div className="relative z-10 w-full max-w-5xl max-h-[92vh] arch-glass-dark rounded-2xl text-white border border-amber-300/35 shadow-2xl flex flex-col overflow-hidden">
        <div className="h-[3px] w-full bg-gradient-to-r from-amber-500/80 via-yellow-200/90 to-sky-400/70 shrink-0" />

        {/* ヘッダー */}
        <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-slate-900/90 via-indigo-950/75 to-slate-900/90 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono-tech font-bold text-yellow-300 tracking-[0.2em]">
              <Crown className="w-3.5 h-3.5" />
              OMEGA ARCHIVE // SERIAL 0001 / 0001
            </div>
            <div className="flex items-baseline gap-3 flex-wrap mt-0.5">
              <h2 className="text-lg sm:text-2xl font-black tracking-wide">
                超ウルトラレア図鑑
              </h2>
              <span className="text-sm font-mono-tech font-bold text-yellow-300">
                発見 {collectedCount} / {OMEGA_TOTAL_COUNT} 種
              </span>
              <span className="text-xs font-mono-tech text-sky-300 flex items-center gap-1">
                <Award className="w-3.5 h-3.5" />
                通算クリア {omegaArchive.totalClears} 回
              </span>
            </div>
            <p className="mt-1 text-[11px] text-neutral-300">
              ゲーム開始時に全{OMEGA_TOTAL_COUNT}種の中から完全ランダムで1枚が1,000万パックの山に封入されます（既所持と被る可能性あり）。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowOmegaDex(false)}
            className="p-2 bg-white/10 hover:bg-white/25 rounded cursor-pointer shrink-0"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 11種カードグリッド */}
        <div className="flex-1 overflow-y-auto facility-scroll p-3 sm:p-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
            {OMEGA_CATALOG.map((card) => {
              const entry = omegaArchive.collected[card.id];
              const owned = (entry?.count ?? 0) > 0;
              const attr = ATTRIBUTE_META[card.attribute];

              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!owned}
                  onClick={() => {
                    if (!owned) return;
                    soundEngine.unlock();
                    soundEngine.playClick();
                    openCardModal(card.id, true);
                  }}
                  className={`group relative rounded-lg overflow-hidden border-2 text-left transition ${
                    owned
                      ? 'border-yellow-400 bg-slate-900 shadow-[0_0_24px_rgba(250,204,21,0.25)] hover:scale-[1.03] cursor-pointer'
                      : 'border-yellow-500/25 bg-[#0f1523] cursor-default'
                  }`}
                  style={{ aspectRatio: '768 / 1074' }}
                >
                  {owned ? (
                    <>
                      <img
                        src={assetUrl(card.artPath)}
                        alt={card.nameJa}
                        className="w-full h-full object-cover"
                        draggable={false}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-black/35" />

                      <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                        <span className="px-1.5 py-0.5 text-[10px] font-mono-tech font-black bg-yellow-400 text-[#111315] rounded-sm flex items-center gap-0.5">
                          <Sparkles className="w-2.5 h-2.5" />
                          {card.code}
                        </span>
                        <span className="px-1.5 py-0.5 text-[10px] font-mono-tech font-black bg-black/80 text-yellow-300 border border-yellow-400/60 rounded-sm">
                          ×{entry.count}
                        </span>
                      </div>

                      <div className="absolute bottom-2 left-2 right-2">
                        <div
                          className="text-[9px] font-mono-tech font-bold"
                          style={{ color: attr.primary }}
                        >
                          {attr.labelJa} // 0001/0001
                        </div>
                        <div className="text-xs font-black text-white leading-tight mt-0.5 line-clamp-2">
                          {card.nameJa}
                        </div>
                        <div className="text-[9px] font-mono-tech text-neutral-300 mt-1">
                          BEST #{formatNumber(entry.bestPackIndex)}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center relative">
                      <div
                        className="absolute inset-3 border border-yellow-500/20 rounded"
                        aria-hidden="true"
                      />
                      <div className="w-12 h-12 rounded-full border-2 border-yellow-500/40 bg-yellow-500/5 flex items-center justify-center mb-3">
                        <Lock className="w-5 h-5 text-yellow-400/65" />
                      </div>
                      <div className="text-xs font-mono-tech font-black text-yellow-300/80 tracking-widest">
                        {card.code}
                      </div>
                      <div className="text-[11px] font-bold text-neutral-400 mt-1">
                        ？？？
                      </div>
                      <div className="mt-2 px-2 py-0.5 text-[9px] font-mono-tech text-yellow-500/60 border border-yellow-500/25 rounded-sm">
                        SEALED
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* フッター */}
        <div className="px-4 py-3 bg-[#111827] border-t border-yellow-400/30 flex items-center justify-between text-xs pb-safe">
          <div className="text-neutral-300 font-mono-tech text-[10px] sm:text-xs">
            発掘済みの超ウルトラレアはタップして360°ホログラム鑑賞できます
          </div>
          <button
            type="button"
            onClick={() => setShowOmegaDex(false)}
            className="px-4 py-1.5 bg-yellow-400 hover:bg-yellow-300 text-[#111315] font-black cursor-pointer shrink-0"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
