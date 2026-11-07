/** /api/foods (식약처 식품영양성분DB 프록시) 클라이언트 */

export type FoodSearchItem = {
  code: string
  name: string
  source: string
  basisAmount: number // 영양값 기준량 (예: 100)
  basisUnit: 'g' | 'ml'
  kcal: number
  carbs: number
  protein: number
  fat: number
  servingAmount?: number // 1회 섭취참고량 또는 식품중량 (basisUnit 단위)
  servingLabel?: '1회 섭취참고량' | '식품중량'
}

export type FoodSearchResult =
  | { status: 'ok'; items: FoodSearchItem[]; fallback: string | null } // fallback: 메뉴가 없어 대신 검색한 음식 종류
  | { status: 'not_configured' }
  | { status: 'error'; message: string }

const cache = new Map<string, Promise<FoodSearchResult>>()

export function searchFoods(query: string): Promise<FoodSearchResult> {
  const q = query.trim()
  let p = cache.get(q)
  if (!p) {
    p = fetch(`/api/foods?q=${encodeURIComponent(q)}`)
      .then(async (res): Promise<FoodSearchResult> => {
        const data = await res.json().catch(() => null)
        if (res.status === 501) return { status: 'not_configured' }
        if (!res.ok) return { status: 'error', message: data?.message ?? '검색에 실패했어요' }
        return { status: 'ok', items: (data?.items ?? []) as FoodSearchItem[], fallback: data?.fallback ?? null }
      })
      .catch((): FoodSearchResult => ({ status: 'error', message: '검색 서버에 연결할 수 없어요' }))
    // 실패한 결과는 다시 시도할 수 있게 캐시하지 않는다
    p.then((r) => r.status !== 'ok' && cache.delete(q))
    cache.set(q, p)
  }
  return p
}

/** 기준량 대비 먹은 양으로 영양값 환산 (예: 100g당 → 150g) */
export function scaleNutrition(item: FoodSearchItem, amount: number) {
  const f = amount / item.basisAmount
  const r1 = (v: number) => Math.round(v * f * 10) / 10
  return { kcal: Math.round(item.kcal * f), carbs: r1(item.carbs), protein: r1(item.protein), fat: r1(item.fat) }
}
