import { describe, expect, it } from 'vitest';
import {
  MEME_PHRASES, MEME_REACTIONS, MEME_TEMPLATES, defaultTemplate, memeCaption,
  memeContextLine, memeTemplate, nextPhrase, pickPhrase,
} from '@/components/frangometro/meme-rules';

describe('meme do check-in', () => {
  it('templates têm pose, fundo e layout; id desconhecido cai no clássico', () => {
    expect(MEME_TEMPLATES.length).toBeGreaterThanOrEqual(4);
    for (const t of MEME_TEMPLATES) { expect(t.pose).toBeTruthy(); expect(t.bg).toMatch(/^#/); }
    expect(memeTemplate('nada').id).toBe('classico');
    expect(defaultTemplate('descanso')).toBe('descanso');
    expect(defaultTemplate('treino')).toBe('classico');
  });
  it('frase é determinística por semente e outra frase não repete', () => {
    expect(pickPhrase('treino', '2026-12-23-x')).toBe(pickPhrase('treino', '2026-12-23-x'));
    expect(MEME_PHRASES.treino).toContain(pickPhrase('treino', 'qualquer'));
    const atual = MEME_PHRASES.descanso[0]!;
    expect(nextPhrase('descanso', atual)).not.toBe(atual);
    expect(nextPhrase('treino', 'frase minha')).toBe(MEME_PHRASES.treino[0]);
  });
  it('contexto e legenda só levam o que já aparece no grupo', () => {
    const ctx = { kind: 'treino' as const, challengeTitle: '21 dias sem fugir', percent: 66.6, dateLabel: '23/12/2026' };
    expect(memeContextLine(ctx)).toBe('Check-in de treino · 21 dias sem fugir · 67% da minha meta · 23/12/2026');
    const legenda = memeCaption(ctx, 'Check-in feito. Cadê o seu?', 'O sofá chorou');
    expect(legenda).toContain('O sofá chorou');
    expect(legenda).toContain('Frangômetro');
    expect(legenda).not.toMatch(/kg|caloria/i);
  });
  it('selos de reação incluem a família do feed', () => {
    const ids = MEME_REACTIONS.map(r => r.id);
    expect(ids).toContain('frango'); expect(ids).toContain('respeito'); expect(ids).toContain('sofa-chorou');
  });
});
