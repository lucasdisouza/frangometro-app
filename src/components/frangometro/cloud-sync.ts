// Camada de sincronia: espelha os registros do navegador no Lovable Cloud e
// traz de volta quando a pessoa entra em outro aparelho.
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { termsVersion } from './test-release';
import { storagePrefix } from './local-state';
import { mergeDoc, readDeletedItems, readUnsynced, markUnsynced } from './sync-merge';
import {
  DELETED_ITEMS_KEY,
  mergeDeletedItems,
  normalizeSyncValue,
  withoutDeletedItems,
} from './state-normalize';
import { encodeCloudValue, decodeCloudValue } from './cloud-value';
import { changedMonths, fingerprint, isMonthlyKey, parseDocKey, resolveMonthly } from '@/lib/doc-months';

export const BUCKET = 'frango-media';
export const TERMS_VERSION = termsVersion;
export const STORAGE_REF = 'storage:';

// Cada fatia de dados que sobe para a nuvem. `test-*` fica de fora.
// Ficam de fora: treino aberto, descanso e sessão em andamento (mudam a cada série e só valem neste aparelho)
// e os contadores antigos de água e humor (a tela usa o diário).
export const SYNC_KEYS = [
  'concept', 'consent', 'custom-exercises', 'goals',
  'history', 'meals', 'metrics', 'onboarded', 'photos',
  'plate-bar', 'plate-stock', 'plate-total', 'plates', 'profile', 'records',
  'routines', 'hidden-routines', 'slots', 'sound', 'taf-log',
  'taf-plan', 'taf-tests', 'training-notice-seen', 'training-plan',
  'vibration', 'rael-answers', 'rael-visits', 'base-data', 'target-manual', 'target-history', 'last-target-suggestion',
  'onboarding-draft', 'onboarding-extras', 'reminders', 'secondary-training-plan', 'primary-training-tracking', 'primary-training-log', 'progress-undo', 'legacy-imports', 'legacy-extras', 'ended-workouts', 'deleted-workouts', 'body-goals', 'painel-link', 'novidades-vista', 'shopping-list', 'deleted-items',
];

type PhotoLike = { id?: string; src?: unknown; path?: unknown };
type PullResult = { ok: boolean; wrote: number; merged?: string[]; fetched?: number; error?: string };
type PushResult = { ok: boolean; pushed: number; pushedKeys: string[]; error?: string };
type CloudRow = { key: string; value: unknown; updated_at?: string | null };

// Estado da sincronia no aparelho: quando cada documento foi lido/enviado e a impressão digital de cada mês enviado.
// Fica fora de SYNC_KEYS e é apagado junto com os outros dados ao trocar de conta.
export const SYNC_META_KEY = storagePrefix + 'sync-meta';
type SyncMeta = { owner: string; pulled: Record<string, number>; sent: Record<string, string> };
export function readSyncMeta(userId: string): SyncMeta {
  try {
    const v = JSON.parse(localStorage.getItem(SYNC_META_KEY) ?? 'null') as Partial<SyncMeta> | null;
    if (v && v.owner === userId && v.pulled && v.sent) return { owner: userId, pulled: v.pulled, sent: v.sent };
  } catch { /* ilegível: começa do zero, o que só faz baixar/enviar tudo de novo */ }
  return { owner: userId, pulled: {}, sent: {} };
}
function saveSyncMeta(meta: SyncMeta) {
  try { localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta)); } catch { /* sem espaço: na próxima vez baixa/envia tudo */ }
}
const rowTime = (row: { updated_at?: string | null }) => { const t = Date.parse(row.updated_at ?? ''); return Number.isFinite(t) ? t : 0; };

// Foto repetida: o link novo da conta vale, a não ser que o aparelho tenha a foto original ainda não enviada.
const photoPrefersRemote = (local: unknown) => !(typeof (local as PhotoLike | undefined)?.src === 'string' && String((local as PhotoLike).src).startsWith('data:'));

function mimeOf(dataUrl: string) {
  return /^data:([^;,]+)/.exec(dataUrl)?.[1] ?? 'image/jpeg';
}

function extensionFor(mime: string) {
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('gif')) return 'gif';
  return 'jpg';
}

function dataUrlToBlob(dataUrl: string) {
  const comma = dataUrl.indexOf(',');
  const body = comma >= 0 ? dataUrl.slice(comma + 1) : '';
  const mime = mimeOf(dataUrl);
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { blob: new Blob([bytes], { type: mime }), mime };
}

