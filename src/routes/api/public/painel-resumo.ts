import { createFileRoute } from '@tanstack/react-router';

// Leitura somente do resumo diário para o Painel. Exige token pessoal (gerado no app, só o hash fica guardado).
export const Route = createFileRoute('/api/public/painel-resumo')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
        if (!/^fp_[0-9a-f]{48}$/.test(token)) return new Response('Unauthorized', { status: 401 });
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { sha256Hex, PAINEL_LINK_KEY, buildResumo, buildRefeicoes, buildSessoes } = await import('@/lib/painel-resumo');
        type ResumoMeal = import('@/lib/painel-resumo').ResumoMeal; type ResumoRecord = import('@/lib/painel-resumo').ResumoRecord; type ResumoWorkout = import('@/lib/painel-resumo').ResumoWorkout;
        const hash = await sha256Hex(token);
        const link = await supabaseAdmin.from('frango_docs').select('user_id').eq('key', PAINEL_LINK_KEY).eq('value->>hash', hash).limit(1).maybeSingle();
        if (link.error || !link.data) return new Response('Unauthorized', { status: 401 });
        // Só contas da lista privada (servidor) podem ler; qualquer outra recebe 403, mesmo com token válido.
        const { isPrivateUser } = await import('@/lib/private-access');
        const owner = await supabaseAdmin.auth.admin.getUserById(link.data.user_id);
        if (owner.error || !owner.data?.user || !isPrivateUser({ id: owner.data.user.id, email: owner.data.user.email }, process.env['PRIVATE_FEATURE_USERS'])) return new Response('Forbidden', { status: 403 });
        const url = new URL(request.url);
        // Diário, refeições e treinos ficam divididos por mês na conta; o documento antigo inteiro ainda vale enquanto não houver meses.
        const { MONTHLY_KEYS, monthDocKey, monthsCovering, resolveMonthly } = await import('@/lib/doc-months');
        const daysAsked = Math.min(31, Math.max(1, Number(url.searchParams.get('dias')) || 14));
        // Metas: lidas do app; o progresso precisa do histórico desde o início da meta mais antiga ainda ativa.
        const { buildMetas, metasDays, todayIn } = await import('@/lib/painel-metas');
        const goalsDoc = await supabaseAdmin.from('frango_docs').select('value').eq('user_id', link.data.user_id).eq('key', 'goals').maybeSingle();
        const goalsValue = goalsDoc.data?.value ?? []; const today = todayIn();
        const monthKeys = MONTHLY_KEYS.flatMap(k => monthsCovering(Math.max(daysAsked, metasDays(goalsValue, today))).map(m => monthDocKey(k, m)));
        const docs = await supabaseAdmin.from('frango_docs').select('key, value, updated_at').eq('user_id', link.data.user_id).in('key', [...MONTHLY_KEYS, ...monthKeys, 'slots', 'custom-exercises', 'profile', 'metrics']);
        if (docs.error) return Response.json({ ok: false }, { status: 503 });
        const rows = docs.data ?? [];
        const by: Record<string, unknown> = Object.fromEntries(rows.map(r => [r.key, r.value]));
        for (const k of MONTHLY_KEYS) by[k] = resolveMonthly(k, rows).value;
        const lib = [...(await import('@/data/exercicios.json')).default, ...(await import('@/data/exercicios-extra.json')).default] as { id: string; nome: string }[];
        const names: Record<string, string> = Object.fromEntries(lib.map(e => [e.id, e.nome]));
        if (Array.isArray(by['custom-exercises'])) for (const e of by['custom-exercises'] as { id?: string; name?: string; nome?: string }[]) if (e?.id) names[e.id] = e.name ?? e.nome ?? e.id;
        const days = daysAsked;
        const body = { ok: true, geradoEm: new Date().toISOString(), dias: buildResumo(Array.isArray(by['records']) ? (by['records'] as ResumoRecord[]).filter(Boolean) : [], Array.isArray(by['history']) ? (by['history'] as ResumoWorkout[]).filter(Boolean) : [], days), refeicoes: buildRefeicoes(Array.isArray(by['meals']) ? (by['meals'] as ResumoMeal[]) : [], days), sessoes: buildSessoes(Array.isArray(by['history']) ? (by['history'] as never[]) : [], names, days), slots: Array.isArray(by['slots']) ? by['slots'] : [], metas: (() => {
          const prof = (by['profile'] ?? {}) as { calories?: number; protein?: number; water?: number };
          const metrics = Array.isArray(by['metrics']) ? (by['metrics'] as { id: string; name: string; side?: string }[]) : [];
          try {
            return buildMetas(goalsValue, { records: Array.isArray(by['records']) ? (by['records'] as never[]).filter(Boolean) : [], workouts: Array.isArray(by['history']) ? (by['history'] as never[]).filter(Boolean) : [], meals: Array.isArray(by['meals']) ? (by['meals'] as never[]).filter(Boolean) : [],
              profile: { calories: Number(prof.calories) || 0, protein: Number(prof.protein) || 0, water: Number(prof.water) || 0 }, weightNow: null, exerciseNames: new Map(Object.entries(names)),
              metricNames: new Map(metrics.filter(m => m?.id).map(m => [m.id, !m.side || m.side === 'Sem lado' ? m.name : `${m.name} ${m.side.toLowerCase()}`])) }, today);
          } catch { return []; }
        })() };
        return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
      },
    },
  },
});
