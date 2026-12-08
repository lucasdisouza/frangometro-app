import { createFileRoute, Link } from '@tanstack/react-router';
import { shareMeta } from '@/lib/share-meta';
import { Button } from '@/components/ui/button';
import { PageDeck } from '@/components/frangometro/page-deck';
import { PrivacyText } from '@/components/frangometro/privacy-notices';

export const Route = createFileRoute('/termos')({
  head: () => ({ meta: [
    { title: 'Termos, privacidade e segurança · Frangômetro' },
    { name: 'description', content: 'Cuidados com sua conta, seus registros pessoais e os limites de segurança do Frangômetro.' },
    { property: 'og:title', content: 'Termos e segurança · Frangômetro' },
    { property: 'og:description', content: 'Informações sobre acesso, privacidade e proteção dos registros.' },
    { property: 'og:type', content: 'website' },
      ...shareMeta,
  ] }),
  component: () => <div className="electric-app e-auth"><header className="e-header"><Link to="/" className="e-wordmark">FRANGÔMETRO</Link><Button asChild variant="tool" size="touch"><Link to="/auth">Voltar</Link></Button></header><main className="e-auth-main"><section><h1>Termos e privacidade.</h1><PageDeck><PrivacyText/></PageDeck></section></main></div>,
});