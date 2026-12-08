import {expect,it} from 'vitest';
import {gpxActivity} from '@/lib/gpx-import';
const gpx='<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Corrida</name><trkseg><trkpt lat="0" lon="0"><time>2026-11-16T10:00:00Z</time></trkpt><trkpt lat="0" lon="0.01"><time>2026-11-16T10:30:00Z</time></trkpt></trkseg></trk></gpx>';
it('imports timed GPX with explicit source and no invented kcal',()=>{const a=gpxActivity(gpx,'corrida.gpx','adidas Running');expect(a.name).toBe('Corrida');expect(a.minutes).toBe(30);expect(a.distanceKm).toBe(1.11);expect(a.kcal).toBeNull();expect(a.source).toBe('adidas Running');expect(gpxActivity(gpx,'corrida.gpx').id).toBe(a.id);});
it('rejects malformed and untimed GPX',()=>{expect(()=>gpxActivity('<wrong/>','test')).toThrow();expect(()=>gpxActivity('<gpx><trkpt lat="0" lon="0"/></gpx>','test')).toThrow();});
