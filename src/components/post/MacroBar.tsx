import { formatNumber, MACRO_COLORS, macroRatio } from '../../lib/calc'
import type { Macros } from '../../lib/calc'

/** 탄·단·지 칼로리 비율 막대 + 범례 */
export default function MacroBar({ macros }: { macros: Macros }) {
  const r = macroRatio(macros)
  const items = [
    { key: 'carbs', label: '탄수화물', g: macros.carbs, ratio: r.carbs },
    { key: 'protein', label: '단백질', g: macros.protein, ratio: r.protein },
    { key: 'fat', label: '지방', g: macros.fat, ratio: r.fat },
  ] as const

  return (
    <div>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-line">
        {items.map((it) =>
          it.ratio > 0 ? (
            <span key={it.key} style={{ width: `${it.ratio * 100}%`, background: MACRO_COLORS[it.key] }} />
          ) : null,
        )}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {items.map((it) => (
          <div key={it.key} className="flex items-center gap-1.5 text-xs">
            <span className="size-2 rounded-full" style={{ background: MACRO_COLORS[it.key] }} />
            <span className="text-muted">{it.label}</span>
            <span className="tabular font-bold">{formatNumber(it.g)}g</span>
          </div>
        ))}
      </div>
    </div>
  )
}
