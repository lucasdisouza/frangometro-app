import { InfoText } from './info-text';
import { useState } from 'react';
import { Barcode, Camera, Check, ChevronDown, Repeat2, ScanText, Search, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { foods, foodPortion, type FoodItem } from './complete-data';
import { Sheet } from './electric-parts';
import { useFrango } from './state';
import { dateKey } from './training-plan';
import { shortDayLabel } from './day-labels';
import { useJournal } from './journal-state';
import { useComplete } from './complete-state';
import { registroInitialMode } from './onboarding-draft-rules';
import { useRaelAssistant } from './rael-assistant';
import { GeminiSettings, useGeminiKey } from './gemini-settings';
import type { MealSlot } from './journal-data';
import { PhotoPicker } from './photo-picker';
import { MealPhotoReview } from './meal-photo-review';
import { maxPhotos } from './gemini-device';
import { FoodSwap } from './food-swap';
import { searchFoods } from './food-swap-rules';
import { normalize } from './complete-data';
import { MicButton } from './voice-input';
import { BarcodeReader, LabelReader } from './packaged-food';
import { packagedToPlate, sourceLabel, type PackagedFood } from './packaged-food-rules';
import type { SavedPlate } from './journal-data';
import { foodMicros, rescaleSnapshot, scaleMicros, type MicroSnapshot, type Micros100g } from './micronutrientes';
import { microsLine, sumMicros } from './nutrient-estimate';

type PendingRow = {
 key: string;
 name: string;
 grams: number;
 food?: FoodItem;
 base?: { grams: number; calories: number; protein: number; carbs: number; fat: number; fiber: number; micros100g?: Micros100g | undefined; micros?: MicroSnapshot | undefined };
 estimated: boolean;
 source?: string;
};
type Mode = 'texto' | 'foto' | 'rotulo' | 'codigo';

function rowValues(row: PendingRow) {
 if (row.food) return foodPortion(row.food, row.grams);
 const base = row.base;
 if (!base || base.grams <= 0) return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
 const factor = row.grams / base.grams;
 const round = (n: number) => Math.round(n * 10) / 10;
 return { calories: Math.round(base.calories * factor), protein: round(base.protein * factor), carbs: round(base.carbs * factor), fat: round(base.fat * factor), fiber: round(base.fiber * factor) };
}

// Snapshot de micros da linha nas gramas atuais; sem dado, undefined (ausente != zero).
function rowMicros(row: PendingRow): MicroSnapshot | undefined {
 if (row.food) return foodMicros(row.food, row.grams);
 if (row.base?.micros100g) return scaleMicros(row.base.micros100g, row.grams);
 if (row.base?.micros) return rescaleSnapshot(row.base.micros, row.base.grams, row.grams);
 return undefined;
}

export function MealFoodEntry({ slot, close, initialMode }: { slot: MealSlot; close: () => void; initialMode?: string }) {
 const s = useFrango(); const j = useJournal(); const c = useComplete(); const ai = useRaelAssistant(); const keyAvailable = useGeminiKey();
 const [query, setQuery] = useState(''); const [results, setResults] = useState<FoodItem[]>([]);
 const [rows, setRows] = useState<PendingRow[]>([]); const [openRow, setOpenRow] = useState<string | null>(null); const [swapRow, setSwapRow] = useState<string | null>(null);
 const [aiText, setAiText] = useState(''); const [mode, setMode] = useState<Mode | null>(() => (initialMode === 'foto' || initialMode === 'texto' || initialMode === 'rotulo' || initialMode === 'codigo' ? initialMode : registroInitialMode(c.extras.registro))); const [mine, setMine] = useState<SavedPlate[]>([]); const [busy, setBusy] = useState(false); const [aiError, setAiError] = useState('');
 const [activate, setActivate] = useState(false); const [saved, setSaved] = useState(false);
 const [slotId,setSlotId]=useState(slot.id);
 const selectedSlot=j.slots.find(v=>v.id===slotId&&!v.hidden);
 const time = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

 function search() {
  find(query);
 }
 // Busca enquanto digita: seus alimentos guardados primeiro, depois a base.
 function find(text: string) {
  const q = text.trim().toLowerCase();
  const words = normalize(q) ? q.split(/\s+/).map(normalize).filter(Boolean) : [];
  setMine(q.length >= 2 ? j.plates.filter(p => p.category === 'Alimentos' && words.every(w => normalize(p.name).includes(w))).slice(0, 5) : []);
  setResults(q.length >= 2 ? searchFoods(q).slice(0, 40) : []);
 }
 function pick(next: Mode) {
  if (next !== 'codigo' && !keyAvailable) { setActivate(true); return; }
  setAiError(''); setMode(mode === next ? null : next);
 }
 function addPackaged(food: PackagedFood, save: boolean) {
  setRows(v => [...v, { key: crypto.randomUUID(), name: food.nome, grams: food.porcao_g, base: { grams: 100, calories: food.kcal, protein: food.proteina, carbs: food.carbo, fat: food.gordura, fiber: food.fibra, micros100g: food.micros_100g }, estimated: false, source: sourceLabel(food) }]);
  if (save && !j.plates.some(p => p.category === 'Alimentos' && normalize(p.name) === normalize(food.nome))) { j.setPlates([...j.plates, packagedToPlate(food, crypto.randomUUID())]); s.setNotice(`${food.nome} guardado em Meus alimentos.`); }
  setMode(null);
 }
 function addMine(p: SavedPlate) {
  const grams = p.unit === 'g' && p.portion > 0 ? p.portion : 100;
  setRows(v => [...v, { key: crypto.randomUUID(), name: p.name, grams, base: { grams, calories: p.calories, protein: p.protein, carbs: p.carbs, fat: p.fat, fiber: p.fiber ?? 0, micros: p.micros }, estimated: false, source: 'meu alimento' }]);
  setResults([]); setMine([]); setQuery('');
 }
 function swapFood(key: string, food: FoodItem) {
  setRows(list => list.map(r => r.key === key ? { key, name: food.nome, grams: r.grams, food, estimated: false } : r));
  setSwapRow(null); setOpenRow(key);
 }
 function addFood(food: FoodItem) {
  setRows(v => [...v, { key: crypto.randomUUID(), name: food.nome, grams: food.porcao_g ?? 100, food, estimated: false }]);
  setResults([]); setMine([]); setQuery('');
 }
 function addPlate(id: string) {
  const plate = j.plates.find(p => p.id === id); if (!plate) return;
  setRows(v => [...v, { key: crypto.randomUUID(), name: plate.name, grams: plate.portion, base: { grams: plate.portion, calories: plate.calories, protein: plate.protein, carbs: plate.carbs, fat: plate.fat, fiber: plate.fiber ?? 0, micros: plate.micros }, estimated: false }]);
 }
 async function describe() {
  if (!keyAvailable) { setActivate(true); return; }
  if (!aiText.trim()) return;
  setBusy(true); setAiError('');
  const result = await ai.estimateText(aiText);
  setBusy(false);
  if (result.error) { setAiError(result.error); return; }
  setRows(v => [...v, ...result.items.map(item => ({ key: crypto.randomUUID(), name: item.name, grams: item.grams, base: { ...item }, estimated: true }))]);
  setAiText(''); setMode(null);
 }
 const [photos, setPhotos] = useState<string[]>([]);
 function pickPhoto(files: File[]) {
  const room = maxPhotos - photos.length; if (room <= 0 || !files.length) return;
  const ok = files.filter(f => f.type.startsWith('image/') && f.size <= 5 * 1024 * 1024);
  setAiError(ok.length < files.length ? 'Escolha imagens de até 5 MB.' : files.length > room ? `Cabem até ${maxPhotos} fotos por refeição. Usei as primeiras.` : '');
  for (const file of ok.slice(0, room)) {
   const reader = new FileReader();
   reader.onload = () => { const url = reader.result; if (typeof url === 'string') setPhotos(v => v.length < maxPhotos ? [...v, url] : v); };
   reader.readAsDataURL(file);
  }
 }
 async function analyzePhoto(hint: string) {
  if (!photos.length || busy) return;
  if (!keyAvailable) { setActivate(true); return; }
  setBusy(true); setAiError('');
  const result = await ai.estimate(photos, hint || undefined);
  setBusy(false);
  if (result.error) { setAiError(result.error); return; }
  if (!result.items.length) { setAiError(photos.length > 1 ? 'A IA não reconheceu alimentos nestas fotos. Tente outras ou busque pelo nome.' : 'A IA não reconheceu alimentos nesta foto. Tente outra ou busque pelo nome.'); return; }
  setRows(v => [...v, ...result.items.map(item => ({ key: crypto.randomUUID(), name: item.name, grams: item.grams, base: { ...item }, estimated: true }))]);
  setPhotos([]); setMode(null);
 }
 function launch() {
  if (!rows.length || saved || !selectedSlot) return;
  for (const row of rows) {
   const values = rowValues(row);
   const micros = rowMicros(row); s.logMeal({ slotId: selectedSlot.id, name: selectedSlot.name, detail: `${row.name} · ${row.grams} g`, ...values, ...(micros ? { micros } : {}), time: time() });
  }
  setSaved(true);
  setTimeout(() => { setSaved(false); close(); }, 1500);
 }

 const totals = rows.reduce((sum, row) => { const v = rowValues(row); return { calories: sum.calories + v.calories, protein: Math.round((sum.protein + v.protein) * 10) / 10, carbs: Math.round((sum.carbs + v.carbs) * 10) / 10, fat: Math.round((sum.fat + v.fat) * 10) / 10, fiber: Math.round((sum.fiber + v.fiber) * 10) / 10 }; }, { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });

 return <div className="meal-entry"><label className="meal-entry-destination"><span>Refeição</span><select aria-label="Refeição de destino" value={slotId} disabled={saved} onChange={e=>setSlotId(e.target.value)}>{j.slots.filter(v=>!v.hidden).map(v=><option key={v.id} value={v.id}>{v.name} · {v.time}</option>)}</select></label>{s.selectedDate!==dateKey()&&<p className="meal-entry-day" role="status">Vai para <strong>{shortDayLabel(s.selectedDate)}</strong>, não para hoje.<Button variant="tool" size="touch" disabled={saved} onClick={()=>s.setSelectedDate(dateKey())}>Lançar hoje</Button></p>}
  <form className="meal-entry-search" onSubmit={e => { e.preventDefault(); search(); }}>
   <label className="e-field">Buscar alimento<input value={query} type="search" enterKeyHint="search" placeholder="arroz, ovo, banana…" onChange={e => { setQuery(e.target.value); find(e.target.value); }} /></label>
  </form>
  {query.trim().length >= 2 && !results.length && !mine.length && <p className="meal-entry-none">Nada com esse nome. Tente outra palavra ou use um dos jeitos abaixo.</p>}
  {mine.length > 0 && <div className="meal-entry-results" aria-label="Meus alimentos">
   {mine.map(p => <Button key={p.id} variant="tool" size="touch" className="e-library-row food-search-row" onClick={() => addMine(p)}><span><strong>{p.name}</strong><small>{p.calories} kcal em {p.portion} {p.unit} · meu alimento</small></span></Button>)}
  </div>}
  {results.length > 0 && <div className="meal-entry-results" role="listbox" aria-label="Resultados da busca">
   {results.map(f => <Button key={f.id} variant="tool" size="touch" className="e-library-row food-search-row" onClick={() => addFood(f)}><span><strong>{f.nome}</strong><small>{f.kcal_100g} kcal / 100 g · {f.fonte === 'TACO' ? 'TACO, aprox.' : 'estimativa: confira o rótulo'}</small></span></Button>)}
  </div>}
  {results.length > 0 && <p className="food-source-note">Valores da Tabela TACO (Unicamp, 4ª edição) quando o alimento está nela. Os outros são estimativas e aparecem marcados assim.</p>}
  {j.plates.some(p => p.category === 'Refeições' || p.category === 'Receitas') && <div className="e-chips" aria-label="Refeições prontas">
   {j.plates.filter(p => p.category === 'Refeições' || p.category === 'Receitas').map(p => <Button key={p.id} variant="tool" size="touch" onClick={() => addPlate(p.id)}>{p.name}</Button>)}
  </div>}
  <p className="meal-entry-or">{rows.length ? 'Adicionar mais:' : 'Ou lance de outro jeito:'}</p>
  <div className="meal-entry-modes" role="group" aria-label="Outros jeitos de lançar">
   {([['texto', <Sparkles key="i" />, 'Descrever ou falar', 'a IA monta os itens'], ['foto', <Camera key="i" />, 'Foto do prato', 'a IA estima as gramas'], ['rotulo', <ScanText key="i" />, 'Ler rótulo', 'tabela da embalagem'], ['codigo', <Barcode key="i" />, 'Código de barras', 'busca o produto']] as const).map(([id, icon, label, hint]) => <button type="button" key={id} className="meal-mode" aria-pressed={mode === id} onClick={() => pick(id)}>{icon}<strong>{label}</strong><small>{hint}</small></button>)}
  </div>
  {mode === 'texto' && <div className="meal-entry-ai">
   <label className="e-field">O que você comeu?<textarea value={aiText} placeholder="arroz, feijão e um filé de frango grelhado" onChange={e => setAiText(e.target.value)} /></label>
   <div className="action-row meal-entry-ai-actions"><MicButton disabled={busy} onText={t => setAiText(v => (v.trim() ? `${v.trim()}, ${t}` : t))} /><Button variant="app" size="touch" disabled={busy || !aiText.trim()} onClick={describe}>{busy ? 'Montando…' : 'Montar itens'}</Button></div>
   <InfoText>Pode escrever como fala, com ou sem gramas. A IA separa os itens e você confere antes de lançar.</InfoText>
   {aiError && <p role="alert">{aiError}</p>}
  </div>}
  {mode === 'foto' && <div className="meal-entry-photo">
   {!photos.length && <PhotoPicker disabled={busy} multiple onSelect={pickPhoto} />}
   {!photos.length && <InfoText>Foto de cima, com o prato inteiro. Dá para mandar até {maxPhotos} fotos da mesma refeição. A IA estima os alimentos e as gramas.</InfoText>}
   {photos.length > 0 && <MealPhotoReview images={photos} max={maxPhotos} busy={busy} onAnalyze={analyzePhoto} onRemove={i => setPhotos(v => v.filter((_, k) => k !== i))} onAdd={pickPhoto} />}
   {aiError && <p role="alert">{aiError}</p>}
  </div>}
  {mode === 'rotulo' && <LabelReader onAdd={addPackaged} needKey={() => { if (keyAvailable) return false; setActivate(true); return true; }} />}
  {mode === 'codigo' && <BarcodeReader onAdd={addPackaged} onLabel={() => pick('rotulo')} />}
  {rows.length > 0 && <div className="meal-entry-list">
   {rows.some(r => r.estimated) && <p className="meal-entry-review" role="status"><Sparkles />Confira o que a IA viu. Errou o alimento? Toque em Trocar. Se estiver certo, é só lançar.</p>}
   {rows.map(row => { const v = rowValues(row); const open = openRow === row.key; return <article className="meal-entry-row" key={row.key}>
    <div className="meal-entry-line">
     <Button variant="tool" size="touch" className="meal-entry-name" aria-expanded={open} aria-label={`${row.name}: mostrar macros`} onClick={() => setOpenRow(open ? null : row.key)}><ChevronDown data-open={open} /><span>{row.name}{row.estimated ? <small> · estimativa da IA</small> : row.source ? <small> · {row.source}</small> : null}</span></Button>
     <label className="meal-entry-grams"><span className="e-label">G</span><input type="number" min="1" step="any" inputMode="decimal" aria-label={`Gramas de ${row.name}`} value={row.grams} onChange={e => setRows(list => list.map(r => r.key === row.key ? { ...r, grams: Number(e.target.value) } : r))} /></label>
     <strong className="meal-entry-kcal">{v.calories} kcal</strong>
     <Button variant="tool" size="touch" aria-label={`Tirar ${row.name}`} onClick={() => setRows(list => list.filter(r => r.key !== row.key))}><Trash2 /></Button>
    </div>
    <Button variant="tool" size="touch" className="meal-entry-swap" aria-label={`Trocar ${row.name}`} aria-expanded={swapRow === row.key} onClick={() => setSwapRow(swapRow === row.key ? null : row.key)}><Repeat2 />Trocar alimento</Button>
    {swapRow === row.key && <FoodSwap name={row.name} onPick={food => swapFood(row.key, food)} onCancel={() => setSwapRow(null)} />}
    {open && <p className="meal-entry-macros">Proteína {v.protein} g · Carboidrato {v.carbs} g · Gordura {v.fat} g · Fibra {v.fiber} g{microsLine(rowMicros(row)) ? ` · Micros estimados: ${microsLine(rowMicros(row))}` : ''}{row.food ? (row.food.fonte === 'TACO' ? ' · TACO, aprox.' : ' · estimativa: confira o rótulo') : row.source ? ` · ${row.source}` : ' · estimativa da IA: confira'}</p>}
   </article>; })}
   <div className="meal-entry-total"><span>Total da refeição</span><strong>{totals.calories} kcal</strong><small>P {totals.protein} g · C {totals.carbs} g · G {totals.fat} g · Fibra {totals.fiber} g{microsLine(sumMicros(rows.map(r => ({ micros: rowMicros(r) })))) ? ` · Micros estimados: ${microsLine(sumMicros(rows.map(r => ({ micros: rowMicros(r) }))))}` : ''}</small></div>
  </div>}
  <Button variant="app" size="touch" className="e-wide meal-entry-launch" disabled={!rows.length || saved || !selectedSlot || rows.some(r=>!(r.grams>0))} onClick={launch}>{saved ? <><Check />Lançada</> : `Lançar ${selectedSlot?.name.toLowerCase()??'refeição'}`}</Button>
  <Sheet title="Ligar a IA grátis" open={activate} close={() => setActivate(false)}><GeminiSettings onDone={() => setActivate(false)} /></Sheet>
 </div>;
}
