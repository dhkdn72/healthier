import { MEAL_TYPE_LABEL } from '../../data/exercises'
import { formatNumber, mealTotals } from '../../lib/calc'
import type { MealPost } from '../../types'
import MacroBar from './MacroBar'

export default function MealSummary({ post }: { post: MealPost }) {
  const totals = mealTotals(post.foods)
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between">
        <span className="rounded-full bg-meal px-2.5 py-1 text-xs font-bold text-white">
          {MEAL_TYPE_LABEL[post.mealType]}
        </span>
        <div className="tabular text-right">
          <span className="text-2xl font-extrabold">{formatNumber(totals.kcal)}</span>
          <span className="ml-0.5 text-sm font-semibold text-muted">kcal</span>
        </div>
      </div>

      <MacroBar macros={totals} />

      <ul className="divide-y divide-line rounded-xl bg-paper px-3">
        {post.foods.map((f) => (
          <li key={f.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 truncate">
              <span className="font-semibold">{f.name}</span>
              {f.amount && <span className="ml-1.5 text-xs text-muted">{f.amount}</span>}
            </span>
            <span className="tabular shrink-0 text-muted">{formatNumber(f.kcal)} kcal</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
