import type { BodyPart, MealPost, Post, WorkoutPost } from '../types'
import { mealTotals, topSet, workoutVolume } from './calc'
import type { Macros } from './calc'
import { DAY, dayKey, startOfDay } from './time'

const workoutsOf = (posts: Post[], userId: string) =>
  posts.filter((p): p is WorkoutPost => p.kind === 'workout' && p.authorId === userId)

const mealsOf = (posts: Post[], userId: string) =>
  posts.filter((p): p is MealPost => p.kind === 'meal' && p.authorId === userId)

export type DayActivity = { sets: number; volume: number; minutes: number }

/** 날짜(YYYY-MM-DD)별 운동량 */
export function workoutDays(posts: Post[], userId: string): Map<string, DayActivity> {
  const map = new Map<string, DayActivity>()
  for (const p of workoutsOf(posts, userId)) {
    const k = dayKey(p.createdAt)
    const prev = map.get(k) ?? { sets: 0, volume: 0, minutes: 0 }
    const sets = p.exercises.reduce((a, e) => a + (e.cardio ? 1 : e.sets.length), 0)
    map.set(k, {
      sets: prev.sets + sets,
      volume: prev.volume + workoutVolume(p.exercises),
      minutes: prev.minutes + p.durationMin,
    })
  }
  return map
}

/** 오늘(또는 어제)까지 이어지는 연속 운동 일수 */
export function currentStreak(days: Map<string, unknown>, now = Date.now()) {
  let cursor = startOfDay(now)
  if (!days.has(dayKey(cursor))) cursor -= DAY // 오늘 아직 안 했으면 어제부터 센다
  let streak = 0
  while (days.has(dayKey(cursor))) {
    streak++
    cursor -= DAY
  }
  return streak
}

/** 이번 주(월요일 시작) 시각 */
export function startOfWeek(now = Date.now()) {
  const d = new Date(startOfDay(now))
  const diff = (d.getDay() + 6) % 7 // 월=0 … 일=6
  return d.getTime() - diff * DAY
}

/** since 이후 부위별 세트 수 (유산소는 종목 1개 = 1) */
export function partSetsSince(posts: Post[], userId: string, since: number): Record<BodyPart, number> {
  const out: Record<BodyPart, number> = { chest: 0, back: 0, shoulder: 0, legs: 0, arms: 0, abs: 0, cardio: 0 }
  for (const p of workoutsOf(posts, userId)) {
    if (p.createdAt < since) continue
    for (const e of p.exercises) out[e.bodyPart] += e.cardio ? 1 : e.sets.length
  }
  return out
}

/** Epley 공식 추정 1RM = 무게 × (1 + 횟수/30) */
export const estimate1RM = (weight: number, reps: number) => (reps === 1 ? weight : weight * (1 + reps / 30))

export type PR = { name: string; weight: number; reps: number; e1rm: number; at: number }

/** 종목별 개인 최고 기록 (추정 1RM 기준), 맨몸·유산소 제외 */
export function personalRecords(posts: Post[], userId: string): PR[] {
  const best = new Map<string, PR>()
  for (const p of workoutsOf(posts, userId)) {
    for (const e of p.exercises) {
      for (const s of e.sets) {
        if (s.weight <= 0 || s.reps <= 0) continue
        const e1rm = estimate1RM(s.weight, s.reps)
        const key = e.exerciseId ?? e.name
        const prev = best.get(key)
        if (!prev || e1rm > prev.e1rm) best.set(key, { name: e.name, weight: s.weight, reps: s.reps, e1rm, at: p.createdAt })
      }
    }
  }
  return [...best.values()].sort((a, b) => b.e1rm - a.e1rm)
}

/** 특정 날짜 하루 동안 먹은 총량 */
export function nutritionOn(posts: Post[], userId: string, day = Date.now()): Macros & { meals: number } {
  const from = startOfDay(day)
  const to = from + DAY
  const meals = mealsOf(posts, userId).filter((p) => p.createdAt >= from && p.createdAt < to)
  return { ...mealTotals(meals.flatMap((m) => m.foods)), meals: meals.length }
}

export { topSet }
