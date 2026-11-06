/**
 * 업로드한 사진을 줄이고 JPEG로 압축해 data URL로 돌려준다.
 * Firestore 문서 한 개는 최대 1MiB라서 maxBytes(기본 700KB)보다 작아질 때까지
 * 화질 → 크기 순으로 단계적으로 낮춘다. 로컬 모드에서는 localStorage 용량도 아낄 수 있다.
 */
const STEPS: [maxSize: number, quality: number][] = [
  [1080, 0.8],
  [1080, 0.7],
  [960, 0.65],
  [800, 0.6],
  [640, 0.55],
]

export async function compressImage(file: File, maxBytes = 700_000): Promise<string> {
  const bitmap = await createImageBitmap(file)
  try {
    let last = ''
    for (const [maxSize, quality] of STEPS) {
      const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('이미지를 처리할 수 없어요')
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      last = canvas.toDataURL('image/jpeg', quality)
      if (last.length <= maxBytes) return last // data URL은 ASCII라 글자 수 = 바이트 수
    }
    throw new Error('사진이 너무 커요. 다른 사진을 골라주세요.')
  } finally {
    bitmap.close()
  }
}
