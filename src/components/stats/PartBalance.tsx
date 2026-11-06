import { BODY_PARTS } from '../../data/exercises'
import type { BodyPart } from '../../types'

/** 부위별 세트 수 가로 막대. 0인 부위는 "쉬는 중"으로 표시해서 빠뜨린 부위를 알려준다. */
export default function PartBalance({ sets }: { sets: Record<BodyPart, number> }) {
  const max = Math.max(1, ...Object.values(sets))
  return (
    <ul className="space-y-2">
      {BODY_PARTS.map((b) => {
        const v = sets[b.id]
        return (
          <li key={b.id} className="grid grid-cols-[44px_1fr_52px] items-center gap-2 text-sm">
            <span className="font-semibold">{b.label}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-line">
              <span
                className={`block h-full rounded-full ${b.id === 'cardio' ? 'bg-ink' : 'bg-brand'}`}
                style={{ width: `${(v / max) * 100}%` }}
              />
            </span>
            <span className={`tabular text-right text-xs ${v ? 'font-bold' : 'text-muted'}`}>
              {v ? `${v}${b.id === 'cardio' ? '회' : '세트'}` : '쉬는 중'}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
