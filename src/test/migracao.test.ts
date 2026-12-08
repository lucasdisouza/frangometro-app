// @ts-nocheck -- fixture-driven assertions over untyped migration store
import { describe, expect, it } from 'vitest';
import modelo from './fixtures/frangometro-modelo-migracao.json';
import { aplicarNoApp, desfazerNoApp, lerArquivo, OUTRO_APP, planejar, tudoConferido, iso, aplicar, novoRepo, desfazer } from '@/lib/migracao';

const clone = () => JSON.parse(JSON.stringify(modelo));
let n = 0; const uuid = () => `u${++n}`;
function importa(store: Record<string, unknown>, idx: number, id: string, o = clone()) {
  const pl = planejar(o); const p = pl.perfis[idx];
  return aplicarNoApp(store, p, pl.ignorados.filter((i: { perfil: string }) => i.perfil === p.legacyPerfil), id, '2026-11-14T21:00:00.000Z', uuid);
}

describe('importação do Frangômetro antigo', () => {
  it('modelo: 2 perfis e números exatos do principal', () => {
    const pl = planejar(clone()); expect(pl.perfis).toHaveLength(2);
    const { log, store } = importa({}, 0, 'imp1'); const L = log.linhas;
    expect(L.pesos).toEqual({ lidos: 20, importados: 5, jaExistiam: 0, ignorados: 15 });
    expect(L.refeicoes!.importados).toBe(10); expect(L.agua!.importados).toBe(5);
    expect(L.humor!.importados).toBe(10); expect(L.atividades!.importados).toBe(2);
    expect(L.treinos!.importados).toBe(2);
    expect((store.history as { exercises: { sets: unknown[] }[] }[]).reduce((a, w) => a + w.exercises.reduce((b, e) => b + e.sets.length, 0), 0)).toBe(3);
    expect((store.history as { countInVolume: boolean }[]).filter(w => !w.countInVolume)).toHaveLength(1);
    expect(L.sono!.importados).toBe(2); expect(L.medidas).toEqual({ lidos: 2, importados: 1, jaExistiam: 0, ignorados: 1 });
    expect(L.rotinas!.importados).toBe(2); expect((store.routines as { taf?: boolean }[]).filter(r => r.taf)).toHaveLength(1);
    for (const k of ['exercicios', 'alimentos', 'receitas', 'refeicoesSalvas', 'taf', 'fotos'] as const) expect(L[k]!.importados).toBe(1);
    expect(tudoConferido(log)).toBe(true);
    expect(log.aviso.length).toBeGreaterThan(0);
  });
  it('sono entra em minutos (7,5 h = 450 min)', () => {
    const { store } = importa({}, 0, 'sono'); const sono = (store.records as { kind: string; value: number; unit: string }[]).filter(r => r.kind === 'sleep');
    expect(sono.map(r => [r.value, r.unit])).toEqual([[450, 'min'], [360, 'min']]);
  });
  it('rotina e treino apontam para o exercício próprio importado, sem código como nota', () => {
    const o = clone(); o.docs.perfil.rotinas[0].itens.push({ eid: 'x-custom1', series: 2 });
    const { store } = importa({}, 0, 'ex', o);
    const ids = new Set((store['custom-exercises'] as { id: string }[]).map(e => e.id));
    const rot = (store.routines as { exercises: { id: string; note: string }[] }[])[0]!;
    expect(ids.has('legacy-x-custom1')).toBe(true); expect(rot.exercises.at(-1)).toMatchObject({ id: 'legacy-x-custom1', note: '' });
  });
  it('refeição que ficou no aparelho sem registro tem o registro refeito ao reimportar', () => {
    const a = importa({}, 0, 'a'); const store = { ...a.store, records: (a.store.records as { kind: string }[]).filter(r => r.kind !== 'meal') };
    const b = importa(store, 0, 'b');
    expect((b.store.records as { kind: string }[]).filter(r => r.kind === 'meal')).toHaveLength(10);
    expect((b.store.meals as unknown[])).toHaveLength(10); expect(b.log.linhas.refeicoes!.importados).toBe(0);
  });
  it('perfil Perfil B importa 2 itens de refeição', () => { expect(importa({}, 1, 'y').log.linhas.refeicoes!.importados).toBe(2); });
  it('importar 2x cria 0 na segunda', () => {
    const a = importa({}, 0, 'a'); const b = importa(a.store, 0, 'b');
    expect(Object.values(b.log.linhas).reduce((s, l) => s + l.importados, 0)).toBe(0);
    expect(b.log.linhas.pesos!.jaExistiam).toBe(5); expect(tudoConferido(b.log)).toBe(true);
  });
  it('editar um peso e reimportar mantém o editado', () => {
    const a = importa({}, 0, 'a'); const recs = a.store.records as { kind: string; value: number }[];
    recs.find(r => r.kind === 'weight')!.value = 99;
    const b = importa(a.store, 0, 'b'); expect((b.store.records as { kind: string; value: number }[]).filter(r => r.kind === 'weight').map(r => r.value)).toContain(99);
  });
  it('desfazer remove só a importação e preserva item criado depois', () => {
    const a = importa({ records: [] }, 0, 'a'); (a.store.records as unknown[]).push({ id: 'meu', kind: 'weight', value: 80 });
    const d = desfazerNoApp(a.store, 'a'); expect(d.store.records).toEqual([{ id: 'meu', kind: 'weight', value: 80 }]);
    expect(d.store.history).toEqual([]); expect((d.store['legacy-imports'] as { desfeita: boolean }[])[0]!.desfeita).toBe(true);
  });
  it('arquivo de outro app é recusado', () => { expect(lerArquivo(JSON.stringify({ app: 'outro', docs: {} })).erro).toBe(OUTRO_APP); expect(lerArquivo('não é json').erro).toContain('JSON inválido'); });
  it('v3 importa', () => { const o = clone(); o.v = 3; delete o.perfis; delete o.contagens; expect(lerArquivo(JSON.stringify(o)).erro).toBeUndefined(); });
  it('horário preservado com -03:00', () => { expect(iso(Date.parse('2026-11-10T12:00:00-03:00'))).toBe('2026-11-10T12:00:00-03:00'); });
  it('Sou o Lucas inclui o legado', () => { expect(planejar(clone(), { incluirLegadoDono: true }).perfis[0].pesos).toHaveLength(20); });
  it('regras de referência: repositório idempotente', () => {
    const r = novoRepo(); const pl = planejar(clone()); aplicar(r, pl, 'x'); const s = aplicar(r, pl, 'y'); expect(Object.keys(s.novos)).toHaveLength(0); expect(desfazer(r, 'y')).toBe(0);
  });
});

