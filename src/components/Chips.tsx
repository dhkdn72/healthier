type Option<T extends string> = { value: T; label: string }

type Props<T extends string> = {
  options: Option<T>[]
  value: T
  onChange: (v: T) => void
  className?: string
}

/** 단일 선택 칩 그룹 */
export default function Chips<T extends string>({ options, value, onChange, className = '' }: Props<T>) {
  return (
    <div className={`flex gap-2 overflow-x-auto [scrollbar-width:none] ${className}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
            value === o.value ? 'border-ink bg-ink text-paper' : 'border-line bg-white text-ink hover:border-ink/40'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
