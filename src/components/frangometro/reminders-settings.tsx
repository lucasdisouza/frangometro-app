import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { useCloud } from './cloud-provider';
import { DEFAULTS, KINDS, LABELS, localParts, MAX_PER_DAY, type ReminderTypes } from '@/lib/reminder-rules';
import { deleteDevice, getPrefs, getVapidPublicKey, listDevices, savePrefs, saveSubscription } from '@/lib/reminders.functions';
import { InAppReminders } from './in-app-reminders';
import { currentEndpoint, dropSubscription, isAndroid, isIOS, isStandalone, pushSupported, subscribe, swAllowed } from './push-client';

const DAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
type Prefs = { enabled: boolean; timezone: string; types: ReminderTypes; paused_on: string | null };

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
  const cloud = useCloud();
  const fPrefs = useServerFn(getPrefs), fSave = useServerFn(savePrefs), fKey = useServerFn(getVapidPublicKey), fSub = useServerFn(saveSubscription), fList = useServerFn(listDevices), fDel = useServerFn(deleteDevice);
  const [prefs, setPrefs] = useState<Prefs>({ enabled: false, timezone: 'America/Bahia', types: DEFAULTS, paused_on: null });
  const [devices, setDevices] = useState<{ id: string; label: string; endpoint: string }[]>([]); const [mine, setMine] = useState<string | null>(null);
  const [kind,setKind]=useState<string>('');
  const [perm, setPerm] = useState<string>('default'); const [msg, setMsg] = useState(''); const [loaded, setLoaded] = useState(false); const [busy, setBusy] = useState(false); const [healed, setHealed] = useState(false); const [env, setEnv] = useState({ ios: false, standalone: false, supported: false, allowed: false });
  useEffect(() => { setEnv({ ios: isIOS(), standalone: isStandalone(), supported: pushSupported(), allowed: swAllowed() }); if ('Notification' in window) setPerm(Notification.permission); void currentEndpoint().then(setMine); }, []);
  useEffect(() => { if (!cloud.session) return; void fPrefs().then(p => { if (p) setPrefs({ enabled: p.enabled, timezone: p.timezone, types: { ...DEFAULTS, ...(p.types as ReminderTypes) }, paused_on: p.paused_on }); else setPrefs(v => ({ ...v, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Bahia' })); }).catch(() => undefined); void fList().then(d => { setDevices(d); setLoaded(true); }).catch(() => { setLoaded(true); setMsg('Não consegui ler a lista de aparelhos agora.'); }); }, [cloud.session]);
  const save = async (p: Prefs) => { setPrefs(p); try { await fSave({ data: { ...p, types: p.types as Record<string, never> } }); setMsg('Lembretes salvos.'); } catch { setMsg('Não consegui salvar. Tente de novo.'); } };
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
      await save({ ...prefs, enabled: true }); setMsg(Object.values(prefs.types).some(t => t?.on) ? 'Aparelho ativado.' : 'Aparelho ativado. Ligue abaixo os tipos que quer receber.');
    } catch (e) { setMsg(`Falhou em "${step}": ${reason(e)}`); }
    finally { setBusy(false); }
  }
  const saved = !!mine && devices.some(d => d.endpoint === mine);
  // Este aparelho já tem inscrição e permissão, mas o banco não a conhece: salva de novo uma única vez, sem pedir nada.
  useEffect(() => { if (!cloud.session || !loaded || !mine || saved || healed || perm !== 'granted') return; setHealed(true); void (async () => { try { const reg = await navigator.serviceWorker.getRegistration('/sw.js'); const j = (await reg?.pushManager.getSubscription())?.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } } | undefined; if (!j) return; await fSub({ data: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, device_label: `${env.ios ? 'iPhone' : 'Aparelho'} · ${new Date().toLocaleDateString('pt-BR')}` } }); setDevices(await fList()); setMsg('Reconectei este aparelho ao servidor.'); } catch { /* o botão Ativar continua disponível */ } })(); }, [cloud.session, loaded, mine, saved, healed, perm]);
  if (!cloud.session) return <div className="section-space"><p className="e-muted">Entre na sua conta para receber lembretes com o app fechado. Os lembretes dentro do app continuam funcionando sem conta.</p><InAppReminders /></div>;
  const today = localParts(new Date(), prefs.timezone).date;
  return <div className="reminders-screen">
    <p className="e-muted">Desligados por padrão. No máximo {MAX_PER_DAY} por dia, nada entre 22h e 7h. Fuso: {prefs.timezone}. Na tela bloqueada, o texto não fala de corpo nem de peso.</p>
    {!env.supported || (env.ios && !env.standalone) ? <section className="reminder-device"><p className="e-auth-error" role="alert">{env.ios && !env.standalone ? 'Você está no Safari. No iPhone os avisos só funcionam abrindo o Frangômetro pelo ícone da Tela de Início.' : 'Este navegador não suporta avisos com o app fechado.'}</p><InstallGuide /></section>
      : !env.allowed ? <p className="e-muted">Os avisos com o app fechado só funcionam no endereço publicado do app.</p>
      : perm === 'denied' ? <p className="e-auth-error" role="alert">As notificações estão bloqueadas. No iPhone: Ajustes › Notificações › Frangômetro › Permitir notificações. Depois volte aqui.</p>
      : <div className="reminder-device-row" role="group" aria-label="Notificações neste aparelho"><span className="reminder-device-name">Neste aparelho</span><span className="reminder-device-state" data-on={saved}>{saved ? 'Ativas' : 'Desligadas'}</span>
        {saved ? <Button variant="tool" size="touch" className="reminder-device-btn" aria-label="Desativar neste aparelho" onClick={() => { const d = devices.find(x => x.endpoint === mine); if (d) void fDel({ data: { id: d.id } }).then(async () => { await dropSubscription(); setMine(null); setHealed(true); setDevices(await fList()); }); }}>Desligar</Button>
          : <Button variant="app" size="touch" className="reminder-device-btn" aria-label="Ativar aparelho" disabled={busy} onClick={() => void activate()}>{busy ? 'Ativando…' : 'Ativar'}</Button>}</div>}
    {msg.startsWith('Falhou') && <p role="alert" className="e-auth-error">{msg}</p>}
    <div className="reminder-kinds" role="list" aria-label="Tipos de lembrete">{KINDS.map(k => { const t = prefs.types[k] ?? DEFAULTS[k]; const name = k==='peso'?'Peso':k==='relatorio'?'Relatório':LABELS[k]; const set = (v: Partial<typeof t>) => void save({ ...prefs, types: { ...prefs.types, [k]: { ...t, ...v } } }); return <div key={k} role="listitem" className="reminder-kind" data-open={kind===k}><button type="button" className="ph-row" aria-expanded={kind===k} onClick={()=>setKind(kind===k?'':k)}><span className="ph-title">{name}</span><span className="ph-value">{t.on?`Ligado · ${t.time}`:'Desligado'}</span><ChevronRight className="ph-arrow" aria-hidden="true" /></button>{kind===k&&<fieldset className="section-space"><legend className="sr-only">{LABELS[k]}</legend><label className="c-checkbox"><input type="checkbox" checked={t.on} onChange={e => set({ on: e.target.checked })} />Ligado</label><label className="e-field">Horário<input type="time" value={t.time} onChange={e => set({ time: e.target.value })} /></label><div className="action-row" role="group" aria-label={`Dias · ${LABELS[k]}`}>{DAYS.map((d, i) => <Button key={i} variant="tool" size="touch" className="e-outline" aria-pressed={t.days.includes(i)} onClick={() => set({ days: t.days.includes(i) ? t.days.filter(x => x !== i) : [...t.days, i].sort() })}>{d}</Button>)}</div></fieldset>}</div>; })}</div>
    <InAppReminders /><div className="action-row section-space"><Button variant="tool" size="touch" className="e-outline" aria-pressed={prefs.paused_on === today} onClick={() => void save({ ...prefs, paused_on: prefs.paused_on === today ? null : today })}>{prefs.paused_on === today ? 'Retomar hoje' : 'Pausar por hoje'}</Button></div>
  </div>;
}