const storedPath = (photo: PhotoLike) => (typeof photo?.path === 'string' && photo.path.startsWith(STORAGE_REF) ? photo.path : null);

// Fotos saem do texto gigante e viram arquivos; o registro guarda só o caminho.
// Foto que já veio da conta (link temporário) volta a ser o caminho do arquivo, nunca o link.
async function uploadPhotos(userId: string, value: unknown) {
  if (!Array.isArray(value)) return value;
  const out: PhotoLike[] = [];
  for (const photo of value as PhotoLike[]) {
    const src = photo?.src;
    if (typeof src === 'string' && src.startsWith('data:')) {
      const { blob, mime } = dataUrlToBlob(src);
      const path = `${userId}/photos/${photo.id ?? crypto.randomUUID()}.${extensionFor(mime)}`;
      const upload = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: mime, upsert: true });
      if (upload.error) return { __error: upload.error.message };
      await supabase.from('frango_media').upsert(
        { user_id: userId, path, kind: 'photo', content_type: mime, bytes: blob.size },
        { onConflict: 'user_id,path' },
      );
      const { path: _old, ...rest } = photo;
      out.push({ ...rest, src: STORAGE_REF + path });
    } else if (storedPath(photo)) {
      const { path, ...rest } = photo;
      out.push({ ...rest, src: path });
    } else {
      out.push(photo);
    }
  }
  return out;
}

// Caminhos que ainda têm dono no documento de fotos.
function referencedPaths(value: unknown) {
  if (!Array.isArray(value)) return new Set<string>();
  return new Set(
    (value as PhotoLike[])
      .map((photo) => (typeof photo?.src === 'string' && photo.src.startsWith(STORAGE_REF) ? photo.src.slice(STORAGE_REF.length) : null))
      .filter((path): path is string => Boolean(path)),
  );
}

// Só dá para saber o que está órfão se toda foto da lista aponta para um arquivo conhecido.
export function photosAllKnown(value: unknown) {
  return Array.isArray(value) && (value as PhotoLike[]).every(photo => typeof photo?.src === 'string' && photo.src.startsWith(STORAGE_REF));
}

// Arquivos órfãos: a pessoa apagou a foto, o espaço no aparelho dela também sai.
async function removeOrphanPhotos(userId: string, keep: Set<string>) {
  const { data } = await supabase.from('frango_media').select('path').eq('user_id', userId);
  const stale = (data ?? []).map((row) => row.path).filter((path) => !keep.has(path));
  if (!stale.length) return;
  await supabase.storage.from(BUCKET).remove(stale);
  await supabase.from('frango_media').delete().eq('user_id', userId).in('path', stale);
}

// Links temporários: a tela recebe uma URL que abre, sem expor o arquivo. O caminho fica guardado em `path`.
async function restorePhotoSources(value: unknown) {
  if (!Array.isArray(value)) return value;
  const photos = value as PhotoLike[];
  const paths = photos
    .map((photo) => (typeof photo?.src === 'string' && photo.src.startsWith(STORAGE_REF) ? photo.src.slice(STORAGE_REF.length) : null))
    .filter((path): path is string => Boolean(path));
  if (!paths.length) return photos;
  const signed = await supabase.storage.from(BUCKET).createSignedUrls(paths, 60 * 60 * 20);
  const byPath = new Map<string, string>();
  (signed.data ?? []).forEach((entry, index) => {
    const path = paths[index];
    if (entry?.signedUrl && path) byPath.set(path, entry.signedUrl);
  });
  return photos.map((photo) => {
    const src = photo?.src;
    if (typeof src === 'string' && src.startsWith(STORAGE_REF)) {
      const url = byPath.get(src.slice(STORAGE_REF.length));
      return { ...photo, src: url ?? '', path: src };
    }
    return photo;
  });
}

// Avisa a tela que um documento foi trocado por baixo (ex.: foto enviada virou link), sem marcar como mudança.
function announceReplaced(key: string) {
  window.dispatchEvent(new CustomEvent('frango-doc-replaced', { detail: { key } }));
}

/**
 * Busca da conta. Primeiro lê só a lista de documentos e quando cada um mudou; depois baixa só o que mudou
 * desde a última vez neste aparelho (ou tudo, com `full`). Fotos sempre vêm, porque os links expiram.
 */
