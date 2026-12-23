import { supabase } from '@/integrations/supabase/client';
import { avatarPhotoPath, checkinPhotoPath } from './frangada-rules';

// Foto de check-in: reduz no aparelho (máx. 1080px) e redesenha em canvas,
// o que apaga EXIF/localização antes de subir pro bucket privado social-media.
// Nada sobe sem a pessoa tocar em postar/check-in.

async function resizedJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1080 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não consegui preparar a foto.');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error('Não consegui preparar a foto.');
  return blob;
}

export async function uploadCheckinPhoto(file: File): Promise<string> {
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id;
  if (!uid) throw new Error('Entre na conta para postar com foto.');
  const path = checkinPhotoPath(uid, crypto.randomUUID());
  const blob = await resizedJpeg(file);
  const { error } = await supabase.storage.from('social-media')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error('A foto não subiu. Tente de novo ou poste sem foto.');
  return path;
}

// Foto do perfil social: quadrada, recriada no aparelho (sem EXIF/GPS),
// bucket privado na pasta da própria pessoa. Só sobe com toque explícito
// em "Foto do perfil social"; quem vê é a trava de privacidade do perfil.
export async function uploadSocialAvatar(file: File): Promise<{ path: string; dataUrl: string }> {
  if (!file.type.startsWith('image/')) throw new Error('Isso não parece uma foto.');
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id;
  if (!uid) throw new Error('Entre na conta para pôr foto no perfil.');
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    .catch(() => createImageBitmap(file));
  const side = Math.min(bitmap.width, bitmap.height);
  const size = Math.min(512, side);
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não consegui preparar a foto.');
  ctx.drawImage(bitmap,
    (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side,
    0, 0, size, size);
  bitmap.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error('Não consegui preparar a foto.');
  const path = avatarPhotoPath(uid, crypto.randomUUID());
  const { error } = await supabase.storage.from('social-media')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error('A foto não subiu. Tente de novo.');
  // dataUrl volta pra gravar a MESMA foto no aparelho (Perfil = Granja).
  return { path, dataUrl: canvas.toDataURL('image/jpeg', 0.85) };
}

/** Foto de perfil social: o data URL já nasceu de canvas 320px no aparelho
 *  (sem EXIF/GPS). Sobe pro bucket privado, na pasta avatar/ do dono. */
export async function uploadAvatarPhoto(dataUrl: string): Promise<string> {
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id;
  if (!uid) throw new Error('Entre na conta para sincronizar a foto.');
  const blob = await (await fetch(dataUrl)).blob();
  if (!blob.size || blob.size > 512 * 1024) throw new Error('Foto inválida.');
  const path = avatarPhotoPath(uid, crypto.randomUUID());
  const { error } = await supabase.storage.from('social-media')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error('A foto não subiu. Tente de novo.');
  return path;
}
