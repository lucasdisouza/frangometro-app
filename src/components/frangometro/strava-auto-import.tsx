import { useCallback, useEffect, useRef } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { readStrava, readStravaDetails, sportsStatus } from '@/lib/sports.functions';
import { stravaToImport } from '@/lib/sports-rules';
import { useCloud } from './cloud-provider';
import { useComplete } from './complete-state';
import { useJournal } from './journal-state';
import { restoreActivity } from './activity-edit-rules';

export type StravaImportResult = { added: number; error: string | null };

/** Traz as atividades novas do Strava (qualquer esporte: caminhada, corrida, patinação...) para o diário, sem repetir o que já existe. */
export function useStravaImport(): (opts?: { manual?: boolean }) => Promise<StravaImportResult> {
  const cloud = useCloud(); const c = useComplete(); const j = useJournal();
  const statusFn = useServerFn(sportsStatus); const readFn = useServerFn(readStrava); const detailFn = useServerFn(readStravaDetails);
  const latest = useRef({ records: j.records, history: c.history, setRecords: j.setRecords });
  latest.current = { records: j.records, history: c.history, setRecords: j.setRecords };
  const busy = useRef(false); const last = useRef(0);
  const userId = cloud.session?.user.id;
  return useCallback(async ({ manual = false } = {}) => {
    if (!userId) return { added: 0, error: 'Entre na sua conta para sincronizar.' };
    if (busy.current || (!manual && Date.now() - last.current < 60_000)) return { added: 0, error: null };
    busy.current = true; last.current = Date.now();
    try {
      const status = await statusFn();
      if (!status.strava) return { added: 0, error: 'Strava não conectado. Conecte em Perfil.' };
      const result = await readFn({ data: { page: 1 } });
      if (result.error) return { added: 0, error: result.error };
      const { records, history, setRecords } = latest.current;
      const rows = stravaToImport(records as (typeof records[number] & { legacyId?: string })[], result.activities, history);
      if (!rows.length) return { added: 0, error: null };
      // A lista do Strava não traz calorias: busca o detalhe das novas (até 8) para não ficar tudo em branco.
      try {
        const details = await detailFn({ data: { ids: rows.filter(r => r.kcal === null).slice(0, 8).map(r => r.id) } });
        for (const r of rows) { const d = details[r.id]; if (d && d.kcal !== null) r.kcal = d.kcal; }
      } catch { /* segue sem calorias; aparece como estimativa */ }
      const importId = crypto.randomUUID();
      setRecords(v => [...v, ...rows.map(a => ({ id: crypto.randomUUID(), legacyId: a.id, importId, at: a.at, kind: 'activity' as const, name: a.name, value: a.minutes, unit: 'min', source: 'registro manual' as const, details: JSON.stringify({ kcal: a.kcal, distance: a.distanceKm, provider: a.source, externalId: a.id, sport: a.sport }) }))]);
      return { added: rows.length, error: null };
    } catch (error) {
      return { added: 0, error: error instanceof Error ? error.message : 'Não consegui falar com o Strava.' };
    } finally { busy.current = false; }
  }, [userId, statusFn, readFn, detailFn]);
}

/** Traz de volta uma atividade ocultada e tenta atualizar duração e calorias com o que o Strava tem agora. */
export function useStravaRestore(): (id: string) => Promise<string> {
  const j = useJournal(); const readFn = useServerFn(readStrava); const detailFn = useServerFn(readStravaDetails);
  const latest = useRef(j.records); latest.current = j.records;
  return useCallback(async (id: string) => {
    const rec = latest.current.find(r => r.id === id) as ((typeof j.records)[number] & { legacyId?: string }) | undefined;
    const ext = rec?.legacyId ?? '';
    let fresh: { minutes?: number; kcal?: number | null } | undefined;
    try {
      const list = await readFn({ data: { page: 1 } });
      const a = list.activities?.find(x => x.id === ext);
      if (a) {
        fresh = { minutes: a.minutes, kcal: a.kcal };
        if (a.kcal === null) { const d = await detailFn({ data: { ids: [a.id] } }); if (d[a.id]?.kcal != null) fresh.kcal = d[a.id]!.kcal; }
      }
    } catch { /* sem rede: só desfaz a ocultação */ }
    j.setRecords(v => restoreActivity(v, id, fresh));
    return fresh ? 'Atividade de volta, com duração e calorias atualizadas do Strava.' : 'Atividade de volta (não consegui atualizar os valores agora).';
  }, [readFn, detailFn, j.setRecords]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function StravaAutoImport() {
  const run = useStravaImport();
  const runRef = useRef(run); runRef.current = run;
  useEffect(() => {
    void runRef.current();
    const onVisible = () => { if (document.visibilityState === 'visible') void runRef.current(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [run]);
  return null;
}
