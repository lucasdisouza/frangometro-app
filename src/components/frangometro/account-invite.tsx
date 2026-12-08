import { Link } from '@tanstack/react-router';
import { Cloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCloud } from './cloud-provider';
import { useComplete } from './complete-state';
import { useFrango } from './state';
import { useLocalState } from './local-state';
import { shouldInviteAccount } from './account-invite-rules';

// Fica fora da sincronização: é só um lembrete deste aparelho.
export function AccountInvite() {
  const cloud = useCloud(); const c = useComplete(); const s = useFrango();
  const [dismissedAt, setDismissedAt, ready] = useLocalState<number | null>('convite-conta-fechado', null);
  const records = c.history.length + s.meals.length + (s.water > 0 ? 1 : 0);
  if (!ready || cloud.syncState !== 'sem-conta' || !shouldInviteAccount({ signedIn: Boolean(cloud.session), records, dismissedAt, now: Date.now() })) return null;
  return <aside className="account-invite" aria-label="Convite para criar conta">
    <p><Cloud aria-hidden="true" /><span>Seus registros estão só neste aparelho. Com uma conta grátis, eles ficam guardados se você trocar de celular ou limpar o navegador.</span></p>
    <div><Button asChild variant="app" size="touch"><Link to="/auth">Criar conta</Link></Button><Button variant="tool" size="touch" onClick={() => setDismissedAt(Date.now())}>Agora não</Button></div>
  </aside>;
}
