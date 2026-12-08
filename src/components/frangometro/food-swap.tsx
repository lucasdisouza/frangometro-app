import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { FoodItem } from './complete-data';
import { searchFoods } from './food-swap-rules';

// Busca dentro do item para trocar o alimento que a IA errou.
export function FoodSwap({ name, onPick, onCancel }: { name: string; onPick: (food: FoodItem) => void; onCancel: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FoodItem[] | null>(null);
  const run = () => setResults(searchFoods(query));
  return <div className="food-swap">
    <form onSubmit={(e) => { e.preventDefault(); run(); }}>
      <label className="e-field">Trocar {name} por<input value={query} placeholder="Nome do alimento certo" autoFocus onChange={(e) => setQuery(e.target.value)} /></label>
      <div className="action-row">
        <Button variant="tool" size="touch" className="e-outline" type="submit" disabled={!query.trim()}><Search />Buscar</Button>
        <Button variant="tool" size="touch" type="button" aria-label="Cancelar troca" onClick={onCancel}><X />Cancelar</Button>
      </div>
    </form>
    {results && !results.length && <p role="status" className="e-muted">Nada encontrado. Tente outro nome.</p>}
    {results && results.length > 0 && <div className="food-swap-results" role="listbox" aria-label="Resultados da troca">
      {results.map((f) => <Button key={f.id} variant="tool" size="touch" className="e-library-row food-search-row" onClick={() => onPick(f)}><span><strong>{f.nome}</strong><small>{f.kcal_100g} kcal / 100 g · {f.fonte === 'TACO' ? 'TACO, aprox.' : 'estimativa: confira o rótulo'}</small></span></Button>)}
    </div>}
  </div>;
}
