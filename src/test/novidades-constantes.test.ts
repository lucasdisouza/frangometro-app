import { readFileSync } from 'node:fs';
import { printsNovidades as printsClaro } from '@/components/frangometro/novidades-prints-claro';
import { printsNovidades as printsEscuro } from '@/components/frangometro/novidades-prints-escuro';
import { describe, expect, it } from 'vitest';
import { comparaVersaoNovidades, novidades, novidadesNovas, novidadesState, NOVIDADES_VERSAO } from '@/components/frangometro/novidades-data';

// Regra CONSTANTE do Lucas (23/12/2026: "essas novidades tem q ser constantes"):
// toda feature que muda o uso é anunciada nas Novidades do Rael, no mesmo lote em
// que sobe, com print/tela exemplificando nos dois temas. Este teste é a trava:
// feature anunciada pela metade (sem versão nova, sem case, sem print) não passa,
// e print/case órfão (de feature que saiu ou foi renomeada) também não.
describe('novidades constantes: toda feature anunciada, sempre com print', () => {
  it('ids únicos em slug, título/texto/onde preenchidos e texto curto', () => {
    const ids = novidades.map(n => n.id);
    expect(new Set(ids).size, 'id de novidade repetido').toBe(ids.length);
    for (const n of novidades) {
      expect(n.id, n.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(n.titulo.trim(), n.id).toBeTruthy();
      expect(n.texto.trim(), n.id).toBeTruthy();
      expect(n.texto.length, `${n.id}: texto passa de 140 caracteres`).toBeLessThan(140);
      expect(n.onde.trim(), `${n.id}: falta dizer onde achar`).toBeTruthy();
    }
  });

  it('versões em ordem crescente e NOVIDADES_VERSAO é a última (feature nova = versão nova)', () => {
    const versoesNaOrdem = [...new Set(novidades.map(n => n.versao))];
    for (let i = 1; i < versoesNaOrdem.length; i++) {
      expect(comparaVersaoNovidades(versoesNaOrdem[i]!, versoesNaOrdem[i - 1]!), `${versoesNaOrdem[i]} depois de ${versoesNaOrdem[i - 1]}`).toBeGreaterThan(0);
    }
    expect(NOVIDADES_VERSAO).toBe(versoesNaOrdem.at(-1));
    // Quem viu até a versão anterior vê exatamente os itens da versão atual: nada some, nada repete.
    const anterior = versoesNaOrdem.at(-2)!;
    expect(novidadesNovas(anterior).map(n => n.id)).toEqual(novidades.filter(n => n.versao === NOVIDADES_VERSAO).map(n => n.id));
    expect(novidadesNovas(NOVIDADES_VERSAO)).toEqual([]);
  });

  it('versão compara por número: .10 aparece pra quem viu a .9', () => {
    expect(comparaVersaoNovidades('2026-12-23.10', '2026-12-23.9')).toBeGreaterThan(0);
    expect(comparaVersaoNovidades('2026-12-23.9', '2026-12-23.10')).toBeLessThan(0);
    expect(comparaVersaoNovidades('2026-12-23', '2026-12-23.2')).toBeLessThan(0);
    expect(comparaVersaoNovidades('2027-01-01', '2026-12-23.10')).toBeGreaterThan(0);
    expect(comparaVersaoNovidades('2026-12-23.10', '2026-12-23.10')).toBe(0);
    expect(novidadesState('2026-12-23.9', true, true, true)).toBe(NOVIDADES_VERSAO === '2026-12-23.9' ? 'nada' : 'mostrar');
  });

  it('toda novidade tem print WebP nos dois temas, e escuro difere do claro', () => {
    for (const n of novidades) {
      expect(printsClaro[n.id] ?? '', `sem print claro de ${n.id}: sem print, não anuncia`).toMatch(/^data:image\/webp;base64,/);
      expect(printsEscuro[n.id] ?? '', `sem print escuro de ${n.id}: sem print, não anuncia`).toMatch(/^data:image\/webp;base64,/);
      expect(printsEscuro[n.id], `print escuro igual ao claro em ${n.id}`).not.toBe(printsClaro[n.id]);
    }
    // No app o print vira arquivo individual no build, nunca chunk JS com todos.
    const vite = readFileSync('vite.config.ts', 'utf8');
    expect(vite).toContain('prints-novidades');
    expect(vite).toContain('novidades/${tema}/${m[1]}.webp');
  });

  it('sem print nem case órfão: print/case só existe pra novidade anunciada', () => {
    const ids = new Set(novidades.map(n => n.id));
    for (const id of Object.keys(printsClaro)) expect(ids.has(id), `print claro órfão: ${id}`).toBe(true);
    for (const id of Object.keys(printsEscuro)) expect(ids.has(id), `print escuro órfão: ${id}`).toBe(true);
    const tela = readFileSync('src/components/frangometro/novidades-tela.tsx', 'utf8');
    const cases = [...tela.matchAll(/case '([a-z0-9-]+)':/g)].map(m => m[1]!);
    for (const n of novidades) expect(cases, `sem tela de exemplo de ${n.id}`).toContain(n.id);
    for (const c of cases) expect(ids.has(c), `case órfão na tela de exemplo: ${c}`).toBe(true);
  });

  it('a regra constante segue escrita onde quem publica feature lê (AGENTS.md + cabeçalho dos dados)', () => {
    const agents = readFileSync('AGENTS.md', 'utf8');
    expect(agents).toContain('Novidades do Rael');
    expect(agents).toMatch(/EVERY (feature|improvement)/);
    expect(agents).toContain('no print in both themes, no announcement');
    expect(agents).toContain('novidades-constantes.test.ts');
    const dados = readFileSync('src/components/frangometro/novidades-data.ts', 'utf8');
    expect(dados).toContain('novidades tem q ser constantes');
    expect(dados).toContain('Sem print nos dois temas, não anuncia');
  });
});
