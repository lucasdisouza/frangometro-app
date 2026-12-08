import { useEffect, useState } from 'react';
import { usoDoApp } from '@/lib/uso.functions';
import type { Uso } from '@/lib/uso';

export function UsoContador() {
  const [uso, setUso] = useState<Uso | null>(null); const [error, setError] = useState('');
  useEffect(() => { let live = true; usoDoApp().then(r => { if (live) setUso(r); }).catch(() => { if (live) setError('Não consegui contar agora.'); }); return () => { live = false; }; }, []);
  if (error) return <p role="alert" className="e-auth-error">{error}</p>;
  if (!uso) return <p className="e-muted">Contando…</p>;
  const n = (v: number) => v.toLocaleString('pt-BR');
  return <div>
    <div className="ph-faq"><h3>Contas criadas</h3><p><strong>{n(uso.contas)}</strong></p></div>
    <div className="ph-faq"><h3>Contas com algo salvo nos últimos 7 dias</h3><p><strong>{n(uso.ativas7)}</strong></p></div>
    <div className="ph-faq"><h3>Contas com algo salvo nos últimos 30 dias</h3><p><strong>{n(uso.ativas30)}</strong></p></div>
    <p className="e-muted">Só contas. Quem usa sem conta guarda tudo no próprio aparelho e não entra nesta conta. Contado agora, {new Date(uso.contadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.</p>
  </div>;
}
