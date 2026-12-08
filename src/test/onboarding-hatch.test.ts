import { it,expect } from 'vitest';
import { hatchPhase,blinkInterval,blinkFrames } from '@/components/frangometro/onboarding-rules';
it('advances through the requested four question stages and birth',()=>{expect([0,1,2,3,4].map(s=>hatchPhase(s).index)).toEqual([0,1,2,3,4]);});
it('only marks the chick born after the last stage',()=>{expect(hatchPhase(3).born).toBe(false);expect(hatchPhase(4).born).toBe(true);});
it('uses supplied whole, first crack, second crack twice and birth images',()=>{expect([0,1,2,3,4].map(s=>hatchPhase(s).src)).toEqual(['/rael/ovo-1-inteiro.webp','/rael/ovo-2-rachadura-1.webp','/rael/ovo-3-rachadura-2.webp','/rael/ovo-3-rachadura-2.webp','/rael/ovo-4-nasceu.webp']);expect(hatchPhase(0).artAvailable).toBe(true);});
it('blinks open half closed half open with intervals of four to seven seconds',()=>{expect(blinkFrames).toEqual([0,1,2,1,0]);expect(blinkInterval(0)).toBe(4000);expect(blinkInterval(1)).toBe(7000);});