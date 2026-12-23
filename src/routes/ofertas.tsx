import { createFileRoute } from '@tanstack/react-router';
import { FrangoApp, pageHead } from '@/components/frangometro/app';
export const Route = createFileRoute('/ofertas')({
 head: () => pageHead('Loja do Frango', 'Whey, suplemento e acessório fitness com preço conferido e cupom quando tem. Comprar pelo link do Lucas não custa mais.'),
 component: Page,
});
function Page() { return <FrangoApp page="ofertas" />; }
