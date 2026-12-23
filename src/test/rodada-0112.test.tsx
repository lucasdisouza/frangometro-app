import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  exercises,
  baseExercises,
  matchLibraryExercise,
} from "@/components/frangometro/complete-data";
import { matchesExercise } from "@/components/frangometro/exercise-library";
import { recentActivities } from "@/components/frangometro/day-activity";
import type { JournalRecord } from "@/components/frangometro/journal-data";

describe("banco de exercícios completo", () => {
  it("tem ids únicos e todos os campos que as telas usam", () => {
    expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length);
    for (const e of exercises) {
      expect(e.nome.trim()).not.toBe("");
      expect(Array.isArray(e.imagens) && Array.isArray(e.como_fazer)).toBe(true);
      expect(typeof e.musculos).toBe("string");
      expect(["carga", "corpo", "cardio", "tempo"]).toContain(e.tipo);
    }
  });
  it("não repete nome de exercício", () => {
    const fold = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    expect(new Set(exercises.map((e) => fold(e.nome))).size).toBe(exercises.length);
  });
  it("busca sem acento, em qualquer ordem e pelo nome em inglês", () => {
    const find = (q: string) => exercises.filter((e) => matchesExercise(e, q)).map((e) => e.nome);
    expect(find("triceps testa").length).toBeGreaterThan(0);
    expect(find("halter remada unilateral")).toContain("Remada unilateral com halter");
    expect(find("skull crusher").length).toBeGreaterThan(0);
    expect(find("zercher")).toContain("Agachamento Zercher");
    expect(find("voador")).toContain("Voador (peck deck)");
    expect(find("pec deck")).toContain("Voador (peck deck)");
    expect(find("crucifixo na máquina")).toContain("Voador (peck deck)");
    expect(find("chest press")).toContain("Supino na máquina");
  });
  it("o casamento de nomes do Hevy continua usando só os 175 curados", () => {
    expect(baseExercises).toHaveLength(175);
    const id = matchLibraryExercise("Zercher Squats");
    expect(id === null || !id.startsWith("fe-")).toBe(true);
  });
});

describe("outras atividades no Treino", () => {
  const rec = (id: string, at: string, extra: Partial<JournalRecord> = {}) =>
    ({ id, at, kind: "activity", name: id, value: 30, details: "{}", ...extra }) as JournalRecord;
  it("lista as mais recentes primeiro e respeita o limite", () => {
    const list = recentActivities(
      [
        rec("a", "2026-11-28T10:00:00"),
        rec("b", "2026-11-30T10:00:00"),
        rec("c", "2026-11-29T10:00:00"),
      ],
      2,
    );
    expect(list.map((e) => e.id)).toEqual(["b", "c"]);
  });
  it("ignora registros que não são atividade", () => {
    expect(
      recentActivities([rec("m", "2026-11-30T10:00:00", { kind: "meal" } as never)], 5),
    ).toEqual([]);
  });
});

describe("contraste e treino em andamento", () => {
  it("a carga selecionada no treino usa texto escuro sobre o amarelo", () => {
    const css = readFileSync("src/styles.css", "utf8");
    expect(css).toMatch(/\.hv-num\[data-active=true\][^{]*\{color:#14130e\}/);
  });
  it("o treino em andamento tem saída para as abas e volta para o treino", () => {
    const src = readFileSync("src/components/frangometro/electric-training.tsx", "utf8");
    expect(src).toContain("Ver abas do Treino");
    expect(src).toContain("Voltar ao treino");
  });
});

describe('lista de exercícios sem repetidos', () => {
  it('mostra cada nome uma vez, mantendo o primeiro (catálogo antes dos próprios)', async () => {
    const { uniqueByName } = await import('@/components/frangometro/exercise-library');
    const list = [{ id: 'a', nome: 'Remada Curvada' }, { id: 'b', nome: 'remada  curvada' }, { id: 'c', nome: 'Rosca' }, { id: 'd', nome: 'Rosca ' }];
    expect(uniqueByName(list).map((e) => e.id)).toEqual(['a', 'c']);
  });
});
