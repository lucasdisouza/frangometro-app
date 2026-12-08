import {fireEvent,render,screen,cleanup} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {GeminiSettings} from '../components/frangometro/gemini-settings';
import {geminiDeviceKey} from '../components/frangometro/gemini-device';
vi.mock('../components/frangometro/rael-art',()=>({Rael:()=>null}));
afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks();});
describe('salvar chave individual',()=>{
 it('fecha depois de salvar sem enviar nenhuma solicitação de IA',()=>{
  const done=vi.fn();const network=vi.spyOn(globalThis,'fetch');
  render(<GeminiSettings onDone={done}/>);
  fireEvent.change(screen.getByLabelText('Sua chave'),{target:{value:'test-key-not-a-real-credential'}});
  fireEvent.click(screen.getByRole('button',{name:/^Salvar$/}));
  expect(localStorage.getItem(geminiDeviceKey)).toBe('test-key-not-a-real-credential');
  expect(done).toHaveBeenCalledTimes(1);expect(network).not.toHaveBeenCalled();
 });
 it('não fecha se o aparelho não consegue guardar',()=>{
  const done=vi.fn();render(<GeminiSettings onDone={done}/>);
  fireEvent.change(screen.getByLabelText('Sua chave'),{target:{value:'test-key-not-a-real-credential'}});
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('blocked');});
  fireEvent.click(screen.getByRole('button',{name:/^Salvar$/}));
  expect(done).not.toHaveBeenCalled();
 });
});