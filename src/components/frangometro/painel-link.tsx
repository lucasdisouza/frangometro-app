import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useLocalState } from './local-state';
import { newPainelToken, sha256Hex } from '@/lib/painel-resumo';

// "Vincular ao Painel": gera um token pessoal de leitura. O app guarda só o hash; o token aparece uma vez.
export function PainelLink({ signedIn }: { signedIn: boolean }) {
  const [link, setLink] = useLocalState<{ hash: string; at: string } | null>('painel-link', null);
  const [token, setToken] = useState(''); const [copied, setCopied] = useState(false);
  async function generate() {
    const t = newPainelToken();
    setLink({ hash: await sha256Hex(t), at: new Date().toISOString() });
    setToken(t); setCopied(false);
  }
  if (!signedIn) return <p className="e-note">Entre na conta para vincular ao Painel.</p>;
  return <div className="ph-screen">
    <p className="e-note">O Painel Lucas Quest só lê um resumo diário (refeições, kcal, água, peso, treinos). Nada é enviado nem alterado pelo Painel.</p>
    <p className="e-note">{link ? `Vínculo ativo desde ${new Date(link.at).toLocaleDateString('pt-BR')}.` : 'Nenhum vínculo ativo.'}</p>
    <Button variant="tool" size="touch" className="e-wide e-outline" onClick={generate}>{link ? 'Gerar novo código (revoga o anterior)' : 'Vincular ao Painel'}</Button>
    {link && <Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => { setLink(null); setToken(''); }}>Desvincular</Button>}
    {token && <><label className="e-field">Código (aparece só agora)<input readOnly value={token} onFocus={e => e.currentTarget.select()} /></label>
      <Button variant="app" size="touch" className="e-wide" onClick={async () => { try { await navigator.clipboard.writeText(token); setCopied(true); } catch { /* copie manualmente */ } }}>{copied ? 'Copiado' : 'Copiar código'}</Button></>}
  </div>;
}
