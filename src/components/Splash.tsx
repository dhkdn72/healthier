import { actions } from '../lib/store'
import Logo from './Logo'

export default function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-3">
        <Logo />
        <span className="size-5 animate-spin rounded-full border-2 border-line border-t-brand" aria-label="불러오는 중" />
      </div>
    </div>
  )
}

/** 데이터를 불러오지 못했을 때 (예: Firestore 보안 규칙 미게시) */
export function ErrorScreen({ message }: { message: string }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo />
      <p className="text-sm leading-relaxed text-muted">{message}</p>
      <div className="flex gap-2">
        <button onClick={() => window.location.reload()} className="rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-paper">
          다시 시도
        </button>
        <button onClick={actions.signOut} className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold">
          로그아웃
        </button>
      </div>
    </div>
  )
}
