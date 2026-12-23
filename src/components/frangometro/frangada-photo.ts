import { supabase } from '@/integrations/supabase/client';
import { checkinPhotoPath } from './frangada-rules';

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
