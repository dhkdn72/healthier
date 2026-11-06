/**
 * 업로드한 사진을 최대 maxSize(px)로 줄이고 JPEG로 압축해 data URL로 돌려준다.
 * localStorage 용량(약 5MB)을 아끼기 위함. Firebase Storage로 바꾸면 Blob을 그대로 올리면 된다.
 */
export async function compressImage(file: File, maxSize = 1080, quality = 0.78): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('이미지를 처리할 수 없어요')
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', quality)
}
