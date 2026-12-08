import { describe, expect, it } from 'vitest';
import { encodeCloudValue, decodeCloudValue } from '@/components/frangometro/cloud-value';
describe('Cloud empty workout values', () => {
  it('stores ended workouts without a SQL null and reads them back as null', () => {
    expect(encodeCloudValue(null)).toEqual({ __frango_null: true });
    expect(decodeCloudValue(encodeCloudValue(null))).toBeNull();
  });
  it('preserves existing records, false preferences and legacy JSON null', () => {
    const records = [{ id: 'saved', kg: 20, reps: 10 }];
    expect(decodeCloudValue(encodeCloudValue(records))).toEqual(records);
    expect(decodeCloudValue(encodeCloudValue(false))).toBe(false);
    expect(decodeCloudValue(null)).toBeNull();
  });
});