// Regras puras da Frangada (aba social estilo GymRats): avatar de iniciais,
// caminho da foto de check-in e validação do caminho no servidor.
// A foto vive no bucket privado social-media, na pasta do dono
// (`<user_id>/<arquivo>.jpg`); o RLS do storage já limita leitura a amigos.

export function initialsOf(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '🐔';
  const first = parts[0]![0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]![0] ?? '') : '';
  return (first + last).toUpperCase();
}

const PHOTO_FILE = /^[a-z0-9-]{8,64}\.jpg$/;

/** Caminho da foto de check-in dentro do bucket privado, na pasta do dono. */
export function checkinPhotoPath(userId: string, unique: string): string {
  const slug = unique.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 64);
  return `${userId}/${slug || 'checkin'}.jpg`;
}

/** Só aceita foto da própria pasta: ninguém anexa a foto de outra pessoa. */
export function validCheckinPhotoPath(path: unknown, userId: string): boolean {
  if (typeof path !== 'string' || !userId) return false;
  const [folder, file, ...rest] = path.split('/');
  return rest.length === 0 && folder === userId && !!file && PHOTO_FILE.test(file);
}

/** Caminho da foto de perfil social no bucket privado, na pasta do dono. */
export function avatarPhotoPath(userId: string, unique: string): string {
  const slug = unique.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 64);
  return `${userId}/avatar/${slug || 'foto'}.jpg`;
}

/** Só aceita foto de perfil da própria pasta avatar/. */
export function validAvatarPhotoPath(path: unknown, userId: string): boolean {
  if (typeof path !== 'string' || !userId) return false;
  const [folder, sub, file, ...rest] = path.split('/');
  return rest.length === 0 && folder === userId && sub === 'avatar'
    && !!file && PHOTO_FILE.test(file);
}

export type FrangadaView = 'feed' | 'grupos' | 'ranking' | 'amigos';
export const FRANGADA_VIEWS: { view: FrangadaView; label: string }[] = [
  { view: 'feed', label: 'Feed' },
  { view: 'grupos', label: 'Grupos' },
  { view: 'ranking', label: 'Ranking' },
  { view: 'amigos', label: 'Amigos' },
];
