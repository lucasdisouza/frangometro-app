import { chatStoragePrefix } from './rael-chat-rules';
import { geminiDeviceKey } from './gemini-device';
import { storagePrefix } from './local-state';

export const ACCOUNT_OWNER_KEY = 'frangometro:account-owner';
export const PASSWORD_MIN_LENGTH = 12;

export function passwordProblem(password: string) {
  return password.length < PASSWORD_MIN_LENGTH ? 'Use uma senha ou frase única com pelo menos 12 caracteres.' : null;
}

export function safeAccountPath(value: string | null) {
  if (!value || !value.startsWith('/') || /[\\\u0000-\u0020\u007f]/.test(value)) return null;
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith('//') || /[\\\u0000-\u0020\u007f]/.test(decoded)) return null;
    const url = new URL(value, 'https://app.invalid');
    return url.origin === 'https://app.invalid' ? value : null;
  } catch { return null; }
}

// Never leave a previous account's records in the shared working store.
export function prepareAccountStorage(storage: Storage, userId: string | null) {
  const previous = storage.getItem(ACCOUNT_OWNER_KEY);
  const changed = Boolean(previous && previous !== userId);
  if (changed) {
    storage.removeItem(geminiDeviceKey);
    for (let i = storage.length - 1; i >= 0; i--) {
      const key = storage.key(i);
      if (key?.startsWith(storagePrefix)||key?.startsWith(chatStoragePrefix)) storage.removeItem(key);
    }
  }
  if (userId) storage.setItem(ACCOUNT_OWNER_KEY, userId);
  else storage.removeItem(ACCOUNT_OWNER_KEY);
  return changed;
}