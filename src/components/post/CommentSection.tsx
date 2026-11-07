import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Send, X } from 'lucide-react'
import { useUsersById } from '../../lib/hooks'
import { alertError } from '../../lib/errors'
import { actions, useCurrentUser } from '../../lib/store'
import { timeAgo } from '../../lib/time'
import type { Comment, Post } from '../../types'
import Avatar from '../Avatar'

/** 내 댓글 수정 입력창 */
function CommentEditor({ postId, comment, onDone }: { postId: string; comment: Comment; onDone: () => void }) {
  const [text, setText] = useState(comment.text)
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (text.trim() === comment.text) return onDone()
    setBusy(true)
    try {
      await actions.editComment(postId, comment.id, text)
      onDone()
    } catch (err) {
      alertError(err)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="mt-1 space-y-1.5">
      <input
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={300}
        aria-label="댓글 수정"
        className="w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm outline-none focus:border-ink"
      />
      <div className="flex gap-2 text-xs font-semibold">
        <button type="button" onClick={onDone} className="text-muted">
          취소
        </button>
        <button disabled={!text.trim() || busy} className="text-brand disabled:text-line">
          {busy ? '저장 중…' : '저장'}
        </button>
      </div>
    </form>
  )
}

export default function CommentSection({ post }: { post: Post }) {
  const me = useCurrentUser()!
  const users = useUsersById()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await actions.addComment(post.id, text)
      setText('')
    } catch (err) {
      alertError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="bg-white">
      <h2 className="px-4 pt-4 text-sm font-bold">댓글 {post.comments.length}</h2>
      {post.comments.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">첫 댓글로 응원해 주세요 💪</p>}
      <ul>
        {post.comments.map((c) => {
          const u = users.get(c.authorId)
          if (!u) return null
          const mine = c.authorId === me.id
          const editing = editingId === c.id
          return (
            <li key={c.id} className="flex gap-2.5 px-4 py-3">
              <Link to={`/u/${u.handle}`}>
                <Avatar user={u} size={30} />
              </Link>
              <div className="min-w-0 flex-1 text-sm">
                <div>
                  <Link to={`/u/${u.handle}`} className="mr-1.5 font-bold">
                    {u.nickname}
                  </Link>
                  <span className="text-xs text-muted">
                    {timeAgo(c.createdAt)}
                    {c.editedAt && ' · 수정됨'}
                  </span>
                  {mine && !editing && (
                    <button onClick={() => setEditingId(c.id)} className="ml-2 text-xs font-semibold text-muted hover:text-ink">
                      수정
                    </button>
                  )}
                </div>
                {editing ? (
                  <CommentEditor postId={post.id} comment={c} onDone={() => setEditingId(null)} />
                ) : (
                  <p className="break-words whitespace-pre-wrap">{c.text}</p>
                )}
              </div>
              {(mine || post.authorId === me.id) && !editing && (
                <button
                  onClick={() => {
                    if (window.confirm('이 댓글을 삭제할까요?')) actions.deleteComment(post.id, c.id)
                  }}
                  aria-label="댓글 삭제"
                  className="self-start p-1 text-muted hover:text-brand"
                >
                  <X size={14} />
                </button>
              )}
            </li>
          )
        })}
      </ul>

      <form
        onSubmit={submit}
        className="sticky bottom-20 flex items-center gap-2 border-t border-line bg-white px-4 py-2.5"
      >
        <Avatar user={me} size={30} />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          placeholder="응원 댓글 달기..."
          className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none"
        />
        <button disabled={!text.trim() || busy} aria-label="댓글 등록" className="p-1 text-brand disabled:text-line">
          <Send size={20} />
        </button>
      </form>
    </section>
  )
}
