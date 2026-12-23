import { createFileRoute } from '@tanstack/react-router';
import { FrangoApp, pageHead } from '@/components/frangometro/app';
export const Route = createFileRoute('/frangada')({
 head: () => pageHead('Granja', 'Feed de amigos, grupos e desafios de constância no Frangômetro. Check-in com foto, só pra quem você aceitar.'),
 component: Page,
});
function Page() { return <FrangoApp page="frangada" />; }
