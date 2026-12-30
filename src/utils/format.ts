function trimDecimal(val: number, digits = 2): string {
  return val
    .toFixed(digits)
    .replace(/\.0+$/, '')
    .replace(/(\.\d*?)0+$/, '$1');
}

function formatJapaneseUnit(amount: number, manThreshold: number): string {
  const n = Math.floor(Math.max(0, amount));
  if (n >= 1e28) {
    // 1穣以上
    const v = n / 1e28;
    return `¥${trimDecimal(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)}穣`;
  }
  if (n >= 1e24) {
    // 1𥝱以上
    const v = n / 1e24;
    return `¥${trimDecimal(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)}𥝱`;
  }
  if (n >= 100_000_000_000_000_000_000) {
    // 1垓以上
    const v = n / 100_000_000_000_000_000_000;
    return `¥${trimDecimal(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)}垓`;
  }
  if (n >= 10_000_000_000_000_000) {
    // 1京以上
    const v = n / 10_000_000_000_000_000;
    return `¥${trimDecimal(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)}京`;
  }
  if (n >= 1_000_000_000_000) {
    // 1兆以上
    const v = n / 1_000_000_000_000;
    return `¥${trimDecimal(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)}兆`;
  }
  if (n >= 100_000_000) {
    // 1億以上
    const v = n / 100_000_000;
    return `¥${trimDecimal(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)}億`;
  }
  if (n >= manThreshold) {
    // 万単位（小学生でもインフレが直感的にわかる）
    const v = n / 10_000;
    if (v >= 100) {
      return `¥${Math.floor(v).toLocaleString('ja-JP')}万`;
    }
    return `¥${trimDecimal(v, v >= 10 ? 1 : 2)}万`;
  }
  return `¥${n.toLocaleString('ja-JP')}`;
}

export function formatYen(amount: number): string {
  // 100万円未満は「¥5,000」「¥60,000」「¥720,000」でリアルな金銭感覚を保持
  return formatJapaneseUnit(amount, 1_000_000);
}

export function formatYenCompact(amount: number): string {
  // HUD上部・液晶・ポップアップは1万円以上から「万・億・兆・京」で分かりやすく表示
  return formatJapaneseUnit(amount, 10_000);
}

export function formatNumber(n: number): string {
  return Math.floor(n).toLocaleString('ja-JP');
}

export function formatRate(rate: number): string {
  if (rate >= 1_000_000_000_000) {
    const v = rate / 1_000_000_000_000;
    return `${trimDecimal(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)}兆`;
  }
  if (rate >= 100_000_000) {
    const v = rate / 100_000_000;
    return `${trimDecimal(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)}億`;
  }
  if (rate >= 10_000) {
    const v = rate / 10_000;
    return `${trimDecimal(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)}万`;
  }
  if (rate >= 1000) return `${Math.round(rate).toLocaleString('ja-JP')}`;
  if (rate >= 10) return rate.toFixed(1);
  if (rate > 0) return rate.toFixed(2);
  return '0';
}

export function formatPacksCompact(n: number): string {
  const v = Math.floor(Math.max(0, n));
  if (v >= 1_000_000_000_000) {
    const u = v / 1_000_000_000_000;
    return `${trimDecimal(u, u >= 100 ? 0 : u >= 10 ? 1 : 2)}兆`;
  }
  if (v >= 100_000_000) {
    const u = v / 100_000_000;
    return `${trimDecimal(u, u >= 100 ? 0 : u >= 10 ? 1 : 2)}億`;
  }
  if (v >= 10_000) {
    const u = v / 10_000;
    return `${trimDecimal(u, u >= 100 ? 0 : u >= 10 ? 1 : 2)}万`;
  }
  return v.toLocaleString('ja-JP');
}

export function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '';
  if (seconds < 60) return `あと約 ${Math.max(1, Math.ceil(seconds))}秒`;
  if (seconds < 3600) return `あと約 ${Math.ceil(seconds / 60)}分`;
  if (seconds < 86400) return `あと約 ${(seconds / 3600).toFixed(1)}時間`;
  return `あと約 ${Math.round(seconds / 86400)}日`;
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
