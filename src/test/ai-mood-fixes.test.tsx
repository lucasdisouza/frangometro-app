import { render,screen,fireEvent,cleanup } from '@testing-library/react';
import { afterEach,it,expect,vi } from 'vitest';
import { coerceNumber,mealSchema,deviceEstimate } from '@/components/frangometro/gemini-device';
afterEach(()=>{cleanup();vi.restoreAllMocks();});
// Resposta real do print: todos os números como texto.
const textual={items:[{name:'Arroz',grams:'150g',calories:'195,5 kcal',protein:'4',carbs:'~42,1',fat:'0.5',fiber:'1'},{name:'Feijão',grams:'100',calories:'76',protein:'4.8',carbs:'13',fat:'0.5',fiber:null}],confidence:'alta',note:''};
it('converte números em texto',()=>{
 expect(coerceNumber('150g')).toBe(150);expect(coerceNumber('1,5')).toBe(1.5);expect(coerceNumber('abc')).toBe('abc');
 const r=mealSchema.parse(textual);
 expect(r.items[0]).toMatchObject({grams:150,calories:195.5,carbs:42.1});expect(r.items[1]?.fiber).toBe(0);
});
function geminiReturns(...bodies:unknown[]){
 localStorage.setItem('frangometro:private:gemini','k');
 const f=vi.fn();for(const b of bodies)f.mockResolvedValueOnce(new Response(JSON.stringify({candidates:[{content:{parts:[{text:typeof b==='string'?b:JSON.stringify(b)}]}}]}),{status:200}));
 vi.stubGlobal('fetch',f);return f;
}
it('aceita resposta textual sem erro',async()=>{geminiReturns(textual);const r=await deviceEstimate('arroz');expect(r.error).toBeUndefined();expect(r.items).toHaveLength(2);});
it('tenta de novo e, se continuar ruim, mostra mensagem amigável sem JSON técnico',async()=>{
 const f=geminiReturns({items:[{name:'x'}]},{items:[{name:'x'}]});const r=await deviceEstimate('x');
 expect(f).toHaveBeenCalledTimes(2);expect(r.error).toMatch(/registre manualmente/);expect(r.error).not.toMatch(/invalid_type|expected/);
});
it('se a 2ª tentativa vier correta, usa ela',async()=>{geminiReturns({items:[]},textual);const r=await deviceEstimate('x');expect(r.error).toBeUndefined();expect(r.items).toHaveLength(2);});
const record=vi.fn();
vi.mock('@/components/frangometro/state',()=>({useFrango:()=>({setNotice:()=>{}})}));
vi.mock('@/components/frangometro/journal-state',()=>({useJournal:()=>({record,records:[]})}));
import { MoodPicker } from '@/components/frangometro/mood-journal';
it('humor: tocar no rosto só seleciona; Salvar registra e fecha',()=>{
 const close=vi.fn();
 render(<MoodPicker close={close}/>);
 const save=screen.getByRole('button',{name:'Salvar'}) as HTMLButtonElement;
 expect(save.disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:/^4 ·/}));
 expect(close).not.toHaveBeenCalled();expect(record).not.toHaveBeenCalled();
 expect(screen.getByRole('button',{name:/^4 ·/}).getAttribute('aria-pressed')).toBe('true');
 fireEvent.change(screen.getByRole('textbox'),{target:{value:'dia bom'}});
 expect(close).not.toHaveBeenCalled();
 fireEvent.click(save);expect(close).toHaveBeenCalledTimes(1);
 expect(record).toHaveBeenCalledWith('mood',expect.any(String),4,'nível',expect.objectContaining({text:'dia bom'}));
});
