import { useEffect, useState, useRef } from 'react';
import { Award, BookOpen, RotateCcw, Sparkles, Crown } from 'lucide-react';
import { getCardById } from '../../data/cardCatalog';
import { renderCardDataUrlAsync } from '../../engine/cards/CardTextureCompositor';
import { useGameStore } from '../../game/store';
import { OMEGA_CARD_ID, OMEGA_TOTAL_COUNT } from '../../types/game';
import { formatDuration, formatNumber, formatYen } from '../../utils/format';

export function EndingScreen() {
  const screen = useGameStore((s) => s.screen);
  const clearStats = useGameStore((s) => s.clearStats);
  const omegaArchive = useGameStore((s) => s.omegaArchive);
  const openCollectionFromClear = useGameStore((s) => s.openCollectionFromClear);
  const setShowOmegaDex = useGameStore((s) => s.setShowOmegaDex);
  const startNewGame = useGameStore((s) => s.startNewGame);

  const [omegaUrl, setOmegaUrl] = useState<string | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const cardRef = useRef<HTMLDivElement>(null);

  const omegaId = clearStats?.omegaCardId ?? OMEGA_CARD_ID;
  const omegaCard = getCardById(omegaId);
  const omegaCollectedCount = Object.values(omegaArchive.collected).filter((e) => e.count > 0).length;

  useEffect(() => {
    if (screen !== 'cleared') return;
    renderCardDataUrlAsync(omegaId, true, '0001 / 0001').then(setOmegaUrl);
  }, [screen, omegaId]);

  if (screen !== 'cleared' || !clearStats) return null;

  const handleMove = (cx: number, cy: number) => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (cx - r.left) / r.width));
    const py = Math.max(0, Math.min(1, (cy - r.top) / r.height));
    setTilt({
      rx: (0.5 - py) * 24,
      ry: (px - 0.5) * 24,
      gx: px * 100,
      gy: py * 100,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start md:items-center justify-center p-4 bg-gradient-to-b from-[#070b14]/96 via-[#0f172a]/96 to-[#070b14]/98 overflow-y-auto facility-scroll">
      <div className="w-full max-w-4xl flex flex-col md:flex-row items-center gap-5 md:gap-10 py-6 md:py-4 my-auto">
        {/* 世界に1枚の超ウルトラレア 3D鑑賞 */}
        <div
          className="shrink-0 w-[210px] sm:w-[270px] md:w-[320px] animate-float-gentle"
          style={{ perspective: '1100px' }}
          onPointerMove={(e) => handleMove(e.clientX, e.clientY)}
          onPointerLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
        >
          <div
            ref={cardRef}
            className="relative rounded-2xl overflow-hidden animate-omega-pulse transition-transform duration-150 ease-out"
            style={{
              aspectRatio: '768 / 1074',
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            }}
          >
            {omegaUrl ? (
              <img
                src={omegaUrl}
                alt={omegaCard.nameJa}
                className="w-full h-full object-cover"
                draggable={false}
              />
            ) : (
              <div className="w-full h-full bg-slate-900 flex items-center justify-center text-yellow-300 font-mono-tech text-xs">
                LOADING OMEGA...
              </div>
            )}
            <div
              className="absolute inset-0 pointer-events-none mix-blend-screen"
              style={{
                opacity: 0.65,
                background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.92) 0%, rgba(253,224,71,0.45) 26%, rgba(125,211,252,0.35) 54%, transparent 86%)`,
              }}
            />
          </div>
        </div>

        {/* クリア証明書 */}
        <div className="flex-1 w-full bg-white text-[#111315] border-2 border-yellow-400 shadow-[0_0_50px_rgba(250,204,21,0.28)] overflow-hidden">
          <div className="h-2.5 hazard-stripe w-full" />
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-mono-tech font-bold text-amber-600 tracking-widest">
                <Award className="w-4 h-4" />
                ARCHIVE COMPLETE // {omegaCard.code}
              </div>
              {clearStats.isNewOmegaInArchive ? (
                <span className="px-2 py-0.5 text-[10px] font-black bg-rose-500 text-white rounded-sm">
                  NEW! 初発掘
                </span>
              ) : (
                <span className="px-2 py-0.5 text-[10px] font-mono-tech font-bold bg-neutral-200 text-neutral-700 rounded-sm">
                  通算 {clearStats.omegaFoundCount} 枚目
                </span>
              )}
            </div>

            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-black tracking-tight">
              発掘完了。
            </h1>
            <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
              10,000,000パックの山の中から、世界にただ1枚しか存在しない
              <strong className="text-[#111315]">《{omegaCard.nameJa}》</strong>
              （<span className="font-mono-tech font-bold">0001 / 0001</span>）を掘り当てました。
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5 text-xs font-mono-tech">
              <div className="p-3 bg-neutral-100 border border-neutral-300">
                <div className="text-neutral-500 text-[10px]">PLAY TIME</div>
                <div className="text-lg font-black mt-0.5">{formatDuration(clearStats.playTimeSeconds)}</div>
              </div>
              <div className="p-3 bg-neutral-100 border border-neutral-300">
                <div className="text-neutral-500 text-[10px]">OMEGA PACK NO.</div>
                <div className="text-lg font-black mt-0.5 text-amber-600">
                  #{formatNumber(clearStats.omegaPackIndex)}
                </div>
              </div>
              <div className="p-3 bg-neutral-100 border border-neutral-300">
                <div className="text-neutral-500 text-[10px]">TOTAL OPENED</div>
                <div className="text-base font-black mt-0.5">{formatNumber(clearStats.totalOpenedPacks)}</div>
              </div>
              <div className="p-3 bg-neutral-100 border border-neutral-300 min-w-0">
                <div className="text-neutral-500 text-[10px]">TOTAL BUYBACK</div>
                <div className="text-sm sm:text-base font-black mt-0.5 truncate" title={formatYen(clearStats.totalEarnedMoney)}>
                  {formatYen(clearStats.totalEarnedMoney)}
                </div>
              </div>
              <div className="p-3 bg-neutral-100 border border-neutral-300">
                <div className="text-neutral-500 text-[10px]">COLLECTION DEX</div>
                <div className="text-base font-black mt-0.5">
                  {clearStats.discoveredCount.toLocaleString()} / 10,000
                </div>
              </div>
              <div className="p-3 bg-neutral-100 border border-neutral-300">
                <div className="text-neutral-500 text-[10px] flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  FOIL FOUND
                </div>
                <div className="text-base font-black mt-0.5">{clearStats.foilDiscoveredCount}</div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowOmegaDex(true)}
                className="w-full py-2.5 px-4 bg-gradient-to-r from-[#111315] via-[#1e1b4b] to-[#111315] text-yellow-300 font-black text-xs tracking-wider border-2 border-yellow-400 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-4 h-4 text-yellow-400 shrink-0" />
                超ウルトラレア図鑑を見る（{omegaCollectedCount} / {OMEGA_TOTAL_COUNT}）
              </button>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={openCollectionFromClear}
                  className="flex-1 py-3 px-4 bg-[#111315] hover:bg-neutral-800 text-yellow-400 font-black text-xs tracking-wider border-2 border-[#111315] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  図鑑・展示を鑑賞
                </button>
                <button
                  type="button"
                  onClick={() => startNewGame('random')}
                  className="flex-1 py-3 px-4 bg-yellow-400 hover:bg-yellow-300 text-[#111315] font-black text-xs tracking-wider border-2 border-[#111315] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  新しいロットで開始
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
