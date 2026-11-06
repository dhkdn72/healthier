import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import { useCurrentUser, useDB } from '../../lib/store'
import { startOfDay } from '../../lib/time'
import Avatar from '../Avatar'

/**
 * 인스타 스토리 자리에 "오늘 오운완" 현황을 보여준다.
 * 오늘 운동 기록을 올린 사람은 주황 링 + 체크 표시.
 */
export default function TodayRow() {
  const me = useCurrentUser()!
  const users = useDB((db) => db.users)
  const posts = useDB((db) => db.posts)
  const [today] = useState(() => startOfDay(Date.now()))

  const items = useMemo(() => {
    const doneToday = new Set(
      posts.filter((p) => p.kind === 'workout' && p.createdAt >= today).map((p) => p.authorId),
    )
    const people = [me, ...users.filter((u) => me.following.includes(u.id))]
    return people
      .map((u) => ({ user: u, done: doneToday.has(u.id) }))
      .sort((a, b) => (a.user.id === me.id ? -1 : b.user.id === me.id ? 1 : Number(b.done) - Number(a.done)))
  }, [me, users, posts, today])

  return (
    <div className="border-b border-line bg-white">
      <div className="flex gap-4 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
        {items.map(({ user, done }) => (
          <Link
            key={user.id}
            to={user.id === me.id ? '/me' : `/u/${user.handle}`}
            className="flex w-14 shrink-0 flex-col items-center gap-1"
          >
            <span className="relative">
              <Avatar user={user} size={52} ring={done} />
              {done && (
                <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border-2 border-white bg-brand text-white">
                  <Check size={11} strokeWidth={3.5} />
                </span>
              )}
            </span>
            <span className={`w-full truncate text-center text-[11px] ${done ? 'font-bold' : 'text-muted'}`}>
              {user.id === me.id ? '나' : user.nickname}
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}
