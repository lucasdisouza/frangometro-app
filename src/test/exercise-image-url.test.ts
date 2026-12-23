import { describe, expect, it } from 'vitest';
import { exerciseImageUrl } from '@/components/frangometro/exercise-library';
import exercicios from '@/data/exercicios.json';
import exerciciosExtra from '@/data/exercicios-extra.json';
import exerciciosAcademia from '@/data/exercicios-academia.json';

describe('exerciseImageUrl', () => {
  it('forma achatada vira Pasta/0.jpg na fonte', () => {
    expect(exerciseImageUrl('Barbell_Bench_Press_-_Medium_Grip-0.jpg')).toBe(
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Bench_Press_-_Medium_Grip/0.jpg',
    );
    expect(exerciseImageUrl('Barbell_Bench_Press_-_Medium_Grip-1.jpg')).toContain('/1.jpg');
  });
  it('forma com barra vai direto pra fonte, sem virar caminho local', () => {
    expect(exerciseImageUrl('Dumbbell_Bench_Press_with_Neutral_Grip/0.jpg')).toBe(
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Dumbbell_Bench_Press_with_Neutral_Grip/0.jpg',
    );
  });
  it('curadas Gemini são asset empacotado, nunca /exercises/', () => {
    for (const f of ['Abducao_Gemini-0.jpg', 'Burpee_Gemini-3.jpg']) {
      const url = exerciseImageUrl(f);
      expect(url).toBeTruthy();
      expect(url!.startsWith('/exercises/')).toBe(false);
    }
  });
  it('sem arquivo, sem URL', () => {
    expect(exerciseImageUrl(undefined)).toBeNull();
  });
  it('nenhuma imagem do catálogo aponta pra /exercises/ local', () => {
    const all = [...exercicios, ...exerciciosAcademia, ...exerciciosExtra] as { imagens?: string[] }[];
    let total = 0;
    for (const e of all) for (const im of e.imagens ?? []) {
      total++;
      const url = exerciseImageUrl(im);
      expect(url, im).toBeTruthy();
      expect(url!.startsWith('/exercises/'), im).toBe(false);
    }
    expect(total).toBeGreaterThan(1900);
  });
});
