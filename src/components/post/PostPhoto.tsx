import { useEffect, useState } from 'react'
import { actions } from '../../lib/store'
import type { Post } from '../../types'

// 같은 사진을 여러 번 받지 않도록 메모리 캐시
const cache = new Map<string, Promise<string | null>>()

function fetchPhoto(ref: string) {
  let p = cache.get(ref)
  if (!p) {
    p = actions.loadPhoto(ref).catch(() => null)
    cache.set(ref, p)
  }
  return p
}

/** 게시물 사진의 src. 로컬 모드는 바로, Firebase 모드는 postPhotos 문서에서 불러온다 */
function usePostPhoto(post: Pick<Post, 'photo' | 'photoRef'>): string | null {
  const [loaded, setLoaded] = useState<{ ref: string; src: string | null } | null>(null)
  const ref = post.photoRef

  useEffect(() => {
    if (!ref) return
    let alive = true
    fetchPhoto(ref).then((src) => alive && setLoaded({ ref, src }))
    return () => {
      alive = false
    }
  }, [ref])

  if (post.photo) return post.photo
  return ref && loaded?.ref === ref ? loaded.src : null
}

type Props = { post: Pick<Post, 'photo' | 'photoRef'>; className?: string }

export default function PostPhoto({ post, className = '' }: Props) {
  const src = usePostPhoto(post)
  if (!post.photo && !post.photoRef) return null
  if (!src) return <div className={`animate-pulse bg-line ${className}`} />
  return <img src={src} alt="" className={`object-cover ${className}`} draggable={false} />
}
