import { describe, expect, it } from 'vitest';
import { checkinPhotoPath, initialsOf, validCheckinPhotoPath } from '@/components/frangometro/frangada-rules';

describe('frangada-rules', () => {
  it('iniciais do avatar', () => {
    expect(initialsOf('Lucas Nunes')).toBe('LN');
    expect(initialsOf('Yago')).toBe('Y');
    expect(initialsOf('  ana   maria souza ')).toBe('AS');
    expect(initialsOf('')).toBe('🐔');
  });

  it('caminho da foto fica na pasta do dono', () => {
    expect(checkinPhotoPath('u1', 'ABC-1234')).toBe('u1/abc-1234.jpg');
    expect(validCheckinPhotoPath('u1/abc-1234.jpg', 'u1')).toBe(true);
  });

  it('recusa foto de outra pessoa ou caminho estranho', () => {
    expect(validCheckinPhotoPath('u2/abc-1234.jpg', 'u1')).toBe(false);
    expect(validCheckinPhotoPath('u1/../u2/abc-1234.jpg', 'u1')).toBe(false);
    expect(validCheckinPhotoPath('u1/foto.png', 'u1')).toBe(false);
    expect(validCheckinPhotoPath('u1/.jpg', 'u1')).toBe(false);
    expect(validCheckinPhotoPath(null, 'u1')).toBe(false);
    expect(validCheckinPhotoPath('u1/abc-1234.jpg', '')).toBe(false);
  });
});
