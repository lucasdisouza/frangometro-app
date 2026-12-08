import { createFileRoute } from '@tanstack/react-router';
import { FrangoApp, pageHead } from '@/components/frangometro/app';
export const Route = createFileRoute('/perfil')({
 head: () => pageHead('Perfil', 'Seu projeto, suas preferências e seu jeito de cuidar de si.'),
 component: Page,
});
function Page() { return <FrangoApp page="perfil" />; }
