import type { ExerciseEntry, Post, WorkoutPost } from '../types'

/** 같은 종목인지: 사전 id가 있으면 id로, 없으면 이름으로 비교 */
export function sameExercise(a: Pick<ExerciseEntry, 'exerciseId' | 'name'>, b: Pick<ExerciseEntry, 'exerciseId' | 'name'>) {
  if (a.exerciseId && b.exerciseId) return a.exerciseId === b.exerciseId
  return a.name.trim() === b.name.trim()
}

/** 내가 마지막으로 이 종목을 했을 때의 기록 (점진적 과부하용) */
export function findLastEntry(
  posts: Post[],
  userId: string,
  target: Pick<ExerciseEntry, 'exerciseId' | 'name'>,
): { entry: ExerciseEntry; post: WorkoutPost } | null {
  const mine = posts
    .filter((p): p is WorkoutPost => p.kind === 'workout' && p.authorId === userId)
    .sort((a, b) => b.createdAt - a.createdAt)
  for (const post of mine) {
    const entry = post.exercises.find((e) => sameExercise(e, target))
    if (entry) return { entry, post }
  }
  return null
}
