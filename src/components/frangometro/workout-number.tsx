import { useEffect, useState, type InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: number;
  onChange: (value: number) => void;
};

/** Número do treino: min/max dos chamadores valem de verdade (clamp), não são enfeite. */
export function WorkoutNumber({ value, onChange, onFocus, onBlur, min, max, ...props }: Props) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);
  const lo = min === undefined ? 0 : Number(min);
  const hi = max === undefined ? 100000 : Number(max);
  const clamp = (n: number) =>
    Math.min(Number.isFinite(hi) ? hi : 100000, Math.max(Number.isFinite(lo) ? lo : 0, n));
  return (
    <input
      {...props}
      type="text"
      inputMode="decimal"
      min={min}
      max={max}
      value={draft}
      placeholder={props.placeholder ?? '0'}
      onFocus={e => {
        setFocused(true);
        if (value === 0) setDraft('');
        const el = e.currentTarget;
        el.select();
        setTimeout(() => {
          try {
            el.setSelectionRange(0, el.value.length);
          } catch { /* seleção é só conforto */ }
        }, 0);
        onFocus?.(e);
      }}
      onChange={e => {
        const text = e.target.value;
        if (!/^\d*(?:[.,]\d*)?$/.test(text)) return;
        const parsed = Number(text.replace(',', '.'));
        if (text.trim() && Number.isFinite(parsed)) {
          const clamped = clamp(parsed);
          setDraft(clamped === parsed ? text : String(clamped));
          onChange(clamped);
        } else {
          setDraft(text);
        }
      }}
      onBlur={e => {
        setFocused(false);
        setDraft(String(value));
        onBlur?.(e);
      }}
    />
  );
}
