import {describe,it,expect} from 'vitest';
import {restSeconds} from '../components/frangometro/rest-rules';
describe('personal exercise rest',()=>{
 it('accepts custom times rather than fixed presets',()=>{expect(restSeconds('137')).toBe(137);expect(restSeconds('600')).toBe(600);});
 it('allows zero to disable automatic rest',()=>{expect(restSeconds('0')).toBe(0);});
 it('rejects invalid timer durations',()=>{for(const v of ['','-1','1.5','Infinity','NaN','9007199254740992'])expect(restSeconds(v)).toBeNull();});
});import {restEndSoundSeconds,restEndVibrationMs,restEndBeeps} from '../components/frangometro/rest-rules';
describe('rest end alert',()=>{
 it('plays a sound lasting between 3 and 5 seconds',()=>{expect(restEndSoundSeconds).toBeGreaterThanOrEqual(3);expect(restEndSoundSeconds).toBeLessThanOrEqual(5);});
 it('uses more than one beep so it is noticeable',()=>{expect(restEndBeeps.length).toBeGreaterThan(1);});
 it('vibrates for about 3 seconds where the phone allows it',()=>{expect(restEndVibrationMs).toBeGreaterThanOrEqual(2500);expect(restEndVibrationMs).toBeLessThanOrEqual(5000);});
});
