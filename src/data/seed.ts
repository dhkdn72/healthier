import type { BodyPart, Comment, DB, ExerciseEntry, FoodItem, MealPost, Post, SetEntry, User, WorkoutPost } from '../types'
import { EXERCISE_BY_ID } from './exercises'
import { FOOD_PRESETS } from './foods'

/**
 * 처음 실행할 때 피드가 비어 있지 않도록 넣는 예시 데이터.
 * 시간은 "지금" 기준 상대값으로 만들어서 언제 실행해도 최근 기록처럼 보인다.
 * 프로필 > 설정 > "데이터 초기화"로 언제든 다시 만들 수 있다.
 */

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

export const SEED_USERS: User[] = [
  {
    id: 'u_minsu',
    nickname: '민수',
    handle: 'minsu_lift',
    bio: '3대 500 가는 중 · 해머스트렝스 덕후',
    goal: 'bulk',
    avatarColor: '#ff4d17',
    following: ['u_jiwoo', 'u_hyun'],
    createdAt: 0,
  },
  {
    id: 'u_jiwoo',
    nickname: '지우',
    handle: 'jiwoo.fit',
    bio: '식단 기록 365일 도전 중 🥗',
    goal: 'cut',
    avatarColor: '#1f9d55',
    following: ['u_minsu', 'u_seoyeon'],
    createdAt: 0,
  },
  {
    id: 'u_hyun',
    nickname: '현',
    handle: 'hyun_runs',
    bio: '러닝 + 하체 · 천국의 계단 중독',
    goal: 'health',
    avatarColor: '#2563eb',
    following: ['u_minsu'],
    createdAt: 0,
  },
  {
    id: 'u_seoyeon',
    nickname: '서연',
    handle: 'seoyeon_3split',
    bio: '직장인 저녁 운동 · 3분할',
    goal: 'maintain',
    avatarColor: '#9333ea',
    following: ['u_jiwoo'],
    createdAt: 0,
  },
]

let n = 0
const nid = (p: string) => `${p}_seed_${++n}`

const sets = (...pairs: [number, number][]): SetEntry[] => pairs.map(([weight, reps]) => ({ weight, reps }))
const repeat = (count: number, weight: number, reps: number): SetEntry[] =>
  Array.from({ length: count }, () => ({ weight, reps }))

function lift(exerciseId: string, s: SetEntry[], machineNote?: string): ExerciseEntry {
  const def = EXERCISE_BY_ID[exerciseId]
  return {
    id: nid('ex'),
    exerciseId,
    name: def.name,
    bodyPart: def.bodyPart,
    equipment: def.equipment,
    machineNote,
    sets: s,
  }
}

function cardio(exerciseId: string, minutes: number, km?: number): ExerciseEntry {
  const def = EXERCISE_BY_ID[exerciseId]
  return {
    id: nid('ex'),
    exerciseId,
    name: def.name,
    bodyPart: def.bodyPart,
    equipment: def.equipment,
    sets: [],
    cardio: { minutes, km },
  }
}

function food(name: string, times = 1): FoodItem {
  const p = FOOD_PRESETS.find((f) => f.name === name)
  if (!p) throw new Error(`seed food not found: ${name}`)
  const r = (v: number) => Math.round(v * times * 10) / 10
  return {
    id: nid('f'),
    name: p.name,
    amount: times === 1 ? p.amount : `${p.amount} × ${times}`,
    kcal: r(p.kcal),
    carbs: r(p.carbs),
    protein: r(p.protein),
    fat: r(p.fat),
  }
}

function comment(authorId: string, text: string, at: number): Comment {
  return { id: nid('c'), authorId, text, createdAt: at }
}

/** now 기준 h시간 전 (항상 과거 시각이 되도록 상대값 사용) */
const at = (now: number, hoursAgo: number) => now - hoursAgo * HOUR

function workout(
  base: Pick<WorkoutPost, 'authorId' | 'createdAt' | 'caption' | 'durationMin' | 'exercises'> &
    Partial<Pick<WorkoutPost, 'tags' | 'likes' | 'comments' | 'condition'>>,
): WorkoutPost {
  const bodyParts = [...new Set(base.exercises.map((e) => e.bodyPart))] as BodyPart[]
  return {
    id: nid('p'),
    kind: 'workout',
    tags: [],
    likes: [],
    comments: [],
    bodyParts,
    ...base,
  }
}

function meal(
  base: Pick<MealPost, 'authorId' | 'createdAt' | 'caption' | 'mealType' | 'foods'> &
    Partial<Pick<MealPost, 'tags' | 'likes' | 'comments'>>,
): MealPost {
  return { id: nid('p'), kind: 'meal', tags: [], likes: [], comments: [], ...base }
}

