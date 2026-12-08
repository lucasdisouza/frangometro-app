import { createFileRoute } from '@tanstack/react-router';
import { FrangoApp, pageHead } from '@/components/frangometro/app';
export const Route = createFileRoute('/evolucao')({
 head: () => pageHead('Evolução', 'Acompanhe peso, medidas e seu progresso no próprio ritmo.'),
 component: Page,
});
function Page() { return <FrangoApp page="evolucao" />; }
