import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Heart, MessageCircle, Pencil, Trash2 } from 'lucide-react'
import { useUsersById } from '../../lib/hooks'
import { actions, useCurrentUser } from '../../lib/store'
import { timeAgo } from '../../lib/time'
import type { Post } from '../../types'
import Avatar from '../Avatar'
import KindBadge from './KindBadge'
import MealSummary from './MealSummary'
import PostPhoto from './PostPhoto'
import WorkoutSummary from './WorkoutSummary'

type Props = { post: Post; detail?: boolean }

export default function PostCard({ post, detail = false }: Props) {
  const me = useCurrentUser()!
  const users = useUsersById()
  const navigate = useNavigate()
  const author = users.get(post.authorId)
  const liked = post.likes.includes(me.id)
  const [burst, setBurst] = useState(false)

  if (!author) return null

  // 인스타처럼 더블탭(더블클릭)으로 좋아요
  function likeByDoubleTap() {
    if (!liked) actions.toggleLike(post.id)
    setBurst(true)
    window.setTimeout(() => setBurst(false), 600)
  }

  function remove() {
    if (window.confirm('이 게시물을 삭제할까요?')) {
      actions.deletePost(post.id)
      if (detail) navigate(-1)
    }
  }

  const previewComments = detail ? [] : post.comments.slice(-2)

  return (
    <article className="border-b border-line bg-white">
      <header className="flex items-center gap-2.5 px-4 pt-3.5 pb-2.5">
        <Link to={`/u/${author.handle}`} className="flex min-w-0 flex-1 items-center gap-2.5">
          <Avatar user={author} size={36} />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-bold">{author.nickname}</div>
            <div className="truncate text-xs text-muted">
              @{author.handle} · {timeAgo(post.createdAt)}
              {post.editedAt && ' · 수정됨'}
            </div>
          </div>
        </Link>
        <KindBadge kind={post.kind} />
        {post.authorId === me.id && (
          <>
            <Link to={`/post/${post.id}/edit`} aria-label="게시물 수정" className="p-1 text-muted hover:text-ink">
              <Pencil size={16} />
            </Link>
            <button onClick={remove} aria-label="게시물 삭제" className="p-1 text-muted hover:text-brand">
              <Trash2 size={16} />
            </button>
          </>
        )}
      </header>

      <div className="relative select-none" onDoubleClick={likeByDoubleTap}>
        <PostPhoto post={post} className="aspect-[4/5] w-full" />
        <div className="px-4 pt-3">
          {post.kind === 'workout' ? (
            <WorkoutSummary post={post} defaultExpanded={detail} />
          ) : (
            <MealSummary post={post} />
          )}
        </div>
        {burst && (
          <Heart
            size={88}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-ping fill-brand text-brand"
          />
        )}
      </div>

      <div className="flex items-center gap-4 px-4 pt-3">
        <button
          onClick={() => actions.toggleLike(post.id)}
          aria-pressed={liked}
          aria-label="좋아요"
          className="flex items-center gap-1 text-sm font-semibold"
        >
          <Heart size={22} className={liked ? 'fill-brand text-brand' : ''} />
          <span className="tabular">{post.likes.length}</span>
        </button>
        <Link to={`/post/${post.id}`} aria-label="댓글" className="flex items-center gap-1 text-sm font-semibold">
          <MessageCircle size={22} />
          <span className="tabular">{post.comments.length}</span>
        </Link>
      </div>

      <div className="space-y-1 px-4 pt-2 pb-4 text-sm">
        {post.caption && (
          <p className="whitespace-pre-wrap">
            <Link to={`/u/${author.handle}`} className="mr-1.5 font-bold">
              {author.nickname}
            </Link>
            {post.caption}
          </p>
        )}
        {post.tags.length > 0 && (
          <p className="flex flex-wrap gap-x-1.5">
            {post.tags.map((t) => (
              <Link key={t} to={`/explore?tag=${encodeURIComponent(t)}`} className="font-medium text-[#2563eb]">
                #{t}
              </Link>
            ))}
          </p>
        )}
        {!detail && post.comments.length > 2 && (
          <Link to={`/post/${post.id}`} className="block text-muted">
            댓글 {post.comments.length}개 모두 보기
          </Link>
        )}
        {previewComments.map((c) => {
          const u = users.get(c.authorId)
          return (
            <p key={c.id} className="truncate">
              <span className="mr-1.5 font-bold">{u?.nickname ?? '알 수 없음'}</span>
              {c.text}
            </p>
          )
        })}
      </div>
    </article>
  )
}
