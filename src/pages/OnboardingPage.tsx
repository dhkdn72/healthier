import { useState } from 'react'
import type { FormEvent } from 'react'
import Avatar from '../components/Avatar'
import Logo from '../components/Logo'
import { GOAL_LABEL } from '../data/exercises'
import { errorMessage } from '../lib/errors'
import { actions, HANDLE_PATTERN, useDB, useMode } from '../lib/store'
import type { Goal } from '../types'

const GOALS = Object.entries(GOAL_LABEL) as [Goal, string][]

/**
 * 프로필 만들기 화면.
 * - Firebase 모드: 구글 로그인 직후, 닉네임·아이디를 정한다
 * - 로컬 모드: 바로 가입하거나 예시 계정으로 둘러보기
 */
export default function OnboardingPage({ suggestedName = '' }: { suggestedName?: string }) {
  const users = useDB((db) => db.users)
  const mode = useMode()
  const [nickname, setNickname] = useState(suggestedName.slice(0, 12))
  const [handle, setHandle] = useState('')
  const [bio, setBio] = useState('')
  const [goal, setGoal] = useState<Goal>('bulk')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleOk = HANDLE_PATTERN.test(handle)
  const canSubmit = nickname.trim().length > 0 && handleOk && !busy

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await actions.createProfile({ nickname, handle, bio, goal })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-6 py-10">
      <Logo />
      {mode === 'firebase' ? (
        <>
          <h1 className="mt-8 text-[28px] leading-tight font-extrabold tracking-tight">프로필을 만들어 주세요</h1>
          <p className="mt-2 text-muted">다른 사람들에게 보일 닉네임과 아이디예요. 아이디는 나중에 바꿀 수 없어요.</p>
        </>
      ) : (
        <>
          <h1 className="mt-8 text-[28px] leading-tight font-extrabold tracking-tight">
            오늘 뭐 먹고,
            <br />
            어떤 운동 했나요?
          </h1>
          <p className="mt-2 text-muted">식단과 운동 기록(부위·머신·세트)을 함께 나누는 운동인 SNS</p>
        </>
      )}

      <form onSubmit={submit} className="mt-8 space-y-4">
        <label className="block">
          <span className="text-sm font-semibold">닉네임</span>
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={12}
            placeholder="예) 동구"
            className="mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 outline-none focus:border-ink"
          />
        </label>
        <label className="block">
          <span className="text-sm font-semibold">아이디</span>
          <div className="mt-1.5 flex items-center rounded-xl border border-line bg-white px-4 focus-within:border-ink">
            <span className="text-muted">@</span>
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value.toLowerCase())}
              maxLength={20}
              placeholder="donggu_fit"
              className="w-full bg-transparent py-3 pl-1 outline-none"
            />
          </div>
          {handle && !handleOk && (
            <span className="mt-1 block text-xs text-brand">영문 소문자·숫자·._ 3~20자</span>
          )}
        </label>
        <label className="block">
          <span className="text-sm font-semibold">한 줄 소개</span>
          <input
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={40}
            placeholder="예) 주 5회 헬스 · 3분할"
            className="mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 outline-none focus:border-ink"
          />
        </label>
        <fieldset>
          <legend className="text-sm font-semibold">운동 목표</legend>
          <div className="mt-1.5 grid grid-cols-4 gap-2">
            {GOALS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setGoal(id)}
                className={`rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                  goal === id ? 'border-ink bg-ink text-paper' : 'border-line bg-white text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        {error && <p className="text-sm text-brand">{error}</p>}

        <button
          disabled={!canSubmit}
          className="w-full rounded-xl bg-brand py-3.5 font-bold text-white transition-opacity disabled:opacity-40"
        >
          {busy ? '만드는 중…' : '시작하기'}
        </button>
        {mode === 'firebase' && (
          <button type="button" onClick={actions.signOut} className="w-full text-center text-sm text-muted underline">
            다른 구글 계정으로 로그인
          </button>
        )}
      </form>

      {mode === 'local' && (
      <div className="mt-10">
        <p className="text-xs font-semibold text-muted">또는 예시 계정으로 둘러보기</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {users.map((u) => (
            <button
              key={u.id}
              onClick={() => actions.switchUser(u.id)}
              className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pr-3 pl-1 text-sm"
            >
              <Avatar user={u} size={26} />@{u.handle}
            </button>
          ))}
        </div>
      </div>
      )}
    </div>
  )
}
