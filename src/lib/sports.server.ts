import { z } from 'zod';
import { hasStravaScope, safeSportsOrigin } from './sports-rules';
const enc=new TextEncoder();
const tokenSchema=z.object({access_token:z.string().min(1),refresh_token:z.string().min(1),expires_at:z.number(),scope:z.string().optional()});
export type StravaTokens=z.infer<typeof tokenSchema>;
async function cipherKey(){const secret=process.env['SPORTS_CONNECTION_SECRET'];if(!secret)throw new Error('Proteção das conexões indisponível.');const hash=await crypto.subtle.digest('SHA-256',enc.encode(secret));return crypto.subtle.importKey('raw',hash,{name:'AES-GCM'},false,['encrypt','decrypt']);}
export async function sealCredential(value:unknown){const iv=crypto.getRandomValues(new Uint8Array(12));const ciphertext=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await cipherKey(),enc.encode(JSON.stringify(value))));const out=new Uint8Array(iv.length+ciphertext.length);out.set(iv);out.set(ciphertext,iv.length);return btoa(String.fromCharCode(...out));}
export async function openCredential(value:string):Promise<unknown>{const b=Uint8Array.from(atob(value),c=>c.charCodeAt(0));return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},await cipherKey(),b.slice(12))));}
export async function hashState(value:string){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value)))].map(x=>x.toString(16).padStart(2,'0')).join('');}
export async function saveSportCredential(userId:string,provider:'strava'|'hevy',value:unknown){const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const {error}=await supabaseAdmin.from('sports_connections').upsert({user_id:userId,provider,credential_ciphertext:await sealCredential(value),updated_at:new Date().toISOString()});if(error)throw new Error('Não consegui guardar a conexão.');}
export async function getSportCredential(userId:string,provider:'strava'|'hevy'){const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const {data,error}=await supabaseAdmin.from('sports_connections').select('credential_ciphertext').eq('user_id',userId).eq('provider',provider).maybeSingle();if(error)throw new Error('Não consegui ler a conexão.');return data?openCredential(data.credential_ciphertext):null;}
export class StravaAuthError extends Error {
  constructor(message: string, readonly kind: 'reconnect' | 'rate' | 'transient' | 'denied') { super(message); }
}
/** Causa real do Strava (código/mensagem), sem segredos, para mostrar ao Lucas. */
export async function stravaCause(res: Response): Promise<string> {
  try {
    const body = JSON.parse(await res.text()) as { message?: unknown; errors?: { resource?: unknown; field?: unknown; code?: unknown }[] };
    const first = body.errors?.[0];
    const detail = [typeof body.message === 'string' ? body.message : '', first ? [first.resource, first.field, first.code].filter(x => typeof x === 'string').join('/') : ''].filter(Boolean).join(' · ');
    return `${res.status}${detail ? ` ${detail}`.slice(0, 160) : ''}`;
  } catch { return String(res.status); }
}
export async function exchangeStrava(fields:Record<string,string>):Promise<StravaTokens>{const id=process.env['STRAVA_CLIENT_ID'];const secret=process.env['STRAVA_CLIENT_SECRET'];if(!id||!secret)throw new Error('Cadastro do Frangômetro no Strava pendente.');let res:Response;try{res=await fetch('https://www.strava.com/oauth/token',{method:'POST',body:new URLSearchParams({client_id:id,client_secret:secret,...fields})});}catch{throw new StravaAuthError('Sem conexão com o Strava agora. Vou tentar de novo.','transient');}if(!res.ok){const cause=await stravaCause(res);if(res.status===429)throw new StravaAuthError('Limite do Strava atingido. Aguarde antes de tentar novamente.','rate');if(res.status>=500)throw new StravaAuthError(`O Strava está fora do ar (${cause}). Vou tentar de novo.`,'transient');throw new StravaAuthError(`O Strava recusou a autorização (${cause}).`,'reconnect');}return tokenSchema.parse(await res.json());}
const refreshing = new Map<string, Promise<string>>();
/**
 * Token de acesso válido. `rejected` = token que acabou de levar 401: renova mesmo que o relógio diga que vale,
 * a não ser que outra chamada já tenha renovado (então só usa o salvo).
 */
export async function stravaAccess(userId: string, rejected?: string): Promise<string> {
  const pending = refreshing.get(userId);
  if (pending) return pending;
  const run = (async () => {
    const load = async () => { const raw = await getSportCredential(userId, 'strava'); if (!raw) throw new StravaAuthError('Conecte sua conta Strava.', 'reconnect'); return tokenSchema.parse(raw); };
    const stored = await load();
    if (stored.access_token !== rejected && stored.expires_at > Date.now() / 1000 + 60) return stored.access_token;
    try {
      const next = await exchangeStrava({ grant_type: 'refresh_token', refresh_token: stored.refresh_token });
      await saveSportCredential(userId, 'strava', { ...next, scope: next.scope ?? stored.scope });
      return next.access_token;
    } catch (error) {
      if (!(error instanceof StravaAuthError) || error.kind !== 'reconnect') throw error;
      // Outra chamada pode ter renovado em paralelo (o refresh token gira): confere o que está salvo antes de pedir reconexão.
      const again = await load();
      if (again.refresh_token !== stored.refresh_token && again.access_token !== rejected && again.expires_at > Date.now() / 1000 + 60) return again.access_token;
      throw error;
    }
  })().finally(() => refreshing.delete(userId));
  refreshing.set(userId, run);
  return run;
}
/** Chamada à API do Strava: em 401 renova o token e repete UMA vez antes de concluir que a conexão caiu. */
export async function stravaFetch(userId: string, url: string, init: RequestInit = {}): Promise<Response> {
  const call = async (token: string) => fetch(url, { ...init, headers: { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token}` } });
  const token = await stravaAccess(userId);
  const first = await call(token);
  if (first.status !== 401) return first;
  return call(await stravaAccess(userId, token));
}
export async function finishStrava(request:Request){const u=new URL(request.url);const state=u.searchParams.get('state')??'';const code=u.searchParams.get('code')??'';if(!/^[a-f0-9]{64}$/.test(state))throw new Error('Autorização inválida.');const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const {data,error}=await supabaseAdmin.from('sports_oauth_states').delete().eq('state_hash',await hashState(state)).gt('expires_at',new Date().toISOString()).select('user_id,origin').maybeSingle();if(error||!data)throw new Error('Autorização vencida. Tente conectar novamente.');const origin=safeSportsOrigin(data.origin);if(u.searchParams.has('error')||!code)return {origin,ok:false};const scopeText=u.searchParams.get('scope')??'';const scopes=scopeText.split(/[\s,]+/).filter(Boolean);if(!hasStravaScope(scopeText,'activity:read_all')||!hasStravaScope(scopeText,'activity:write'))return {origin,ok:false};const tokens=await exchangeStrava({grant_type:'authorization_code',code});await saveSportCredential(data.user_id,'strava',{...tokens,scope:scopes.join(',')});return {origin,ok:true};}
