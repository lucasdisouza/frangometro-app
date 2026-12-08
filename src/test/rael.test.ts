import { describe,expect,it } from 'vitest';
import * as raelData from '@/components/frangometro/rael-data';
import { poses,phraseBank,noticeSituation,situationPose } from '@/components/frangometro/rael-data';
import { getRaelImage, officialRael, poseImages, suppliedRaelImages } from '@/components/frangometro/rael-images';
describe('Rael: voz única e reações',()=>{
 it('não exporta mais personalidades nem bancos por tom',()=>{expect('personalities' in raelData).toBe(false);expect('phraseBanks' in raelData).toBe(false);});
  it('provides nineteen states and three level forms',()=>{expect(poses.map(p=>p.id).sort()).toEqual(['idle','feliz','triste','ironico','preocupado','orgulhoso','preguicoso','bocejando','dormindo','comemorando','cobrando','pensando','falando','treinando','comendo','bebendo','balanca','acenando','chocando','pintinho','frango','galo-alfa'].sort());});
   it('maps every nineteen state and three level forms to supplied artwork',()=>{for(const p of poses){expect(getRaelImage(p.id).fallback).toBe(false);expect(getRaelImage(p.id).src).toContain('.webp');}});
   it('uses the official image if supplied artwork cannot load',()=>{expect(getRaelImage('feliz',true)).toEqual({src:officialRael,fallback:true});});
 it('banco único tem várias frases para cada situação',()=>{for(const lines of Object.values(phraseBank))expect(lines.length).toBeGreaterThanOrEqual(2);});
 it('reacts to water, meals and completed training with the matching pose',()=>{expect(noticeSituation('Água anotada.')).toBe('water');expect(noticeSituation('Registrado.')).toBe('meal');expect(situationPose.finish).toBe('comemorando');expect(noticeSituation('Treino anotado.')).toBe('finish');expect(Object.keys(poseImages).length).toBeGreaterThan(0);expect(Object.keys(suppliedRaelImages).length).toBe(26);});
});
