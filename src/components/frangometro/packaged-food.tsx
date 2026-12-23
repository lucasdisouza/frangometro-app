import { useState } from 'react';
import { Barcode, Check, ScanText, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PhotoPicker } from './photo-picker';
import { deviceGemini, getDeviceKey } from './gemini-device';
import { cleanBarcode, labelPrompt, labelToFood, offToFood, offUrl, sourceLabel, validBarcode, type PackagedFood } from './packaged-food-rules';

const readFile = (file: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => typeof r.result === 'string' ? ok(r.result) : no(new Error('')); r.onerror = () => no(new Error('')); r.readAsDataURL(file); });
const fileOk = (f: File | undefined): f is File => !!f && f.type.startsWith('image/') && f.size <= 8 * 1024 * 1024;

// Confere e ajusta o que foi lido antes de entrar na refeição.
function FoodCheck({ food, onAdd }: { food: PackagedFood; onAdd: (food: PackagedFood, save: boolean) => void }) {
  const [f, setF] = useState(food); const [save, setSave] = useState(true);
  const field = (key: 'kcal' | 'proteina' | 'carbo' | 'gordura' | 'fibra' | 'porcao_g', label: string) =>
    <label className="e-field" key={key}>{label}<input type="number" inputMode="decimal" min="0" step="any" value={f[key]} onChange={e => setF({ ...f, [key]: Number(e.target.value) })} /></label>;
  return <div className="packaged-check">
    <p className="packaged-source"><Check />Achei. Confira com a embalagem ({sourceLabel(f)}).</p>
    <label className="e-field">Nome<input value={f.nome} maxLength={120} onChange={e => setF({ ...f, nome: e.target.value })} /></label>
    <p className="packaged-per">Valores por 100 g</p>
    <div className="c-form-grid">{field('kcal', 'kcal')}{field('proteina', 'Proteína g')}{field('carbo', 'Carboidrato g')}{field('gordura', 'Gordura g')}{field('fibra', 'Fibra g')}{field('porcao_g', 'Você comeu (g)')}</div>
    <label className="c-checkbox"><input type="checkbox" checked={save} onChange={e => setSave(e.target.checked)} />Guardar em Meus alimentos para a próxima vez</label>
    <Button variant="app" size="touch" className="e-wide" disabled={!f.nome.trim() || f.porcao_g <= 0} onClick={() => onAdd({ ...f, nome: f.nome.trim() }, save)}>Adicionar à refeição</Button>
  </div>;
}

export function LabelReader({ onAdd, needKey }: { onAdd: (food: PackagedFood, save: boolean) => void; needKey: () => boolean }) {
  const [photo, setPhoto] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [food, setFood] = useState<PackagedFood | null>(null);
  async function read() {
    if (needKey()) return;
    setBusy(true); setError('');
    try { const found = labelToFood(await deviceGemini(labelPrompt, photo)); if (found) setFood(found); else setError('Não consegui ler a tabela. Tente uma foto mais de perto, reta e com luz.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não deu para ler agora.'); }
    setBusy(false);
  }
  if (food) return <FoodCheck food={food} onAdd={onAdd} />;
  return <div className="packaged-panel">
    <p className="packaged-intro"><ScanText />Foto da tabela nutricional da embalagem. A IA lê os valores e você confere.</p>
    {!photo && <PhotoPicker disabled={busy} onSelect={async files => { const f = files[0]; if (!fileOk(f)) { setError('Escolha uma imagem de até 8 MB.'); return; } setError(''); setPhoto(await readFile(f)); }} />}
    {photo && <><img className="packaged-photo" src={photo} alt="Foto do rótulo" /><div className="action-row"><Button variant="app" size="touch" disabled={busy} onClick={read}>{busy ? 'Lendo o rótulo…' : 'Ler rótulo'}</Button><Button variant="tool" size="touch" className="e-outline" disabled={busy} onClick={() => setPhoto('')}>Outra foto</Button></div></>}
    {error && <p role="alert">{error}</p>}
  </div>;
}