it.each([1,2,3,4])('imports v%s with no v4-only fields',v=>{const o=clone();o.v=v;delete o.perfis;delete o.contagens;delete o.ls;delete o.fuso;expect(lerArquivo(JSON.stringify(o)).erro).toBeUndefined();expect(lerArquivo(JSON.stringify(o)).plano.perfis[0].refeicoes).toHaveLength(10);});
it('Painel does not filter owner legacy records and remains idempotent',()=>{const o=clone();o.v=3;o.origem='painel';delete o.perfis;delete o.contagens;const pl=lerArquivo(JSON.stringify(o)).plano;expect(pl.perfis[0].pesos).toHaveLength(20);expect(pl.perfis[0].medidas.registros).toHaveLength(2);const a=importa({},0,'painel',o);const b=importa(a.store,0,'painel2',o);expect(Object.values(b.log.linhas).reduce((n,l)=>n+l.importados,0)).toBe(0);expect(desfazerNoApp(a.store,'painel').store.records).toEqual([]);});
it('reports missing docs and unknown versions rather than claiming another app',()=>{expect(lerArquivo(JSON.stringify({app:'rael-fit',v:3})).erro).toContain('docs ausente');expect(lerArquivo(JSON.stringify({app:'rael-fit',v:9,docs:{}})).erro).toContain('Versão');});
