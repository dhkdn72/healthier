// 앱 전체에서 쓰는 데이터 모델.
// Firebase(Firestore)로 옮길 때도 이 타입을 그대로 문서 스키마로 쓸 수 있게 평평하게 유지한다.

export type Goal = 'bulk' | 'cut' | 'maintain' | 'health'

export type User = {
  id: string
  nickname: string
  handle: string // @아이디 (영문 소문자·숫자·._)
  bio: string
  goal: Goal
  avatarColor: string
  following: string[] // 내가 팔로우하는 userId 목록
  createdAt: number
}

/* ---------- 운동 ---------- */

export type BodyPart = 'chest' | 'back' | 'shoulder' | 'legs' | 'arms' | 'abs' | 'cardio'

export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'smith' | 'bodyweight' | 'cardio'

/** 종목 사전 항목 (data/exercises.ts) */
export type ExerciseDef = {
  id: string
  name: string
  bodyPart: BodyPart
  equipment: Equipment
}

export type SetEntry = {
  weight: number // kg (맨몸이면 0)
  reps: number
}

export type ExerciseEntry = {
  id: string
  exerciseId?: string // 사전에 있는 종목이면 id, 직접 입력이면 없음
  name: string
  bodyPart: BodyPart
  equipment: Equipment
  machineNote?: string // 머신 브랜드·모델 메모 (예: 해머스트렝스 아이소래터럴)
  sets: SetEntry[] // 근력 운동
  cardio?: { minutes: number; km?: number } // 유산소
}

/* ---------- 식단 ---------- */

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'preworkout' | 'postworkout'

export type FoodItem = {
  id: string
  name: string
  amount?: string // "1공기", "100g" 같은 자유 표기
  kcal: number
  carbs: number // g
  protein: number // g
  fat: number // g
}

/* ---------- 게시물 ---------- */

export type Comment = {
  id: string
  authorId: string
  text: string
  createdAt: number
}

type PostBase = {
  id: string
  authorId: string
  createdAt: number
  caption: string
  photo?: string // data URL (로컬 저장). Firebase 전환 시 Storage URL로 교체
  tags: string[] // 해시태그 (# 제외)
  likes: string[] // 좋아요 누른 userId
  comments: Comment[]
}

export type MealPost = PostBase & {
  kind: 'meal'
  mealType: MealType
  foods: FoodItem[]
}

export type WorkoutPost = PostBase & {
  kind: 'workout'
  bodyParts: BodyPart[]
  exercises: ExerciseEntry[]
  durationMin: number
  condition?: 1 | 2 | 3 | 4 | 5 // 오늘 컨디션
}

export type Post = MealPost | WorkoutPost

export type NewPostInput =
  | Omit<MealPost, 'id' | 'authorId' | 'createdAt' | 'likes' | 'comments'>
  | Omit<WorkoutPost, 'id' | 'authorId' | 'createdAt' | 'likes' | 'comments'>

export type DB = {
  version: 1
  users: User[]
  posts: Post[]
  currentUserId: string | null
}
