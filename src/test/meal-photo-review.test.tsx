import { fireEvent,render,screen,cleanup } from '@testing-library/react';
import { afterEach,it,expect,vi } from 'vitest';
import { MealPhotoReview } from '@/components/frangometro/meal-photo-review';
afterEach(cleanup);
it('only sends a selected photo on explicit analysis, including the optional observation',()=>{
 const analyze=vi.fn();
 render(<MealPhotoReview images={["data:image/png;base64,AA"]} busy={false} onAnalyze={analyze} onRemove={()=>{}}/>);
 expect(analyze).not.toHaveBeenCalled();
 fireEvent.change(screen.getByRole('textbox',{name:'Observação (opcional)'}),{target:{value:'sem óleo'}});
 expect(analyze).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Analisar foto'}));
 expect(analyze).toHaveBeenCalledExactlyOnceWith('sem óleo');
});
it('permits analysis without an observation',()=>{
 const analyze=vi.fn();
 render(<MealPhotoReview images={["data:image/png;base64,AA"]} busy={false} onAnalyze={analyze} onRemove={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Analisar foto'}));
 expect(analyze).toHaveBeenCalledExactlyOnceWith('');
});