import {Button} from '@/components/ui/button';
import {useComplete} from './complete-state';
import {TrainingPlanProgress} from './training-plan-progress';
import {ScheduleEditor} from './schedule-editor';
import {plannedRoutine} from './training-plan';
export function PersonalTaf(){const c=useComplete();if(!c.profile.taf)return null;const routine=c.routines.find(r=>r.id===plannedRoutine(c.secondaryPlan,c.today));return <><TrainingPlanProgress planId="secondary" editable/><details className="section-space"><summary>Montar a semana do plano complementar</summary><ScheduleEditor secondary/></details><div className="action-row">{routine&&<Button variant="app" size="touch" disabled={!!c.session} onClick={()=>c.start(routine,'secondary')}>Começar {routine.name}</Button>}<Button variant="tool" size="touch" className="e-outline" disabled={!!c.session} onClick={()=>c.start({id:'secondary-free',name:c.tafPlan.competition||'Treino complementar',exercises:[]},'secondary')}>Iniciar sessão complementar</Button></div><p className="e-muted">Indicadores pessoais do seu plano complementar. Metas com prazo e plano ficam em Evolução › Objetivos.</p></>;}
