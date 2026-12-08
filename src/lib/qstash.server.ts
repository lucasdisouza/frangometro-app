// One delayed callback per rest; delivery time depends on QStash and the push provider.
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export async function publishDelayed(destination: string, delaySeconds: number, payload: unknown): Promise<boolean> {
  const token = process.env['QSTASH_TOKEN'];
  if (!token) throw new Error('Agendamento de descanso indisponível.');
  const res = await fetch(`https://qstash.upstash.io/v2/publish/${destination}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'Upstash-Delay': `${Math.max(1, Math.round(delaySeconds))}s`, 'Upstash-Retries': '0' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Não consegui agendar o aviso de descanso.');
  return true;
}

type Check = { ok: true } | { ok: false; reason: string; stage: number };
const CLOCK_TOLERANCE = 60;

/** Devolve ok ou o motivo (sem segredos). stage maior = chegou mais longe na conferência. */
async function verifyWith(key: string, jwt: string, body: string, request: Request): Promise<Check> {
  const [h, p, sig] = jwt.split('.');
  if (!h || !p || !sig) return { ok: false, stage: 0, reason: 'cabeçalho Upstash-Signature mal formado' };
  const header = JSON.parse(new TextDecoder().decode(fromB64u(h))) as { alg?: string };
  if (header.alg !== 'HS256') return { ok: false, stage: 0, reason: 'algoritmo da assinatura não é HS256' };
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('HMAC', k, fromB64u(sig), new TextEncoder().encode(`${h}.${p}`)))) return { ok: false, stage: 1, reason: 'assinatura não confere com a chave' };
  const c = JSON.parse(new TextDecoder().decode(fromB64u(p))) as { iss?: string; sub?: string; exp?: number; nbf?: number; body?: string };
  const now = Math.floor(Date.now() / 1000);
  if (c.iss !== 'Upstash') return { ok: false, stage: 2, reason: 'emissor do token não é Upstash' };
  if (typeof c.exp !== 'number' || c.exp <= now) return { ok: false, stage: 2, reason: 'token vencido (relógio ou atraso)' };
  if (typeof c.nbf !== 'number' || c.nbf - CLOCK_TOLERANCE > now) return { ok: false, stage: 2, reason: 'token ainda não vale (relógio do servidor atrasado)' };
  // O endereço assinado precisa apontar para este mesmo caminho. O host pode variar atrás do proxy; a assinatura e o corpo continuam obrigatórios.
  let subPath = ''; let subHost = '';
  try { const u = new URL(c.sub ?? ''); subPath = u.pathname + u.search; subHost = u.host; } catch { return { ok: false, stage: 2, reason: 'endereço do token ausente ou inválido' }; }
  const here = new URL(request.url);
  if (subPath !== here.pathname + here.search) return { ok: false, stage: 3, reason: `caminho assinado (${subPath}) difere do chamado (${here.pathname})` };
  void subHost;
  if (String(c.body ?? '').replace(/=+$/, '') !== b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body)))) return { ok: false, stage: 4, reason: 'corpo recebido difere do assinado' };
  return { ok: true };
}

/** Confere que a chamada veio mesmo do QStash e explica por que não, sem expor segredos. */
export async function verifyQstashDetailed(request: Request, body: string): Promise<{ ok: boolean; reason: string }> {
  const jwt = request.headers.get('upstash-signature');
  if (!jwt) return { ok: false, reason: 'sem cabeçalho Upstash-Signature (a chamada não veio do QStash ou um proxy removeu o cabeçalho)' };
  const keys = [process.env['QSTASH_CURRENT_SIGNING_KEY'], process.env['QSTASH_NEXT_SIGNING_KEY']].filter((k): k is string => !!k);
  if (!keys.length) return { ok: false, reason: 'chaves QSTASH_CURRENT_SIGNING_KEY/QSTASH_NEXT_SIGNING_KEY ausentes no servidor' };
  let best: { reason: string; stage: number } = { reason: 'assinatura inválida', stage: -1 };
  for (const k of keys) {
    try { const r = await verifyWith(k, jwt, body, request); if (r.ok) return { ok: true, reason: '' }; if (r.stage > best.stage) best = r; }
    catch { if (best.stage < 0) best = { reason: 'cabeçalho Upstash-Signature ilegível', stage: 0 }; }
  }
  if (best.stage <= 1) return { ok: false, reason: `assinatura não confere com a chave atual nem com a próxima (${keys.length} chave(s) no servidor): copie de novo as chaves em QStash > Signing Keys` };
  return { ok: false, reason: best.reason };
}

export async function verifyQstash(request: Request, body: string): Promise<boolean> {
  return (await verifyQstashDetailed(request, body)).ok;
}
