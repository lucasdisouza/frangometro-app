import { printsNovidades as printsClaro } from '@/components/frangometro/novidades-prints-claro';
import { printsNovidades as printsEscuro } from '@/components/frangometro/novidades-prints-escuro';
import { describe, expect, it } from 'vitest';
import type { Workout } from '@/components/frangometro/complete-data';
import { exercises } from '@/components/frangometro/complete-data';
import { plateauSuggestion, applyDeload } from '@/components/frangometro/progression-rules';
import { swapSuggestions } from '@/components/frangometro/exercise-swap-rules';
import { validBarcode, cleanBarcode, offToFood, labelToFood, packagedToPlate } from '@/components/frangometro/packaged-food-rules';
import { weekStats, hasWeek } from '@/components/frangometro/weekly-summary-rules';
import { novidades, novidadesNovas, novidadesState, novidadesUltimas, NOVIDADES_VERSAO } from '@/components/frangometro/novidades-data';
import { voiceError } from '@/components/frangometro/voice-input';
import { orderKeys, arrayMove } from '@/components/frangometro/exercise-order';

const DAY = 86400000;
const now = Date.UTC(2026, 11, 2, 15);
const treino = (dias: number, kg: number, reps: number, id = 'supino-reto-barra'): Workout => ({ id: `w${dias}-${kg}-${reps}`, name: 'A', start: now - dias * DAY, end: now - dias * DAY + 3600000, origin: 'App', note: '', exercises: [{ id, rest: 90, min: 8, max: 12, note: '', sets: [1, 2, 3].map(() => ({ kg, reps, done: true, type: '' as const, rpe: 8 })) }] });

describe('aviso de platô', () => {
  it('avisa quando 3 treinos não passam do anterior e sugere ~10% abaixo da última carga', () => {
    const h = [treino(12, 60, 8), treino(9, 60, 8), treino(6, 60, 7), treino(3, 57.5, 8)];
    const p = plateauSuggestion(h, 'supino-reto-barra', 'Barra', 2.5);
    expect(p).not.toBeNull();
    expect(p!.deloadKg).toBe(52.5);
    const ex = { ...h[0]!.exercises[0]!, sets: h[0]!.exercises[0]!.sets.map(s => ({ ...s, done: false })) };
    expect(applyDeload(ex, p!).sets.every(s => s.kg === 52.5)).toBe(true);
  });
  it('não avisa quando a carga ainda sobe', () => {
    const h = [treino(12, 50, 8), treino(9, 52.5, 8), treino(6, 55, 8), treino(3, 57.5, 8)];
    expect(plateauSuggestion(h, 'supino-reto-barra', 'Barra', 2.5)).toBeNull();
  });
});

describe('trocar exercício', () => {
  it('sugere até 3 do mesmo grupo e tipo, fora do treino atual', () => {
    const atual = exercises.find(e => e.id === 'supino-reto-barra')!;
    const s = swapSuggestions('supino-reto-barra', ['supino-reto-halter']);
    expect(s.length).toBeGreaterThan(0); expect(s.length).toBeLessThanOrEqual(3);
    for (const e of s) { expect(e.grupo_muscular).toBe(atual.grupo_muscular); expect(e.tipo).toBe(atual.tipo); expect(['supino-reto-barra', 'supino-reto-halter']).not.toContain(e.id); }
  });
  it('id desconhecido não quebra', () => { expect(swapSuggestions('nao-existe', [])).toEqual([]); });
});

