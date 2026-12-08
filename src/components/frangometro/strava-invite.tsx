import {useEffect,useState} from 'react';
import {useServerFn} from '@tanstack/react-start';
import {Link2} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {sportsStatus} from '@/lib/sports.functions';
import {useCloud} from './cloud-provider';
import {Rael} from './rael-art';

export function StravaInvite({onOpen}:{onOpen:()=>void}){
 const cloud=useCloud();const statusFn=useServerFn(sportsStatus);const [connected,setConnected]=useState<boolean|null>(null);
 useEffect(()=>{let current=true;setConnected(null);if(!cloud.session){setConnected(false);return;}void statusFn().then(s=>{if(current)setConnected(s.strava);}).catch(()=>{});return()=>{current=false;};},[cloud.session?.user.id]);
 if(connected!==false)return null;
 return <aside className="strava-invite" aria-label="Convite do Rael para o Strava"><Rael pose="idle"/><div><p className="today-bubble">Seu Strava corre. Eu fico no sofá. Conecta aqui pra trazer suas atividades.</p><Button variant="tool" size="touch" className="e-outline e-wide" onClick={onOpen}><Link2/>Conectar meu Strava</Button></div></aside>;
}