import { useEffect, useState } from 'react';
import { getPrivateAccess } from '@/lib/private-access.functions';
import { useCloud } from './cloud-provider';

// true só se o servidor confirmar que esta conta pode ver os recursos privados. Sem conta ou com erro = false.
export function usePrivateAccess(): boolean {
  const { session } = useCloud(); const uid = session?.user.id ?? '';
  const [state, setState] = useState<{ uid: string; ok: boolean }>({ uid: '', ok: false });
  useEffect(() => {
    if (!uid) return;
    let live = true;
    getPrivateAccess().then(r => { if (live) setState({ uid, ok: r.allowed === true }); }).catch(() => { if (live) setState({ uid, ok: false }); });
    return () => { live = false; };
  }, [uid]);
  return Boolean(uid) && state.uid === uid && state.ok;
}
