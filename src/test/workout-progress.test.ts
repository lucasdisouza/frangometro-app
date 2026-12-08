import { it,expect } from 'vitest';
import { unchangedLoad,suggestedLoad } from '@/components/frangometro/workout-progress-rules';
it('requires three equal nonzero loads for the unchanged-load indicator',()=>{expect(unchangedLoad([20,20,20])).toBe(true);expect(unchangedLoad([20,20])).toBe(false);expect(unchangedLoad([22,20,20])).toBe(false);expect(unchangedLoad([0,0,0])).toBe(false);});
it('uses the chosen increment and a ten-percent light-week reduction',()=>{expect(suggestedLoad(20,2,false)).toBe(22);expect(suggestedLoad(20,2,true)).toBe(18);});