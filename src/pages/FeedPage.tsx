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
  // 아직 아무도 팔로우하지 않았으면 전체 게시물을 보여준다 (초기 사용자용)
  const followsNobody = me.following.length === 0

  const feed = useMemo(() => {
    const visible = new Set([me.id, ...me.following])
    return posts
      .filter((p) => followsNobody || visible.has(p.authorId))
      .filter((p) => filter === 'all' || p.kind === filter)
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [posts, me, filter, followsNobody])

  return (
    <>
      <PageHeader title={<Logo />} />
      <TodayRow />
      <Chips options={FILTERS} value={filter} onChange={setFilter} className="px-4 py-3" />
      {followsNobody && feed.length > 0 && (
        <p className="mx-4 mb-3 rounded-xl bg-brand-soft px-3 py-2 text-xs text-brand">
          아직 팔로우한 사람이 없어서 전체 게시물을 보여드려요.{' '}
          <Link to="/explore" className="font-bold underline">
            운동 친구 찾기
          </Link>
        </p>
      )}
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
