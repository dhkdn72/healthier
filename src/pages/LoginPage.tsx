import { useState } from 'react'
import { LogIn } from 'lucide-react'
import Logo from '../components/Logo'
import { errorMessage } from '../lib/errors'
import { actions } from '../lib/store'

/** Firebase 모드 로그인 화면 */
export default function LoginPage() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function login() {
    setBusy(true)
    setError('')
    try {
      await actions.signInWithGoogle()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-6 py-10">
      <Logo />
      <div className="flex flex-1 flex-col justify-center">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">
          오늘 뭐 먹고,
          <br />
          어떤 운동 했나요?
        </h1>
        <p className="mt-2 text-muted">식단과 운동 기록(부위·머신·세트)을 함께 나누는 운동인 SNS</p>
      </div>
      <div className="space-y-3">
        {error && <p className="text-center text-sm text-brand">{error}</p>}
        <button
          onClick={login}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-white py-3.5 font-bold shadow-sm transition-opacity disabled:opacity-50"
        >
          <LogIn size={20} />
          {busy ? '로그인 중…' : 'Google로 시작하기'}
        </button>
      </div>
    </div>
  )
}
