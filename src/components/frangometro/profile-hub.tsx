import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Bell, ChevronRight, Users, CircleHelp, Cloud, Database, Info, LogOut, MessageCircle, Palette, PlugZap, RefreshCw, ShieldCheck, Sparkles, Target, User, Utensils, Scale, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from './electric-parts';
import { ProgressButton } from './animacoes';
import { InfoText } from './info-text';
import { useComplete } from './complete-state';
import { useJournal } from './journal-state';
import { useFrango } from './state';
import { useCloud } from './cloud-provider';
import { activeMealSlots } from './meal-schedule';
import { ProfilePhotoButton } from './avatar';
import { ThemePicker, themeOptions, type ThemePref } from './theme-mode';
import { PapoPreferences } from './rael-chat';
import { GeminiSettings } from './gemini-settings';
import { RaelAnswers } from './rael-answers';
import { BaseDataEditor } from './personal-targets';
import { HevyImport } from './hevy-import';
import { LegacyImport } from './legacy-import';
import { InstallGuide } from './reminders-settings';
import { PrivacyText } from './privacy-notices';
import { exportLocalData, restoreLocalData } from './local-state';
import { PainelLink } from './painel-link';
import { usePrivateAccess } from './use-private-access';
import { RecadoForm, RecadosRecebidos } from './recado-form';
import { UsoContador } from './uso-contador';
import { motivoOptions, registroOptions } from './onboarding-draft-rules';

// Perfil em grupos: cada linha tem ícone, título curto, valor atual e seta. A edição acontece dentro de cada tela.
export function Row({ icon, title, value, onClick, to, href }: { icon: ReactNode; title: string; value?: string; onClick?: () => void; to?: string; href?: string }) {
  const body = <><i className="ph-icon" aria-hidden="true">{icon}</i><span className="ph-title">{title}</span>{value ? <span className="ph-value">{value}</span> : null}<ChevronRight className="ph-arrow" aria-hidden="true" /></>;
  if (to) return <Link to={to} className="ph-row">{body}</Link>;
  if (href) return <a href={href} className="ph-row">{body}</a>;
  return <button type="button" className="ph-row" onClick={onClick}>{body}</button>;
}
export function Group({ title, children }: { title: string; children: ReactNode }) { return <section className="ph-group" aria-label={title}><h2 className="ph-group-title">{title}</h2><div className="ph-card">{children}</div></section>; }

type Screen = '' | 'conta' | 'dados-pessoais' | 'copia' | 'rael' | 'aparencia' | 'ajuda' | 'sobre';
const TITLES: Record<Exclude<Screen, ''>, string> = { conta: 'Conta e salvamento', 'dados-pessoais': 'Meus dados', copia: 'Cópia e importação', rael: 'Rael e inteligência artificial', aparencia: 'Aparência', ajuda: 'Ajuda', sobre: 'Sobre e termos' };
const FAQ = [['Meus dados estão seguros?', 'Com a conta ativa, seus registros também ficam guardados na nuvem, e cada pessoa enxerga apenas os próprios. Neste aparelho eles continuam salvos para funcionar sem internet. Sem conta, ficam só neste navegador: faça uma cópia antes de limpar os dados do site.'], ['Preciso registrar tudo?', 'Não. Refeições, medidas, fotos e objetivos são opcionais.'], ['Posso continuar o treino depois?', 'Sim. O treino em andamento fica guardado neste aparelho até você finalizar ou descartar.']] as const;

