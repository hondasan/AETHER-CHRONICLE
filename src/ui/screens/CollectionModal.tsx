import { useMemo, useState } from 'react';
import { X, Search, Sparkles, Lock } from 'lucide-react';
import { CARD_CATALOG } from '../../data/cardCatalog';
import { getPriceMultiplier } from '../../game/economy';
import { useGameStore } from '../../game/store';
import {
  ATTRIBUTE_META,
  CHAPTER_META,
  FINISH_BIT,
  FINISH_META,
  FINISH_ORDER,
  RARITY_META,
  RARITY_ORDER,
  RARITY_TIER,
  type Attribute,
  type CardFinish,
  type Rarity,
} from '../../types/card';
import { TOTAL_CARDS, TOTAL_FINISH_VARIATIONS } from '../../types/game';
import { assetUrl } from '../../utils/assetUrl';

const PAGE_SIZE = 48;

type SortMode = 'id' | 'rarity_desc' | 'count_desc';

export function CollectionModal() {
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const discovered = useGameStore((s) => s.discovered);
  const discoveredFinishes = useGameStore((s) => s.discoveredFinishes);
  const totalVariationsCount = useGameStore((s) => s.totalVariationsCount);
  const errorCardsCount = useGameStore((s) => s.errorCardsCount);
  const countsByCard = useGameStore((s) => s.countsByCard);
  const openCardModal = useGameStore((s) => s.openCardModal);

  const [query, setQuery] = useState('');
  const [chapterFilter, setChapterFilter] = useState<number>(0);
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'ALL'>('ALL');
  const [attrFilter, setAttrFilter] = useState<Attribute | 'ALL'>('ALL');
  const [finishFilter, setFinishFilter] = useState<CardFinish | 'ALL'>('ALL');
  const [ownFilter, setOwnFilter] = useState<'ALL' | 'OWNED' | 'MISSING'>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('id');
  const [page, setPage] = useState(0);

  const discoveredSet = useMemo(() => new Set(discovered), [discovered]);

  const chapterCounts = useMemo(() => {
    const arr = new Array<number>(11).fill(0);
    for (const id of discovered) {
      const ch = Math.ceil(id / 1000);
      if (ch >= 1 && ch <= 10) arr[ch] += 1;
    }
    return arr;
  }, [discovered]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = CARD_CATALOG.filter((c) => {
      if (chapterFilter !== 0 && c.chapter !== chapterFilter) return false;
      if (rarityFilter !== 'ALL' && c.rarity !== rarityFilter) return false;
      if (attrFilter !== 'ALL' && c.attribute !== attrFilter) return false;
      const owned = discoveredSet.has(c.id);
      if (ownFilter === 'OWNED' && !owned) return false;
      if (ownFilter === 'MISSING' && owned) return false;
      if (finishFilter !== 'ALL') {
        const mask = discoveredFinishes[c.id] ?? 0;
        if ((mask & FINISH_BIT[finishFilter]) === 0) return false;
      }
      if (q) {
        return (
          c.nameJa.toLowerCase().includes(q) ||
          c.nameEn.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          c.eraJa.toLowerCase().includes(q) ||
          c.flavorJa.toLowerCase().includes(q) ||
          String(c.id).includes(q)
        );
      }
      return true;
    });

    if (sortMode === 'rarity_desc') {
      list.sort(
        (a, b) => RARITY_TIER[b.rarity] - RARITY_TIER[a.rarity] || a.id - b.id
      );
    } else if (sortMode === 'count_desc') {
      list.sort(
        (a, b) => (countsByCard[b.id] ?? 0) - (countsByCard[a.id] ?? 0) || a.id - b.id
      );
    }
    return list;
  }, [
    query,
    chapterFilter,
    rarityFilter,
    attrFilter,
    finishFilter,
    ownFilter,
    sortMode,
    discoveredSet,
    discoveredFinishes,
    countsByCard,
  ]);

  if (activeDrawer !== 'collection') return null;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const slice = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const dexBonusPct = Math.round((getPriceMultiplier(discovered.length, []) - 1) * 100);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-5 bg-black/55 backdrop-blur-[2px]">
      <div className="relative w-full max-w-6xl h-[92vh] bg-[#f7f7f5] border-2 border-[#111315] shadow-2xl flex flex-col overflow-hidden">
        {/* ヘッダー */}
        <div className="bg-[#111315] text-white px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono-tech text-yellow-400 tracking-widest">
              AETHER CHRONICLE // ARCHIVE DEX (50,000 VARIATIONS)
            </div>
            <div className="flex items-baseline gap-2.5 sm:gap-3 flex-wrap">
              <h2 className="text-base sm:text-lg font-black">カード図鑑</h2>
              <span className="text-xs font-mono-tech text-emerald-300 font-bold">
                {discovered.length.toLocaleString()} / {TOTAL_CARDS.toLocaleString()} 種
              </span>
              <span className="text-xs font-mono-tech text-sky-300 font-bold">
                加工 {totalVariationsCount.toLocaleString()} / {TOTAL_FINISH_VARIATIONS.toLocaleString()}
              </span>
              <span className="text-xs font-mono-tech text-rose-300">
                ERR {errorCardsCount}
              </span>
              <span className="text-[11px] font-mono-tech text-yellow-300 hidden sm:inline">
                ボーナス +{dexBonusPct}%
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveDrawer('none')}
            className="p-1.5 bg-white/10 hover:bg-white/20 rounded cursor-pointer shrink-0"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 10章タブバー */}
            <div className="px-2.5 py-2 bg-neutral-100 border-b border-neutral-300 flex items-center gap-1.5 overflow-x-auto facility-scroll shrink-0">
              <button
                type="button"
                onClick={() => {
                  setChapterFilter(0);
                  setPage(0);
                }}
                className={`shrink-0 px-2.5 py-1 text-[10px] font-mono-tech font-bold border cursor-pointer transition ${
                  chapterFilter === 0
                    ? 'bg-[#111315] text-yellow-400 border-[#111315]'
                    : 'bg-white text-neutral-700 border-neutral-300 hover:border-[#111315]'
                }`}
              >
                全章 ({discovered.length.toLocaleString()})
              </button>
              {CHAPTER_META.map((ch) => {
                const active = chapterFilter === ch.chapter;
                const found = chapterCounts[ch.chapter];
                return (
                  <button
                    key={ch.chapter}
                    type="button"
                    onClick={() => {
                      setChapterFilter(ch.chapter);
                      setPage(0);
                    }}
                    className={`shrink-0 px-2 py-1 text-[10px] font-bold border cursor-pointer transition flex items-center gap-1 ${
                      active
                        ? 'bg-yellow-400 text-[#111315] border-[#111315]'
                        : 'bg-white text-neutral-700 border-neutral-300 hover:border-[#111315]'
                    }`}
                    title={`${ch.nameJa} (${ch.eraRange})`}
                  >
                    <span className="font-mono-tech">{ch.code}</span>
                    <span className="hidden md:inline text-[9px] font-normal">{ch.nameJa}</span>
                    <span className="font-mono-tech text-[9px] opacity-75">{found}/1000</span>
                  </button>
                );
              })}
            </div>

            {/* フィルタ & ソートバー */}
            <div className="p-2.5 bg-white border-b-2 border-[#111315] shrink-0">
              <div className="flex flex-wrap gap-1.5 items-center">
                <div className="relative flex-1 min-w-[140px]">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(0);
                    }}
                    placeholder="名前・星暦・S01-0001 で検索..."
                    className="w-full pl-8 pr-2 py-1.5 text-xs bg-neutral-100 border border-neutral-300 focus:border-[#111315] focus:outline-none"
                  />
                </div>

                <select
                  value={rarityFilter}
                  onChange={(e) => {
                    setRarityFilter(e.target.value as Rarity | 'ALL');
                    setPage(0);
                  }}
                  className="px-2 py-1.5 text-[11px] font-bold bg-neutral-100 border border-neutral-300 cursor-pointer"
                >
                  <option value="ALL">全レア (9)</option>
                  {RARITY_ORDER.map((r) => (
                    <option key={r} value={r}>
                      {RARITY_META[r].label} ({RARITY_META[r].targetCount})
                    </option>
                  ))}
                </select>

                <select
                  value={attrFilter}
                  onChange={(e) => {
                    setAttrFilter(e.target.value as Attribute | 'ALL');
                    setPage(0);
                  }}
                  className="px-2 py-1.5 text-[11px] font-bold bg-neutral-100 border border-neutral-300 cursor-pointer"
                >
                  <option value="ALL">全属性</option>
                  {(Object.keys(ATTRIBUTE_META) as Attribute[]).map((a) => (
                    <option key={a} value={a}>
                      {ATTRIBUTE_META[a].labelJa}
                    </option>
                  ))}
                </select>

                <select
                  value={finishFilter}
                  onChange={(e) => {
                    setFinishFilter(e.target.value as CardFinish | 'ALL');
                    setPage(0);
                  }}
                  className="px-2 py-1.5 text-[11px] font-bold bg-neutral-100 border border-neutral-300 cursor-pointer"
                >
                  <option value="ALL">全加工 (5)</option>
                  {FINISH_ORDER.map((f) => (
                    <option key={f} value={f}>
                      {FINISH_META[f].labelJa}
                    </option>
                  ))}
                </select>

                <select
                  value={ownFilter}
                  onChange={(e) => {
                    setOwnFilter(e.target.value as typeof ownFilter);
                    setPage(0);
                  }}
                  className="px-2 py-1.5 text-[11px] font-bold bg-neutral-100 border border-neutral-300 cursor-pointer"
                >
                  <option value="ALL">すべて</option>
                  <option value="OWNED">発見済み</option>
                  <option value="MISSING">未発見</option>
                </select>

                <select
                  value={sortMode}
                  onChange={(e) => {
                    setSortMode(e.target.value as SortMode);
                    setPage(0);
                  }}
                  className="px-2 py-1.5 text-[11px] font-bold bg-neutral-100 border border-neutral-300 cursor-pointer"
                >
                  <option value="id">番号順</option>
                  <option value="rarity_desc">レア高い順</option>
                  <option value="count_desc">入手枚数順</option>
                </select>
              </div>
            </div>

            {/* カードグリッド */}
            <div className="flex-1 overflow-y-auto facility-scroll p-3">
              {slice.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-neutral-500 text-sm">
                  条件に一致するカードがありません
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
                  {slice.map((c) => {
                    const owned = discoveredSet.has(c.id);
                    const mask = discoveredFinishes[c.id] ?? 0;
                    const bestFinish: CardFinish =
                      mask & FINISH_BIT.ERROR
                        ? 'ERROR'
                        : mask & FINISH_BIT.RELIEF
                          ? 'RELIEF'
                          : mask & FINISH_BIT.PRISM
                            ? 'PRISM'
                            : mask & FINISH_BIT.FOIL
                              ? 'FOIL'
                              : 'NORMAL';
                    const rar = RARITY_META[c.rarity];
                    const cnt = countsByCard[c.id] ?? 0;

                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={!owned}
                        onClick={() => owned && openCardModal(c.id, bestFinish)}
                        className={`group relative rounded overflow-hidden border-2 text-left transition ${
                          owned
                            ? 'bg-[#0f131a] hover:scale-[1.03] cursor-pointer shadow'
                            : 'bg-neutral-200 border-neutral-300 cursor-default'
                        }`}
                        style={{
                          aspectRatio: '512 / 716',
                          borderColor: owned ? rar.borderColor : undefined,
                        }}
                      >
                        {owned ? (
                          <>
                            <img
                              src={assetUrl(c.artPath)}
                              alt={c.nameJa}
                              loading="lazy"
                              className="w-full h-full object-cover"
                              style={
                                c.rarity !== 'OMEGA' && c.rarity !== 'SEC'
                                  ? {
                                      filter: `hue-rotate(${c.artStyle.hueShift}deg) saturate(${c.artStyle.satShift}) brightness(${c.artStyle.brightness})`,
                                    }
                                  : undefined
                              }
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/25 to-transparent" />
                            <div className="absolute top-1 left-1 right-1 flex items-center justify-between gap-0.5">
                              <span
                                className="px-1 text-[9px] font-mono-tech font-black rounded-sm"
                                style={{ backgroundColor: rar.bgColor, color: rar.color }}
                              >
                                {rar.label}
                              </span>
                              {(mask & FINISH_BIT.ERROR) !== 0 ? (
                                <span className="px-1 text-[7px] font-black bg-rose-600 text-white rounded-sm">
                                  ERR
                                </span>
                              ) : (mask & FINISH_BIT.FOIL) !== 0 ? (
                                <Sparkles className="w-2.5 h-2.5 text-yellow-300" />
                              ) : null}
                            </div>
                            <div className="absolute bottom-1 left-1 right-1">
                              {/* 5種加工インジケータドット */}
                              <div className="flex items-center gap-0.5 mb-0.5">
                                {FINISH_ORDER.map((f) => (
                                  <span
                                    key={f}
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{
                                      backgroundColor:
                                        (mask & FINISH_BIT[f]) !== 0
                                          ? FINISH_META[f].dotColor
                                          : 'rgba(255,255,255,0.2)',
                                    }}
                                    title={FINISH_META[f].labelJa}
                                  />
                                ))}
                              </div>
                              <div className="text-[9px] sm:text-[10px] font-bold text-white leading-tight line-clamp-2">
                                {c.nameJa}
                              </div>
                              <div className="flex items-center justify-between text-[8px] font-mono-tech text-neutral-300 mt-0.5">
                                <span>{c.code}</span>
                                <span>×{cnt}</span>
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-1 text-neutral-400">
                            <Lock className="w-4 h-4 mb-1 opacity-60" />
                            <div className="text-[8px] font-mono-tech font-bold">{c.code}</div>
                            <div className="text-[8px] font-mono-tech">{rar.label}</div>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ページングフッター */}
            <div className="px-4 py-2.5 bg-white border-t-2 border-[#111315] flex items-center justify-between text-xs font-mono-tech pb-safe shrink-0">
              <div className="text-neutral-600">
                {filtered.length.toLocaleString()} 件中{' '}
                {(safePage * PAGE_SIZE + 1).toLocaleString()}〜
                {Math.min((safePage + 1) * PAGE_SIZE, filtered.length).toLocaleString()}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="px-3 py-1 border border-[#111315] disabled:opacity-35 cursor-pointer font-bold"
                >
                  ◀ 前
                </button>
                <span className="font-bold">
                  {safePage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-3 py-1 border border-[#111315] disabled:opacity-35 cursor-pointer font-bold"
                >
                  次 ▶
                </button>
              </div>
            </div>
      </div>
    </div>
  );
}
