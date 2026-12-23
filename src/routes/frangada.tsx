import { createFileRoute } from '@tanstack/react-router';
import { FrangoApp, pageHead } from '@/components/frangometro/app';
export const Route = createFileRoute('/frangada')({
 head: () => pageHead('Frangada', 'Feed de amigos, grupos e ranking de constância. Check-in com foto, só pra quem você aceitar.'),
 component: Page,
});
function Page() { return <FrangoApp page="frangada" />; }
