import type { BodyPart, Equipment, ExerciseDef, Goal, MealType } from '../types'

export const BODY_PARTS: { id: BodyPart; label: string }[] = [
  { id: 'chest', label: '가슴' },
  { id: 'back', label: '등' },
  { id: 'shoulder', label: '어깨' },
  { id: 'legs', label: '하체' },
  { id: 'arms', label: '팔' },
  { id: 'abs', label: '복근' },
  { id: 'cardio', label: '유산소' },
]

export const BODY_PART_LABEL = Object.fromEntries(BODY_PARTS.map((b) => [b.id, b.label])) as Record<
  BodyPart,
  string
>

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: '바벨',
  dumbbell: '덤벨',
  machine: '머신',
  cable: '케이블',
  smith: '스미스',
  bodyweight: '맨몸',
  cardio: '유산소 기구',
}

export const MEAL_TYPE_LABEL: Record<MealType, string> = {
  breakfast: '아침',
  lunch: '점심',
  dinner: '저녁',
  snack: '간식',
  preworkout: '운동 전',
  postworkout: '운동 후',
}

export const GOAL_LABEL: Record<Goal, string> = {
  bulk: '벌크업',
  cut: '다이어트',
  maintain: '유지어터',
  health: '건강·체력',
}

const ex = (id: string, name: string, bodyPart: BodyPart, equipment: Equipment): ExerciseDef => ({
  id,
  name,
  bodyPart,
  equipment,
})

/** 종목 사전 — 작성 폼 자동완성과 탐색 필터에 쓴다. 필요하면 자유롭게 추가. */
export const EXERCISES: ExerciseDef[] = [
  // 가슴
  ex('bench-press', '벤치프레스', 'chest', 'barbell'),
  ex('incline-bench-press', '인클라인 벤치프레스', 'chest', 'barbell'),
  ex('db-bench-press', '덤벨 벤치프레스', 'chest', 'dumbbell'),
  ex('incline-db-press', '인클라인 덤벨 프레스', 'chest', 'dumbbell'),
  ex('chest-press', '체스트 프레스', 'chest', 'machine'),
  ex('incline-chest-press', '인클라인 체스트 프레스', 'chest', 'machine'),
  ex('pec-deck', '펙덱 플라이', 'chest', 'machine'),
  ex('cable-crossover', '케이블 크로스오버', 'chest', 'cable'),
  ex('smith-incline-press', '스미스 인클라인 프레스', 'chest', 'smith'),
  ex('dips', '딥스', 'chest', 'bodyweight'),
  ex('push-up', '푸시업', 'chest', 'bodyweight'),
  // 등
  ex('deadlift', '데드리프트', 'back', 'barbell'),
  ex('barbell-row', '바벨 로우', 'back', 'barbell'),
  ex('lat-pulldown', '랫풀다운', 'back', 'machine'),
  ex('seated-row', '시티드 로우', 'back', 'machine'),
  ex('t-bar-row', '티바 로우', 'back', 'machine'),
  ex('high-row', '하이 로우', 'back', 'machine'),
  ex('one-arm-db-row', '원암 덤벨 로우', 'back', 'dumbbell'),
  ex('straight-arm-pulldown', '스트레이트 암 풀다운', 'back', 'cable'),
  ex('pull-up', '풀업', 'back', 'bodyweight'),
  ex('assisted-pull-up', '어시스트 풀업', 'back', 'machine'),
  // 어깨
  ex('ohp', '오버헤드 프레스', 'shoulder', 'barbell'),
  ex('db-shoulder-press', '덤벨 숄더 프레스', 'shoulder', 'dumbbell'),
  ex('shoulder-press', '숄더 프레스', 'shoulder', 'machine'),
  ex('side-lateral-raise', '사이드 레터럴 레이즈', 'shoulder', 'dumbbell'),
  ex('cable-lateral-raise', '케이블 레터럴 레이즈', 'shoulder', 'cable'),
  ex('lateral-raise-machine', '레터럴 레이즈 머신', 'shoulder', 'machine'),
  ex('rear-delt-fly', '리어 델트 플라이', 'shoulder', 'machine'),
  ex('face-pull', '페이스 풀', 'shoulder', 'cable'),
  // 하체
  ex('squat', '스쿼트', 'legs', 'barbell'),
  ex('leg-press', '레그 프레스', 'legs', 'machine'),
  ex('hack-squat', '핵 스쿼트', 'legs', 'machine'),
  ex('leg-extension', '레그 익스텐션', 'legs', 'machine'),
  ex('leg-curl', '레그 컬', 'legs', 'machine'),
  ex('rdl', '루마니안 데드리프트', 'legs', 'barbell'),
  ex('hip-thrust', '힙 쓰러스트', 'legs', 'barbell'),
  ex('lunge', '런지', 'legs', 'dumbbell'),
  ex('hip-adduction', '힙 어덕션', 'legs', 'machine'),
  ex('hip-abduction', '힙 어브덕션', 'legs', 'machine'),
  ex('calf-raise', '카프 레이즈', 'legs', 'machine'),
  ex('smith-squat', '스미스 스쿼트', 'legs', 'smith'),
  // 팔
  ex('barbell-curl', '바벨 컬', 'arms', 'barbell'),
  ex('db-curl', '덤벨 컬', 'arms', 'dumbbell'),
  ex('hammer-curl', '해머 컬', 'arms', 'dumbbell'),
  ex('preacher-curl', '프리처 컬', 'arms', 'machine'),
  ex('cable-curl', '케이블 컬', 'arms', 'cable'),
  ex('triceps-pushdown', '트라이셉스 푸시다운', 'arms', 'cable'),
  ex('overhead-triceps-ext', '오버헤드 트라이셉스 익스텐션', 'arms', 'cable'),
  ex('lying-triceps-ext', '라잉 트라이셉스 익스텐션', 'arms', 'barbell'),
  // 복근
  ex('crunch', '크런치', 'abs', 'bodyweight'),
  ex('cable-crunch', '케이블 크런치', 'abs', 'cable'),
  ex('hanging-leg-raise', '행잉 레그 레이즈', 'abs', 'bodyweight'),
  ex('plank', '플랭크', 'abs', 'bodyweight'),
  ex('ab-crunch-machine', '앱 크런치 머신', 'abs', 'machine'),
  // 유산소
  ex('treadmill', '러닝머신', 'cardio', 'cardio'),
  ex('stairmill', '천국의 계단 (스텝밀)', 'cardio', 'cardio'),
  ex('cycle', '실내 사이클', 'cardio', 'cardio'),
  ex('rowing', '로잉 머신', 'cardio', 'cardio'),
  ex('elliptical', '일립티컬', 'cardio', 'cardio'),
]

export const EXERCISE_BY_ID = Object.fromEntries(EXERCISES.map((e) => [e.id, e])) as Record<
  string,
  ExerciseDef
>
