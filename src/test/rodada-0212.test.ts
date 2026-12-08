import { describe, expect, it } from 'vitest';
import { exercises, baseExercises } from '@/components/frangometro/complete-data';
import { modelosTreino, rotinasDoModelo } from '@/components/frangometro/rotinas-prontas-modelos';

describe('treinos prontos', () => {
  const porId = new Map(exercises.map(e => [e.id, e]));
  it('só usam exercícios do catálogo curado, com carga ou peso do corpo', () => {
    for (const m of modelosTreino) for (const d of m.dias) for (const [id, series, min, max, rest] of d.itens) {
      const e = baseExercises.find(x => x.id === id);
      expect(e, id).toBeTruthy();
      expect(['carga', 'corpo']).toContain(porId.get(id)?.tipo);
      expect(series).toBeGreaterThan(0); expect(min).toBeLessThanOrEqual(max); expect(rest).toBeGreaterThan(0);
    }
  });
  it('viram rotinas novas, uma por dia, sem carga inventada', () => {
    let n = 0;
    const abc = modelosTreino.find(m => m.id === 'abc')!;
    const rotinas = rotinasDoModelo(abc, () => 'r' + n++);
    expect(rotinas.map(r => r.id)).toEqual(['r0', 'r1', 'r2']);
    expect(rotinas[0]!.name).toBe('ABC · A · Peito, ombro e tríceps');
    expect(rotinas.every(r => r.exercises.every(e => e.sets.every(s => s.kg === 0 && !s.done && s.type === '')))).toBe(true);
    const iniciante = rotinasDoModelo(modelosTreino.find(m => m.id === 'iniciante')!, () => 'x');
    expect(iniciante.map(r => r.name)).toEqual(['Iniciante · corpo inteiro']);
  });
});

describe('imagens dos exercícios', () => {
  it('30 dos que estavam sem foto ganharam imagem do banco livre, sem mudar ids', () => {
    const comPasta = baseExercises.filter(e => e.imagens.some(i => i.includes('/')));
    expect(comPasta.length).toBe(30);
    expect(comPasta.every(e => e.imagens.length === 2)).toBe(true);
    expect(baseExercises.length).toBe(175);
  });
});

import { foods } from '@/components/frangometro/complete-data';
import { searchFoods } from '@/components/frangometro/food-swap-rules';

describe('alimentos com a TACO', () => {
  it('ids antigos continuam, nenhum id repetido e todos com fonte', () => {
    const ids = foods.map(f => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (let i = 1; i <= 516; i++) expect(ids).toContain(`alim-${String(i).padStart(3, '0')}`);
    expect(foods.every(f => f.fonte === 'TACO' || f.fonte === 'ESTIMATIVA')).toBe(true);
    expect(foods.length).toBeGreaterThan(890);
  });
  it('valores da TACO conferem em itens conhecidos', () => {
    const peito = foods.find(f => f.id === 'alim-023')!;
    expect([peito.kcal_100g, peito.proteina_g_100g, peito.fonte]).toEqual([159, 32, 'TACO']);
    const feijoada = foods.find(f => f.id === 'alim-090')!;
    expect([feijoada.kcal_100g, feijoada.fonte]).toEqual([117, 'TACO']);
    expect(foods.find(f => f.nome === 'Sarapatel')?.fonte).toBe('TACO');
    expect(foods.find(f => f.nome === 'Abará')?.fonte).toBe('ESTIMATIVA');
  });
  it('acha por palavras em qualquer ordem, com os nomes do app primeiro', () => {
    expect(searchFoods('frango coxa crua', 20).map(f => f.nome)).toContain('Frango, coxa, com pele, crua');
    expect(searchFoods('arroz')[0]!.id).toBe('alim-001');
    expect(searchFoods('xinxim').map(f => f.nome)).toEqual(['Xinxim de galinha']);
  });
});
