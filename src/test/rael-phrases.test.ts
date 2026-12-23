import { describe, expect, it } from 'vitest';
import {
  RAEL_PHRASES, raelPhrase, raelPostPhrase,
} from '@/lib/rael-phrases';
import { REACTION_KINDS, REACTION_LABELS } from '@/lib/social-store';

describe('frases do Rael', () => {
  it('banco ampliado, sem frase repetida', () => {
    const all = Object.values(RAEL_PHRASES).flat();
    expect(all.length).toBeGreaterThanOrEqual(90);
    expect(new Set(all).size).toBe(all.length);
  });

  it('provocação mira desculpa e sofá, nunca a pessoa', () => {
    const banned = /gordo|magro|peso|velho|novo demais|mulher|homem|deficien|doente|feio|burro/i;
    for (const phrase of Object.values(RAEL_PHRASES).flat()) {
      expect(phrase).not.toMatch(banned);
      expect(phrase.length).toBeLessThanOrEqual(90);
    }
  });

  it('rodízio avança sem repetir a frase anterior', () => {
    for (const category of Object.keys(RAEL_PHRASES) as (keyof typeof RAEL_PHRASES)[]) {
      for (let i = 0; i < 12; i++) {
        expect(raelPhrase(category, i)).not.toBe(raelPhrase(category, i + 1));
      }
    }
    const posts = Array.from({ length: 12 }, (_, i) => raelPostPhrase(i));
    expect(new Set(posts).size).toBe(posts.length);
  });

  it('reações ampliadas têm rótulo para cada tipo', () => {
    expect(REACTION_KINDS.length).toBeGreaterThanOrEqual(9);
    for (const kind of REACTION_KINDS) expect(REACTION_LABELS[kind]).toBeTruthy();
  });
});
