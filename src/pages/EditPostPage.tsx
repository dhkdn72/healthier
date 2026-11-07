import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { X } from 'lucide-react'
import MealForm from '../components/form/MealForm'
import WorkoutForm from '../components/form/WorkoutForm'
import PageHeader from '../components/layout/PageHeader'
import Splash from '../components/Splash'
import { alertError } from '../lib/errors'
import { actions, useCurrentUser, useDB } from '../lib/store'
import type { NewPostInput } from '../types'

/** 내 게시물 수정 — 작성 폼을 기존 값으로 채워서 재사용 */
export default function EditPostPage() {
  const { postId } = useParams()
  const navigate = useNavigate()
  const me = useCurrentUser()!
  const post = useDB((s) => s.posts.find((p) => p.id === postId))
  const [busy, setBusy] = useState(false)

  // Firebase 모드는 사진이 따로 저장돼 있어서 먼저 불러온다 (로컬 모드는 post.photo)
  const [photo, setPhoto] = useState<{ ready: boolean; src?: string }>(() =>
    post?.photoRef && !post.photo ? { ready: false } : { ready: true, src: post?.photo },
  )
  const photoRef = post?.photoRef
  useEffect(() => {
    if (!photoRef || photo.ready) return
    let alive = true
    actions
      .loadPhoto(photoRef)
      .then((src) => alive && setPhoto({ ready: true, src: src ?? undefined }))
      .catch(() => alive && setPhoto({ ready: true }))
    return () => {
      alive = false
    }
  }, [photoRef, photo.ready])

  if (!post || post.authorId !== me.id) {
    return (
      <>
        <PageHeader title="게시물 수정" />
        <p className="p-10 text-center text-muted">수정할 수 없는 게시물이에요.</p>
      </>
    )
  }
  if (!photo.ready) return <Splash />

  async function submit(input: NewPostInput) {
    setBusy(true)
    try {
      await actions.updatePost(post!.id, input, input.photo !== photo.src)
      navigate(`/post/${post!.id}`, { replace: true })
    } catch (e) {
      alertError(e)
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title={post.kind === 'workout' ? '운동 기록 수정' : '식단 기록 수정'}
        right={
          <button onClick={() => navigate(-1)} aria-label="닫기" className="p-1">
            <X size={22} />
          </button>
        }
      />
      <div className="px-4 pt-4 pb-8">
        {post.kind === 'workout' ? (
          <WorkoutForm initial={post} initialPhoto={photo.src} onSubmit={submit} busy={busy} submitLabel="수정 완료" />
        ) : (
          <MealForm initial={post} initialPhoto={photo.src} onSubmit={submit} busy={busy} submitLabel="수정 완료" />
        )}
      </div>
    </>
  )
}
