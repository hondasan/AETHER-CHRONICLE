import { useEffect } from 'react';
import { X, Sparkles } from 'lucide-react';
import { useGameStore } from '../../game/store';
import { FINISH_META, RARITY_META } from '../../types/card';
import { formatYenCompact } from '../../utils/format';

export function ToastFeed() {
  const toasts = useGameStore((s) => s.toasts);
  const omegaPending = useGameStore((s) => s.omegaPending);
  const dismissToast = useGameStore((s) => s.dismissToast);
  const openCardModal = useGameStore((s) => s.openCardModal);

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      const s = useGameStore.getState();
      s.toasts.forEach((t) => {
        if (now - t.timestamp > 5000) {
          s.dismissToast(t.id);
        }
      });
    }, 800);
    return () => window.clearInterval(id);
  }, []);

  if (toasts.length === 0 || omegaPending) return null;

  return (
    <div className="fixed top-20 right-2 sm:right-4 z-20 flex flex-col gap-1.5 w-[220px] sm:w-[270px] pointer-events-none">
      {toasts.slice(0, 4).map((t) => {
        const meta = RARITY_META[t.rarity];
        return (
          <div
            key={t.id}
            onClick={() => openCardModal(t.cardId, t.finish)}
            className="pointer-events-auto animate-toast-in bg-[#111315]/92 text-white border-l-4 px-2.5 py-2 shadow-lg backdrop-blur-sm flex items-center gap-2 cursor-pointer hover:bg-[#1a1e24] transition"
            style={{ borderLeftColor: meta.color }}
          >
            <div
              className="shrink-0 w-9 h-7 flex items-center justify-center text-[10px] font-black font-mono-tech rounded-sm"
              style={{ backgroundColor: meta.bgColor, color: meta.color, border: `1px solid ${meta.borderColor}` }}
            >
              {meta.label}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                {t.isNew && (
                  <span className="text-[9px] px-1 bg-yellow-400 text-[#111315] font-black leading-tight">
                    NEW
                  </span>
                )}
                {t.finish !== 'NORMAL' && t.finish !== 'FOIL' && (
                  <span
                    className="shrink-0 whitespace-nowrap text-[8px] px-1 font-black leading-tight font-mono-tech text-[#111315] rounded-[2px]"
                    style={{ backgroundColor: FINISH_META[t.finish].color }}
                  >
                    {FINISH_META[t.finish].shortJa}
                  </span>
                )}
                {t.isFoil && <Sparkles className="w-3 h-3 text-yellow-300 shrink-0" />}
                <span className="text-[11px] font-bold truncate">{t.nameJa}</span>
              </div>
              <div className="text-[10px] font-mono-tech text-neutral-300">
                {formatYenCompact(t.price)}
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismissToast(t.id);
              }}
              className="text-neutral-400 hover:text-white p-0.5"
              aria-label="close"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
