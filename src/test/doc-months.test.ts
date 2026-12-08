import { describe, expect, it } from "vitest";
import {
  changedMonths,
  fingerprint,
  joinMonths,
  monthOf,
  monthsCovering,
  parseDocKey,
  resolveMonthly,
  splitByMonth,
} from "@/lib/doc-months";
import { latestWeight } from "@/components/frangometro/state";
import { photosAllKnown } from "@/components/frangometro/cloud-sync";

const rec = (id: string, at: string) => ({ id, at, kind: "water", value: 250 });

describe("diário dividido por mês", () => {
  it("acha o mês pelo at (diário/refeições) e pelo start (treinos)", () => {
    expect(monthOf("records", rec("a", "2026-11-27T01:00:00.000Z"))).toBe("2026-11");
    expect(monthOf("history", { start: Date.parse("2026-10-03T12:00:00Z") })).toBe("2026-10");
    expect(monthOf("meals", { name: "sem data" })).toBe("sem-data");
    expect(monthOf("records", { at: "lixo" })).toBe("sem-data");
  });

  it("divide e junta sem perder nem repetir item, mantendo a ordem dentro do mês", () => {
    const list = [
      rec("a", "2026-11-01T10:00:00Z"),
      rec("b", "2026-10-30T10:00:00Z"),
      rec("c", "2026-11-02T10:00:00Z"),
      { id: "d" },
    ];
    const parts = [...splitByMonth("records", list)].map(([month, items]) => ({ month, items }));
    const joined = joinMonths(parts) as { id: string }[];
    expect(joined.map((x) => x.id)).toEqual(["d", "b", "a", "c"]);
    expect(joined).toHaveLength(list.length);
  });

  it("primeira vez envia todos os meses; depois só o mês que mudou", () => {
    const list = [rec("a", "2026-10-30T10:00:00Z"), rec("b", "2026-11-01T10:00:00Z")];
    const first = changedMonths("records", list, {});
    expect(first.map((m) => m.docKey).sort()).toEqual(["records@2026-10", "records@2026-11"]);
    const sent = Object.fromEntries(first.map((m) => [m.docKey, m.fp]));
    expect(changedMonths("records", list, sent)).toEqual([]);
    const more = [...list, rec("c", "2026-11-27T10:00:00Z")];
    expect(changedMonths("records", more, sent).map((m) => m.docKey)).toEqual(["records@2026-11"]);
  });

  it("mês que esvaziou sobe como lista vazia, uma vez só", () => {
    const list = [rec("a", "2026-10-30T10:00:00Z"), rec("b", "2026-11-01T10:00:00Z")];
    const sent = Object.fromEntries(
      changedMonths("records", list, {}).map((m) => [m.docKey, m.fp]),
    );
    const after = changedMonths("records", [list[1]], sent);
    expect(after).toEqual([{ docKey: "records@2026-10", items: [], fp: fingerprint("[]") }]);
    expect(
      changedMonths("records", [list[1]], { ...sent, "records@2026-10": fingerprint("[]") }),
    ).toEqual([]);
  });

  it("não mistura chaves: meses de refeições não contam para o diário", () => {
    expect(changedMonths("records", [], { "meals@2026-10": "x" })).toEqual([]);
    expect(parseDocKey("meals@2026-10")).toEqual({ base: "meals", month: "2026-10" });
    expect(parseDocKey("records")).toEqual({ base: "records", month: null });
  });
});

describe("leitura da conta", () => {
  const whole = {
    key: "records",
    value: [rec("old", "2026-09-01T10:00:00Z")],
    updated_at: "2026-09-02T00:00:00Z",
  };
  it("sem meses, vale o documento inteiro antigo", () => {
    expect(resolveMonthly("records", [whole])).toEqual({
      found: true,
      value: whole.value,
      fromMonths: false,
    });
    expect(resolveMonthly("records", [])).toEqual({ found: false, value: [], fromMonths: false });
  });
  it("com meses, valem os meses e o documento antigo é ignorado", () => {
    const m = {
      key: "records@2026-11",
      value: [rec("n", "2026-11-01T10:00:00Z")],
      updated_at: "2026-11-27T00:00:00Z",
    };
    expect(resolveMonthly("records", [whole, m]).value).toEqual(m.value);
  });
  it("documento inteiro mais novo (aparelho na versão antiga) soma itens sem apagar nada", () => {
    const m = {
      key: "records@2026-11",
      value: [rec("n", "2026-11-01T10:00:00Z")],
      updated_at: "2026-11-01T00:00:00Z",
    };
    const newer = {
      key: "records",
      value: [rec("n", "2026-11-01T10:00:00Z"), rec("x", "2026-11-20T10:00:00Z")],
      updated_at: "2026-11-27T00:00:00+00:00",
    };
    expect(
      (resolveMonthly("records", [newer, m]).value as { id: string }[]).map((r) => r.id),
    ).toEqual(["n", "x"]);
  });
  it("o Painel pede o mês atual, o anterior e os sem data", () => {
    const months = monthsCovering(14, Date.parse("2026-11-05T12:00:00Z"));
    expect(months).toEqual(["2026-11", "2026-10", "sem-data"]);
  });
});

describe("peso atual vem do diário", () => {
  it("pega o registro de peso mais recente pela data", () => {
    expect(
      latestWeight([
        { kind: "weight", at: "2026-11-20T10:00:00.000Z", value: 110.2 },
        { kind: "water", at: "2026-11-27T10:00:00.000Z", value: 250 },
        { kind: "weight", at: "2026-11-25T10:00:00.000Z", value: 109.8 },
        { kind: "weight", at: "2026-10-01T10:00:00.000Z", value: 115 },
      ]),
    ).toBe(109.8);
  });
  it("sem registro de peso devolve null (vale o número antigo)", () => {
    expect(latestWeight([{ kind: "weight", at: "2026-11-20T10:00:00Z", value: 0 }])).toBeNull();
  });
});

describe("fotos", () => {
  it("só considera órfãos quando todas as fotos apontam para arquivo conhecido", () => {
    expect(photosAllKnown([{ src: "storage:u/photos/a.jpg" }])).toBe(true);
    expect(
      photosAllKnown([{ src: "storage:u/photos/a.jpg" }, { src: "https://link-que-expira" }]),
    ).toBe(false);
    expect(photosAllKnown([])).toBe(true);
  });
});
