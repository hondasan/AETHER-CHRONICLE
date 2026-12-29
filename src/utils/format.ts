export function formatYen(amount: number): string {
  const rounded = Math.floor(amount);
  if (rounded >= 100_000_000_000) {
    return `¥${(rounded / 100_000_000).toFixed(1)}億`;
  }
  return `¥${rounded.toLocaleString('ja-JP')}`;
}

export function formatYenCompact(amount: number): string {
  const n = Math.floor(amount);
  if (n >= 1_000_000_000) return `¥${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `¥${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `¥${(n / 1_000).toFixed(1)}K`;
  return `¥${n.toLocaleString('ja-JP')}`;
}

export function formatNumber(n: number): string {
  return Math.floor(n).toLocaleString('ja-JP');
}

export function formatRate(rate: number): string {
  if (rate >= 1000) return `${Math.round(rate).toLocaleString('ja-JP')}`;
  if (rate >= 10) return rate.toFixed(1);
  if (rate > 0) return rate.toFixed(2);
  return '0';
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
