import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

// Pop-up centralizado e curto: confirmações e escolhas rápidas. Um único X claro.
export function PopDialog({ title, open, close, children }: { title: string; open: boolean; close: () => void; children: React.ReactNode }) {
  return <Dialog.Root open={open} onOpenChange={v => { if (!v) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="e-overlay" />
      <Dialog.Content className="e-pop" aria-describedby={undefined}>
        <div className="e-pop-head"><Dialog.Title>{title}</Dialog.Title><Dialog.Close className="e-pop-x" aria-label="Fechar"><X /></Dialog.Close></div>
        <div className="e-pop-body">{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
