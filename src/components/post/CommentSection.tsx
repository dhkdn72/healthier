import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Send, X } from 'lucide-react'
import { useUsersById } from '../../lib/hooks'
import { alertError } from '../../lib/errors'
import { actions, useCurrentUser } from '../../lib/store'
import { timeAgo } from '../../lib/time'
import type { Post } from '../../types'
import Avatar from '../Avatar'

export default function CommentSection({ post }: { post: Post }) {
  const me = useCurrentUser()!
  const users = useUsersById()
  const [text, setText] = useState('')

  const [busy, setBusy] = useState(false)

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
                  <span className="text-xs text-muted">{timeAgo(c.createdAt)}</span>
                </div>
                <p className="break-words whitespace-pre-wrap">{c.text}</p>
              </div>
              {(c.authorId === me.id || post.authorId === me.id) && (
                <button
                  onClick={() => actions.deleteComment(post.id, c.id)}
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