export async function pullFromCloud(userId: string, isCurrent: () => boolean = () => true, options: { full?: boolean } = {}): Promise<PullResult> {
  const listed = await supabase.from('frango_docs').select('key, updated_at').eq('user_id', userId);
  if (listed.error) return { ok: false, wrote: 0, error: listed.error.message };
  const meta = readSyncMeta(userId);
  const unsynced = readUnsynced(localStorage);
  const byBase = new Map<string, { key: string; updated_at?: string | null }[]>();
  for (const row of listed.data ?? []) {
    const base = parseDocKey(row.key).base;
    if (!SYNC_KEYS.includes(base)) continue;
    if (parseDocKey(row.key).month !== null && !isMonthlyKey(base)) continue;
    byBase.set(base, [...(byBase.get(base) ?? []), row]);
  }
  const needed = [...byBase.entries()].filter(([base, rows]) =>
    options.full || base === 'photos' || unsynced.has(base) || ['null', '[]', '{}', '""'].includes(localStorage.getItem(storagePrefix + base) ?? 'null')
    || rows.some(row => meta.pulled[row.key] !== rowTime(row)));
  const keys = needed.flatMap(([, rows]) => rows.map(row => row.key));
  const fetched: CloudRow[] = [];
  for (let i = 0; i < keys.length; i += 60) {
    const part = await supabase.from('frango_docs').select('key, value, updated_at').eq('user_id', userId).in('key', keys.slice(i, i + 60));
    if (part.error) return { ok: false, wrote: 0, error: part.error.message };
    fetched.push(...((part.data ?? []) as CloudRow[]));
  }
  if (!isCurrent()) return { ok: false, wrote: 0, error: 'Conta alterada durante a busca.' };
  let wrote = 0;
  const merged: string[] = [];
  // Tombstones primeiro: exclusão feita em qualquer aparelho vale para
  // todas as listas baixadas nesta rodada, mesmo com cópia velha na conta.
  let deletedItems = readDeletedItems(localStorage);
  const orderedNeeded = [...needed].sort(([a], [b]) =>
    a === DELETED_ITEMS_KEY ? -1 : b === DELETED_ITEMS_KEY ? 1 : 0,
  );
  for (const [base] of orderedNeeded) {
    const rows = fetched.filter(row => parseDocKey(row.key).base === base);
    if (!rows.length) continue;
    let fromMonths = false;
    let value: unknown;
    if (isMonthlyKey(base)) {
      const resolved = resolveMonthly(base, rows.map(row => ({ ...row, value: decodeCloudValue(row.value) })));
      value = resolved.value; fromMonths = resolved.fromMonths;
    } else {
      const row = rows.find(r => r.key === base);
      if (!row) continue;
      const decoded = decodeCloudValue(row.value);
      value = base === 'photos' ? await restorePhotoSources(decoded) : decoded;
    }
    if (!isCurrent()) return { ok: false, wrote, error: 'Conta alterada durante a busca.' };
    // Formato errado vindo da conta entra normalizado, nunca cru.
    value = normalizeSyncValue(base, value);
    if (base === DELETED_ITEMS_KEY) {
      deletedItems = mergeDeletedItems(deletedItems, value);
      value = deletedItems;
    }
    // O que mudou aqui e ainda não subiu é juntado com a conta, nunca apagado pela busca.
    // Exceção: item com tombstone foi apagado de propósito e não ressuscita.
    const wasUnsynced = unsynced.has(base);
    const deletedIds = new Set(Object.keys(deletedItems[base] ?? {}));
    if (wasUnsynced && base !== DELETED_ITEMS_KEY) {
      try {
        const raw = localStorage.getItem(storagePrefix + base);
        if (raw !== null) {
          const local = normalizeSyncValue(base, JSON.parse(raw));
          value = mergeDoc(local, value, base === 'photos' ? photoPrefersRemote : undefined, deletedIds);
          merged.push(base);
        }
      } catch { /* cópia local ilegível: vale a da conta */ }
    }
    if (base !== DELETED_ITEMS_KEY && deletedIds.size) {
      const cleaned = withoutDeletedItems(base, value, deletedItems);
      // Lista da conta ainda tinha item apagado: marca para subir limpa.
      if (cleaned !== value && !wasUnsynced) markUnsynced(localStorage, [base]);
      value = cleaned;
    }
    value = normalizeSyncValue(base, value);
    try {
      localStorage.setItem(storagePrefix + base, JSON.stringify(value));
      wrote += 1;
    } catch {
      /* Aparelho sem espaço: o que já estava salvo continua valendo. */
      window.dispatchEvent(new CustomEvent('frango-storage-error'));
      continue;
    }
    for (const row of rows) meta.pulled[row.key] = rowTime(row);
    // Meses que vieram iguais da conta já estão "enviados": a próxima anotação só reenvia o mês dela.
    if (isMonthlyKey(base)) {
      for (const docKey of Object.keys(meta.sent)) if (parseDocKey(docKey).base === base) delete meta.sent[docKey];
      if (fromMonths && !wasUnsynced) for (const row of rows) {
        if (parseDocKey(row.key).month === null) continue;
        const items = decodeCloudValue(row.value);
        meta.sent[row.key] = fingerprint(JSON.stringify(Array.isArray(items) ? items : []));
      }
    }
  }
  saveSyncMeta(meta);
  return { ok: true, wrote, merged, fetched: keys.length };
}