export function createSeed(now = Date.now()): DB {
  n = 0
  const users = SEED_USERS.map((u) => ({ ...u, createdAt: now - 60 * DAY }))

  const posts: Post[] = [
    workout({
      authorId: 'u_minsu',
      createdAt: at(now, 2),
      caption: '새벽 가슴 데이. 벤치 100 드디어 3개 성공 🔥',
      durationMin: 75,
      condition: 5,
      tags: ['오운완', '가슴', '벤치프레스'],
      likes: ['u_jiwoo', 'u_hyun', 'u_seoyeon'],
      exercises: [
        lift('bench-press', sets([60, 10], [80, 8], [90, 5], [100, 3], [100, 3])),
        lift('incline-chest-press', repeat(4, 70, 10), '해머스트렝스 아이소래터럴'),
        lift('pec-deck', repeat(3, 55, 15)),
        lift('dips', repeat(3, 0, 12)),
      ],
      comments: [comment('u_hyun', '100 축하해요!! 💯', at(now, 1))],
    }),
    meal({
      authorId: 'u_jiwoo',
      createdAt: at(now, 4),
      caption: '점심은 연어 샐러드. 생각보다 배불러요',
      mealType: 'lunch',
      tags: ['식단', '다이어트'],
      likes: ['u_seoyeon'],
      foods: [food('연어'), food('채소 샐러드'), food('현미밥', 0.5), food('아몬드', 0.5)],
    }),
    workout({
      authorId: 'u_hyun',
      createdAt: at(now, 20),
      caption: '하체 + 천국의 계단 20분. 다리가 내 다리가 아님',
      durationMin: 70,
      condition: 3,
      tags: ['하체', '천국의계단'],
      likes: ['u_minsu'],
      exercises: [
        lift('squat', sets([60, 10], [80, 8], [90, 6], [90, 6])),
        lift('leg-press', repeat(4, 160, 12), '사이벡스 45도'),
        lift('leg-extension', repeat(3, 50, 15)),
        lift('leg-curl', repeat(3, 40, 12)),
        cardio('stairmill', 20),
      ],
    }),
    meal({
      authorId: 'u_minsu',
      createdAt: at(now, 27),
      caption: '벌크업 점심. 탄수 충전',
      mealType: 'lunch',
      tags: ['벌크업'],
      likes: ['u_hyun'],
      foods: [food('흰쌀밥', 2), food('닭가슴살', 2), food('계란', 3)],
    }),
    workout({
      authorId: 'u_seoyeon',
      createdAt: at(now, 30),
      caption: '퇴근하고 등. 랫풀 무게 올림',
      durationMin: 60,
      condition: 4,
      tags: ['오운완', '등'],
      likes: ['u_jiwoo'],
      exercises: [
        lift('lat-pulldown', sets([40, 12], [45, 10], [50, 8], [50, 8])),
        lift('seated-row', repeat(4, 45, 12)),
        lift('one-arm-db-row', repeat(3, 14, 12)),
        lift('straight-arm-pulldown', repeat(3, 20, 15)),
      ],
      comments: [comment('u_jiwoo', '언니 등 라인 미쳤다', at(now, 29))],
    }),
    meal({
      authorId: 'u_jiwoo',
      createdAt: at(now, 46),
      caption: '아침 오트밀 + 그릭요거트',
      mealType: 'breakfast',
      tags: ['식단', '아침'],
      foods: [food('오트밀'), food('그릭요거트(무가당)', 1.5), food('바나나')],
    }),
    workout({
      authorId: 'u_minsu',
      createdAt: at(now, 50),
      caption: '등 데이. 데드 컨디션 별로였음',
      durationMin: 80,
      condition: 2,
      tags: ['등', '데드리프트'],
      likes: ['u_seoyeon'],
      exercises: [
        lift('deadlift', sets([100, 5], [140, 5], [160, 3], [160, 3])),
        lift('t-bar-row', repeat(4, 60, 10)),
        lift('high-row', repeat(4, 80, 10), '해머스트렝스'),
        lift('pull-up', repeat(3, 0, 8)),
      ],
    }),
    meal({
      authorId: 'u_hyun',
      createdAt: at(now, 55),
      caption: '운동 끝나고 단백질 보충',
      mealType: 'postworkout',
      tags: ['단백질'],
      foods: [food('프로틴 쉐이크'), food('바나나'), food('우유')],
    }),
    workout({
      authorId: 'u_jiwoo',
      createdAt: at(now, 74),
      caption: '어깨 + 유산소. 사레레는 언제나 힘들다',
      durationMin: 65,
      condition: 4,
      tags: ['어깨', '다이어트'],
      likes: ['u_minsu', 'u_seoyeon'],
      exercises: [
        lift('shoulder-press', repeat(4, 25, 12)),
        lift('side-lateral-raise', repeat(5, 5, 15)),
        lift('rear-delt-fly', repeat(3, 20, 15)),
        cardio('treadmill', 30, 4.2),
      ],
    }),
    workout({
      authorId: 'u_hyun',
      createdAt: at(now, 98),
      caption: '아침 러닝 5km',
      durationMin: 30,
      condition: 5,
      tags: ['러닝'],
      likes: ['u_jiwoo'],
      exercises: [cardio('treadmill', 28, 5)],
    }),
    meal({
      authorId: 'u_seoyeon',
      createdAt: at(now, 102),
      caption: '저녁은 가볍게',
      mealType: 'dinner',
      tags: ['식단'],
      foods: [food('닭가슴살'), food('고구마', 1.5), food('채소 샐러드')],
    }),
    workout({
      authorId: 'u_minsu',
      createdAt: at(now, 122),
      caption: '어깨 + 팔. 펌핑 최고',
      durationMin: 70,
      condition: 4,
      tags: ['어깨', '팔'],
      exercises: [
        lift('ohp', sets([40, 10], [50, 8], [55, 6], [55, 6])),
        lift('cable-lateral-raise', repeat(4, 7.5, 15)),
        lift('barbell-curl', repeat(4, 30, 10)),
        lift('triceps-pushdown', repeat(4, 30, 12)),
      ],
    }),
  ]

  posts.sort((a, b) => b.createdAt - a.createdAt)
  return { version: 1, users, posts, currentUserId: null }
}
