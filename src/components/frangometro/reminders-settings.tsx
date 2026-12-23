import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { useCloud } from './cloud-provider';
import { configPristine, DEFAULTS, deriveReminderDefaults, KINDS, LABELS, localParts, MAX_PER_DAY, mergeLegacyReminders, planWeekdays, type ReminderConfig, type ReminderKind } from '@/lib/reminder-rules';
import { deleteDevice, getPrefs, getVapidPublicKey, listDevices, savePrefs, saveSubscription, sendTest } from '@/lib/reminders.functions';
import { useReminderConfig } from './reminders-store';
import { useComplete } from './complete-state';
import { useJournal } from './journal-state';
import { currentEndpoint, dropSubscription, isAndroid, isIOS, isStandalone, pushSupported, subscribe, swAllowed } from './push-client';

const DAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

type Device = 'android' | 'iphone' | 'outro';
const STEPS: Record<'android' | 'iphone', { title: string; steps: string[] }> = {
  android: { title: 'Android', steps: ['Abra este endereço no Chrome.', 'Toque no menu ⋮ do navegador.', 'Escolha "Instalar app" ou "Adicionar à tela inicial".', 'Abra o Frangômetro pelo ícone novo.'] },
  iphone: { title: 'iPhone', steps: ['Abra este endereço no Safari.', 'Toque em Compartilhar.', 'Escolha "Adicionar à Tela de Início".', 'Abra o Frangômetro pelo ícone novo.'] },
};
export function InstallGuide() {
  const [standalone, setStandalone] = useState(false); const [device, setDevice] = useState<Device>('outro');
  const [prompt, setPrompt] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  useEffect(() => { setStandalone(isStandalone()); setDevice(isIOS() ? 'iphone' : isAndroid() ? 'android' : 'outro'); const h = (e: Event) => { e.preventDefault(); setPrompt(e as Event & { prompt: () => Promise<void> }); }; window.addEventListener('beforeinstallprompt', h); return () => window.removeEventListener('beforeinstallprompt', h); }, []);
  if (standalone) return <p className="e-muted">O Frangômetro já está instalado neste aparelho.</p>;
  const order: ('android' | 'iphone')[] = device === 'iphone' ? ['iphone', 'android'] : ['android', 'iphone'];
  return <div className="section-space install-guide">
    {prompt && device !== 'iphone' && <Button variant="app" size="touch" onClick={() => void prompt.prompt()}>Instalar no celular</Button>}
    {device === 'outro' && <p className="e-muted">Abra este endereço no celular e siga os passos do seu aparelho.</p>}
    {order.map(k => <section key={k} className="install-steps" data-current={device === k} aria-label={`Passo a passo · ${STEPS[k].title}`}>
      <h4>{STEPS[k].title}{device === k && <span className="e-label"> · ESTE APARELHO</span>}</h4>
      <ol>{STEPS[k].steps.map(step => <li key={step}>{step}</li>)}</ol>
    </section>)}
  </div>;
}

