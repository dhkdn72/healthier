import { useMemo } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import Avatar from '../components/Avatar'
import PageHeader from '../components/layout/PageHeader'
import { GOAL_LABEL } from '../data/exercises'
import { actions, useCurrentUser, useDB } from '../lib/store'
import type { User } from '../types'

type Tab = 'followers' | 'following'

const btn = 'shrink-0 rounded-lg px-3 py-1.5 text-sm font-bold'

/**
 * 팔로워 / 팔로잉 목록
 * - 내 목록: 팔로잉 취소, 팔로워 삭제(상대의 팔로잉에서 나를 뺌), 맞팔로우
 * - 다른 사람 목록: 각 사람을 팔로우 / 팔로우 취소
 */
export default function FollowListPage() {
  const { handle } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'following' ? 'following' : 'followers'
  const me = useCurrentUser()!
  const users = useDB((s) => s.users)

  const owner = users.find((u) => u.handle === handle)
  const isMine = owner?.id === me.id

  const lists = useMemo(() => {
    if (!owner) return { followers: [] as User[], following: [] as User[] }
    return {
      followers: users.filter((u) => u.following.includes(owner.id)),
      following: users.filter((u) => owner.following.includes(u.id)),
    }
  }, [users, owner])

  if (!owner) {
    return (
      <>
        <PageHeader title="팔로우" />
        <p className="p-10 text-center text-muted">없는 사용자예요.</p>
      </>
    )
  }

  const list = lists[tab]
  const iFollow = (id: string) => me.following.includes(id)

  function actionFor(u: User) {
    if (u.id === me.id) return null

    if (isMine && tab === 'followers') {
      return (
        <div className="flex shrink-0 gap-1.5">
          {!iFollow(u.id) && (
            <button onClick={() => actions.toggleFollow(u.id)} className={`${btn} bg-brand text-white`}>
              맞팔로우
            </button>
          )}
          <button
            onClick={() => {
              if (window.confirm(`${u.nickname}님을 팔로워에서 삭제할까요?`)) actions.removeFollower(u.id)
            }}
            className={`${btn} bg-paper text-ink`}
          >
            삭제
          </button>
        </div>
      )
    }

    const following = iFollow(u.id)
    return (
      <button
        onClick={() => {
          if (following && !window.confirm(`${u.nickname}님 팔로우를 취소할까요?`)) return
          actions.toggleFollow(u.id)
        }}
        className={`${btn} ${following ? 'bg-paper text-ink' : 'bg-brand text-white'}`}
      >
        {following ? '팔로잉' : '팔로우'}
      </button>
    )
  }

  const tabBtn = (value: Tab, label: string, count: number) => (
    <button
      onClick={() => setParams({ tab: value }, { replace: true })}
      aria-pressed={tab === value}
      className={`flex-1 border-b-2 py-3 text-sm font-bold transition-colors ${
        tab === value ? 'border-ink text-ink' : 'border-transparent text-muted'
      }`}
    >
      {label} <span className="tabular">{count}</span>
    </button>
  )

  return (
    <>
      <PageHeader
        title={`@${owner.handle}`}
        left={
          <button onClick={() => navigate(-1)} aria-label="뒤로" className="-ml-1 p-1">
            <ChevronLeft size={24} />
          </button>
        }
      />
      <div className="flex border-b border-line bg-paper">
        {tabBtn('followers', '팔로워', lists.followers.length)}
        {tabBtn('following', '팔로잉', lists.following.length)}
      </div>

      {list.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-muted">
          {tab === 'followers' ? '아직 팔로워가 없어요.' : '아직 팔로우한 사람이 없어요.'}
          {isMine && tab === 'following' && (
            <>
              {' '}
              <Link to="/explore" className="font-semibold text-ink underline">
                운동 친구 찾기
              </Link>
            </>
          )}
        </p>
      ) : (
        <ul className="divide-y divide-line bg-white">
          {list.map((u) => (
            <li key={u.id} className="flex items-center gap-3 px-4 py-3">
              <Link to={u.id === me.id ? '/me' : `/u/${u.handle}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar user={u} size={44} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">
                    {u.nickname}
                    <span className="ml-1.5 text-xs font-medium text-muted">{GOAL_LABEL[u.goal]}</span>
                  </div>
                  <div className="truncate text-xs text-muted">{u.bio || `@${u.handle}`}</div>
                </div>
              </Link>
              {actionFor(u)}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
