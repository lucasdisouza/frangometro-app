import { Button } from '@/components/ui/button';
import type { NutritionValues } from './nutrition-values';

const fields: {key:keyof NutritionValues;label:string}[]=[
 {key:'calories',label:'Energia · kcal'}, {key:'protein',label:'Proteína · g'},
 {key:'carbs',label:'Carboidrato · g'}, {key:'fat',label:'Gordura · g'}, {key:'fiber',label:'Fibra · g'},
];
export function NutritionEditor({values,change,reset}:{values:NutritionValues;change:(key:keyof NutritionValues,value:number|undefined)=>void;reset:()=>void}){
 return <details><summary>Editar nutrientes</summary><div className="c-form-grid">{fields.map(field=><label className="e-field" key={field.key}>{field.label}<input type="number" min="0" step="any" inputMode="decimal" value={values[field.key]} onChange={e=>change(field.key,e.target.value===''?undefined:Number(e.target.value))}/></label>)}</div><Button variant="tool" size="touch" onClick={reset}>Restaurar valores da tabela</Button></details>;
}