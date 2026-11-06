import type { FoodItem } from '../types'

export type FoodPreset = Omit<FoodItem, 'id'>

/**
 * 자주 먹는 식단 빠른 추가 목록.
 * 수치는 USDA 등 공개 영양 데이터 기준의 대략적인 참고값이다. 제품·조리법에 따라 달라진다.
 * (추후 식약처 식품영양성분 DB 공공 API로 교체 가능)
 */
export const FOOD_PRESETS: FoodPreset[] = [
  { name: '닭가슴살', amount: '100g', kcal: 165, carbs: 0, protein: 31, fat: 3.6 },
  { name: '계란', amount: '1개', kcal: 72, carbs: 0.4, protein: 6.3, fat: 4.8 },
  { name: '흰쌀밥', amount: '1공기(210g)', kcal: 315, carbs: 69, protein: 6, fat: 1 },
  { name: '현미밥', amount: '1공기(210g)', kcal: 260, carbs: 54, protein: 6, fat: 2 },
  { name: '고구마', amount: '100g', kcal: 90, carbs: 21, protein: 2, fat: 0.2 },
  { name: '바나나', amount: '1개', kcal: 105, carbs: 27, protein: 1.3, fat: 0.4 },
  { name: '오트밀', amount: '40g', kcal: 152, carbs: 27, protein: 5.3, fat: 2.6 },
  { name: '그릭요거트(무가당)', amount: '100g', kcal: 59, carbs: 3.6, protein: 10.3, fat: 0.4 },
  { name: '아몬드', amount: '20g', kcal: 116, carbs: 4.3, protein: 4.2, fat: 10 },
  { name: '연어', amount: '100g', kcal: 206, carbs: 0, protein: 22, fat: 12 },
  { name: '우유', amount: '200ml', kcal: 124, carbs: 10, protein: 6.4, fat: 6.6 },
  { name: '프로틴 쉐이크', amount: '1스쿱', kcal: 120, carbs: 3, protein: 24, fat: 1.5 },
  { name: '채소 샐러드', amount: '1접시', kcal: 20, carbs: 3.5, protein: 1.5, fat: 0.2 },
]
