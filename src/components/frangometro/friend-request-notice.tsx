import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getIncomingFriendRequestNotice } from '@/lib/social.functions';
import { useCloud } from './cloud-provider';

// Pedido de amizade não fica escondido dentro da Granja: selo na aba de
// baixo + faixa no app. Push (app fechado) sai do servidor ao pedir/aceitar;
// aqui é a rede de segurança para quem não ativou notificações no aparelho.
type Notice = { count: number; latestAt: string | null };
const NoticeContext = createContext<Notice>({ count: 0, latestAt: null });
export const FRIEND_REQUEST_REFRESH_EVENT = 'frango-friend-requests-refresh';
const DISMISSED_KEY = 'frangometro:pedido-amizade-visto';

export function FriendRequestNoticeProvider({ children }: { children: ReactNode }) {
  const cloud = useCloud();
  const [notice, setNotice] = useState<Notice>({ count: 0, latestAt: null });

  const refresh = useCallback(async () => {
    if (!cloud.session || document.hidden) return;
    try {
      const next = await getIncomingFriendRequestNotice();
      setNotice({ count: next.count ?? 0, latestAt: next.latestAt ?? null });
    } catch { /* sem rede/sessão: selo some, Granja continua sendo a fonte */ }
  }, [cloud.session]);

  useEffect(() => {
    if (!cloud.session) { setNotice({ count: 0, latestAt: null }); return; }
    void refresh();
    const timer = setInterval(() => void refresh(), 60_000);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    window.addEventListener(FRIEND_REQUEST_REFRESH_EVENT, onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener(FRIEND_REQUEST_REFRESH_EVENT, onVisible);
    };
  }, [cloud.session, refresh]);

  return <NoticeContext.Provider value={notice}>{children}</NoticeContext.Provider>;
}

export function GranjaNavBadge() {
  const { count } = useContext(NoticeContext);
  if (!count) return null;
  return <span className="granja-nav-badge" aria-label={`${count} ${count === 1 ? 'pedido de amizade' : 'pedidos de amizade'}`}>
    {count > 9 ? '9+' : count}
  </span>;
}

export function FriendRequestBanner({ page }: { page: string }) {
  const { count, latestAt } = useContext(NoticeContext);
  const [dismissed, setDismissed] = useState('');
  const key = latestAt ? `${latestAt}:${count}` : '';
  useEffect(() => {
    try { setDismissed(localStorage.getItem(DISMISSED_KEY) ?? ''); } catch { setDismissed(''); }
  }, [key]);
  if (!count || page === 'frangada' || dismissed === key) return null;
  const dismiss = () => {
    try { localStorage.setItem(DISMISSED_KEY, key); } catch { /* só nesta sessão */ }
    setDismissed(key);
  };
  return <aside className="in-app-banner friend-request-banner" role="status" aria-label="Pedido de amizade">
    <p><span className="e-label">GRANJA</span>
      {count === 1 ? 'Alguém quer ser seu amigo no Frangômetro.' : `${count} pessoas querem ser suas amigas no Frangômetro.`}
    </p>
    <div className="action-row">
      <Button asChild variant="app" size="touch"><Link to="/frangada"><UserPlus />Ver pedido</Link></Button>
      <Button variant="tool" size="touch" className="e-outline" onClick={dismiss}>Agora não</Button>
    </div>
  </aside>;
}
