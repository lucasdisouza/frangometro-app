import { useMemo, useState } from 'react';
import { Check, Copy, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFrango } from './state';
import { useComplete } from './complete-state';
import { useLocalState } from './local-state';
import { amountText, itemKey, shoppingList, shoppingText } from './shopping-rules';

type Saved = { checked: string[]; hidden: string[]; extra: { key: string; name: string }[] };
const empty: Saved = { checked: [], hidden: [], extra: [] };

/** Lista de compras montada com o que você comeu nos últimos 7 dias, mais o que você acrescentar. */
export function ShoppingList() {
  const s = useFrango(); const c = useComplete();
  const [saved, setSaved] = useLocalState<Saved>('shopping-list', empty);
  const [name, setName] = useState(''); const [msg, setMsg] = useState('');
  const fromMeals = useMemo(() => shoppingList(s.allMeals, c.today), [s.allMeals, c.today]);
  const items = [...fromMeals.filter(i => !saved.hidden.includes(i.key)).map(i => ({ key: i.key, name: i.name, amount: amountText(i) })), ...saved.extra.map(e => ({ key: e.key, name: e.name, amount: '' }))];
  const checked = new Set(saved.checked);
  const toggle = (key: string) => setSaved(v => ({ ...v, checked: v.checked.includes(key) ? v.checked.filter(k => k !== key) : [...v.checked, key] }));
  const remove = (key: string) => setSaved(v => ({ ...v, checked: v.checked.filter(k => k !== key), hidden: v.extra.some(e => e.key === key) ? v.hidden : [...v.hidden, key], extra: v.extra.filter(e => e.key !== key) }));
  function add() { const n = name.trim().slice(0, 60); if (!n) return; const key = `extra:${itemKey(n)}`; if (!items.some(i => i.key === key)) setSaved(v => ({ ...v, extra: [...v.extra, { key, name: n }] })); setName(''); }
  async function copy() {
    const text = shoppingText(items.filter(i => !checked.has(i.key)));
    try { if (navigator.share) await navigator.share({ title: 'Lista de compras', text }); else { await navigator.clipboard.writeText(text); setMsg('Lista copiada.'); } } catch { /* cancelou */ }
  }
  return <section className="shopping-list" aria-label="Lista de compras">
    <p className="e-muted">Do que você comeu nos últimos 7 dias. Marque o que já tem em casa ou já comprou.</p>
    {!items.length && <p className="c-empty">Registre refeições na semana e a lista se monta sozinha. Você também pode acrescentar itens.</p>}
    <ul>{items.map(i => <li key={i.key} data-checked={checked.has(i.key)}>
      <label><input type="checkbox" checked={checked.has(i.key)} onChange={() => toggle(i.key)} /><span><strong>{i.name}</strong>{i.amount && <small>{i.amount}</small>}</span></label>
      <button type="button" aria-label={`Tirar ${i.name} da lista`} onClick={() => remove(i.key)}><X size={16} /></button>
    </li>)}</ul>
    <form className="shopping-add" onSubmit={e => { e.preventDefault(); add(); }}><input value={name} maxLength={60} aria-label="Novo item" placeholder="Acrescentar item, ex.: azeite" onChange={e => setName(e.target.value)} /><Button variant="tool" size="touch" type="submit" className="e-outline" aria-label="Acrescentar"><Plus /></Button></form>
    <div className="action-row">
      {items.length > 0 && <Button variant="app" size="touch" onClick={() => void copy()}><Copy />Copiar ou enviar</Button>}
      {saved.checked.length > 0 && <Button variant="tool" size="touch" className="e-outline" onClick={() => setSaved(v => ({ ...v, checked: [] }))}><Check />Desmarcar tudo</Button>}
      {saved.hidden.length > 0 && <Button variant="tool" size="touch" className="e-outline" onClick={() => setSaved(v => ({ ...v, hidden: [] }))}>Mostrar tirados</Button>}
    </div>
    {msg && <p role="status" className="e-muted">{msg}</p>}
  </section>;
}
