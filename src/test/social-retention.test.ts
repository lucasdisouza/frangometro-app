import { describe, expect, it } from 'vitest';
import {
  CHALLENGE_TEMPLATES, achievementsFor, challengePace, checkinStreak,
  isDuplicatePost, socialDigest, spamWarnings,
} from '@/lib/social-retention';

const base = { startsOn: '2027-01-04', endsOn: '2027-01-24', today: '2027-01-14', expected: 9, checkedToday: false, lastCheckin: '2027-01-13' };

describe('retenção social: ritmo sem vergonha', () => {
  it('classifica adiantado, no ritmo, recuperável e meta batida', () => {
    expect(challengePace({ ...base, workouts: 8 }).status).toBe('adiantado');
    expect(challengePace({ ...base, workouts: 4 }).status).toBe('no-ritmo');
    expect(challengePace({ ...base, workouts: 1 }).status).toBe('recuperavel');
    expect(challengePace({ ...base, workouts: 9 }).status).toBe('meta-batida');
    expect(challengePace({ ...base, today: '2027-01-25', workouts: 2 }).status).toBe('encerrado');
  });
  it('volta depois de sumir é celebrada, não punida', () => {
    const pace = challengePace({ ...base, workouts: 2, lastCheckin: '2027-01-08' });
    expect(pace.headline).toContain('voltou');
    expect(pace.nextAction).not.toMatch(/vergonha|fracasso|preguiça/i);
  });
  it('modelos prontos cobrem os três modos', () => {
    expect(CHALLENGE_TEMPLATES.map(t => t.mode).sort()).toEqual(['constancia', 'cooperativo', 'equipes']);
  });
});

describe('conquistas e sequência', () => {
  it('conquista é presença, descanso e meta pessoal', () => {
    expect(achievementsFor({ workouts: 0, restDays: 0, percent: 0, points: 0 })).toEqual([]);
    expect(achievementsFor({ workouts: 7, restDays: 2, percent: 100, points: 100 }).map(a => a.id))
      .toEqual(['primeiro', 'tres', 'sete', 'descanso', 'meta']);
  });
  it('sequência terminando ontem não quebra hoje cedo', () => {
    expect(checkinStreak(['2027-01-11', '2027-01-12', '2027-01-13'], '2027-01-14')).toBe(3);
    expect(checkinStreak(['2027-01-10'], '2027-01-14')).toBe(0);
  });
});

describe('anti-spam e resumo agrupado', () => {
  it('resumo tem teto e não repete o mesmo aviso', () => {
    const items = [1, 2, 3, 4, 5].map(n => ({ id: `i${n}`, priority: n, text: `aviso ${n}` }));
    expect(socialDigest([...items, items[0]!])).toHaveLength(3);
  });
  it('post repetido é detectado apesar de acento e pontuação', () => {
    expect(isDuplicatePost('Treino feito, sofá derrotado!', ['treino feito sofa derrotado'])).toBe(true);
    expect(isDuplicatePost('Hoje foi perna', ['treino feito sofa derrotado'])).toBe(false);
  });
  it('spam óbvio é sinalizado sem bloquear conversa normal', () => {
    expect(spamWarnings('@a @b @c @d @e vem')).toContain('marcações demais');
    expect(spamWarnings('treino feito hoje, perna tremendo')).toEqual([]);
  });
});
