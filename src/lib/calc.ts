import type { ExerciseEntry, FoodItem } from '../types'

export type Macros = { kcal: number; carbs: number; protein: number; fat: number }

export const MACRO_COLORS = { carbs: '#f4b23e', protein: '#e8542f', fat: '#4f7cf0' }

const round1 = (v: number) => Math.round(v * 10) / 10

export function mealTotals(foods: FoodItem[]): Macros {
  const t = foods.reduce(
    (acc, f) => ({
      kcal: acc.kcal + f.kcal,
      carbs: acc.carbs + f.carbs,
      protein: acc.protein + f.protein,
      fat: acc.fat + f.fat,
    }),
    { kcal: 0, carbs: 0, protein: 0, fat: 0 },
  )
  return { kcal: Math.round(t.kcal), carbs: round1(t.carbs), protein: round1(t.protein), fat: round1(t.fat) }
}

/** 탄·단·지가 칼로리에서 차지하는 비율 (1g당 4/4/9kcal) */
export function macroRatio(m: Macros) {
  const c = m.carbs * 4
  const p = m.protein * 4
  const f = m.fat * 9
  const sum = c + p + f
  if (sum === 0) return { carbs: 0, protein: 0, fat: 0 }
  return { carbs: c / sum, protein: p / sum, fat: f / sum }
}

/** 볼륨 = Σ(무게 × 횟수). 맨몸·유산소는 0 */
export function exerciseVolume(e: ExerciseEntry) {
  return e.sets.reduce((acc, s) => acc + s.weight * s.reps, 0)
}

export function workoutVolume(exercises: ExerciseEntry[]) {
  return exercises.reduce((acc, e) => acc + exerciseVolume(e), 0)
}

export function totalSets(exercises: ExerciseEntry[]) {
  return exercises.reduce((acc, e) => acc + e.sets.length, 0)
}

export function topSet(e: ExerciseEntry) {
  if (e.sets.length === 0) return null
  return e.sets.reduce((best, s) => (s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps) ? s : best))
}

export function formatNumber(v: number) {
  return v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })
}
