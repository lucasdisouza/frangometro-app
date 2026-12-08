import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contarUso } from '@/lib/uso';

describe('contador de uso (só para a conta dona)', () => {
  const now = Date.UTC(2026, 11, 1);
  const day = 24 * 60 * 60 * 1000;
  it('conta contas distintas com algo salvo em 7 e 30 dias', () => {
    const docs = [
      { user_id: 'a', updated_at: new Date(now - 1 * day).toISOString() },
      { user_id: 'a', updated_at: new Date(now - 2 * day).toISOString() },
      { user_id: 'b', updated_at: new Date(now - 10 * day).toISOString() },
      { user_id: 'c', updated_at: new Date(now - 40 * day).toISOString() },
    ];
    expect(contarUso(12, docs, now)).toMatchObject({ contas: 12, ativas7: 1, ativas30: 2 });
  });
  it('só devolve números e checa a lista privada no servidor', () => {
    const src = readFileSync('src/lib/uso.functions.ts', 'utf8');
    expect(src).toContain('isPrivateUser');
    expect(src).not.toMatch(/\.email\b(?!'\])|user_metadata/);
    expect(Object.keys(contarUso(0, [], now)).sort()).toEqual(['ativas30', 'ativas7', 'contadoEm', 'contas']);
  });
  it('a linha só aparece para a conta dona', () => {
    const hub = readFileSync('src/components/frangometro/profile-hub.tsx', 'utf8');
    expect(hub).toContain("{privateAccess && <Row icon={<User />} title=\"Quantas pessoas usam\"");
    expect(hub).toContain("{sub === 'Uso' && privateAccess && <UsoContador />}");
  });
});
