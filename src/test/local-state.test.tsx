import { render,screen,fireEvent,waitFor,cleanup } from '@testing-library/react';
import { afterEach,describe,it,expect } from 'vitest';
import {useLocalState,storagePrefix} from '@/components/frangometro/local-state';
function Counter(){const [value,setValue,ready]=useLocalState('test-record',0);return <button disabled={!ready} onClick={()=>setValue(v=>v+250)}>{value}</button>;}
function Consent(){const [accepted,setAccepted,ready]=useLocalState('test-consent',false);return <button disabled={!ready} onClick={()=>setAccepted(true)}>{accepted?'Aceito':'Pendente'}</button>;}
afterEach(()=>{cleanup();localStorage.clear();});
describe('Preview persistence',()=>{
 it('reads a 250 ml record after unmount and reload-style remount',async()=>{const first=render(<Counter/>);await waitFor(()=>expect(screen.getByRole('button')).not.toBeDisabled());fireEvent.click(screen.getByRole('button'));await waitFor(()=>expect(localStorage.getItem(storagePrefix+'test-record')).toBe('250'));first.unmount();render(<Counter/>);await waitFor(()=>expect(screen.getByRole('button')).toHaveTextContent('250'));});
 it('retains a first-use consent record',async()=>{const first=render(<Consent/>);await waitFor(()=>expect(screen.getByRole('button')).not.toBeDisabled());fireEvent.click(screen.getByRole('button'));await waitFor(()=>expect(localStorage.getItem(storagePrefix+'test-consent')).toBe('true'));first.unmount();render(<Consent/>);await waitFor(()=>expect(screen.getByRole('button')).toHaveTextContent('Aceito'));});
});