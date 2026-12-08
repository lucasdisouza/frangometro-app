import official from '@/assets/rael-clay.webp';
import type { Pose } from './rael-data';
import acenando from '../../assets/rael-pointers/acenando.webp.asset.json';
import acolhendo from '../../assets/rael-pointers/acolhendo.webp.asset.json';
import alongando from '../../assets/rael-pointers/alongando.webp.asset.json';
import bebendo_agua from '../../assets/rael-pointers/bebendo-agua.webp.asset.json';
import biceps from '../../assets/rael-pointers/biceps.webp.asset.json';
import cansado from '../../assets/rael-pointers/cansado.webp.asset.json';
import comemorando_com_confete from '../../assets/rael-pointers/comemorando-com-confete.webp.asset.json';
import comemorando from '../../assets/rael-pointers/comemorando.webp.asset.json';
import comendo from '../../assets/rael-pointers/comendo.webp.asset.json';
import correndo from '../../assets/rael-pointers/correndo.webp.asset.json';
import dormindo from '../../assets/rael-pointers/dormindo.webp.asset.json';
import frango from '../../assets/rael-pointers/frango.webp.asset.json';
import galo_alfa from '../../assets/rael-pointers/galo-alfa.webp.asset.json';
import medindo from '../../assets/rael-pointers/medindo.webp.asset.json';
import na_balanca from '../../assets/rael-pointers/na-balanca.webp.asset.json';
import no_celular from '../../assets/rael-pointers/no-celular.webp.asset.json';
import olhando_de_lado from '../../assets/rael-pointers/olhando-de-lado.webp.asset.json';
import ovo_chocando from '../../assets/rael-pointers/ovo-chocando.webp.asset.json';
import pensativo from '../../assets/rael-pointers/pensativo.webp.asset.json';
import preocupado from '../../assets/rael-pointers/preocupado.webp.asset.json';
import provocando from '../../assets/rael-pointers/provocando.webp.asset.json';
import surpreso from '../../assets/rael-pointers/surpreso.webp.asset.json';
import triste from '../../assets/rael-pointers/triste.webp.asset.json';
export const suppliedRaelImages = {
 'acenando':acenando.url,
 'acolhendo':acolhendo.url,
 'alongando':alongando.url,
 'bebendo-agua':bebendo_agua.url,
 'biceps':biceps.url,
 'cansado':cansado.url,
 'comemorando-com-confete':comemorando_com_confete.url,
 'comemorando':comemorando.url,
 'comendo':comendo.url,
 'correndo':correndo.url,
 'dormindo':dormindo.url,
 'frango':frango.url,
 'galo-alfa':galo_alfa.url,
 'levantando-halter':'/rael/rael-halter.webp',
 'maos-na-cintura':'/rael/rael-maos-na-cintura.webp',
 'medindo':medindo.url,
 'na-balanca':na_balanca.url,
 'no-celular':no_celular.url,
 'olhando-de-lado':olhando_de_lado.url,
 'ovo-chocando':ovo_chocando.url,
 'pensativo':pensativo.url,
 'pintinho':'/rael/rael-pintinho.webp',
 'preocupado':preocupado.url,
 'provocando':provocando.url,
 'surpreso':surpreso.url,
 'triste':triste.url,
};
export const poseImages: Partial<Record<Pose,string>> = {
 'idle':suppliedRaelImages['maos-na-cintura'],
 'acenando':suppliedRaelImages['acenando'],
 'falando':suppliedRaelImages['maos-na-cintura'],
 'feliz':suppliedRaelImages['acolhendo'],
 'comemorando':suppliedRaelImages['comemorando'],
 'orgulhoso':suppliedRaelImages['biceps'],
 'ironico':suppliedRaelImages['olhando-de-lado'],
 'cobrando':suppliedRaelImages['provocando'],
 'pensando':suppliedRaelImages['pensativo'],
 'preocupado':suppliedRaelImages['preocupado'],
 'triste':suppliedRaelImages['triste'],
 'preguicoso':suppliedRaelImages['cansado'],
 'bocejando':suppliedRaelImages['alongando'],
 'dormindo':suppliedRaelImages['dormindo'],
 'comendo':suppliedRaelImages['comendo'],
 'bebendo':suppliedRaelImages['bebendo-agua'],
 'treinando':suppliedRaelImages['levantando-halter'],
 'balanca':suppliedRaelImages['na-balanca'],
 'chocando':suppliedRaelImages['ovo-chocando'],
 'pintinho':suppliedRaelImages['pintinho'],
 'frango':suppliedRaelImages['frango'],
 'galo-alfa':suppliedRaelImages['galo-alfa'],
};
export const officialRael=official;
export function getRaelImage(pose:Pose,unavailable=false){const image=unavailable?undefined:poseImages[pose];return {src:image??officialRael,fallback:!image};}
