import { useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Info, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageDeck } from './page-deck';

export function InfoText({children}:{children:ReactNode}) {
 const [open,setOpen]=useState(false);
 return <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Trigger asChild><Button variant="tool" size="touch" className="info-trigger" aria-label="Informações" title="Informações"><Info/></Button></Dialog.Trigger><Dialog.Portal><Dialog.Overlay className="e-overlay info-overlay"/><Dialog.Content className="e-sheet paged-sheet info-sheet" aria-describedby={undefined}><Dialog.Title>Informações</Dialog.Title><Dialog.Close asChild><Button variant="tool" size="touch" className="e-close" aria-label="Fechar"><X/></Button></Dialog.Close><PageDeck><div className="info-copy">{children}</div></PageDeck></Dialog.Content></Dialog.Portal></Dialog.Root>;
}