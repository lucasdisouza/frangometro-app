import { createFileRoute } from '@tanstack/react-router';
import { FrangoApp, pageHead } from '@/components/frangometro/app';
export const Route = createFileRoute('/comer')({
 head: () => pageHead('Comer', 'Registre sua alimentação sem culpa e sem complicação.'),
 component: Page,
});
function Page() { return <FrangoApp page="comer" />; }
