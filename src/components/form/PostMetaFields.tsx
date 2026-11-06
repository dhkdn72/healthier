import { useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { compressImage } from '../../lib/image'
import type { PostMeta } from './meta'
import { inputCls, labelCls } from './styles'

type Props = { value: PostMeta; onChange: (v: PostMeta) => void; captionPlaceholder: string }

/** 사진 · 내용 · 해시태그 (식단/운동 공통) */
export default function PostMetaFields({ value, onChange, captionPlaceholder }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)

  async function pick(file?: File) {
    if (!file) return
    setLoading(true)
    try {
      onChange({ ...value, photo: await compressImage(file) })
    } catch (err) {
      window.alert(err instanceof Error && err.message ? err.message : '사진을 불러오지 못했어요')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <span className={labelCls}>사진 (선택)</span>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            pick(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        {value.photo ? (
          <div className="relative mt-1.5">
            <img src={value.photo} alt="첨부한 사진" className="aspect-[4/5] w-full rounded-xl object-cover" />
            <button
              type="button"
              onClick={() => onChange({ ...value, photo: undefined })}
              aria-label="사진 삭제"
              className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-ink/70 text-white"
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-1.5 flex h-24 w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-white text-sm text-muted hover:border-ink/40"
          >
            <ImagePlus size={22} />
            {loading ? '불러오는 중…' : '오운완 사진 · 식단 사진 추가'}
          </button>
        )}
      </div>

      <label className="block">
        <span className={labelCls}>내용</span>
        <textarea
          value={value.caption}
          onChange={(e) => onChange({ ...value, caption: e.target.value })}
          rows={3}
          maxLength={500}
          placeholder={captionPlaceholder}
          className={`${inputCls} mt-1.5 resize-none`}
        />
      </label>

      <label className="block">
        <span className={labelCls}>해시태그</span>
        <input
          value={value.tagsText}
          onChange={(e) => onChange({ ...value, tagsText: e.target.value })}
          placeholder="#오운완 #3분할 #벌크업"
          className={`${inputCls} mt-1.5`}
        />
      </label>
    </div>
  )
}
