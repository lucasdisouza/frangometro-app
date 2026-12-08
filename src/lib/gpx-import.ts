import type { SportActivity } from './sports-rules';
export function gpxActivity(text:string,name:string,source:SportActivity['source']='GPX'):SportActivity{
 const xml=new DOMParser().parseFromString(text,'application/xml');if(xml.querySelector('parsererror')||xml.documentElement.localName!=='gpx')throw new Error('Escolha um arquivo GPX válido.');
 const points=Array.from(xml.getElementsByTagNameNS('*','trkpt')).map(p=>({lat:Number(p.getAttribute('lat')),lon:Number(p.getAttribute('lon')),at:p.getElementsByTagNameNS('*','time')[0]?.textContent??''}));
 if(!points.length)throw new Error('O GPX não contém pontos de atividade.');
 const times=points.map(p=>Date.parse(p.at)).filter(Number.isFinite);if(times.length<2)throw new Error('O GPX precisa de horários para estimar a duração.');
 if(points.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180))throw new Error('Coordenadas inválidas no GPX.');
 const rad=(n:number)=>n*Math.PI/180;let km=0;for(let i=1;i<points.length;i++){const a=points[i-1];const b=points[i];if(!a||!b)continue;const h=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;km+=6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)));}
 const start=Math.min(...times);const end=Math.max(...times);const title=xml.getElementsByTagNameNS('*','name')[0]?.textContent?.trim()||name.replace(/\.gpx$/i,'');
 return {id:`gpx:${start}:${end}:${Math.round(km*1000)}`,name:title,at:new Date(start).toISOString(),minutes:Math.round((end-start)/60000*100)/100,distanceKm:Math.round(km*100)/100,kcal:null,source};
}
