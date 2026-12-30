import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CARD_CATALOG, CARD_MAP, CARDS_BY_CHAPTER, CARDS_BY_RARITY, OMEGA_CATALOG } from '../../data/cardCatalog';
import { MYSTERY_LORE_OVERRIDES } from '../../data/mysteryLore';
import { RARITY_META, type Rarity } from '../../types/card';
import { OMEGA_CARD_ID, OMEGA_TOTAL_COUNT, TOTAL_CARDS, TOTAL_FINISH_VARIATIONS } from '../../types/game';

describe('CARD_CATALOG (10,000種・10章・9階層マスター整合性)', () => {
  it('総数がちょうど10,000種類であり、10章各1,000種、OMEGA図鑑が全11種で構成される', () => {
    expect(CARD_CATALOG.length).toBe(TOTAL_CARDS);
    expect(OMEGA_CATALOG.length).toBe(OMEGA_TOTAL_COUNT);
    expect(OMEGA_TOTAL_COUNT).toBe(11);
    expect(CARD_MAP.size).toBe(TOTAL_CARDS + 10);
    for (let ch = 1; ch <= 10; ch++) {
      expect(CARDS_BY_CHAPTER[ch].length).toBe(1000);
    }
  });

  it('9階層レアリティ別種類数が仕様通りに厳密一致する', () => {
    const counts: Record<Rarity, number> = {
      C: 0,
      UC: 0,
      R: 0,
      SR: 0,
      SSR: 0,
      UR: 0,
      LR: 0,
      SEC: 0,
      OMEGA: 0,
    };
    for (const card of CARD_CATALOG) {
      counts[card.rarity] += 1;
    }
    for (const rarity of Object.keys(counts) as Rarity[]) {
      expect(counts[rarity]).toBe(RARITY_META[rarity].targetCount);
    }
  });

  it('10,000種すべてのID・コード・日本語名・英語名に重複が一切ない', () => {
    const ids = new Set<number>();
    const codes = new Set<string>();
    const namesJa = new Set<string>();
    const namesEn = new Set<string>();

    for (const c of CARD_CATALOG) {
      expect(ids.has(c.id)).toBe(false);
      expect(codes.has(c.code)).toBe(false);
      expect(namesJa.has(c.nameJa)).toBe(false);
      expect(namesEn.has(c.nameEn)).toBe(false);
      ids.add(c.id);
      codes.add(c.code);
      namesJa.add(c.nameJa);
      namesEn.add(c.nameEn);
    }
  });

  it('全10,000種＋追加OMEGA10種の artPath が public/ 配下に実在し、omega_001.webp は #10000 専用', () => {
    const publicRoot = path.resolve(process.cwd(), 'public');
    for (const c of [...CARD_CATALOG, ...OMEGA_CATALOG]) {
      const fullPath = path.join(publicRoot, c.artPath);
      expect(fs.existsSync(fullPath), `Missing asset: ${c.artPath} for ${c.code}`).toBe(true);
      if (c.artPath.includes('omega_001')) {
        expect(c.id).toBe(OMEGA_CARD_ID);
        expect(c.rarity).toBe('OMEGA');
      }
    }
    // OMEGA 11種同士のID・コード・日本語名・英語名も完全重複ゼロ
    const oIds = new Set(OMEGA_CATALOG.map((c) => c.id));
    const oCodes = new Set(OMEGA_CATALOG.map((c) => c.code));
    const oJa = new Set(OMEGA_CATALOG.map((c) => c.nameJa));
    const oEn = new Set(OMEGA_CATALOG.map((c) => c.nameEn));
    expect(oIds.size).toBe(11);
    expect(oCodes.size).toBe(11);
    expect(oJa.size).toBe(11);
    expect(oEn.size).toBe(11);
  });

  it('全10,000種＋追加OMEGA10種が能力テキスト・版数・物語メタデータを持ち、全10章が最初から抽選対象', () => {
    expect(TOTAL_FINISH_VARIATIONS).toBe(100_000);
    for (const c of [...CARD_CATALOG, ...OMEGA_CATALOG]) {
      expect(c.abilityJa.trim().length, `Missing abilityJa: ${c.code}`).toBeGreaterThan(0);
      expect(c.abilityKeywords.length, `Missing abilityKeywords: ${c.code}`).toBeGreaterThan(0);
      expect(c.editionTag.trim().length, `Missing editionTag: ${c.code}`).toBeGreaterThan(0);
      expect(c.flavorJa.trim().length, `Missing flavorJa: ${c.code}`).toBeGreaterThan(0);
      expect(c.eraJa.trim().length, `Missing eraJa: ${c.code}`).toBeGreaterThan(0);
      expect(c.sourceJa.trim().length, `Missing sourceJa: ${c.code}`).toBeGreaterThan(0);
      expect(c.secretNoteJa.trim().length, `Missing secretNoteJa: ${c.code}`).toBeGreaterThan(0);
      expect(c.relatedIds.length, `Missing relatedIds: ${c.code}`).toBeGreaterThan(0);
      for (const relId of c.relatedIds) {
        expect(CARD_MAP.has(relId), `Invalid relatedId ${relId} on ${c.code}`).toBe(true);
      }
    }

    const cChapters = new Set(CARDS_BY_RARITY.C.map((c) => c.chapter));
    expect(cChapters.size).toBe(10);
    for (let ch = 1; ch <= 10; ch++) {
      expect(cChapters.has(ch)).toBe(true);
    }
  });

  it('空白の100年（星暦4900〜4999年）が通常年表から欠落し、4大サブストーリー160断片が注入されている', () => {
    const mysteryIds = Object.keys(MYSTERY_LORE_OVERRIDES).map(Number);
    expect(mysteryIds.length).toBe(160);
    const themeCounts: Record<string, number> = {};
    for (const id of mysteryIds) {
      const m = MYSTERY_LORE_OVERRIDES[id];
      themeCounts[m.theme] = (themeCounts[m.theme] ?? 0) + 1;
      const card = CARD_MAP.get(id);
      expect(card, `Mystery card ${id} missing`).toBeDefined();
      expect(card!.flavorJa).toBe(m.flavorJa);
    }
    expect(themeCounts.blank_century).toBe(40);
    expect(themeCounts.ancient_weapon).toBe(40);
    expect(themeCounts.truth_1000y).toBe(40);
    expect(themeCounts.hidden_treasure).toBe(40);

    // 通常の生成カードに具体的な「星暦 4900〜4999年」が存在しないこと（49□□年のみ）
    for (const c of CARD_CATALOG) {
      expect(c.eraJa).not.toMatch(/星暦 49[0-9]{2}年/);
    }
  });
});
