import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CARD_CATALOG, CARD_MAP } from '../../data/cardCatalog';
import { RARITY_META, type Rarity } from '../../types/card';

describe('CARD_CATALOG (1,000種マスター整合性)', () => {
  it('総数がちょうど1,000種類である', () => {
    expect(CARD_CATALOG.length).toBe(1000);
    expect(CARD_MAP.size).toBe(1000);
  });

  it('レアリティ別種類数が仕様通りに厳密一致する', () => {
    const counts: Record<Rarity, number> = {
      C: 0,
      UC: 0,
      R: 0,
      SR: 0,
      SSR: 0,
      UR: 0,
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

  it('ID・コード・日本語名・英語名に重複が一切ない', () => {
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

  it('全1,000種の artPath が public/ 配下に実在し、omega_001.webp は #1000 専用', () => {
    const publicRoot = path.resolve(process.cwd(), 'public');
    for (const c of CARD_CATALOG) {
      const fullPath = path.join(publicRoot, c.artPath);
      expect(fs.existsSync(fullPath), `Missing asset: ${c.artPath} for ${c.code}`).toBe(true);
      if (c.artPath.includes('omega_001')) {
        expect(c.id).toBe(1000);
        expect(c.rarity).toBe('OMEGA');
      }
    }
  });
});
