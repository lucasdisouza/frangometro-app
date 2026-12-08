// Modo de teste do dono: abra o app com ?teste=1 para ligar e ?teste=0 para desligar (fica salvo no aparelho).
const KEY = 'frangometro:v2:test-mode';
export function isTestMode(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const q = new URLSearchParams(window.location.search).get('teste');
    if (q === '1') localStorage.setItem(KEY, '1');
    if (q === '0') localStorage.removeItem(KEY);
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
