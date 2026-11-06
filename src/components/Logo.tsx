export default function Logo() {
  return (
    <span className="inline-flex items-center gap-1.5 text-xl font-extrabold tracking-tight">
      <svg viewBox="0 0 32 32" className="size-6" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#151515" />
        <rect x="6" y="11" width="4" height="10" rx="1.5" fill="#ff4d17" />
        <rect x="22" y="11" width="4" height="10" rx="1.5" fill="#ff4d17" />
        <rect x="10" y="14.5" width="12" height="3" rx="1.5" fill="#f6f5f1" />
      </svg>
      Healthier
    </span>
  )
}
