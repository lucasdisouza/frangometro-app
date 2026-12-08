import { afterEach, describe, expect, it, vi } from 'vitest';
import { publishDelayed, verifyQstash, verifyQstashDetailed } from '@/lib/qstash.server';
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const enc = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64u = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function sign(key: string, body: string, url: string, expOffset = 300, padClaim = false) {
  const h = enc(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const p = enc(JSON.stringify({ iss: 'Upstash', sub: url, exp: now + expOffset, nbf: now - 1, body: b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))) + (padClaim ? '=' : '') }));
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return `${h}.${p}.${b64u(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${h}.${p}`)))}`;
}

describe('verifyQstash', () => {
  const url = 'https://exemplo.app/api/public/rest-end';
  const body = '{"user_id":"u","due_at":"2026-11-20T10:00:00.000Z"}';
  it('aceita assinatura válida e recusa corpo alterado, chave errada ou expirada', async () => {
    vi.stubEnv('QSTASH_CURRENT_SIGNING_KEY', 'chave-a');
    vi.stubEnv('QSTASH_NEXT_SIGNING_KEY', 'chave-b');
    const ok = await sign('chave-a', body, url);
    expect(await verifyQstash(new Request(url, { method: 'POST', headers: { 'upstash-signature': ok } }), body)).toBe(true);
    expect(await verifyQstash(new Request(url, { method: 'POST', headers: { 'upstash-signature': ok } }), body + ' ')).toBe(false);
    expect(await verifyQstash(new Request(url, { method: 'POST', headers: { 'upstash-signature': await sign('outra', body, url) } }), body)).toBe(false);
    expect(await verifyQstash(new Request(url, { method: 'POST', headers: { 'upstash-signature': await sign('chave-a', body, url, -10) } }), body)).toBe(false);
    expect(await verifyQstash(new Request(url, { method: 'POST' }), body)).toBe(false);
  });
  it('accepts next signing key during rotation', async () => {
    vi.stubEnv('QSTASH_CURRENT_SIGNING_KEY', 'chave-a');
    vi.stubEnv('QSTASH_NEXT_SIGNING_KEY', 'chave-b');
    const signature = await sign('chave-b', body, url);
    expect(await verifyQstash(new Request(url, { headers: { 'upstash-signature': signature } }), body)).toBe(true);
  });
  it('publishes a single delayed request with no recurring schedule', async () => {
    vi.stubEnv('QSTASH_TOKEN', 'test-only');
    const fetcher = vi.fn(async (_input: string | URL | Request, _options?: RequestInit) => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetcher);
    expect(await publishDelayed(url, 90, { user_id: 'u' })).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const options = fetcher.mock.calls[0]?.[1] as RequestInit | undefined;
    const headers = new Headers(options?.headers);
    expect(headers.get('Upstash-Delay')).toBe('90s');
    expect(headers.get('Upstash-Retries')).toBe('0');
  });
  it('does not report successful scheduling when the provider refuses', async () => {
    vi.stubEnv('QSTASH_TOKEN', 'test-only');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    await expect(publishDelayed(url, 90, {})).rejects.toThrow('Não consegui agendar');
  });

  it('aceita a assinatura quando o proxy troca host/protocolo, mas não outro caminho', async () => {
    process.env['QSTASH_CURRENT_SIGNING_KEY'] = 'chave-p';
    const body = '{"a":1}'; const pub = 'https://exemplo.app/api/public/rest-end';
    const signature = await sign('chave-p', body, pub);
    const proxied = new Request('http://interno.local/api/public/rest-end', { method: 'POST', headers: { 'upstash-signature': signature } });
    expect(await verifyQstash(proxied, body)).toBe(true);
    const other = new Request('http://interno.local/api/public/outra', { method: 'POST', headers: { 'upstash-signature': signature } });
    expect(await verifyQstash(other, body)).toBe(false);
    expect((await verifyQstashDetailed(other, body)).reason).toContain('caminho assinado');
  });
  it('explica o motivo do 401 sem expor segredos', async () => {
    process.env['QSTASH_CURRENT_SIGNING_KEY'] = 'chave-secreta-1'; process.env['QSTASH_NEXT_SIGNING_KEY'] = 'chave-secreta-2';
    const url = 'https://exemplo.app/api/public/rest-end'; const body = '{"a":1}';
    const reasons = [
      (await verifyQstashDetailed(new Request(url, { method: 'POST' }), body)).reason,
      (await verifyQstashDetailed(new Request(url, { method: 'POST', headers: { 'upstash-signature': await sign('errada', body, url) } }), body)).reason,
      (await verifyQstashDetailed(new Request(url, { method: 'POST', headers: { 'upstash-signature': await sign('chave-secreta-2', body, url, -400) } }), body)).reason,
      (await verifyQstashDetailed(new Request(url, { method: 'POST', headers: { 'upstash-signature': await sign('chave-secreta-1', body, url) } }), body + ' ')).reason,
    ];
    expect(reasons[0]).toContain('sem cabeçalho'); expect(reasons[1]).toContain('Signing Keys'); expect(reasons[2]).toContain('vencido'); expect(reasons[3]).toContain('corpo');
    expect(JSON.stringify(reasons)).not.toContain('chave-secreta');
    delete process.env['QSTASH_NEXT_SIGNING_KEY'];
    expect((await verifyQstashDetailed(new Request(url, { method: 'POST', headers: { 'upstash-signature': await sign('chave-secreta-1', body, url) } }), body)).ok).toBe(true);
  });

  it('aceita o claim body com "=" no fim, como o QStash real envia (caso do 401 "corpo difere do assinado")', async () => {
    process.env['QSTASH_CURRENT_SIGNING_KEY'] = 'chave-pad';
    const url = 'https://exemplo.app/api/public/rest-end';
    const body = JSON.stringify({ user_id: '3f2b1c9e-7d4a-4c1e-9b7a-1a2b3c4d5e6f', due_at: '2026-11-22T22:00:00.000Z' });
    const jwt = await sign('chave-pad', body, url, 300, true);
    expect(await verifyQstash(new Request(url, { method: 'POST', headers: { 'upstash-signature': jwt } }), body)).toBe(true);
    expect((await verifyQstashDetailed(new Request(url, { method: 'POST', headers: { 'upstash-signature': jwt } }), body + ' ')).reason).toContain('corpo');
  });
});
