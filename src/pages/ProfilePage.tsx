import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, LogOut, RotateCcw, Settings } from 'lucide-react'
import Avatar from '../components/Avatar'
import Chips from '../components/Chips'
import { inputCls } from '../components/form/styles'
import PageHeader from '../components/layout/PageHeader'
import PostTile from '../components/post/PostTile'
import ActivityHeatmap from '../components/stats/ActivityHeatmap'
import { GOAL_LABEL } from '../data/exercises'
import { currentStreak, workoutDays } from '../lib/stats'
import { alertError } from '../lib/errors'
import { actions, useCurrentUser, useDB, useMode } from '../lib/store'
import type { Goal, Post, User } from '../types'

type Filter = 'all' | Post['kind']
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'workout', label: '운동' },
  { value: 'meal', label: '식단' },
]

function EditProfile({ user, onDone }: { user: User; onDone: () => void }) {
  const [nickname, setNickname] = useState(user.nickname)
  const [bio, setBio] = useState(user.bio)
  const [goal, setGoal] = useState<Goal>(user.goal)
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-white p-4">
      <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={12} className={inputCls} aria-label="닉네임" />
      <input value={bio} onChange={(e) => setBio(e.target.value)} maxLength={40} className={inputCls} aria-label="소개" placeholder="한 줄 소개" />
      <Chips
        options={(Object.entries(GOAL_LABEL) as [Goal, string][]).map(([value, label]) => ({ value, label }))}
        value={goal}
        onChange={setGoal}
      />
      <div className="flex gap-2 pt-1">
        <button onClick={onDone} className="flex-1 rounded-xl border border-line py-2.5 font-semibold">
          취소
        </button>
        <button
          disabled={!nickname.trim()}
          onClick={() => {
            actions.updateProfile({ nickname: nickname.trim(), bio: bio.trim(), goal }).then(onDone, alertError)
          }}
          className="flex-1 rounded-xl bg-ink py-2.5 font-semibold text-paper disabled:opacity-40"
        >
          저장
        </button>
      </div>
    </div>
  )
}

/** /me 와 /u/:handle 이 같은 컴포넌트를 쓰므로, 대상이 바뀌면 상태를 초기화하도록 key를 준다 */
export default function ProfilePage() {
  const { handle } = useParams()
  return <ProfileView key={handle ?? 'me'} handle={handle} />
}

function ProfileView({ handle }: { handle?: string }) {
  const navigate = useNavigate()
  const mode = useMode()
  const me = useCurrentUser()!
  const users = useDB((db) => db.users)
  const posts = useDB((db) => db.posts)
  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState(false)
  const [menu, setMenu] = useState(false)

  const user = handle ? users.find((u) => u.handle === handle) : me
  const isMe = user?.id === me.id

  const data = useMemo(() => {
    if (!user) return null
    const mine = posts.filter((p) => p.authorId === user.id).sort((a, b) => b.createdAt - a.createdAt)
    const days = workoutDays(posts, user.id)
    return {
      posts: mine,
      days,
      streak: currentStreak(days),
      followers: users.filter((u) => u.following.includes(user.id)).length,
      // 탈퇴 등으로 없어진 사용자는 빼고 센다 (목록 화면과 숫자를 맞춤)
      followingCount: users.filter((u) => user.following.includes(u.id)).length,
    }
  }, [user, posts, users])

  if (!user || !data) {
    return (
      <>
        <PageHeader title="프로필" />
        <p className="p-10 text-center text-muted">없는 사용자예요.</p>
      </>
    )
  }

  const following = me.following.includes(user.id)
  const shown = data.posts.filter((p) => filter === 'all' || p.kind === filter)

  return (
    <>
      <PageHeader
        title={`@${user.handle}`}
        left={
          handle ? (
            <button onClick={() => navigate(-1)} aria-label="뒤로" className="-ml-1 p-1">
              <ChevronLeft size={24} />
            </button>
          ) : undefined
        }
        right={
          isMe ? (
            <div className="relative">
              <button onClick={() => setMenu((v) => !v)} aria-label="설정" className="p-1">
                <Settings size={22} />
              </button>
              {menu && (
                <div className="absolute top-9 right-0 w-48 overflow-hidden rounded-xl border border-line bg-white text-sm shadow-lg">
                  <button onClick={actions.signOut} className="flex w-full items-center gap-2 px-4 py-3 hover:bg-paper">
                    <LogOut size={16} /> {mode === 'local' ? '로그아웃 · 계정 전환' : '로그아웃'}
                  </button>
                  {mode === 'local' && (
                    <button
                      onClick={() => {
                        if (window.confirm('모든 데이터를 지우고 예시 데이터로 되돌릴까요?')) actions.reset()
                      }}
                      className="flex w-full items-center gap-2 border-t border-line px-4 py-3 text-brand hover:bg-paper"
                    >
                      <RotateCcw size={16} /> 데이터 초기화
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : undefined
        }
      />

      <section className="space-y-4 bg-white px-4 pt-5 pb-4">
        <div className="flex items-center gap-5">
          <Avatar user={user} size={76} />
          <div className="grid flex-1 grid-cols-3 text-center">
            <div>
              <div className="tabular text-lg font-extrabold">{data.posts.length}</div>
              <div className="text-xs text-muted">게시물</div>
            </div>
            {/* 숫자를 누르면 목록 (내 프로필이면 팔로잉 취소·팔로워 삭제 가능) */}
            {(
              [
                ['followers', '팔로워', data.followers],
                ['following', '팔로잉', data.followingCount],
              ] as const
            ).map(([tab, label, v]) => (
              <Link key={tab} to={`/u/${user.handle}/follows?tab=${tab}`} className="rounded-lg active:bg-paper">
                <div className="tabular text-lg font-extrabold">{v}</div>
                <div className="text-xs text-muted">{label}</div>
              </Link>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold">{user.nickname}</span>
            <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-bold">{GOAL_LABEL[user.goal]}</span>
            {data.streak > 1 && (
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
                🔥 {data.streak}일 연속
              </span>
            )}
          </div>
          {user.bio && <p className="mt-1 text-sm">{user.bio}</p>}
        </div>

        {editing ? (
          <EditProfile user={user} onDone={() => setEditing(false)} />
        ) : isMe ? (
          <div className="flex gap-2">
            <button onClick={() => setEditing(true)} className="flex-1 rounded-xl bg-paper py-2 text-sm font-semibold">
              프로필 편집
            </button>
            <Link to="/stats" className="flex-1 rounded-xl bg-paper py-2 text-center text-sm font-semibold">
              내 기록 보기
            </Link>
          </div>
        ) : (
          <button
            onClick={() => actions.toggleFollow(user.id)}
            className={`w-full rounded-xl py-2 text-sm font-bold ${
              following ? 'bg-paper text-ink' : 'bg-brand text-white'
            }`}
          >
            {following ? '팔로잉' : '팔로우'}
          </button>
        )}

        <div>
          <div className="mb-2 text-xs font-semibold text-muted">운동 잔디</div>
          <ActivityHeatmap days={data.days} weeks={16} />
        </div>
      </section>

      <Chips options={FILTERS} value={filter} onChange={setFilter} className="px-4 py-3" />
      {shown.length === 0 ? (
        <p className="py-16 text-center text-muted">아직 기록이 없어요.</p>
      ) : (
        <div className="grid grid-cols-3 gap-0.5">
          {shown.map((p) => (
            <PostTile key={p.id} post={p} />
          ))}
        </div>
      )}
    </>
  )
}
