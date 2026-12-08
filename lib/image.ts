/** Comprime no navegador para WebP de até 1200 px. Arquivo original: no máximo 5 MB. */
export const MAX_ORIGINAL_BYTES = 5 * 1024 * 1024;

export async function compressToWebp(file: File, maxSide = 1200, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem (JPG, PNG ou WebP).');
  if (file.size > MAX_ORIGINAL_BYTES) throw new Error('A imagem tem mais de 5 MB. Escolha uma menor.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', quality));
  if (!blob) throw new Error('Não deu para processar essa imagem. Tente outra.');
  return blob;
}
