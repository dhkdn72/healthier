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