type Detector = { detect(src: ImageBitmap): Promise<{ rawValue: string }[]> };
async function codeFromPhoto(file: File): Promise<string> {
  const D = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  if (D) {
    try { const found = await new D({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }).detect(await createImageBitmap(file)); const code = found.map(x => cleanBarcode(x.rawValue)).find(validBarcode); if (code) return code; } catch { /* cai para a IA */ }
  }
  if (!getDeviceKey()) return '';
  const raw = await deviceGemini('Leia os números impressos embaixo do código de barras desta foto. Responda só JSON: {"codigo":"apenas os dígitos"}. Se não houver código de barras legível, {"codigo":""}.', await readFile(file));
  const code = cleanBarcode(String((raw as { codigo?: unknown })?.codigo ?? ''));
  return validBarcode(code) ? code : '';
}


// Cache local do Open Food Facts: mesmo código não consulta a rede de novo por 30 dias.
const OFF_CACHE_KEY = 'frangometro:off-cache-v1';
const OFF_CACHE_TTL = 30 * 24 * 60 * 60 * 1000;
type OffCache = Record<string, { at: number; food: PackagedFood | null }>;
const offInflight = new Map<string, Promise<PackagedFood | null>>();
function offCacheRead(code: string): PackagedFood | null | undefined {
  try {
    const all = JSON.parse(localStorage.getItem(OFF_CACHE_KEY) ?? '{}') as OffCache;
    const hit = all[code];
    return hit && Date.now() - hit.at < OFF_CACHE_TTL ? hit.food : undefined;
  } catch { return undefined; }
}
function offCacheWrite(code: string, food: PackagedFood | null) {
  try {
    const all = JSON.parse(localStorage.getItem(OFF_CACHE_KEY) ?? '{}') as OffCache;
    all[code] = { at: Date.now(), food };
    const entries = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, 200);
    localStorage.setItem(OFF_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch { /* sem espaço: segue sem cache */ }
}
async function lookupOff(code: string): Promise<PackagedFood | null> {
  const cached = offCacheRead(code);
  if (cached !== undefined) return cached;
  let pending = offInflight.get(code);
  if (!pending) {
    pending = (async () => {
      const res = await fetch(offUrl(code));
      if (!res.ok && res.status !== 404) throw new Error(String(res.status));
      const found = offToFood(await res.json().catch(() => null), code);
      offCacheWrite(code, found);
      return found;
    })().finally(() => offInflight.delete(code));
    offInflight.set(code, pending);
  }
  return pending;
}

export function BarcodeReader({ onAdd, onLabel }: { onAdd: (food: PackagedFood, save: boolean) => void; onLabel: () => void }) {
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [missing, setMissing] = useState(false); const [food, setFood] = useState<PackagedFood | null>(null);
  async function lookup(value = code) {
    const c = cleanBarcode(value); setCode(c); setMissing(false);
    if (!validBarcode(c)) { setError('Confira o número: são 8 ou 13 dígitos, embaixo das barras.'); return; }
    setBusy(true); setError('');
    try {
      const found = await lookupOff(c);
      if (found) setFood(found); else setMissing(true);
    } catch { setError('Sem conexão com a base de produtos. Tente de novo ou leia o rótulo.'); }
    setBusy(false);
  }
  if (food) return <FoodCheck food={food} onAdd={onAdd} />;
  return <div className="packaged-panel">
    <p className="packaged-intro"><Barcode />Foto do código de barras ou digite os números. Os dados vêm do Open Food Facts, uma base aberta de produtos.</p>
    <PhotoPicker disabled={busy} onSelect={async files => { const f = files[0]; if (!fileOk(f)) { setError('Escolha uma imagem de até 8 MB.'); return; } setBusy(true); setError(''); try { const c = await codeFromPhoto(f); setBusy(false); if (c) await lookup(c); else setError('Não consegui ler o código na foto. Digite os números que ficam embaixo das barras.'); } catch (e) { setBusy(false); setError(e instanceof Error ? e.message : 'Não deu para ler agora.'); } }} />
    <form className="barcode-form" onSubmit={e => { e.preventDefault(); void lookup(); }}>
      <label className="e-field">Número do código<input inputMode="numeric" autoComplete="off" placeholder="7891234567895" value={code} maxLength={18} onChange={e => setCode(e.target.value)} /></label>
      <Button variant="tool" size="touch" className="e-outline" type="submit" disabled={busy || cleanBarcode(code).length < 8}><Search />{busy ? 'Buscando…' : 'Buscar'}</Button>
    </form>
    {missing && <div role="status" className="barcode-missing"><p>Esse produto ainda não está na base aberta. Dá para ler a tabela do rótulo.</p><Button variant="tool" size="touch" className="e-outline" onClick={onLabel}><ScanText />Ler rótulo</Button></div>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
