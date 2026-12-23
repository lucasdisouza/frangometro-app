import { Novidades } from './novidades';
import { SlidingNavPill } from './animacoes';
import { isTestMode } from '@/lib/test-mode';
import { shareMeta } from '@/lib/share-meta';
import { StravaAutoImport } from './strava-auto-import';
import { HealthReturn } from './health-send';
import { InfoText } from './info-text';
import { PageDeck } from './page-deck';
import { CompactToday } from './compact-today';
import { Rael } from './rael-art';
import { useAvatar } from './avatar';
import { GranjaSkeleton, LojaSkeleton } from './page-skeletons';
import { prefetchWhenIdle } from '@/lib/granja-loja-cache';
import { useTodayRael } from './today-rael';
import { TodayHistory } from './today-history';
import { MealFoodEntry } from './meal-food-entry';
import { activeMealSlots } from './meal-schedule';
import { storageNotice } from './test-release';
import { visibleBalance } from './display-rules';

// Performance (23/12/2026): cada aba/modal pesado vira chunk próprio com cache.
// Abrir em Hoje não baixa mais Granja, Loja, Treino, Perfil nem os editores.
const lazyNamed=<T extends ComponentType<any>>(load:()=>Promise<Record<string,unknown>>,name:string)=>lazy(()=>load().then(m=>({default:m[name] as T})));
const Food=lazyNamed(()=>import('./electric-journal'),'Food');
const Evolution=lazyNamed(()=>import('./electric-journal'),'Evolution');
const Training=lazyNamed(()=>import('./electric-training'),'Training');
const FrangadaPage=lazyNamed(()=>import('./frangada'),'FrangadaPage');
const OfertasFitnessPage=lazyNamed(()=>import('./ofertas-fitness'),'OfertasFitnessPage');
const ProfileHub=lazyNamed(()=>import('./profile-hub'),'ProfileHub');
const SportsConnections=lazyNamed(()=>import('./sports-connections'),'SportsConnections');
const GeminiSettings=lazyNamed(()=>import('./gemini-settings'),'GeminiSettings');
const BodyGoals=lazyNamed(()=>import('./body-goals'),'BodyGoals');
const DailyTargets=lazyNamed(()=>import('./daily-targets'),'DailyTargets');
const RemindersSettings=lazyNamed(()=>import('./reminders-settings'),'RemindersSettings');
const BaseDataEditor=lazyNamed(()=>import('./personal-targets'),'BaseDataEditor');
const WeightTargetSuggestion=lazyNamed(()=>import('./personal-targets'),'WeightTargetSuggestion');
const MealScheduleEditor=lazyNamed(()=>import('./meal-schedule-editor'),'MealScheduleEditor');
const MealPicker=lazyNamed(()=>import('./personal-meals'),'MealPicker');
const MoodPicker=lazyNamed(()=>import('./mood-journal'),'MoodPicker');
const RecordReports=lazyNamed(()=>import('./record-reports'),'RecordReports');
const PrivacySettings=lazyNamed(()=>import('./privacy-notices'),'PrivacySettings');
const SleepSheet=lazyNamed(()=>import('./water-sleep-sheets'),'SleepSheet');
const WaterSheet=lazyNamed(()=>import('./water-sleep-sheets'),'WaterSheet');
const ActivitySheet=lazyNamed(()=>import('./activity-sheet'),'ActivitySheet');
function PageLoading(){return <div className="page-loading" role="status" aria-label="Carregando tela"><span/><span/><span/></div>;}
function ModalLoading(){return <p className="e-muted" role="status">Abrindo…</p>;}
const OnboardingQuestions=lazy(()=>import('./onboarding').then(m=>({default:m.OnboardingQuestions})));

