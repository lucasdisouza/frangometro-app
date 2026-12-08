import {describe,it,expect} from 'vitest';
import {prepareProfileMeasures} from '../components/frangometro/personal-target-rules';
import type {Metric} from '../components/frangometro/journal-data';
describe('profile measurements',()=>{
 it('records left and right limbs separately',()=>{
 let id=0;const result=prepareProfileMeasures([],{'Braço:Esquerdo':'31','Braço:Direito':'32','Antebraço:Esquerdo':'25','Antebraço:Direito':'26','Coxa:Esquerdo':'54','Coxa:Direito':'55','Panturrilha:Esquerdo':'36','Panturrilha:Direito':'37'},()=>String(++id));
 expect(result.entries.map(e=>[e.metric.name,e.metric.side,e.value])).toEqual([['Braço','Esquerdo',31],['Braço','Direito',32],['Antebraço','Esquerdo',25],['Antebraço','Direito',26],['Coxa','Esquerdo',54],['Coxa','Direito',55],['Panturrilha','Esquerdo',36],['Panturrilha','Direito',37]]);
 expect(new Set(result.entries.map(e=>e.metric.id)).size).toBe(8);
 });
 it('preserves old unsided records and reuses the existing sided identity',()=>{
 const old:Metric={id:'old',name:'Braço',side:'Sem lado',unit:'cm',period:'Mensal',reminder:false};const left:Metric={...old,id:'left',side:'Esquerdo'};
 const result=prepareProfileMeasures([old,left],{'Braço:Esquerdo':'31,5','Braço:Direito':'32'},()=> 'right');
 expect(result.metrics[0]).toEqual(old);expect(result.entries.map(e=>[e.metric.id,e.value])).toEqual([['left',31.5],['right',32]]);expect(result.metrics).toHaveLength(3);
 });
 it('rejects invalid measurements before any recording',()=>{expect(()=>prepareProfileMeasures([],{'Braço:Esquerdo':'31','Braço:Direito':'9'},()=> 'new')).toThrow();});
});