export async function pushToCloud(userId: string, keys: string[]): Promise<PushResult> {
  const now = new Date().toISOString();
  const rows: { user_id: string; key: string; value: Json; updated_at: string }[] = [];
  const meta = readSyncMeta(userId);
  const sentNow: Record<string, string> = {};
  const covered: string[] = [];
  let photoError = '';
  let photoWriteBack: { raw: string; value: unknown } | null = null;
  for (const key of keys) {
    if (!SYNC_KEYS.includes(key)) continue;
    const raw = localStorage.getItem(storagePrefix + key);
    if (raw === null) continue;
    let value: unknown;
    try { value = normalizeSyncValue(key, JSON.parse(raw)); } catch { continue; }
    if (key !== DELETED_ITEMS_KEY) {
      value = withoutDeletedItems(key, value, readDeletedItems(localStorage));
      value = normalizeSyncValue(key, value);
    }
    if (isMonthlyKey(key) && Array.isArray(value)) {
      // Só os meses que mudaram sobem; sem mudança nenhuma, a chave já está em dia.
      for (const month of changedMonths(key, value, meta.sent)) {
        rows.push({ user_id: userId, key: month.docKey, value: encodeCloudValue(month.items) as Json, updated_at: now });
        sentNow[month.docKey] = month.fp;
      }
      covered.push(key);
      continue;
    }
    if (key === 'photos') {
      const hadNew = Array.isArray(value) && (value as PhotoLike[]).some(p => typeof p?.src === 'string' && p.src.startsWith('data:'));
      value = await uploadPhotos(userId, value);
      if (value && typeof value === 'object' && '__error' in value) {
        // Foto que não subiu não segura o resto dos registros.
        photoError = String((value as { __error: unknown }).__error);
        continue;
      }
      // Só apaga arquivos sem dono quando dá para conferir todas as fotos da lista.
      if (photosAllKnown(value)) await removeOrphanPhotos(userId, referencedPaths(value));
      value = value ?? [];
      if (hadNew) photoWriteBack = { raw, value };
    }
    if (key === 'consent' && value === true) {
      await supabase.from('consents').upsert(
        { user_id: userId, terms_version: TERMS_VERSION, accepted_at: new Date().toISOString() },
        { onConflict: 'user_id' },
      );
    }
    rows.push({ user_id: userId, key, value: encodeCloudValue(value) as Json, updated_at: now });
    covered.push(key);
  }
  if (!rows.length) {
    return photoError ? { ok: false, pushed: 0, pushedKeys: covered, error: photoError } : { ok: true, pushed: 0, pushedKeys: covered };
  }
  const { error } = await supabase.from('frango_docs').upsert(rows, { onConflict: 'user_id,key' });
  if (error) return { ok: false, pushed: 0, pushedKeys: [], error: error.message };
  const time = Date.parse(now);
  for (const row of rows) meta.pulled[row.key] = time;
  Object.assign(meta.sent, sentNow);
  saveSyncMeta(meta);
  // Foto enviada sai do aparelho: no lugar do arquivo pesado fica o link da conta.
  if (photoWriteBack && localStorage.getItem(storagePrefix + 'photos') === photoWriteBack.raw) {
    try {
      localStorage.setItem(storagePrefix + 'photos', JSON.stringify(await restorePhotoSources(photoWriteBack.value)));
      announceReplaced('photos');
    } catch { /* mantém a cópia local; tenta de novo no próximo envio */ }
  }
  const pushedKeys = covered;
  return photoError ? { ok: false, pushed: rows.length, pushedKeys, error: photoError } : { ok: true, pushed: rows.length, pushedKeys };
}

export function storageIsUsable() {
  try {
    localStorage.setItem(storagePrefix + 'write-test', 'true');
    localStorage.removeItem(storagePrefix + 'write-test');
    return true;
  } catch {
    return false;
  }
}
