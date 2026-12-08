import { Calculator, ChevronDown, Delete, ArrowRight, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PadField, PadKey } from './number-pad-rules';

// Teclado numérico embutido do treino: 1-9, 0, ponto, apagar, + / −, avançar e esconder.
export function NumberPad({ field, onKey, onNext, onClose, onCalc }: { field: PadField; onKey: (key: PadKey) => void; onNext: () => void; onClose: () => void; onCalc?: () => void }) {
  const digit = (d: string) => <Button key={d} variant="tool" size="touch" className="hv-pad-key" aria-label={`Tecla ${d}`} onClick={() => onKey({ t: 'digit', d })}>{d}</Button>;
  return <div className="hv-pad" role="group" aria-label="Teclado numérico">
    <div className="hv-pad-top">{onCalc && field === 'kg' ? <Button variant="tool" size="touch" className="hv-pad-calc" onClick={onCalc}><Calculator />Discos</Button> : <span />}<Button variant="tool" size="touch" className="hv-pad-close" aria-label="Esconder teclado" onClick={onClose}><ChevronDown />Esconder</Button></div>
    {digit('1')}{digit('2')}{digit('3')}
    <Button variant="tool" size="touch" className="hv-pad-key hv-pad-side" aria-label="Mais um" onClick={() => onKey({ t: 'plus' })}><Plus /></Button>
    {digit('4')}{digit('5')}{digit('6')}
    <Button variant="tool" size="touch" className="hv-pad-key hv-pad-side" aria-label="Menos um" onClick={() => onKey({ t: 'minus' })}><Minus /></Button>
    {digit('7')}{digit('8')}{digit('9')}
    <span />
    <Button variant="tool" size="touch" className="hv-pad-key" aria-label="Ponto" disabled={field !== 'kg'} onClick={() => onKey({ t: 'dot' })}>.</Button>
    {digit('0')}
    <Button variant="tool" size="touch" className="hv-pad-key" aria-label="Apagar" onClick={() => onKey({ t: 'back' })}><Delete /></Button>
    <Button variant="app" size="touch" className="hv-pad-key hv-pad-next" aria-label="Próximo campo" onClick={onNext}><ArrowRight /></Button>
  </div>;
}
