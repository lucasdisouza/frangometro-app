import { useMemo, useState } from 'react';
import type { ProgressPhoto } from './complete-state';
import { useJournal } from './journal-state';
import { dayLabel } from './day-labels';
import { profileMeasureLabel } from './personal-target-rules';
import { compareRows, diffText } from './photo-compare-rules';

const fmt = (n: number | null, u: string) => n === null ? '—' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${u}`;

/** Duas fotos da mesma posição lado a lado, com peso e medidas de cada data. */
export function PhotoCompare({ photos }: { photos: ProgressPhoto[] }) {
  const j = useJournal();
  const views = ['Frente', 'Lado', 'Costas'].filter(v => photos.filter(p => p.view === v).length >= 2);
  const [view, setView] = useState(views[0] ?? 'Frente');
  const list = useMemo(() => photos.filter(p => p.view === view).sort((a, b) => a.at.localeCompare(b.at)), [photos, view]);
  const [beforeId, setBeforeId] = useState(''); const [afterId, setAfterId] = useState('');
  const before = list.find(p => p.id === beforeId) ?? list[0]; const after = list.find(p => p.id === afterId) ?? list.at(-1);
  const metrics = useMemo(() => j.metrics.map(m => ({ id: m.id, label: profileMeasureLabel(m), unit: m.unit })), [j.metrics]);
  const rows = useMemo(() => before && after ? compareRows(j.records, metrics, before.at, after.at) : [], [j.records, metrics, before, after]);
  if (!views.length) return <p className="e-muted">Para comparar, tire pelo menos 2 fotos na mesma posição em datas diferentes.</p>;
  return <div className="photo-compare">
    <div className="e-chips" role="radiogroup" aria-label="Posição">{views.map(v => <button type="button" role="radio" aria-checked={view === v} data-active={view === v} key={v} onClick={() => { setView(v); setBeforeId(''); setAfterId(''); }}>{v}</button>)}</div>
    <div className="photo-compare-pick">
      <label className="e-field">Antes<select value={before?.id ?? ''} onChange={e => setBeforeId(e.target.value)}>{list.map(p => <option key={p.id} value={p.id}>{dayLabel(p.at)}</option>)}</select></label>
      <label className="e-field">Depois<select value={after?.id ?? ''} onChange={e => setAfterId(e.target.value)}>{list.map(p => <option key={p.id} value={p.id}>{dayLabel(p.at)}</option>)}</select></label>
    </div>
    {before && after && <><div className="photo-compare-pair">{[before, after].map((p, i) => <figure key={p.id + i}><img src={p.src} alt={`${p.view} · ${i ? 'depois' : 'antes'} · ${dayLabel(p.at)}`} /><figcaption><strong>{i ? 'Depois' : 'Antes'}</strong> · {dayLabel(p.at)}<br />Peso {fmt(i ? rows[0]?.after ?? null : rows[0]?.before ?? null, 'kg')}</figcaption></figure>)}</div>
      <ul className="photo-compare-diff">{rows.map(r => <li key={r.label}><span>{r.label}</span><strong>{diffText(r)}</strong><small>{fmt(r.before, r.unit)} → {fmt(r.after, r.unit)}</small></li>)}</ul>
      <p className="e-muted">Peso e medidas: o registro mais perto de cada foto. Fotos não são analisadas por IA.</p></>}
  </div>;
}