describe('reordenar arrastando', () => {
  it('chaves únicas mesmo com exercício repetido e move pelo índice', () => {
    expect(new Set(orderKeys(['a', 'b', 'a'])).size).toBe(3);
    expect(arrayMove(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  });
});

describe('código de barras e rótulo', () => {
  it('confere o dígito verificador', () => {
    expect(validBarcode('7891000100103')).toBe(true);
    expect(validBarcode('7891000100104')).toBe(false);
    expect(validBarcode('96385074')).toBe(true);
    expect(validBarcode('123')).toBe(false);
    expect(cleanBarcode(' 789 1000-100103 ')).toBe('7891000100103');
  });
  it('lê o produto do Open Food Facts', () => {
    const f = offToFood({ status: 1, product: { product_name: 'Iogurte natural', brands: 'Marca X, Outra', serving_quantity: '170', nutriments: { 'energy-kcal_100g': 63, proteins_100g: '3,9', carbohydrates_100g: 5.4, fat_100g: 2.9 } } }, '7891000100103');
    expect(f).toMatchObject({ nome: 'Iogurte natural · Marca X', porcao_g: 170, kcal: 63, proteina: 3.9, fibra: 0, fonte: 'OPEN FOOD FACTS', codigo: '7891000100103' });
    expect(offToFood({ status: 0 }, '1')).toBeNull();
    expect(offToFood({ status: 1, product: { product_name: 'Sem dados', nutriments: {} } }, '1')).toBeNull();
    expect(offToFood({ status: 1, product: { product_name: 'Só kJ', nutriments: { energy_100g: 418.4, proteins_100g: 1, carbohydrates_100g: 1, fat_100g: 1 } } }, '1')?.kcal).toBe(100);
  });
  it('aceita a leitura do rótulo e recusa leitura impossível', () => {
    expect(labelToFood({ nome: 'Granola', porcao_g: '40 g', kcal_100g: '420', proteina_100g: 9, carbo_100g: 64, gordura_100g: 14, fibra_100g: 7 })).toMatchObject({ nome: 'Granola', porcao_g: 40, kcal: 420, fonte: 'RÓTULO' });
    expect(labelToFood({ erro: 'sem tabela' })).toBeNull();
    expect(labelToFood({ nome: 'x', porcao_g: 30, kcal_100g: 400, proteina_100g: 60, carbo_100g: 60, gordura_100g: 10 })).toBeNull();
  });
  it('guarda em Meus alimentos com os valores da porção', () => {
    const p = packagedToPlate({ nome: 'Granola', porcao_g: 40, kcal: 420, proteina: 9, carbo: 64, gordura: 14, fibra: 7, fonte: 'RÓTULO' }, 'id1');
    expect(p).toMatchObject({ category: 'Alimentos', unit: 'g', portion: 40, calories: 168, protein: 3.6 });
  });
});

describe('resumo da semana', () => {
  it('conta só os últimos 7 dias e só dias com 2+ refeições na média', () => {
    const at = (d: number) => new Date(now - d * DAY).toISOString();
    const meals = [{ name: 'Almoço', detail: '', calories: 800, protein: 50, time: '12:00', at: at(1) }, { name: 'Jantar', detail: '', calories: 700, protein: 40, time: '20:00', at: at(1) }, { name: 'Lanche', detail: '', calories: 200, protein: 5, time: '16:00', at: at(2) }];
    const records = [{ id: '1', at: at(1), kind: 'water' as const, name: 'Água', value: 2000, unit: 'ml', source: 'registro manual' as const }, { id: '2', at: at(1), kind: 'sleep' as const, name: 'Sono', value: 420, unit: 'min', source: 'registro manual' as const }];
    const s = weekStats([treino(2, 60, 8), treino(10, 60, 8)], meals, records, { calories: 2000, protein: 120, water: 2500 }, now);
    expect(s.treinos).toBe(1); expect(s.treinosAntes).toBe(1); expect(s.volume).toBe(1440);
    expect(s.diasComida).toBe(2); expect(s.kcalMedia).toBe(1500); expect(s.protMedia).toBe(90);
    expect(s.aguaMedia).toBe(2000); expect(s.sonoMedio).toBe(420); expect(hasWeek(s)).toBe(true);
    expect(hasWeek(weekStats([], [], [], { calories: 2000, protein: 120, water: 2500 }, now))).toBe(false);
  });
});

describe('novidades do Rael', () => {
  it('lista todas as funcionalidades novas, cada uma com onde achar', () => {
    expect(novidades.length).toBe(42);
    expect(novidadesNovas('2026-12-02.2').map(n => n.id)).toEqual(['carga-padrao', 'desfazer', 'conexoes', 'credito-treino', 'lembretes-unicos', 'taf-plano', 'onboarding-retoma', 'micronutrientes', 'animacoes', 'segurar-confirmar', 'salvar-rotina', 'catalogo-completo', 'amigos', 'frangada', 'frases-rael', 'meme-checkin', 'frangada-ritmo', 'foto-prova', 'desafio-rael', 'frangada-aba', 'prints-novidades', 'origem-nutrientes', 'loja-frango', 'calendario-granja', 'nutrientes-estimados', 'prints-tema', 'novidades-quando-quiser']);
    expect(novidadesNovas('2026-12-02').map(n => n.id)).toEqual(['objetivos', 'fotos-prato', 'sequencias', 'comparar', 'compras', 'carga-padrao', 'desfazer', 'conexoes', 'credito-treino', 'lembretes-unicos', 'taf-plano', 'onboarding-retoma', 'micronutrientes', 'animacoes', 'segurar-confirmar', 'salvar-rotina', 'catalogo-completo', 'amigos', 'frangada', 'frases-rael', 'meme-checkin', 'frangada-ritmo', 'foto-prova', 'desafio-rael', 'frangada-aba', 'prints-novidades', 'origem-nutrientes', 'loja-frango', 'calendario-granja', 'nutrientes-estimados', 'prints-tema', 'novidades-quando-quiser']);
    expect(novidadesNovas('').length).toBe(42);
    expect(novidadesNovas(NOVIDADES_VERSAO)).toEqual([]);
    for (const n of novidades) { expect(n.titulo).toBeTruthy(); expect(n.texto.length).toBeLessThan(140); expect(n.onde).toBeTruthy(); expect(printsClaro[n.id], `print claro de ${n.id}`).toMatch(/^data:image\/webp;base64,/); expect(printsEscuro[n.id], `print escuro de ${n.id}`).toMatch(/^data:image\/webp;base64,/); expect(printsEscuro[n.id], `print escuro difere do claro em ${n.id}`).not.toBe(printsClaro[n.id]); }
  });
  it('aparece uma vez para quem já usava; quem chega agora não vê', () => {
    expect(novidadesState('', true, true, true)).toBe('mostrar');
    expect(novidadesState(NOVIDADES_VERSAO, true, true, true)).toBe('nada');
    expect(novidadesState('', true, true, false)).toBe('nada');
    expect(novidadesState('', false, false, true)).toBe('nada');
    expect(novidadesState('', false, true, true)).toBe('marcar');
    expect(novidadesState('2026-11-01', true, true, true)).toBe('mostrar');
    expect(novidadesState('2026-12-02', true, true, true)).toBe('mostrar');
    expect(novidadesState('2999-01-01', true, true, true)).toBe('nada');
    // Regressão 23/12/2026: marca antiga + onboarding ainda sincronizando na abertura
    // marcava a versão nova em silêncio e o diálogo nunca aparecia.
    expect(novidadesState('2026-12-23.9.3', false, true, true)).toBe('mostrar');
    expect(novidadesState('2026-12-23.9.3', false, false, true)).toBe('nada');
    expect(novidadesState('2026-12-23.9.3', false, true, false)).toBe('nada');
    expect(novidadesUltimas().map(n => n.id)).toEqual(['origem-nutrientes', 'loja-frango', 'calendario-granja', 'nutrientes-estimados', 'prints-tema', 'novidades-quando-quiser']);
  });
});

describe('falar a refeição', () => {
  it('explica o erro em português', () => {
    expect(voiceError('not-allowed')).toMatch(/microfone/);
    expect(voiceError('no-speech')).toMatch(/Não ouvi/);
  });
});
