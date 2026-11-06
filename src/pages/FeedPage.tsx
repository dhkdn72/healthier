import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Chips from '../components/Chips'
import TodayRow from '../components/feed/TodayRow'
import PageHeader from '../components/layout/PageHeader'
import Logo from '../components/Logo'
import PostCard from '../components/post/PostCard'
import { useCurrentUser, useDB } from '../lib/store'
import type { Post } from '../types'

type Filter = 'all' | Post['kind']

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'workout', label: '운동' },
  { value: 'meal', label: '식단' },
]

export default function FeedPage() {
  const me = useCurrentUser()!
  const posts = useDB((db) => db.posts)
  const [filter, setFilter] = useState<Filter>('all')

  // 홈 피드 = 내가 팔로우한 사람 + 내 게시물
  const feed = useMemo(() => {
    const visible = new Set([me.id, ...me.following])
    return posts
      .filter((p) => visible.has(p.authorId))
      .filter((p) => filter === 'all' || p.kind === filter)
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [posts, me, filter])

  return (
    <>
      <PageHeader title={<Logo />} />
      <TodayRow />
      <Chips options={FILTERS} value={filter} onChange={setFilter} className="px-4 py-3" />
      {feed.length === 0 ? (
        <div className="px-6 py-16 text-center text-muted">
          <p>아직 피드가 비어 있어요.</p>
          <p className="mt-1 text-sm">
            <Link to="/explore" className="font-semibold text-ink underline">
              탐색
            </Link>
            에서 운동 친구를 찾아 팔로우해 보세요.
          </p>
        </div>
      ) : (
        <div>
          {feed.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      )}
    </>
  )
}
