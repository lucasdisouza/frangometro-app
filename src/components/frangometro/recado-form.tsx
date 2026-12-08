import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { sendRecado, listRecados } from '@/lib/recados.functions';
import type { Recado } from '@/lib/recados';

/** Recado direto pelo app, sem expor e-mail. Funciona com ou sem conta. */
export function RecadoForm({ onSent }: { onSent?: () => void }) {
  const [texto, setTexto] = useState(''); const [contato, setContato] = useState('');
  const [state, setState] = useState<'' | 'enviando' | 'ok'>(''); const [error, setError] = useState('');
  if (state === 'ok') return <section><p className="e-muted" role="status">Recado enviado. Obrigado por ajudar a melhorar o Frangômetro!</p><Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => { setState(''); setTexto(''); onSent?.(); }}>Fechar</Button></section>;
  return <section>
    <p className="e-muted">Conte o que deu errado, o que achou confuso ou o que faltou. Só o responsável pelo app lê. Não escreva senhas, códigos nem dados de saúde.</p>
    <label className="e-field">Seu recado<textarea rows={5} maxLength={1500} value={texto} onChange={e => setTexto(e.target.value)} placeholder="Ex.: no Treino, o botão de descanso não apareceu" /></label>
    <label className="e-field">Nome ou contato para resposta (opcional)<input maxLength={120} value={contato} onChange={e => setContato(e.target.value)} placeholder="Opcional" /></label>
    {error && <p role="alert" className="e-auth-error">{error}</p>}
    <Button variant="app" size="touch" className="e-wide" disabled={texto.trim().length < 3 || state === 'enviando'} onClick={async () => {
      setState('enviando'); setError('');
      try { await sendRecado({ data: { texto, contato: contato || undefined, tela: 'perfil' } }); setState('ok'); }
      catch (e) { setState(''); setError(e instanceof Error && e.message ? e.message : 'Não consegui enviar agora. Tente de novo mais tarde.'); }
    }}>{state === 'enviando' ? 'Enviando…' : 'Enviar recado'}</Button>
  </section>;
}

/** Só para a conta dona: lê os recados recebidos. */
export function RecadosRecebidos() {
  const [list, setList] = useState<Recado[] | null>(null); const [error, setError] = useState('');
  useEffect(() => { let live = true; listRecados().then(r => { if (live) setList(r.recados); }).catch(() => { if (live) setError('Não consegui abrir os recados agora.'); }); return () => { live = false; }; }, []);
  if (error) return <p role="alert" className="e-auth-error">{error}</p>;
  if (!list) return <p className="e-muted">Carregando…</p>;
  if (!list.length) return <p className="e-muted">Nenhum recado ainda.</p>;
  return <div>{list.map((r, i) => <div key={i} className="ph-faq"><h3>{r.em ? new Date(r.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'Sem data'}{r.contato ? ` · ${r.contato}` : ''}</h3><p style={{ whiteSpace: 'pre-wrap' }}>{r.texto}</p></div>)}</div>;
}
