import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Tag, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { storagePrefix } from './local-state';
import {
  lojaAvisoDoDia, shouldShowLojaReminder, type LojaReminderState,
} from '@/lib/loja-avisos';

// Lembrete discreto da Loja do Frango fora da aba Loja. Regras anti-spam em
// @/lib/loja-avisos: no máximo 1x a cada 3 dias, dispensar silencia por 14
// dias, visitar a Loja silencia por 7, nunca durante treino nem no primeiro
// dia. Estado só no aparelho; nada disso sai daqui.
const KEY = `${storagePrefix}loja-aviso`;

function readState(): LojaReminderState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw) as Partial<LojaReminderState>;
      return {
        firstSeenAt: typeof v.firstSeenAt === 'number' ? v.firstSeenAt : null,
        lastShownAt: typeof v.lastShownAt === 'number' ? v.lastShownAt : null,
        dismissedAt: typeof v.dismissedAt === 'number' ? v.dismissedAt : null,
        visitedLojaAt: typeof v.visitedLojaAt === 'number' ? v.visitedLojaAt : null,
      };
    }
  } catch { /* estado quebrado vira estado novo, sem derrubar a tela */ }
  return { firstSeenAt: null, lastShownAt: null, dismissedAt: null, visitedLojaAt: null };
}

function writeState(state: LojaReminderState) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* sem storage, sem lembrete repetido na sessão */ }
}

export function LojaAvisoBanner({ page, workoutActive }: { page: string; workoutActive: boolean }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const now = Date.now();
    const state = readState();
    if (state.firstSeenAt === null) {
      writeState({ ...state, firstSeenAt: now });
      return;
    }
    if (shouldShowLojaReminder(state, { now, page, workoutActive })) {
      writeState({ ...state, lastShownAt: now });
      setVisible(true);
    }
  }, [page, workoutActive]);

  if (!visible) return null;

  const dismiss = () => {
    writeState({ ...readState(), dismissedAt: Date.now() });
    setVisible(false);
  };
  const visit = () => {
    writeState({ ...readState(), visitedLojaAt: Date.now() });
    setVisible(false);
  };

  return (
    <aside className="in-app-banner loja-aviso" role="status" aria-label="Loja do Frango">
      <p>
        <span className="e-label"><Tag aria-hidden="true" /> LOJA DO FRANGO</span>
        {lojaAvisoDoDia(Date.now())}
      </p>
      <div className="action-row">
        <Button asChild variant="app" size="touch" onClick={visit}>
          <Link to="/ofertas">Ver ofertas</Link>
        </Button>
        <Button variant="tool" size="touch" className="e-outline" onClick={dismiss} aria-label="Dispensar aviso da Loja">
          <X aria-hidden="true" /> Agora não
        </Button>
      </div>
    </aside>
  );
}
