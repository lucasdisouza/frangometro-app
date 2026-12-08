/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { storagePrefix } from './local-state';
import { useCloud } from './cloud-provider';
import { markUnsynced } from './sync-merge';
import { aplicarNoApp, CATEGORIAS, desfazerNoApp, lerArquivo, NOMES, planejarComo, relatorioCSV, STORE_KEYS, tudoConferido, type ImportLog, type Store } from '@/lib/migracao';

function lerStore(): Store { const s: Store = {}; for (const k of STORE_KEYS) { try { const v = localStorage.getItem(storagePrefix + k); if (v !== null) s[k] = JSON.parse(v); } catch { /* corrupt slice keeps default */ } } return s; }
const LOTE = 100;
async function gravar(store: Store, progresso: (n: number) => void) {
  const chaves = STORE_KEYS.filter(k => store[k] !== undefined);
  for (let i = 0; i < chaves.length; i++) {
    const k = chaves[i]!; const v = store[k];
    // listas grandes (fotos) são gravadas em lotes de 100 para não travar o aparelho
    if (Array.isArray(v) && v.length > LOTE) { for (let j = LOTE; j < v.length + LOTE; j += LOTE) { localStorage.setItem(storagePrefix + k, JSON.stringify(v.slice(0, Math.min(j, v.length)))); await new Promise(r => setTimeout(r, 0)); } }
    else localStorage.setItem(storagePrefix + k, JSON.stringify(v));
    progresso(Math.round(((i + 1) / chaves.length) * 100));
  }
  // Até subir para a conta, a busca da nuvem junta em vez de apagar o que entrou.
  markUnsynced(localStorage, chaves);
}
function baixar(log: ImportLog) { const url = URL.createObjectURL(new Blob([relatorioCSV(log)], { type: 'text/csv' })); const a = document.createElement('a'); a.href = url; a.download = `frangometro-relatorio-importacao-${log.at.slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url); }

function Tabela({ log, declarado }: { log: ImportLog; declarado?: Record<string, number> }) {
  return <><table className="e-set-table" aria-label={`Relatório ${log.nome}`}><thead><tr><th>CATEGORIA</th><th>LIDOS</th><th>NOVOS</th><th>JÁ EXISTIAM</th><th>IGNORADOS</th></tr></thead><tbody>{CATEGORIAS.filter(c => log.linhas[c]!.lidos).map(c => <tr key={c}><td>{NOMES[c]}</td><td>{log.linhas[c]!.lidos}</td><td>{log.linhas[c]!.importados}</td><td>{log.linhas[c]!.jaExistiam}</td><td>{log.linhas[c]!.ignorados}</td></tr>)}</tbody></table>
    {declarado && <p className="e-muted">Contagens declaradas no arquivo: {Object.entries(declarado).map(([k, v]) => `${k} ${v}`).join(' · ')}</p>}
    <p className="e-label">{tudoConferido(log) ? 'TUDO CONFERIDO' : 'ATENÇÃO: CONTAGENS NÃO FECHAM'}</p>
    {log.aviso.map(a => <p className="e-muted" key={a}>{a}</p>)}
    {log.ignorados.length > 0 && <details><summary>Ignorados ({log.ignorados.length})</summary><ul>{log.ignorados.map((i, n) => <li key={n}>{i.tipo} · {i.id}: {i.motivo}</li>)}</ul></details>}</>;
}

export function LegacyImport() {
  const cloud = useCloud();
  const [texto, setTexto] = useState(''); const [bruto, setBruto] = useState<any>(null); const [erro, setErro] = useState('');
  const [lucas, setLucas] = useState(false); const [sel, setSel] = useState<string[]>([]); const [leitura, setLeitura] = useState(0); const [grava, setGrava] = useState(-1);
  const [historico, setHistorico] = useState<ImportLog[]>([]); const [feito, setFeito] = useState<ImportLog[]>([]);
  useEffect(() => { setHistorico(lerStore()['legacy-imports'] ?? []); try { const f = JSON.parse(sessionStorage.getItem('frango-import-result') ?? 'null'); if (f) { setFeito(f); sessionStorage.removeItem('frango-import-result'); } } catch { /* none */ } }, []);
  const analisar = (t: string) => { const r = lerArquivo(t); if (r.erro) { setErro(r.erro); setBruto(null); return; } setErro(''); setBruto(r.bruto); setSel([r.plano.perfis[0].legacyPerfil]); };
  const plano = bruto ? planejarComo(bruto, lucas) : null;
  const previas = plano ? plano.perfis.filter((p: any) => sel.includes(p.legacyPerfil)).map((p: any) => aplicarNoApp(lerStore(), p, plano.ignorados.filter((i: any) => i.perfil === p.legacyPerfil), 'previa').log) : [];
  async function confirmar() {
    if (!plano) return; let store = lerStore(); const logs: ImportLog[] = [];
    for (const p of plano.perfis.filter((x: any) => sel.includes(x.legacyPerfil))) { const r = aplicarNoApp(store, p, plano.ignorados.filter((i: any) => i.perfil === p.legacyPerfil), crypto.randomUUID()); store = r.store; logs.push(r.log); }
    try { setGrava(0); await gravar(store, setGrava); } catch { setErro('O aparelho ficou sem espaço no meio da gravação. Toque em Continuar: o que já entrou não duplica.'); setGrava(-1); return; }
    if (cloud.session) await cloud.syncNow().catch(() => undefined);
    sessionStorage.setItem('frango-import-result', JSON.stringify(logs)); window.location.reload();
  }
  async function desfazer(id: string) { if (!window.confirm('Desfazer esta importação? Só o que ela criou será removido.')) return; await gravar(desfazerNoApp(lerStore(), id).store, () => undefined); if (cloud.session) await cloud.syncNow().catch(() => undefined); window.location.reload(); }

  return <div className="section-space">
    <p className="e-muted">Traga seus registros do app antigo. O arquivo é lido só neste aparelho: nada vai para IA nem para terceiros. Sua chave de IA antiga não é importada; digite de novo em Perfil › IA.</p>
    {feito.length > 0 && <section aria-label="Resultado da importação"><h3>Importação concluída</h3>{feito.map(l => <div key={l.id}><h4>{l.nome}</h4><Tabela log={l} /><Button variant="tool" size="touch" className="e-outline" onClick={() => baixar(l)}>Baixar relatório</Button></div>)}</section>}
    <label className="e-field">Arquivo .json do app antigo<input type="file" accept=".json,application/json,text/plain" onChange={e => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onprogress = ev => ev.lengthComputable && setLeitura(Math.round(ev.loaded / ev.total * 100)); r.onload = () => { setLeitura(100); analisar(String(r.result)); }; r.onerror = () => setErro('Não consegui ler o arquivo.'); r.readAsText(f); }} /></label>
    {leitura > 0 && leitura < 100 && <p className="e-muted" role="status">Lendo arquivo… {leitura}%</p>}
    <label className="e-field">Ou cole o texto de "Copiar tudo"<textarea rows={3} value={texto} onChange={e => setTexto(e.target.value)} /></label>
    <Button variant="tool" size="touch" className="e-outline" disabled={!texto.trim()} onClick={() => analisar(texto)}>Ler texto colado</Button>
    {erro && <p className="e-auth-error" role="alert">{erro}</p>}
    {plano && <>
      <label className="c-checkbox"><input type="checkbox" checked={lucas} onChange={e => setLucas(e.target.checked)} />Sou o Lucas (incluir pesos de 12/10 a 03/11 e a medida de 19/10)</label>
      {plano.perfis.length > 1 && <fieldset><legend className="e-label">PERFIS NO ARQUIVO · ESCOLHA QUAIS</legend>{plano.perfis.map((p: any) => <label className="c-checkbox" key={p.legacyPerfil}><input type="checkbox" checked={sel.includes(p.legacyPerfil)} onChange={e => setSel(v => e.target.checked ? [...v, p.legacyPerfil] : v.filter(x => x !== p.legacyPerfil))} />{p.nome || p.usuario?.nome || p.legacyPerfil}</label>)}</fieldset>}
      <h3>Conferência antes de gravar · nada foi gravado ainda</h3>
      {previas.map((l: ImportLog, i: number) => <div key={l.perfil}><h4>{l.nome}</h4><Tabela log={l} declarado={i === 0 ? bruto.contagens : undefined} /></div>)}
      {grava >= 0 && <p role="status" className="e-muted">Gravando… {grava}%</p>}
      <div className="action-row"><Button variant="app" size="touch" disabled={!sel.length || grava >= 0} onClick={() => void confirmar()}>Confirmar importação</Button>{erro && <Button variant="tool" size="touch" onClick={() => void confirmar()}>Continuar</Button>}</div>
    </>}
    <h3 className="section-space">Histórico de importações</h3>
    {!historico.length && <p className="c-empty">Nenhuma importação feita neste aparelho.</p>}
    {[...historico].reverse().map(l => <article key={l.id} className="e-muted"><p>{new Date(l.at).toLocaleString('pt-BR')} · {l.nome} · {Object.values(l.linhas).reduce((s, x) => s + x.importados, 0)} itens novos{l.desfeita ? ' · desfeita' : ''}</p><div className="action-row"><Button variant="tool" size="touch" className="e-outline" onClick={() => baixar(l)}>Baixar relatório</Button>{!l.desfeita && <Button variant="tool" size="touch" className="e-outline" onClick={() => void desfazer(l.id)}>Desfazer esta importação</Button>}</div></article>)}
  </div>;
}
