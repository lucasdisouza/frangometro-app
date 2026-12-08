import { expect, it } from 'vitest';
import { validatedPushEndpoint } from '@/lib/push-endpoint';
it('allows browser push services', () => {
  expect(validatedPushEndpoint('https://fcm.googleapis.com/fcm/send/test')).toBe('https://fcm.googleapis.com/fcm/send/test');
  expect(validatedPushEndpoint('https://web.push.apple.com/test')).toBe('https://web.push.apple.com/test');
});
it('rejects arbitrary addresses and impersonated push domains', () => {
  for (const url of ['https://localhost/test', 'https://example.com/test', 'https://fcm.googleapis.com.evil.test/', 'http://fcm.googleapis.com/test']) {
    expect(() => validatedPushEndpoint(url)).toThrow();
  }
});