import { TodayMeals } from './today-meals';
import { Suspense, lazy, useEffect, useState, type ComponentType } from 'react';
import { Link,useNavigate } from '@tanstack/react-router';
import { ArrowRight, Bell, Check, ChevronRight, Droplets, Dumbbell, House, Moon, Plus, Smile, Sun, TrendingUp, User, LogIn, Utensils, X, Ruler, Camera, Footprints, Heart, Frown, Meh, Laugh, Play, Settings, Minus, Target, Users, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFrango } from './state';
import { trainingHeadline,dailyPick,COMER_LINES,EVOLUCAO_LINES,PERFIL_LINES } from './treino-sub';
import { FirstUseConsent } from './privacy-notices';
import { SilentBoundary } from './silent-boundary';
import { useJournal } from './journal-state';
import {TrainingPlanProgress} from './training-plan-progress';
import { TodayMeter } from './today-meter';
import { CrestDial } from './today-meter';
import { DateSwitch, MacroBars, RaelLine, SectionTitle, Sheet, RowAction } from './electric-parts';
import { useComplete } from './complete-state';
import { TodayExtras, WorkoutPill } from './today-extras';
import { workingSets } from './complete-data';
import { useThemeMode } from './theme-mode';
import { useCloud } from './cloud-provider';
import { InAppReminderBanner } from './in-app-reminders';
import { FriendRequestBanner, FriendRequestNoticeProvider, GranjaNavBadge } from './friend-request-notice';
import { LojaAvisoBanner } from './loja-aviso';
import { registrarCacheLocal } from './push-client';
import { suppliedRaelImages } from './rael-images';
import { useRaelAssistant } from './rael-assistant';
import { formatSleep, sleepFor } from './water-sleep-rules';
export type Page = 'hoje' | 'comer' | 'treino' | 'frangada' | 'ofertas' | 'evolucao' | 'perfil';
export function pageHead(title: string, description: string) { return { meta: [{ title: `${title} · Frangômetro` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} · Frangômetro` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, ...shareMeta] }; }
const nav = [{ page: 'hoje', to: '/', name: 'Hoje', icon: House }, { page: 'comer', to: '/comer', name: 'Comer', icon: Utensils }, { page: 'treino', to: '/treino', name: 'Treino', icon: Dumbbell }, { page: 'frangada', to: '/frangada', name: 'Granja', icon: Users }, { page: 'ofertas', to: '/ofertas', name: 'Loja', icon: Tag }, { page: 'evolucao', to: '/evolucao', name: 'Evolução', icon: TrendingUp }, { page:'perfil',to:'/perfil',name:'Perfil',icon:User }] as const;
const moods = [{name:'Péssimo',Icon:Frown},{name:'Meio bleh',Icon:Meh},{name:'De boa',Icon:Smile},{name:'Bem demais',Icon:Heart},{name:'No auge',Icon:Laugh}];
const headTitle={hoje:'FRANGÔMETRO',comer:'COMER',treino:'TREINO',frangada:'GRANJA',ofertas:'LOJA DO FRANGO',evolucao:'EVOLUÇÃO',perfil:'PERFIL'} as const;
// Subtítulo da Hoje sorteia a cada abertura (nunca a mesma frase fixa). Curtas: o cabeçalho não quebra linha.
const HOJE_SUBS=['Bom te ver por aqui, frango.','Guardei um cantinho no ninho.','Entra, a granja é sua.','Pode entrar, não bico ninguém.','Meu boné virou. Vem comigo?','Chocando seu dia. Vem junto?','Hoje a crista tá firme. Vem!','Abre o dia comigo?'] as const;
const headSub={hoje:HOJE_SUBS[0],comer:COMER_LINES[0],treino:'',frangada:'Feed, grupos e desafios.',ofertas:'Whey e suplemento com preço conferido.',evolucao:EVOLUCAO_LINES[0],perfil:PERFIL_LINES[0]} as const;
export function FrangoApp({ page }: { page: Page }) {
 const navigate=useNavigate();const c=useComplete();const j=useJournal(); const s=useFrango(); const cloud=useCloud();const avatarUrl=useAvatar();const theme=useThemeMode();
 const syncLabel={'sem-conta':'salvando aqui','buscando':'buscando…','em-dia':'tudo salvo','enviando':'salvando…','erro':'não salvou'}[cloud.syncState];
 const [hojeSub,setHojeSub]=useState<string>(HOJE_SUBS[0]);useEffect(()=>setHojeSub(HOJE_SUBS[Math.floor(Math.random()*HOJE_SUBS.length)]??HOJE_SUBS[0]),[]);const [testMode,setTestMode]=useState(false);useEffect(()=>setTestMode(isTestMode()),[]); const ai=useRaelAssistant();const [raelSay,setRaelSay]=useState(''); const [modal,setModal]=useState<string|null>(null); const [muscle,setMuscle]=useState(''); const sleepValue=sleepFor(j.records,s.selectedDate);const sleep=sleepValue!==null?formatSleep(sleepValue):'—'; const [weightInput,setWeightInput]=useState(s.weight?String(s.weight):''); const [reminders,setReminders]=useState(true); const [duration,setDuration]=useState('20');
 const warmPage=(target:Page)=>{ if(target==='frangada'&&cloud.session) void import('./frangada').then(m=>m.prefetchGranja(cloud.session!.user.id,c.today)).catch(()=>undefined); if(target==='ofertas') void import('./ofertas-fitness').then(m=>m.prefetchLoja()).catch(()=>undefined); };
 useEffect(()=>{ registrarCacheLocal(); },[]);
 useEffect(()=>{ prefetchWhenIdle(()=>{ if(page!=='frangada') warmPage('frangada'); if(page!=='ofertas') warmPage('ofertas'); }); },[page,cloud.session,c.today]);
 useEffect(()=>{document.documentElement.dataset['concept']='electric';document.documentElement.dataset['identity']=s.concept;document.documentElement.dataset['mode']=theme.mode;},[theme.mode,s.concept]);
 // Toast fica 6s e renderiza acima de sheet/modal (z inline abaixo): o relógio não corre escondido atrás de modal.
 useEffect(()=>{if(!s.notice)return;const t=setTimeout(()=>s.setNotice(''),6000);return()=>clearTimeout(t);},[s.notice,s.setNotice]);
 const open=(name:string)=>{if(name==='Peso')setWeightInput(s.weight?String(s.weight):'');setModal(name);}; const close=()=>setModal(null);
 const moment=useTodayRael(open,page==='hoje');
 const focusWorkout=page==='treino';
 const calories=s.meals.reduce((n,m)=>n+m.calories,0);const todayRoutine=c.todayRoutine;const trainedToday=c.todayWorkouts.length>0;
 return <FriendRequestNoticeProvider><div className="electric-app" data-page={page} data-workout={page==="treino"&&c.session?"active":undefined}><StravaAutoImport/><HealthReturn notify={s.setNotice}/><header className="e-header"><Link to="/" className="e-wordmark" aria-label="Frangômetro, início"><span className="e-logo-avatar"><img src={avatarUrl||suppliedRaelImages['pintinho']} alt="" width={52} height={52} draggable={false} className={avatarUrl?'avatar-photo':undefined}/></span><span className="e-head-text"><b>{headTitle[page]}</b><small>{page==='hoje'?hojeSub:page==='treino'?trainingHeadline(c.todayRoutine,c.plannedFor(c.today),c.today):page==='comer'?dailyPick(COMER_LINES,c.today):page==='evolucao'?dailyPick(EVOLUCAO_LINES,c.today,1):page==='perfil'?dailyPick(PERFIL_LINES,c.today,2):headSub[page]}</small></span></Link><div className="e-header-right"><Button variant="tool" size="touch" aria-label="Lembretes" onClick={()=>open('Lembretes')}><Bell /></Button>{!cloud.session&&<Button asChild variant="tool" size="touch" className="e-account e-account-entrar"><Link to="/auth"><LogIn /><span>Entrar</span></Link></Button>}</div></header>{s.notice&&<div className="e-toast" role="status" style={{zIndex:200}}><Check/><span>{s.notice}</span>{s.noticeAction&&<Button variant="tool" size="touch" style={{width:'auto',paddingInline:10,fontWeight:700,textDecoration:'underline'}} onClick={()=>{const action=s.noticeAction;if(action){s.setNotice('');action.run();}}}>{s.noticeAction.label}</Button>}<Button variant="tool" size="touch" aria-label="Dispensar mensagem" onClick={()=>s.setNotice('')}><X/></Button></div>}<main className="e-main app-paged-main"><PageDeck>{cloud.lastError&&<p className="e-auth-error" role="alert">{cloud.lastError}</p>}<InAppReminderBanner/><FriendRequestBanner page={page}/><LojaAvisoBanner page={page} workoutActive={Boolean(c.session)}/>{s.showExamples&&<div className="example-ribbon">EXEMPLO · dados ilustrativos, não são seus registros</div>}{!focusWorkout&&page!=='perfil'&&page!=='frangada'&&page!=='ofertas'&&<div className={`e-page-heading ${page==='hoje'?'today-day-heading':''}`}><div className={page==='hoje'?'sr-only':undefined}><span className="e-label">{page==='hoje'?'VOCÊ CHEGOU.':'CUIDADO SEM PERSONAGEM PRINCIPAL.'}</span><h1>{{hoje:<>Hoje</>,comer:<>Comer</>,treino:<>MENOS PAPO.<span>MAIS MOVIMENTO.</span></>,evolucao:<>Evolução</>,perfil:<>Perfil</>}[page]}</h1></div>{page==='hoje'||page==='comer'?<DateSwitch />:<span className="e-page-index">0{page==='evolucao'?4:5}<ArrowRight /></span>}</div>}
 {page==='treino'&&!c.session&&<h1 className="hv-page-title">Treino</h1>}
 {page==='hoje'&&<CompactToday open={open} moment={moment}/>}
 {page==='comer'&&<Suspense fallback={<PageLoading/>}><Food addMeal={()=>open('Refeição')}/></Suspense>}{page==='treino'&&<Suspense fallback={<PageLoading/>}><Training/></Suspense>}{page==='evolucao'&&<Suspense fallback={<PageLoading/>}><Evolution weight={()=>open('Peso')}/></Suspense>}
 {page==='frangada'&&<Suspense fallback={<GranjaSkeleton/>}><FrangadaPage/></Suspense>}
 {page==='ofertas'&&<Suspense fallback={<LojaSkeleton/>}><OfertasFitnessPage/></Suspense>}
 {page==='perfil'&&<Suspense fallback={<PageLoading/>}><ProfileHub open={open} themePref={theme.pref} setThemePref={theme.setPref} fallbackImg={suppliedRaelImages['maos-na-cintura']} testMode={testMode}/></Suspense>}
 <footer className="e-footer"><span>{storageNotice}</span></footer></PageDeck></main>{page!=='treino'&&<WorkoutPill/>}<nav className="e-nav" aria-label="Navegação principal"><SlidingNavPill activeIndex={nav.findIndex(n=>n.page===page)}/>{nav.map(n=><Button asChild variant="nav" size="touch" key={n.page} data-active={page===n.page} data-state={n.page==='perfil'&&cloud.session?cloud.syncState:undefined}><Link to={n.to} preload="intent" onPointerDown={()=>warmPage(n.page)} onFocus={()=>warmPage(n.page)} aria-current={page===n.page?'page':undefined} aria-label={n.page==='perfil'&&cloud.session?`Perfil · ${syncLabel}`:undefined}><n.icon/>{n.page==='perfil'&&cloud.session&&<i className="sync-dot" aria-hidden="true"/>}{n.page==='frangada'&&<GranjaNavBadge/>}<span>{n.name}</span></Link></Button>)}</nav>
 <Sheet className={modal==='Dados base'?'base-data-sheet':''} title={modal==='Dados base'?'Dados base (opcional)':modal==='Humor'?'Como tá aí dentro?':modal==='Refeição'?'O prato não depõe. Só registra.':modal||''} open={modal!==null} close={close}>
 <Suspense fallback={<ModalLoading/>}>
 {modal==='Aplicativos conectados'&&<SportsConnections/>}
 {modal==='IA'&&<GeminiSettings onDone={close}/>}
 {modal==='Dados base'&&<BaseDataEditor onSaved={close}/>}
 {modal==='Metas corporais'&&<BodyGoals/>}
 {modal==='Metas diárias'&&<DailyTargets openBase={()=>setModal('Dados base')}/>}
 {modal==='Refeição'&&<MealPicker close={close}/>}
 {modal==='Refeição rápida'&&(()=>{const slots=activeMealSlots(j.slots);const first=slots[0];if(!first)return <InfoText>Nenhuma refeição ativa. Ajuste em Comer → Plano.</InfoText>;const now=new Date().getHours()*60+new Date().getMinutes();const minutes=(t:string)=>{const [h=0,m=0]=t.split(':').map(Number);return h*60+m;};const nearest=slots.reduce((best,slot)=>Math.abs(minutes(slot.time)-now)<Math.abs(minutes(best.time)-now)?slot:best,first);return <MealFoodEntry slot={nearest} close={close}/>;})()}
 {modal==='Treino feito'&&<><InfoText>Anote a duração real e o grupo principal. Este registro rápido não inventa séries, cargas ou recordes.</InfoText><label className="e-field">Duração · minutos<input type="number" min="1" value={duration} onChange={e=>setDuration(e.target.value)}/></label><span className="e-label">GRUPO MUSCULAR PRINCIPAL</span><div className="e-chips" role="radiogroup" aria-label="Grupo muscular principal">{['Peito','Costas','Pernas','Ombros','Braços','Abdômen','Glúteos','Panturrilhas','Corpo todo'].map(g=><Button key={g} variant="tool" size="touch" role="radio" aria-checked={muscle===g} data-active={muscle===g} onClick={()=>setMuscle(g)}>{g}</Button>)}</div>{!muscle&&<InfoText>Escolha um grupo para o treino contar no mapa do corpo.</InfoText>}<Button variant="app" size="touch" className="e-wide" disabled={!muscle} onClick={()=>{const minutes=Number(duration);if(!Number.isFinite(minutes)||minutes<=0||!muscle)return;const end=Date.now();c.setHistory(v=>[{id:crypto.randomUUID(),name:'Treino registrado rápido',start:end-minutes*60000,end,origin:'App',exercises:[],muscles:[muscle],note:'Duração informada pela pessoa; sem séries registradas.'},...v]);s.setNotice('Treino anotado. Meu sofá protocolou uma reclamação.');setMuscle('');close();}}>Registrar treino feito</Button></>}
 {modal==='Minhas refeições'&&<MealScheduleEditor/>}
 {modal==='Humor'&&<MoodPicker close={close}/>}
 {modal==='Sono'&&<SleepSheet close={close}/>}
 {modal==='Água'&&<WaterSheet/>}
 {modal==='Peso'&&<><div className="weight-sheet-rael"><Rael pose="balanca"/></div><label className="e-field">Peso · kg<input inputMode="decimal" value={weightInput} onChange={e=>setWeightInput(e.target.value)}/></label>{(()=>{const value=Number(weightInput.replace(',','.'));const future=s.selectedDate>c.today;const ok=!future&&Number.isFinite(value)&&value>=30&&value<=300;return <><Button variant="app" size="touch" className="e-wide" disabled={!ok} onClick={()=>{s.setWeight(value);close();s.setNotice('Anotado. A balança entregou o dado e saiu de fininho.');}}><Check/>Usar {weightInput||'—'} kg</Button>{future?<p role="alert" className="e-auth-error">Essa data ainda não chegou. Volte para hoje ou um dia passado para registrar o peso.</p>:weightInput.trim()&&!ok&&<p role="alert" className="e-auth-error">Peso: use 30 a 300 kg.</p>}</>;})()}</>}
 {modal==='Atividade'&&<ActivitySheet close={close}/>}
 {modal==='Lembretes'&&<RemindersSettings/>}
 {modal==='Privacidade'&&<PrivacySettings/>}
 {modal==='Meus registros'&&<RecordReports/>}
 </Suspense>
 </Sheet><SilentBoundary><FirstUseConsent/></SilentBoundary><SilentBoundary><Suspense fallback={null}><OnboardingQuestions/></Suspense></SilentBoundary><SilentBoundary><Suspense fallback={null}><WeightTargetSuggestion/></Suspense></SilentBoundary><SilentBoundary><Novidades/></SilentBoundary></div></FriendRequestNoticeProvider>;
}
