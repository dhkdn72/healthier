import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Hash, Search, X } from 'lucide-react'
import Avatar from '../components/Avatar'
import Chips from '../components/Chips'
import { inputCls } from '../components/form/styles'
import PageHeader from '../components/layout/PageHeader'
import PostTile from '../components/post/PostTile'
import { BODY_PARTS, GOAL_LABEL } from '../data/exercises'
import { actions, useCurrentUser, useDB } from '../lib/store'
import type { BodyPart, Post, User } from '../types'

type PartFilter = 'all' | BodyPart
const PART_OPTIONS: { value: PartFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  ...BODY_PARTS.map((b) => ({ value: b.id as PartFilter, label: b.label })),
]

const norm = (s: string) => s.replace(/\s/g, '').toLowerCase()

/** 게시물이 검색어와 맞는지: 내용 · 태그 · 종목명 · 머신 메모 · 음식명 */
function matches(p: Post, q: string, author?: User) {
  if (!q) return true
  const hay = [
    p.caption,
    ...p.tags,
    author?.nickname ?? '',
    author?.handle ?? '',
    ...(p.kind === 'workout' ? p.exercises.flatMap((e) => [e.name, e.machineNote ?? '']) : p.foods.map((f) => f.name)),
  ]
  return hay.some((h) => norm(h).includes(q))
}

function topCounts(values: string[], n: number) {
  const m = new Map<string, number>()
  values.forEach((v) => m.set(v, (m.get(v) ?? 0) + 1))
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
}

export default function ExplorePage() {
  const me = useCurrentUser()!
  const posts = useDB((db) => db.posts)
  const users = useDB((db) => db.users)
  const [params, setParams] = useSearchParams()

  const q = params.get('q') ?? ''
  const tag = params.get('tag') ?? ''
  const part = (params.get('part') as PartFilter | null) ?? 'all'

  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([k, v]) => (v && v !== 'all' ? next.set(k, v) : next.delete(k)))
    setParams(next, { replace: true })
  }

  const usersById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users])

  const results = useMemo(() => {
    const nq = norm(q)
    return posts
      .filter((p) => !tag || p.tags.includes(tag))
      .filter((p) => part === 'all' || (p.kind === 'workout' && p.bodyParts.includes(part)))
      .filter((p) => matches(p, nq, usersById.get(p.authorId)))
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [posts, q, tag, part, usersById])

  const people = useMemo(() => {
    const nq = norm(q)
    return users.filter(
      (u) => u.id !== me.id && (nq ? norm(u.nickname + u.handle).includes(nq) : !me.following.includes(u.id)),
    )
  }, [users, me, q])

  const popularTags = useMemo(() => topCounts(posts.flatMap((p) => p.tags), 10), [posts])
  const popularExercises = useMemo(
    () =>
      topCounts(
        posts.flatMap((p) => (p.kind === 'workout' ? p.exercises.map((e) => e.name) : [])),
        8,
      ),
    [posts],
  )

  const filtering = Boolean(q || tag || part !== 'all')

  return (
    <>
      <PageHeader title="탐색" />
      <div className="space-y-3 px-4 pt-3">
        <div className="relative">
          <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => set({ q: e.target.value })}
            placeholder="사람 · 종목 · 머신 · 음식 · 태그 검색"
            className={`${inputCls} pl-10`}
          />
          {q && (
            <button
              onClick={() => set({ q: '' })}
              aria-label="검색어 지우기"
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted"
            >
              <X size={18} />
            </button>
          )}
        </div>
        <Chips options={PART_OPTIONS} value={part} onChange={(v) => set({ part: v })} />
        {tag && (
          <button
            onClick={() => set({ tag: '' })}
            className="inline-flex items-center gap-1 rounded-full bg-[#2563eb] px-3 py-1 text-sm font-semibold text-white"
          >
            #{tag} <X size={14} />
          </button>
        )}
      </div>

      {!filtering && (
        <section className="space-y-4 px-4 pt-5">
          <div>
            <h2 className="mb-2 text-sm font-bold">인기 태그</h2>
            <div className="flex flex-wrap gap-1.5">
              {popularTags.map(([t, n]) => (
                <button
                  key={t}
                  onClick={() => set({ tag: t })}
                  className="inline-flex items-center gap-0.5 rounded-full border border-line bg-white px-3 py-1.5 text-sm"
                >
                  <Hash size={13} className="text-[#2563eb]" />
                  {t}
                  <span className="ml-1 text-xs text-muted">{n}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-bold">많이 하는 종목</h2>
            <div className="flex flex-wrap gap-1.5">
              {popularExercises.map(([name, n]) => (
                <button
                  key={name}
                  onClick={() => set({ q: name })}
                  className="rounded-full border border-line bg-white px-3 py-1.5 text-sm"
                >
                  {name}
                  <span className="ml-1 text-xs text-muted">{n}</span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {people.length > 0 && (!filtering || q) && (
        <section className="pt-5">
          <h2 className="mb-2 px-4 text-sm font-bold">{q ? '사람' : '운동 친구 추천'}</h2>
          <ul className="divide-y divide-line border-y border-line bg-white">
            {people.slice(0, 5).map((u) => {
              const following = me.following.includes(u.id)
              return (
                <li key={u.id} className="flex items-center gap-3 px-4 py-3">
                  <Link to={`/u/${u.handle}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar user={u} size={40} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">
                        {u.nickname}
                        <span className="ml-1.5 text-xs font-medium text-muted">{GOAL_LABEL[u.goal]}</span>
                      </div>
                      <div className="truncate text-xs text-muted">{u.bio || `@${u.handle}`}</div>
                    </div>
                  </Link>
                  <button
                    onClick={() => actions.toggleFollow(u.id)}
                    className={`shrink-0 rounded-lg px-3.5 py-1.5 text-sm font-bold ${
                      following ? 'bg-paper text-ink' : 'bg-brand text-white'
                    }`}
                  >
                    {following ? '팔로잉' : '팔로우'}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="pt-5">
        <h2 className="mb-2 px-4 text-sm font-bold">
          {filtering ? `게시물 ${results.length}개` : '전체 게시물'}
        </h2>
        {results.length === 0 ? (
          <p className="py-16 text-center text-muted">검색 결과가 없어요.</p>
        ) : (
          <div className="grid grid-cols-3 gap-0.5">
            {results.map((p) => (
              <PostTile key={p.id} post={p} />
            ))}
          </div>
        )}
      </section>
    </>
  )
}
