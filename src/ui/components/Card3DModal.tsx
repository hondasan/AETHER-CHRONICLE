import { useEffect, useState, useRef } from 'react';
import { X, Sparkles, Frame, Check, Lock } from 'lucide-react';
import { getCardById } from '../../data/cardCatalog';
import { renderCardDataUrlAsync } from '../../engine/cards/CardTextureCompositor';
import { useGameStore } from '../../game/store';
import {
  ATTRIBUTE_META,
  CATEGORY_META,
  FINISH_BIT,
  FINISH_META,
  FINISH_ORDER,
  RARITY_META,
  type CardFinish,
} from '../../types/card';
import { SHOWCASE_SLOTS } from '../../types/game';
import { computeCardSellPrice } from '../../game/economy';
import { formatYen } from '../../utils/format';
import { soundEngine } from '../../audio/soundEngine';

export function Card3DModal() {
  const cardId = useGameStore((s) => s.selectedCardIdForModal);
  const finishModal = useGameStore((s) => s.selectedCardFinishForModal);
  const screen = useGameStore((s) => s.screen);
  const omegaArchive = useGameStore((s) => s.omegaArchive);
  const openCardModal = useGameStore((s) => s.openCardModal);
  const discovered = useGameStore((s) => s.discovered);
  const discoveredFinishes = useGameStore((s) => s.discoveredFinishes);
  const countsByCard = useGameStore((s) => s.countsByCard);
  const upgrades = useGameStore((s) => s.upgrades);
  const showcase = useGameStore((s) => s.showcase);
  const setShowcaseSlot = useGameStore((s) => s.setShowcaseSlot);

  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [activeFinish, setActiveFinish] = useState<CardFinish>(finishModal);
  const [showSlotPicker, setShowSlotPicker] = useState(false);
  const cardBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveFinish(finishModal);
  }, [cardId, finishModal]);

  useEffect(() => {
    if (cardId === null) {
      setImgUrl(null);
      return;
    }
    let alive = true;
    const def = getCardById(cardId);
    renderCardDataUrlAsync(
      cardId,
      def.rarity === 'OMEGA' ? 'RELIEF' : activeFinish,
      def.isUniqueSerial ? '0001 / 0001' : undefined
    ).then((url) => {
      if (alive) setImgUrl(url);
    });
    return () => {
      alive = false;
    };
  }, [cardId, activeFinish]);

  if (cardId === null) return null;

  const card = getCardById(cardId);
  const rar = RARITY_META[card.rarity];
  const attr = ATTRIBUTE_META[card.attribute];
  const cat = CATEGORY_META[card.category];
  const isOmega = card.rarity === 'OMEGA';
  const finishMask = isOmega ? 1023 : discoveredFinishes[cardId] ?? 1;
  const hasErrorUnlocked = isOmega || (finishMask & FINISH_BIT.ERROR) !== 0;
  const showMarginWhisper = isOmega || (activeFinish === 'ERROR' && hasErrorUnlocked);
  const showStealthCrest =
    isOmega || activeFinish === 'SEAL' || activeFinish === 'RELIEF' || activeFinish === 'AURORA';
  const count = isOmega ? (omegaArchive.collected[cardId]?.count ?? 0) : (countsByCard[cardId] ?? 0);
  const sellVal = computeCardSellPrice(card.rarity, activeFinish, discovered.length, upgrades);

  const handleMove = (clientX: number, clientY: number) => {
    const el = cardBoxRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    const py = Math.max(0, Math.min(1, (clientY - r.top) / r.height));
    setTilt({
      rx: (0.5 - py) * 26,
      ry: (px - 0.5) * 26,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const glareGradient =
    activeFinish === 'ERROR'
      ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.82) 0%, rgba(244,63,94,0.48) 28%, rgba(56,189,248,0.32) 56%, transparent 88%)`
      : activeFinish === 'AURORA'
        ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.92) 0%, rgba(45,212,191,0.52) 26%, rgba(129,140,248,0.38) 54%, rgba(244,114,182,0.28) 74%, transparent 90%)`
        : activeFinish === 'SEAL'
          ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.9) 0%, rgba(250,204,21,0.56) 24%, rgba(180,83,9,0.28) 54%, transparent 86%)`
          : activeFinish === 'SEPIA'
            ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(254,243,199,0.75) 0%, rgba(217,119,6,0.32) 38%, transparent 82%)`
            : activeFinish === 'NOIR'
              ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.88) 0%, rgba(161,161,170,0.36) 36%, transparent 84%)`
              : activeFinish === 'RELIEF' || isOmega
                ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.92) 0%, rgba(253,224,71,0.52) 26%, rgba(232,121,249,0.34) 52%, transparent 86%)`
                : activeFinish === 'PRISM'
                  ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.92) 0%, rgba(103,232,249,0.52) 28%, rgba(192,132,252,0.4) 56%, transparent 88%)`
                  : `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.85) 0%, rgba(125,211,252,0.4) 24%, rgba(244,114,182,0.3) 48%, rgba(250,204,21,0.22) 68%, transparent 88%)`;
  const tiltIntensity = Math.min(1, Math.hypot(tilt.rx, tilt.ry) / 16);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={() => openCardModal(null)} />

      <div className="relative z-10 w-full max-w-4xl flex flex-col md:flex-row items-center gap-5 md:gap-7 bg-[#0f131a]/96 border-2 border-neutral-600 p-4 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto facility-scroll">
        <button
          type="button"
          onClick={() => openCardModal(null)}
          className="absolute top-3 right-3 p-1.5 bg-white/10 hover:bg-white/25 text-white rounded cursor-pointer"
          aria-label="閉じる"
        >
          <X className="w-5 h-5" />
        </button>

        {/* 左: 3D傾きホログラムカード鑑賞エリア */}
        <div
          className="shrink-0 w-[225px] sm:w-[275px]"
          style={{ perspective: '1000px' }}
          onPointerMove={(e) => handleMove(e.clientX, e.clientY)}
          onPointerLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
        >
          <div
            ref={cardBoxRef}
            className={`relative rounded-xl overflow-hidden transition-transform duration-150 ease-out shadow-2xl ${
              isOmega ? 'animate-omega-pulse' : ''
            }`}
            style={{
              aspectRatio: '512 / 716',
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transformStyle: 'preserve-3d',
            }}
          >
            {imgUrl ? (
              <img
                src={imgUrl}
                alt={card.nameJa}
                className="w-full h-full object-cover select-none pointer-events-none"
                draggable={false}
              />
            ) : (
              <div className="w-full h-full bg-neutral-900 flex items-center justify-center text-neutral-400 text-xs font-mono-tech">
                RENDERING...
              </div>
            )}

            {(activeFinish !== 'NORMAL' ||
              isOmega ||
              card.rarity === 'SEC' ||
              card.rarity === 'LR' ||
              card.rarity === 'UR' ||
              card.rarity === 'SSR') && (
              <div
                className="absolute inset-0 pointer-events-none mix-blend-screen"
                style={{
                  opacity: isOmega ? 0.62 : activeFinish === 'ERROR' || activeFinish === 'AURORA' ? 0.56 : 0.45,
                  background: glareGradient,
                }}
              />
            )}
            {showStealthCrest && (
              <svg
                viewBox="0 0 100 140"
                className="absolute inset-0 w-full h-full pointer-events-none mix-blend-screen transition-opacity duration-150"
                style={{ opacity: 0.08 + tiltIntensity * 0.34 }}
              >
                <circle
                  cx="50"
                  cy="62"
                  r="24"
                  fill="none"
                  stroke={activeFinish === 'AURORA' ? '#5eead4' : '#fde047'}
                  strokeWidth="0.9"
                />
                <circle
                  cx="50"
                  cy="62"
                  r="17"
                  fill="none"
                  stroke={activeFinish === 'AURORA' ? '#a5b4fc' : '#fef9c3'}
                  strokeWidth="0.6"
                  strokeDasharray="3 2"
                />
                <polygon
                  points="50,36 72,62 50,88 28,62"
                  fill="none"
                  stroke={activeFinish === 'AURORA' ? '#99f6e4' : '#fde047'}
                  strokeWidth="0.7"
                />
              </svg>
            )}
          </div>
          <div className="mt-2 text-center text-[10px] font-mono-tech text-neutral-400">
            マウス / 指で傾けてホログラムを確認
          </div>
        </div>

        {/* 右: 詳細情報 & 5種加工切替 */}
        <div className="flex-1 w-full text-white min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="px-2 py-0.5 text-xs font-mono-tech font-black rounded-sm"
              style={{
                backgroundColor: rar.bgColor,
                color: rar.color,
                border: `1px solid ${rar.borderColor}`,
              }}
            >
              {isOmega ? 'Ω OMEGA RARE' : `${rar.label} — ${rar.labelJa}`}
            </span>
            <span className="px-2 py-0.5 text-xs font-bold bg-white/10 rounded-sm">
              {attr.labelJa} ({attr.labelEn})
            </span>
            <span className="text-xs font-mono-tech text-neutral-400">{card.code}</span>
          </div>

          <h3 className="mt-2 text-xl sm:text-2xl font-black leading-tight">{card.nameJa}</h3>
          <div className="text-xs font-mono-tech text-amber-300 mt-0.5">{card.nameEn}</div>

          {/* 対戦TCG効果テキスト枠 */}
          <div className="mt-2.5 p-2.5 bg-white/[0.06] border border-white/15 rounded-sm">
            <div className="flex flex-wrap gap-1 mb-1.5">
              {card.abilityKeywords.map((kw) => (
                <span
                  key={kw}
                  className="px-1.5 py-0.5 text-[10px] font-black rounded-sm border"
                  style={{
                    backgroundColor: attr.dark,
                    borderColor: attr.primary,
                    color: '#f8fafc',
                  }}
                >
                  {kw}
                </span>
              ))}
            </div>
            <p className="text-xs text-neutral-100 leading-relaxed">{card.abilityJa}</p>
          </div>

          <div className="mt-2 p-2.5 bg-white/[0.03] border border-white/10 text-xs text-neutral-300 leading-relaxed italic">
            <p>{card.flavorJa}</p>
            <div className="mt-1.5 text-right text-[10px] not-italic font-mono-tech text-neutral-400">
              — {card.eraJa}『{card.sourceJa}』 • {card.editionTag}
            </div>
          </div>

          {/* エラー仕様・OMEGAでのみさりげなく浮かび上がる余白メモ */}
          {showMarginWhisper && (
            <p className="mt-1.5 pl-2.5 border-l border-rose-500/45 text-[11px] italic text-rose-200/80 leading-relaxed">
              {card.secretNoteJa}
            </p>
          )}

          <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs font-mono-tech">
            <div className="p-2 bg-white/5 border border-white/10">
              <div className="text-neutral-400 text-[9px]">CATEGORY / TRIBE</div>
              <div className="font-bold mt-0.5">{cat.labelJa} / {card.tribeJa}</div>
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <div className="text-neutral-400 text-[9px]">STATUS</div>
              <div className="font-bold mt-0.5">
                {card.atk !== null ? `ATK ${card.atk} / DEF ${card.def}` : `COST ${card.cost}`}
              </div>
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <div className="text-neutral-400 text-[9px]">TOTAL PULLED</div>
              <div className="font-bold mt-0.5">{count.toLocaleString()} 枚</div>
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <div className="text-neutral-400 text-[9px]">BUYBACK ({FINISH_META[activeFinish].shortJa})</div>
              <div className="font-bold mt-0.5 text-yellow-300">
                {isOmega ? 'PRICELESS (1/1)' : formatYen(sellVal)}
              </div>
            </div>
          </div>

          {/* 10種加工切替タブ */}
          {!isOmega && (
            <div className="mt-3">
              <div className="text-[10px] font-mono-tech text-neutral-400 mb-1 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-yellow-400" />
                加工バリエーション切替（全10種・所持済み）
              </div>
              <div className="grid grid-cols-5 gap-1">
                {FINISH_ORDER.map((f) => {
                  const meta = FINISH_META[f];
                  const unlocked = (finishMask & FINISH_BIT[f]) !== 0;
                  const active = activeFinish === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => unlocked && setActiveFinish(f)}
                      title={`${meta.labelJa} (×${meta.priceMultiplier})`}
                      className={`px-1 py-1 text-[9px] sm:text-[10px] font-bold border transition flex items-center justify-center gap-0.5 truncate ${
                        active
                          ? 'bg-yellow-400 text-[#111315] border-yellow-300 cursor-pointer'
                          : unlocked
                            ? 'bg-white/10 text-white border-neutral-500 hover:bg-white/20 cursor-pointer'
                            : 'bg-black/40 text-neutral-600 border-neutral-800 cursor-not-allowed'
                      }`}
                    >
                      {!unlocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                      <span className="truncate">{meta.shortJa}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 壁面ショーケース展示設定（プレイ中のみ表示） */}
          {screen === 'playing' && (
            <div className="mt-3.5">
              <button
                type="button"
                onClick={() => setShowSlotPicker((v) => !v)}
                className="w-full py-2 px-4 bg-yellow-400 hover:bg-yellow-300 text-[#111315] font-black text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Frame className="w-4 h-4" />
                壁面ショーケースに飾る（枠 1〜12）
              </button>

              {showSlotPicker && (
                <div className="mt-2 grid grid-cols-6 gap-1.5">
                  {Array.from({ length: SHOWCASE_SLOTS }, (_, idx) => {
                    const occupied = showcase[idx];
                    const isThis = occupied === cardId;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playPurchase();
                          setShowcaseSlot(idx, cardId, isOmega ? 'RELIEF' : activeFinish);
                          setShowSlotPicker(false);
                        }}
                        className={`py-2 text-xs font-mono-tech font-bold border cursor-pointer flex items-center justify-center ${
                          isThis
                            ? 'bg-emerald-500 text-white border-emerald-400'
                            : occupied !== null
                              ? 'bg-white/15 text-amber-300 border-neutral-500 hover:bg-white/25'
                              : 'bg-white/5 text-white border-neutral-600 hover:bg-white/20'
                        }`}
                      >
                        {isThis ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
