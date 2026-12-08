import { createFileRoute } from '@tanstack/react-router';
import { FrangoApp, pageHead } from '@/components/frangometro/app';
export const Route = createFileRoute('/treino')({
 head: () => pageHead('Treino', 'Registre séries, consulte suas rotinas e acompanhe o histórico do seu plano de treino.'),
 component: Page,
});
function Page() { return <FrangoApp page="treino" />; }
