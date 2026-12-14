import { supabase } from './supabase'

export const BUCKET = 'store-assets'
const MAX_SIDE = 1600
const MAX_INPUT_BYTES = 15 * 1024 * 1024

/** URL pública de uma imagem do bucket (fotos de vitrine são públicas). */
export function imageUrl(path: string | null | undefined): string | undefined {
  return path ? supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : undefined
}

/**
 * Reduz a foto no próprio celular antes de enviar (máx. 1600px, WebP).
 * Fotos de celular têm 3–8 MB; depois disso ficam ~150–300 KB: loja mais rápida e menos armazenamento.
 */
export async function compressImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Arquivo não é uma imagem.')
  if (file.size > MAX_INPUT_BYTES) throw new Error('Imagem muito grande (máx. 15 MB).')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.82))
  if (!blob) throw new Error('Não foi possível processar a imagem.')
  return blob
}

/** Envia para {store_id}/{pasta}/{aleatório}.webp — o banco só aceita a pasta da própria loja. */
export async function uploadStoreImage(storeId: string, folder: string, file: File): Promise<string> {
  const blob = await compressImage(file)
  const path = `${storeId}/${folder}/${crypto.randomUUID()}.webp`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000' })
  if (error) throw error
  return path
}
