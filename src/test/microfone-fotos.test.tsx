import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MicButton, clock, joinSpeech } from '@/components/frangometro/voice-input';
import { MealPhotoReview } from '@/components/frangometro/meal-photo-review';
import { multiPhotoNote } from '@/components/frangometro/gemini-device';

afterEach(() => { cleanup(); vi.useRealTimers(); delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition; });

type Fake = { onresult: ((e: unknown) => void) | null; onend: (() => void) | null; onerror: ((e: unknown) => void) | null; stop: () => void; abort: () => void; start: () => void };
function fakeRecognition(endsOnStop = true) {
  const made: Fake[] = [];
  class R implements Fake { lang = ''; interimResults = false; continuous = false; onresult: Fake['onresult'] = null; onend: Fake['onend'] = null; onerror: Fake['onerror'] = null;
    constructor() { made.push(this); }
    start() {} stop() { if (endsOnStop) this.onend?.(); } abort() { this.onend?.(); } }
  (window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition = R;
  const say = (...parts: string[]) => act(() => { made.at(-1)!.onresult?.({ results: parts.map(t => Object.assign([{ transcript: t }], { isFinal: true })) }); });
  return { made, say };
}

describe('microfone', () => {
  it('junta a fala sem repetir quando o celular manda a frase acumulada', () => {
    expect(joinSpeech(['arroz', 'arroz e feijão', ' e um bife'])).toBe('arroz e feijão e um bife');
    expect(joinSpeech(['ovo', 'ovo'])).toBe('ovo');
    expect(clock(65)).toBe('1:05');
  });
  it('mostra que está gravando, com Parar e Cancelar, e entrega o texto ao parar', () => {
    const { say } = fakeRecognition();
    const onText = vi.fn();
    render(<MicButton onText={onText} />);
    fireEvent.click(screen.getByRole('button', { name: 'Falar' }));
    expect(screen.getByText('Gravando')).toBeTruthy();
    say('arroz', 'feijão');
    expect(screen.getByText('arroz feijão')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(onText).toHaveBeenCalledExactlyOnceWith('arroz feijão');
    expect(screen.getByRole('button', { name: 'Falar' })).toBeTruthy();
  });
  it('Cancelar descarta o que ouviu', () => {
    const { say } = fakeRecognition();
    const onText = vi.fn();
    render(<MicButton onText={onText} />);
    fireEvent.click(screen.getByRole('button', { name: 'Falar' }));
    say('pizza');
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onText).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Falar' })).toBeTruthy();
  });
  it('não trava gravando se o navegador não avisar que parou', () => {
    vi.useFakeTimers();
    const { say } = fakeRecognition(false);
    const onText = vi.fn();
    render(<MicButton onText={onText} />);
    fireEvent.click(screen.getByRole('button', { name: 'Falar' }));
    say('banana');
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    act(() => { vi.advanceTimersByTime(1600); });
    expect(onText).toHaveBeenCalledExactlyOnceWith('banana');
    expect(screen.getByRole('button', { name: 'Falar' })).toBeTruthy();
  });
  it('some quando o navegador não tem reconhecimento de voz', () => {
    render(<MicButton onText={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Falar' })).toBeNull();
  });
});

describe('várias fotos do prato', () => {
  it('avisa a IA para não contar duas vezes o mesmo alimento', () => {
    expect(multiPhotoNote(1)).toBe('');
    expect(multiPhotoNote(2)).toMatch(/2 fotos da MESMA refeição/);
    expect(multiPhotoNote(3)).toMatch(/conte uma vez só/);
  });
  it('mostra cada foto, deixa remover e adicionar até o limite', () => {
    const remove = vi.fn(); const analyze = vi.fn();
    const img = 'data:image/png;base64,AA';
    const { rerender } = render(<MealPhotoReview images={[img, img]} busy={false} onAnalyze={analyze} onRemove={remove} onAdd={() => {}} />);
    expect(screen.getAllByRole('img')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Remover foto 2' }));
    expect(remove).toHaveBeenCalledWith(1);
    expect(screen.getByRole('button', { name: 'Adicionar outra foto' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Analisar 2 fotos' }));
    expect(analyze).toHaveBeenCalledWith('');
    rerender(<MealPhotoReview images={[img, img, img]} busy={false} onAnalyze={analyze} onRemove={remove} onAdd={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Adicionar outra foto' })).toBeNull();
  });
});
