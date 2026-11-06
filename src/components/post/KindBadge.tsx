import { Dumbbell, Utensils } from 'lucide-react'
import type { Post } from '../../types'

export default function KindBadge({ kind }: { kind: Post['kind'] }) {
  return kind === 'workout' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
      <Dumbbell size={12} strokeWidth={2.6} /> 운동
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-meal-soft px-2 py-0.5 text-[11px] font-bold text-meal">
      <Utensils size={12} strokeWidth={2.6} /> 식단
    </span>
  )
}
