const {chromium}=require('playwright');
const d='/tmp/claude-0/shots/';let P;
(async()=>{
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2});const p=await ctx.newPage();P=p;
p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('http://127.0.0.1:5173/');await p.waitForTimeout(3000);
await p.getByLabel('Tenho 18 anos ou mais').check();await p.getByLabel('Li os avisos e concordo').check();await p.getByRole('button',{name:'Li e concordo'}).click();await p.waitForTimeout(800);
const btn=async n=>{await p.getByRole('button',{name:n,exact:true}).first().click({timeout:5000}).catch(async()=>{await p.getByText(n,{exact:true}).first().click({timeout:5000})});await p.waitForTimeout(250)};
const title=async()=>p.locator('.ob-title').first().innerText();
console.log('1:',await title());await p.screenshot({path:d+'depois-1-conta.png'});
console.log('google btn:',await p.getByText('Continuar com Google').count(),'email link:',await p.getByText('Entrar ou criar conta com e-mail').count());
await btn('Agora não, usar sem conta');await btn('Bora!');
console.log('3:',await title());await btn('Próximo').catch(()=>{});
await p.getByLabel('Seu nome').fill('');await btn('Próximo');console.log('erro nome:',await p.locator('.e-auth-error').innerText());
await p.getByLabel('Seu nome').fill('Lucas');await p.screenshot({path:d+'depois-2-nome.png'});await btn('Próximo');
await btn('Quero criar rotina de treino');await btn('Próximo');await btn('Faz sentido');await btn('Perder');await btn('Próximo');await btn('Vamos');
for(const [l,v] of [['kg','80'],['cm','177'],['anos','30']]){await p.getByLabel(l,{exact:true}).fill(v);await btn('Próximo');}
await btn('Próximo');await btn('Masculina');await btn('Próximo');await p.getByText('Moderado').first().click();await btn('Próximo');
await btn('Tirando foto com IA');await btn('Próximo');await btn('Sim');await btn('Próximo');await btn('Próximo');
console.log('metas:',await title());await btn('Está bom');
console.log('treino:',await title());await p.screenshot({path:d+'depois-3-rotinas-vazio.png'});
// cria rotina A
const criar=async(nome,ex)=>{await btn('Criar rotina');await p.getByLabel('Nome da rotina').fill(nome);await btn('Adicionar exercício');await p.waitForTimeout(400);
 await p.screenshot({path:d+'depois-4-biblioteca.png'});
 for(const e of ex){const s=p.getByPlaceholder('Nome ou músculo').first();if(await s.count())await s.fill(e);await p.waitForTimeout(300);await p.locator('.exercise-library button, [class*=exercise] button').filter({hasText:new RegExp(e,'i')}).first().click();await p.waitForTimeout(300);if(ex.indexOf(e)<ex.length-1)await btn('Adicionar exercício');}
 await p.waitForTimeout(300);};
await criar('Treino A',['Supino','Remada']);
await p.screenshot({path:d+'depois-5-editor.png'});
await btn('Salvar rotina');
await criar('Treino B',['Agachamento']);await btn('Salvar rotina');
await p.screenshot({path:d+'depois-6-rotinas-lista.png'});
await btn('Próximo');console.log('agenda:',await title());
await p.getByLabel('Segunda',{exact:true}).selectOption({label:'Treino A'});await p.getByLabel('Quarta',{exact:true}).selectOption({label:'Treino B'});
await btn('Salvar agenda');await p.screenshot({path:d+'depois-7-agenda-semana.png'});
await p.getByRole('tab',{name:'Sequência'}).click();await btn('Usar a ordem das minhas rotinas');await p.screenshot({path:d+'depois-8-agenda-sequencia.png'});
await p.getByRole('tab',{name:'Datas'}).click();await p.screenshot({path:d+'depois-9-agenda-datas.png'});
await p.getByRole('tab',{name:'Dias da semana'}).click();await btn('Salvar agenda');
const dump=async()=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>/routines|training-plan|profile/.test(k)).map(k=>[k,localStorage[k]])));
const before=await dump();
await p.reload();await p.waitForTimeout(3000);
const after=await dump();
const PR=JSON.parse(after['frangometro:v2:profile']||'{}');const R=JSON.parse(after['frangometro:v2:routines']||'[]');const T=JSON.parse(after['frangometro:v2:training-plan']||'{}');
console.log('keys',Object.keys(after));
console.log('APÓS RECARREGAR nome=',PR.name,'rotinas=',R.map(r=>r.name+':'+r.exercises.length+'ex/'+r.exercises[0]?.sets.length+'sets/rest'+r.exercises[0]?.rest),'plan=',JSON.stringify(T));
console.log('igual antes/depois:',JSON.stringify(before)===JSON.stringify(after));
await b.close();})().catch(async e=>{try{await P.screenshot({path:d+'fail.png'})}catch{};console.log('FAIL',e.message.slice(0,500));process.exit(1)});