export function ProfileHub({ open, themePref, setThemePref, fallbackImg, testMode }: { testMode: boolean; open: (name: string) => void; themePref: ThemePref; setThemePref: (v: ThemePref) => void; fallbackImg: string }) {
  const c = useComplete(); const j = useJournal(); const s = useFrango(); const cloud = useCloud(); const privateAccess = usePrivateAccess();
  const [screen, setScreen] = useState<Screen>(''); const [sub, setSub] = useState(''); const [error, setError] = useState('');
  const [perm, setPerm] = useState('');
  useEffect(() => { setPerm('Notification' in window ? Notification.permission : 'unsupported'); }, []);
  const sync = { 'sem-conta': 'Salvo neste aparelho', buscando: 'Buscando…', 'em-dia': 'Tudo salvo', enviando: 'Salvando…', erro: 'Não salvou' }[cloud.syncState];
  const name = c.profile.name.trim() === 'você' ? '' : c.profile.name.trim(); // 'você' é só o valor inicial, não um nome
  const slots = activeMealSlots(j.slots).length;
  const themeName = themeOptions.find(o => o.id === themePref)?.name ?? '';
  const close = () => { setScreen(''); setSub(''); setError(''); };
  const goBase = () => setSub('Dados base');
  return <div className="ph">
    <section className="ph-head" aria-label="Seu perfil">
      <span className="e-profile-icon"><ProfilePhotoButton fallback={fallbackImg} size={72} /></span>
      <div className="ph-id"><h2>{name || 'Seu nome'}</h2><p className="ph-mail">{cloud.session ? cloud.email : 'Você não entrou'}</p><p className="ph-sync" data-state={cloud.syncState}><i aria-hidden="true" />{sync}</p></div>
    </section>

    <Group title="Conta">
      <Row icon={<User />} title="Meus dados" value={name || 'Seu nome'} onClick={() => setScreen('dados-pessoais')} />
      <Row icon={<Cloud />} title={cloud.session ? 'Conta e salvamento' : 'Entrar na conta'} value={cloud.session ? sync : 'Não entrou'} onClick={() => setScreen('conta')} />
    </Group>
    <Group title="Amigos">
      <Row icon={<Users />} title="Granja" value="Feed, grupos e desafios" to="/frangada" />
      <Row icon={<Tag />} title="Loja do Frango" value="Whey e suplemento com preço conferido" to="/ofertas" />
    </Group>
    <Group title="Metas e objetivos">
      <Row icon={<Target />} title="Metas diárias" value={`${Number(c.profile.calories).toLocaleString('pt-BR')} kcal`} onClick={() => open('Metas diárias')} />
      <Row icon={<Scale />} title="Metas do corpo" value="Peso e medidas" onClick={() => open('Metas corporais')} />
      <Row icon={<Utensils />} title="Refeições do dia" value={`${slots} por dia`} onClick={() => open('Minhas refeições')} />
    </Group>
    <Group title="Treino e aplicativos">
      <Row icon={<PlugZap />} title="Strava e Hevy" onClick={() => open('Aplicativos conectados')} />
    </Group>
    <Group title="Avisos">
      <Row icon={<Bell />} title="Notificações" value={perm === 'granted' ? 'Permitidas' : perm === 'denied' ? 'Bloqueadas' : 'Desligadas'} onClick={() => open('Lembretes')} />
    </Group>
    <Group title="Dados">
      <Row icon={<Database />} title="Cópia e importação" value="Exportar" onClick={() => setScreen('copia')} />
      <Row icon={<ShieldCheck />} title="Privacidade" value="Apagar dados" onClick={() => open('Privacidade')} />
    </Group>
    <Group title="App">
      <Row icon={<Palette />} title="Aparência" value={themeName} onClick={() => setScreen('aparencia')} />
      <Row icon={<MessageCircle />} title="Rael e IA" onClick={() => setScreen('rael')} />
    </Group>
    <Group title="Sobre">
      <Row icon={<Sparkles />} title="Novidades do Rael" value="Ver as últimas" onClick={() => window.dispatchEvent(new CustomEvent('frango-novidades-abrir'))} />
      <Row icon={<CircleHelp />} title="Ajuda" onClick={() => setScreen('ajuda')} />
      <Row icon={<Info />} title="Sobre e termos" onClick={() => setScreen('sobre')} />
    </Group>

    <Sheet title={screen ? TITLES[screen] : ''} open={screen !== ''} close={close}>
      {screen === 'conta' && <div className="ph-screen">{cloud.session
        ? <><div className="ph-field"><span className="e-label">E-MAIL</span><strong className="ph-mail">{cloud.email}</strong></div><p className="ph-status" data-state={cloud.syncState}><i aria-hidden="true" />{sync}</p>
          <ProgressButton onAction={() => cloud.syncNow()}><RefreshCw />Salvar agora</ProgressButton>
          <Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => { void cloud.signOut(); close(); }}><LogOut />Sair da conta</Button></>
        : <><InfoText>Você não entrou. Seus registros ficam só neste aparelho e somem se o histórico do navegador for limpo.</InfoText><Button asChild variant="app" size="touch" className="e-wide"><Link to="/auth"><Cloud />Entrar ou criar conta</Link></Button></>}
        {cloud.lastError && <p className="e-auth-error" role="alert">{cloud.lastError}</p>}</div>}
      {screen === 'dados-pessoais' && <div className="ph-screen">
        <label className="e-field">Seu nome<input value={name} placeholder="Seu nome" onChange={e => c.setProfile({ ...c.profile, name: e.target.value })} /></label>
        <Row icon={<User />} title="Altura, peso e rotina" onClick={goBase} />
        <fieldset className="section-space"><legend className="e-label">O que te traz pra granja</legend>
          {motivoOptions.map(m => <label key={m} className="c-checkbox"><input type="checkbox" checked={c.extras.motivos.includes(m)} onChange={e => c.setExtras({ ...c.extras, motivos: e.target.checked ? [...c.extras.motivos, m] : c.extras.motivos.filter(x => x !== m) })} />{m}</label>)}
        </fieldset>
        <label className="e-field">Como prefere registrar<select value={c.extras.registro} onChange={e => c.setExtras({ ...c.extras, registro: e.target.value })}><option value="">Sem preferência</option>{registroOptions.map(r => <option key={r} value={r}>{r}</option>)}</select></label>
        <label className="e-field">Come mais no fim de semana?<select value={c.extras.fds} onChange={e => c.setExtras({ ...c.extras, fds: e.target.value })}><option value="">Prefiro não dizer</option><option value="Sim">Sim</option><option value="Não">Não</option></select></label>
        <p className="e-muted">O Rael usa isso para te cobrar do seu jeito, e a preferência de registro abre a tela de refeição no seu modo.</p>
        {testMode&&<label className="c-checkbox"><input type="checkbox" checked={s.showExamples} onChange={e => s.setShowExamples(e.target.checked)} />Ver exemplo</label>}
      </div>}
      {screen === 'copia' && <div className="ph-screen">
        <Row icon={<Database />} title="Meus registros e relatórios" onClick={() => { close(); open('Meus registros'); }} />
        <Button variant="tool" size="touch" className="e-wide e-outline" onClick={exportLocalData}>Baixar cópia completa</Button>
        <label className="e-field">Restaurar uma cópia<input type="file" accept=".json,application/json" onChange={async e => { const f = e.target.files?.[0]; if (f) try { restoreLocalData(await f.text()); setError(''); } catch { setError('Esse arquivo não é uma cópia válida do Frangômetro. Nada foi alterado.'); } }} /></label>
        {error && <p role="alert" className="e-auth-error">{error}</p>}
        {privateAccess && <Row icon={<PlugZap />} title="Vincular ao Painel" onClick={() => setSub('Painel')} />}
        <Row icon={<Database />} title="Importar do Hevy (CSV)" onClick={() => setSub('Hevy')} />
        <Row icon={<Database />} title="Importar do Frangômetro antigo" onClick={() => setSub('Antigo')} />
      </div>}
      {screen === 'rael' && <div className="ph-screen"><PapoPreferences /><GeminiSettings /><RaelAnswers /><Row icon={<MessageCircle />} title="Ver todas as poses do Rael" to="/rael" /></div>}
      {screen === 'aparencia' && <div className="ph-screen"><ThemePicker pref={themePref} setPref={setThemePref} /><label className="e-field">Estilo<select value={s.concept} onChange={e => s.setConcept(e.target.value as typeof s.concept)}><option value="clube">Clube do Frango</option><option value="pista">Modo Pista</option><option value="caderno">Corpo &amp; Prosa</option></select></label></div>}
      {screen === 'ajuda' && <div className="ph-screen">{FAQ.map(([q, a]) => <div key={q} className="ph-faq"><h3>{q}</h3><InfoText>{a}</InfoText></div>)}
        <Row icon={<Info />} title="Instalar no celular" onClick={() => setSub('Instalar')} />
        <Row icon={<CircleHelp />} title="Refazer as perguntas iniciais" to="/onboarding" />
        <Row icon={<MessageCircle />} title="Enviar um recado" onClick={() => setSub('Recado')} />
        {privateAccess && <Row icon={<MessageCircle />} title="Recados recebidos" onClick={() => setSub('Recados')} />}
        {privateAccess && <Row icon={<User />} title="Quantas pessoas usam" onClick={() => setSub('Uso')} />}</div>}
      {screen === 'sobre' && <PrivacyText />}
    </Sheet>
    <Sheet title={sub === 'Dados base' ? 'Dados base (opcional)' : sub === 'Hevy' ? 'Importar do Hevy' : sub === 'Antigo' ? 'Importar do Frangômetro antigo' : sub === 'Painel' ? 'Vincular ao Painel' : sub === 'Recado' ? 'Enviar um recado' : sub === 'Recados' ? 'Recados recebidos' : sub === 'Uso' ? 'Quantas pessoas usam' : 'Instalar no celular'} className={sub === 'Dados base' ? 'base-data-sheet' : ''} open={sub !== ''} close={() => setSub('')}>
      {sub === 'Dados base' && <BaseDataEditor onSaved={() => setSub('')} />}{sub === 'Hevy' && <HevyImport />}{sub === 'Antigo' && <LegacyImport />}{sub === 'Painel' && privateAccess && <PainelLink signedIn={Boolean(cloud.session)} />}{sub === 'Instalar' && <InstallGuide />}{sub === 'Recado' && <RecadoForm onSent={() => setSub('')} />}{sub === 'Recados' && privateAccess && <RecadosRecebidos />}{sub === 'Uso' && privateAccess && <UsoContador />}
    </Sheet>
  </div>;
}
