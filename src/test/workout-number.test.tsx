import { useState } from 'react';
import { cleanup,fireEvent,render,screen } from '@testing-library/react';
import { afterEach,expect,it } from 'vitest';
import { WorkoutNumber } from '@/components/frangometro/workout-number';
function Field(){const [value,setValue]=useState(12);return <><WorkoutNumber aria-label="Carga" value={value} onChange={setValue}/><output>{value}</output></>;}
afterEach(cleanup);
it('accepts decimal comma and preserves the stored load during an empty draft',()=>{
 render(<Field/>);const input=screen.getByRole('textbox',{name:'Carga'});
 fireEvent.focus(input);fireEvent.change(input,{target:{value:'25,5'}});
 expect(screen.getByRole('status')).toHaveTextContent('25.5');
 fireEvent.change(input,{target:{value:''}});
 expect(screen.getByRole('status')).toHaveTextContent('25.5');
 fireEvent.blur(input);expect(input).toHaveValue('25.5');
});