export function RemindersSettings() {
  const cloud = useCloud(); const c = useComplete(); const j = useJournal();
  const [config, saveConfig, configReady] = useReminderConfig();
  const fPrefs = useServerFn(getPrefs), fSave = useServerFn(savePrefs), fKey = useServerFn(getVapidPublicKey), fSub = useServerFn(saveSubscription), fList = useServerFn(listDevices), fDel = useServerFn(deleteDevice), fTest = useServerFn(sendTest);
  const [devices, setDevices] = useState<{ id: string; label: string; endpoint: string }[]>([]); const [mine, setMine] = useState<string | null>(null);
  const [kind,setKind]=useState<string>('');
  const [perm, setPerm] = useState<string>('default'); const [msg, setMsg] = useState(''); const [loaded, setLoaded] = useState(false); const [busy, setBusy] = useState(false); const [testing, setTesting] = useState(false); const [healed, setHealed] = useState(false); const [env, setEnv] = useState({ ios: false, standalone: false, supported: false, allowed: false });
  useEffect(() => { setEnv({ ios: isIOS(), standalone: isStandalone(), supported: pushSupported(), allowed: swAllowed() }); if ('Notification' in window) setPerm(Notification.permission); void currentEndpoint().then(setMine); }, []);
  // Espelho no servidor: é dele que o push com o app fechado lê a MESMA configuração.
  const mirror = async (next: ReminderConfig) => {
    if (!cloud.session) return;
    try { await fSave({ data: { enabled: next.enabled, timezone: next.timezone, types: next.types as Record<string, never>, paused_on: next.pausedOn } }); }
    catch { setMsg('Salvei neste aparelho, mas o aviso com o app fechado não atualizou. Tente de novo.'); }
  };
  const save = (next: ReminderConfig) => { const withEnabled = { ...next, enabled: KINDS.some(k => next.types[k].on) }; saveConfig(withEnabled); setMsg('Lembretes salvos.'); void mirror(withEnabled); };
  // Migração: configuração antiga do push entra na única se ela ainda estiver zerada.
  useEffect(() => {
    if (!cloud.session || !configReady) return;
    void fPrefs().then(p => {
      if (p && configPristine(config)) { const merged = mergeLegacyReminders(p, null); if (!configPristine(merged)) { saveConfig(merged); return; } }
      if (p) void mirror(config);
    }).catch(() => undefined);
    void fList().then(d => { setDevices(d); setLoaded(true); }).catch(() => { setLoaded(true); setMsg('Não consegui ler a lista de aparelhos agora.'); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloud.session, configReady]);
  async function activate() {
    setBusy(true); let step = 'permissão';
    const reason = (e: unknown) => (e instanceof Error ? `${e.name !== 'Error' ? e.name + ': ' : ''}${e.message}` : String(e)).slice(0, 160);
    try {
      const r = await Notification.requestPermission(); setPerm(r);
      if (r !== 'granted') { setMsg('A permissão não foi dada. No iPhone: Ajustes › Notificações › Frangômetro › Permitir.'); return; }
      step = 'chave do servidor'; const { publicKey } = await fKey();
      step = 'inscrição no aparelho (service worker)'; const sub = await subscribe(publicKey);
      step = 'salvar no servidor'; await fSub({ data: { ...sub, device_label: `${env.ios ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computador'} · ${new Date().toLocaleDateString('pt-BR')}` } });
      step = 'conferir a lista'; setMine(sub.endpoint); const list = await fList(); setDevices(list);
      if (!list.some(d => d.endpoint === sub.endpoint)) { setMsg('O servidor aceitou, mas o aparelho não aparece na lista (permissão do banco?). Toque em Ativar de novo.'); return; }
      await mirror(config); setMsg(KINDS.some(k => config.types[k].on) ? 'Aparelho ativado.' : 'Aparelho ativado. Ligue abaixo os tipos que quer receber.');
    } catch (e) { setMsg(`Falhou em "${step}": ${reason(e)}`); }
    finally { setBusy(false); }
  }
  const saved = !!mine && devices.some(d => d.endpoint === mine);
  // Este aparelho já tem inscrição e permissão, mas o banco não a conhece: salva de novo uma única vez, sem pedir nada.
  useEffect(() => { if (!cloud.session || !loaded || !mine || saved || healed || perm !== 'granted') return; setHealed(true); void (async () => { try { const reg = await navigator.serviceWorker.getRegistration('/sw.js'); const j = (await reg?.pushManager.getSubscription())?.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } } | undefined; if (!j) return; await fSub({ data: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, device_label: `${env.ios ? 'iPhone' : 'Aparelho'} · ${new Date().toLocaleDateString('pt-BR')}` } }); setDevices(await fList()); setMsg('Reconectei este aparelho ao servidor.'); } catch { /* o botão Ativar continua disponível */ } })(); }, [cloud.session, loaded, mine, saved, healed, perm]);
  const today = localParts(new Date(), config.timezone).date;
  const derived = deriveReminderDefaults({ slots: j.slots, planWeekdays: planWeekdays(c.plannedFor, c.today) });
  const applyDerived = () => {
    const types = { ...config.types };
    for (const k of KINDS) if (derived[k]) types[k] = { ...types[k], ...derived[k] };
    save({ ...config, types }); setMsg('Horários ajustados pelos seus slots de refeição e dias de treino.');
  };
  const setType = (k: ReminderKind, v: Partial<ReminderConfig['types'][ReminderKind]>) => {
    // Ao ligar pela primeira vez, já nasce no horário derivado (almoço/plano) se ainda estiver no padrão.
    const firstOn = v.on === true && !config.types[k].on && config.types[k].time === DEFAULTS[k].time && derived[k];
    save({ ...config, types: { ...config.types, [k]: { ...config.types[k], ...(firstOn ? derived[k] : {}), ...v } } });
  };
  return <div className="reminders-screen">
    <p className="e-muted">Um sistema só: com o app aberto o Rael avisa aqui dentro; com conta e aparelho ativado, o mesmo lembrete chega com o app fechado. Desligados por padrão. No máximo {MAX_PER_DAY} por dia, nada entre 22h e 7h. Fuso: {config.timezone}. Na tela bloqueada, o texto não fala de corpo nem de peso. Com o aparelho ativado, pedido e aceite de amizade da Granja também avisam aqui; dentro do app, o selo da aba Granja mostra pedido pendente.</p>
    {!cloud.session ? <p className="e-muted">Sem conta, os lembretes funcionam dentro do app, neste aparelho. Entre para receber também com o app fechado.</p>
      : !env.supported || (env.ios && !env.standalone) ? <section className="reminder-device"><p className="e-auth-error" role="alert">{env.ios && !env.standalone ? 'Você está no Safari. No iPhone os avisos só funcionam abrindo o Frangômetro pelo ícone da Tela de Início.' : 'Este navegador não suporta avisos com o app fechado.'}</p><InstallGuide /></section>
      : !env.allowed ? <p className="e-muted">Os avisos com o app fechado só funcionam no endereço publicado do app.</p>
      : perm === 'denied' ? <p className="e-auth-error" role="alert">As notificações estão bloqueadas. No iPhone: Ajustes › Notificações › Frangômetro › Permitir notificações. Depois volte aqui.</p>
      : <div className="reminder-device-row" role="group" aria-label="Notificações neste aparelho"><span className="reminder-device-name">Neste aparelho</span><span className="reminder-device-state" data-on={saved}>{saved ? 'Ativas' : 'Desligadas'}</span>
        {saved ? <><Button variant="tool" size="touch" className="reminder-device-btn" aria-label="Enviar notificação de teste" disabled={testing} onClick={() => { setTesting(true); void fTest().then(r => setMsg(r.sent ? 'Teste enviado. Feche o app e veja se chega.' : r.message)).catch(() => setMsg('O teste falhou. Tente de novo.')).finally(() => setTesting(false)); }}>{testing ? 'Enviando…' : 'Testar'}</Button><Button variant="tool" size="touch" className="reminder-device-btn" aria-label="Desativar neste aparelho" onClick={() => { const d = devices.find(x => x.endpoint === mine); if (d) void fDel({ data: { id: d.id } }).then(async () => { await dropSubscription(); setMine(null); setHealed(true); setDevices(await fList()); }); }}>Desligar</Button></>
          : <Button variant="app" size="touch" className="reminder-device-btn" aria-label="Ativar aparelho" disabled={busy} onClick={() => void activate()}>{busy ? 'Ativando…' : 'Ativar'}</Button>}</div>}
    {msg && <p role={msg.startsWith('Falhou') ? 'alert' : 'status'} className={msg.startsWith('Falhou') ? 'e-auth-error' : 'e-muted'}>{msg}</p>}
    <div className="reminder-kinds" role="list" aria-label="Tipos de lembrete">{KINDS.map(k => { const t = config.types[k]; const name = k==='peso'?'Peso':k==='relatorio'?'Relatório':LABELS[k]; return <div key={k} role="listitem" className="reminder-kind" data-open={kind===k}><button type="button" className="ph-row" aria-expanded={kind===k} onClick={()=>setKind(kind===k?'':k)}><span className="ph-title">{name}</span><span className="ph-value">{t.on?`Ligado · ${t.time}`:'Desligado'}</span><ChevronRight className="ph-arrow" aria-hidden="true" /></button>{kind===k&&<fieldset className="section-space"><legend className="sr-only">{LABELS[k]}</legend><label className="c-checkbox"><input type="checkbox" checked={t.on} onChange={e => setType(k, { on: e.target.checked })} />Ligado</label><label className="e-field">Horário<input type="time" value={t.time} onChange={e => { if (e.target.value) setType(k, { time: e.target.value }); }} /></label><div className="action-row" role="group" aria-label={`Dias · ${LABELS[k]}`}>{DAYS.map((d, i) => <Button key={i} variant="tool" size="touch" className="e-outline" aria-pressed={t.days.includes(i)} onClick={() => setType(k, { days: t.days.includes(i) ? t.days.filter(x => x !== i) : [...t.days, i].sort() })}>{d}</Button>)}</div></fieldset>}</div>; })}</div>
    <div className="action-row section-space">
      {(derived.refeicoes || derived.treino) && <Button variant="tool" size="touch" className="e-outline" onClick={applyDerived}>Usar meus horários</Button>}
      <Button variant="tool" size="touch" className="e-outline" aria-pressed={config.pausedOn === today} onClick={() => save({ ...config, pausedOn: config.pausedOn === today ? null : today })}>{config.pausedOn === today ? 'Retomar hoje' : 'Pausar por hoje'}</Button>
    </div>
  </div>;
}
