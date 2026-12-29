import { useEffect, useState, useRef } from 'react';
import { X, Sparkles, Frame, Check } from 'lucide-react';
import { getCardById } from '../../data/cardCatalog';
import { renderCardDataUrlAsync } from '../../engine/cards/CardTextureCompositor';
import { useGameStore } from '../../game/store';
import { ATTRIBUTE_META, CATEGORY_META, RARITY_META } from '../../types/card';
import { SHOWCASE_SLOTS } from '../../types/game';
import { computeCardSellPrice } from '../../game/economy';
import { formatYen } from '../../utils/format';
import { soundEngine } from '../../audio/soundEngine';

export function Card3DModal() {
  const cardId = useGameStore((s) => s.selectedCardIdForModal);
  const isFoilModal = useGameStore((s) => s.selectedCardFoilForModal);
  const screen = useGameStore((s) => s.screen);
  const omegaArchive = useGameStore((s) => s.omegaArchive);
  const openCardModal = useGameStore((s) => s.openCardModal);
  const discovered = useGameStore((s) => s.discovered);
  const discoveredFoil = useGameStore((s) => s.discoveredFoil);
  const countsByCard = useGameStore((s) => s.countsByCard);
  const upgrades = useGameStore((s) => s.upgrades);
  const showcase = useGameStore((s) => s.showcase);
  const setShowcaseSlot = useGameStore((s) => s.setShowcaseSlot);

  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [useFoilView, setUseFoilView] = useState(isFoilModal);
  const [showSlotPicker, setShowSlotPicker] = useState(false);
  const cardBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setUseFoilView(isFoilModal);
  }, [cardId, isFoilModal]);

  useEffect(() => {
    if (cardId === null) {
      setImgUrl(null);
      return;
    }
    let alive = true;
    const def = getCardById(cardId);
    renderCardDataUrlAsync(
      cardId,
      useFoilView,
      def.isUniqueSerial ? '0001 / 0001' : undefined
    ).then((url) => {
      if (alive) setImgUrl(url);
    });
    return () => {
      alive = false;
    };
  }, [cardId, useFoilView]);

  if (cardId === null) return null;

  const card = getCardById(cardId);
  const rar = RARITY_META[card.rarity];
  const attr = ATTRIBUTE_META[card.attribute];
  const cat = CATEGORY_META[card.category];
  const hasFoil = discoveredFoil.includes(cardId);
  const isOmega = card.rarity === 'OMEGA';
  const count = isOmega ? (omegaArchive.collected[cardId]?.count ?? 0) : (countsByCard[cardId] ?? 0);
  const sellVal = computeCardSellPrice(card.rarity, useFoilView, discovered.length, upgrades);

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

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/78 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={() => openCardModal(null)} />

      <div className="relative z-10 w-full max-w-3xl flex flex-col md:flex-row items-center gap-5 md:gap-8 bg-[#0f131a]/95 border-2 border-neutral-600 p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto facility-scroll">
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
          className="shrink-0 w-[235px] sm:w-[290px]"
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

            {/* リアルタイムホログラムグレアオーバーレイ */}
            {(useFoilView ||
              isOmega ||
              card.rarity === 'SEC' ||
              card.rarity === 'LR' ||
              card.rarity === 'UR' ||
              card.rarity === 'SSR') && (
              <div
                className="absolute inset-0 pointer-events-none mix-blend-screen"
                style={{
                  opacity: isOmega ? 0.62 : useFoilView ? 0.5 : 0.3,
                  background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.85) 0%, rgba(125,211,252,0.4) 24%, rgba(244,114,182,0.3) 48%, rgba(250,204,21,0.22) 68%, transparent 88%)`,
                }}
              />
            )}
          </div>
          <div className="mt-2 text-center text-[10px] font-mono-tech text-neutral-400">
            マウス / 指で傾けてホログラムを確認
          </div>
        </div>

        {/* 右: 詳細情報 & ショーケース配置 */}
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

          <h3 className="mt-2.5 text-xl sm:text-2xl font-black leading-tight">
            {card.nameJa}
          </h3>
          <div className="text-xs font-mono-tech text-amber-300 mt-0.5">
            {card.nameEn}
          </div>

          <div className="mt-3 p-3 bg-white/5 border border-white/10 text-sm text-neutral-200 leading-relaxed">
            {card.flavorJa}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-mono-tech">
            <div className="p-2 bg-white/5 border border-white/10">
              <div className="text-neutral-400 text-[10px]">CATEGORY / TRIBE</div>
              <div className="font-bold mt-0.5">{cat.labelJa} / {card.tribeJa}</div>
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <div className="text-neutral-400 text-[10px]">STATUS</div>
              <div className="font-bold mt-0.5">
                {card.atk !== null ? `ATK ${card.atk} / DEF ${card.def}` : `COST ${card.cost}`}
              </div>
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <div className="text-neutral-400 text-[10px]">TOTAL PULLED</div>
              <div className="font-bold mt-0.5">{count.toLocaleString()} 枚</div>
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <div className="text-neutral-400 text-[10px]">BUYBACK PRICE</div>
              <div className="font-bold mt-0.5 text-yellow-300">
                {isOmega ? 'PRICELESS (1/1)' : formatYen(sellVal)}
              </div>
            </div>
          </div>

          {/* フォイル切替 */}
          {hasFoil && !isOmega && (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setUseFoilView(false)}
                className={`px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                  !useFoilView
                    ? 'bg-white text-[#111315] border-white'
                    : 'bg-transparent text-neutral-300 border-neutral-600'
                }`}
              >
                通常版
              </button>
              <button
                type="button"
                onClick={() => setUseFoilView(true)}
                className={`px-3 py-1.5 text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                  useFoilView
                    ? 'bg-yellow-400 text-[#111315] border-yellow-400'
                    : 'bg-transparent text-yellow-300 border-yellow-500/60'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                フォイル版
              </button>
            </div>
          )}

          {/* 壁面ショーケース展示設定（プレイ中のみ表示） */}
          {screen === 'playing' && (
            <div className="mt-4">
              <button
                type="button"
                onClick={() => setShowSlotPicker((v) => !v)}
                className="w-full py-2.5 px-4 bg-yellow-400 hover:bg-yellow-300 text-[#111315] font-black text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer transition"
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
                          setShowcaseSlot(idx, cardId, useFoilView || isOmega);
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
