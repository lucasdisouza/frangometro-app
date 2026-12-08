import { useEffect, useState, type InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
 value: number;
 onChange: (value: number) => void;
};
export function WorkoutNumber({value,onChange,onFocus,onBlur,...props}:Props) {
 const [draft,setDraft]=useState(String(value));
 const [focused,setFocused]=useState(false);
 useEffect(()=>{if(!focused)setDraft(String(value));},[value,focused]);
 return <input {...props} type="text" value={draft} placeholder={props.placeholder??'0'} onFocus={e=>{setFocused(true);if(value===0)setDraft('');const el=e.currentTarget;el.select();setTimeout(()=>{try{el.setSelectionRange(0,el.value.length);}catch{}},0);onFocus?.(e);}}
  onChange={e=>{const text=e.target.value;if(!/^\d*(?:[.,]\d*)?$/.test(text))return;setDraft(text);if(text.trim()&&Number.isFinite(Number(text.replace(',','.'))))onChange(Number(text.replace(',','.')));}}
  onBlur={e=>{setFocused(false);setDraft(String(value));onBlur?.(e);}}/>;
}