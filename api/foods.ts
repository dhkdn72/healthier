/**
 * GET /api/foods?q=엽기떡볶이      → 음식 검색 결과 (대략적인 칼로리 계산용)
 * GET /api/foods?q=햄버거&raw=1    → 원본 응답 앞부분 (필드 확인용, 인증키는 포함되지 않음)
 *
 * 식품의약품안전처_식품영양성분DB정보 (공공데이터포털) 프록시.
 * 외식·프랜차이즈 메뉴(음식)와 가공식품이 들어 있다. 정확한 메뉴가 없으면 음식 종류로 다시 찾는다
 * (엽기떡볶이 → 떡볶이). DB 구조와 시행착오 기록은 docs/food-search-notes.md 참고.
 *
 * - 인증키(DATA_GO_KR_SERVICE_KEY)는 서버에만 둔다. 공공데이터포털은 브라우저 직접 호출(CORS)도 막는다.
 * - Vercel에서는 서버리스 함수, 로컬 개발(npm run dev)에서는 vite.config.ts 미들웨어로 실행된다.
 */

/** 2026-09 식약처 공지: 03 신설, 02는 90일 뒤 중지 예정 → 03 먼저, 실패하면 02 */
const ENDPOINTS = [
  'https://apis.data.go.kr/1471000/FoodNtrCpntDbInfo03/getFoodNtrCpntDbInq03',
  'https://apis.data.go.kr/1471000/FoodNtrCpntDbInfo02/getFoodNtrCpntDbInq02',
]

/**
 * 응답 필드 — 2026-11-08 실제 응답으로 확인.
 * 검산: 샌드위치_닭가슴살 100g → 4×12.18 + 9×11.92 + 4×20.96 = 239.8 ≈ AMT_NUM1(240)
 */
const FIELD = {
  code: 'FOOD_CD',
  name: 'FOOD_NM_KR',
  group: 'DB_GRP_CM', // D 음식 / P 가공식품 / R1 원재료성
  groupName: 'DB_GRP_NM',
  maker: 'MAKER_NM',
  basis: 'SERVING_SIZE', // 영양성분함량 기준량 "100g"
  kcal: 'AMT_NUM1', // 에너지(kcal)
  protein: 'AMT_NUM3', // 단백질(g)
  fat: 'AMT_NUM4', // 지방(g)
  carbs: 'AMT_NUM6', // 탄수화물(g)
  serving: 'NUTRI_AMOUNT_SERVING', // 1회 섭취참고량 (비어 있는 경우 많음)
  weight: 'Z10500', // 식품중량 "230.000g"
} as const

export type FoodSearchItem = {
  code: string
  name: string
  source: string // "음식", "가공식품 · 제조사"
  basisAmount: number // 아래 영양값의 기준량 (예: 100)
  basisUnit: 'g' | 'ml'
  kcal: number
  carbs: number
  protein: number
  fat: number
  servingAmount?: number // 1회 섭취참고량 또는 식품중량 (basisUnit 단위)
  servingLabel?: '1회 섭취참고량' | '식품중량'
}

type Raw = Record<string, unknown>

const UPSTREAM_TIMEOUT_MS = 8000
const ROWS = 100
const RESULT_LIMIT = 30

/** 같은 뜻의 다른 표기 — DB는 "계란"보다 "달걀"로 저장된 음식이 훨씬 많다 (2026-11-08 확인) */
const SYNONYMS: [from: string, to: string][] = [['계란', '달걀']]

/** 메뉴명이 DB에 없을 때 다시 찾을 음식 종류. 예: 엽기떡볶이 → 떡볶이, 빅맥버거 → 버거 */
const FALLBACK_WORDS = [
  '떡볶이', '햄버거', '버거', '피자', '치킨', '김밥', '라면', '짜장면', '짬뽕', '돈까스', '돈가스',
  '볶음밥', '비빔밥', '국밥', '찌개', '샐러드', '샌드위치', '토스트', '파스타', '스파게티', '도시락',
  '마라탕', '탕수육', '냉면', '우동', '쌀국수', '덮밥', '죽', '만두', '순대', '족발', '보쌈',
  '삼겹살', '갈비', '불고기', '닭갈비', '찜닭', '닭강정', '핫도그', '케이크', '빵', '쿠키', '아이스크림',
  '라떼', '커피', '스무디', '주스', '요거트', '시리얼', '프로틴',
].sort((a, b) => b.length - a.length) // 긴 단어 먼저 (햄버거가 버거보다 먼저)

/** 결과 정렬에서 음식(외식 메뉴)을 가공식품보다 앞에 */
const GROUP_PRIORITY: Record<string, number> = { R: 0, D: 1, P: 2 }

/* ---------- 유틸 ---------- */

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extraHeaders },
  })
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const round1 = (v: number) => Math.round(v * 10) / 10
const compact = (v: string) => v.replace(/[\s_·,()]/g, '').toLowerCase()

/** "1,234.5" / 12 / "" / "-" → 숫자 또는 NaN */
function num(v: unknown): number {
  if (typeof v === 'number') return v
  if (typeof v !== 'string') return NaN
  const n = parseFloat(v.replace(/,/g, ''))
  return Number.isFinite(n) ? n : NaN
}

/** "100g", "100 mL", "1,000g" → { amount, unit } */
function parseAmount(v: unknown): { amount: number; unit: 'g' | 'ml' } | null {
  if (typeof v !== 'string') return null
  const m = v.replace(/,/g, '').match(/([\d.]+)\s*(g|ml|mL|ML)?/)
  if (!m) return null
  const amount = parseFloat(m[1])
  if (!(amount > 0)) return null
  return { amount, unit: m[2] && m[2].toLowerCase() === 'ml' ? 'ml' : 'g' }
}

/* ---------- 응답 처리 ---------- */

/** 공공데이터포털 JSON은 { header, body } 또는 { response: { header, body } } 두 형태가 있다 */
function unwrap(data: unknown): { resultCode: string; resultMsg: string; items: Raw[] } {
  const root = (data as { response?: Raw })?.response ?? (data as Raw)
  const header = (root?.header ?? {}) as Raw
  const body = (root?.body ?? {}) as Raw
  let items: unknown = body.items
  if (items && typeof items === 'object' && !Array.isArray(items) && 'item' in (items as Raw)) {
    items = (items as Raw).item
  }
  const list = Array.isArray(items) ? items : items && typeof items === 'object' ? [items] : []
  return { resultCode: str(header.resultCode), resultMsg: str(header.resultMsg), items: list as Raw[] }
}

type Normalized = FoodSearchItem & { group: string }

function normalize(raw: Raw): Normalized | null {
  const name = str(raw[FIELD.name])
  const kcal = num(raw[FIELD.kcal])
  if (!name || !Number.isFinite(kcal)) return null
  const basis = parseAmount(raw[FIELD.basis]) ?? { amount: 100, unit: 'g' as const }
  const refServing = parseAmount(raw[FIELD.serving])
  const serving = refServing ?? parseAmount(raw[FIELD.weight])
  const useServing = serving && serving.unit === basis.unit
  const n = (k: 'protein' | 'fat' | 'carbs') => {
    const v = num(raw[FIELD[k]])
    return Number.isFinite(v) ? round1(v) : 0
  }
  return {
    code: str(raw[FIELD.code]) || name,
    name: name.replace(/_/g, ' · '), // "샌드위치_닭가슴살" → "샌드위치 · 닭가슴살"
    source: [str(raw[FIELD.groupName]), str(raw[FIELD.maker])].filter(Boolean).join(' · '),
    basisAmount: basis.amount,
    basisUnit: basis.unit,
    kcal: round1(kcal),
    carbs: n('carbs'),
    protein: n('protein'),
    fat: n('fat'),
    servingAmount: useServing ? serving.amount : undefined,
    servingLabel: useServing ? (refServing ? '1회 섭취참고량' : '식품중량') : undefined,
    group: (str(raw[FIELD.group]) || str(raw[FIELD.code])).charAt(0).toUpperCase(), // "R1" → "R"
  }
}

/** 이름이 검색어들과 얼마나 맞는지: 0 일치 / 1 시작 / 2 포함 / null 무관 */
function matchRank(name: string, terms: string[]): number | null {
  const n = compact(name)
  let best: number | null = null
  for (const term of terms) {
    const k = compact(term)
    if (!k || !n.includes(k)) continue
    const rank = n === k ? 0 : n.startsWith(k) ? 1 : 2
    best = best === null ? rank : Math.min(best, rank)
  }
  return best
}

/** 정렬 점수(작을수록 위): 데이터구분 > 일치 정도 > 이름 길이 */
const score = (group: string, rank: number, name: string) =>
  (GROUP_PRIORITY[group] ?? 3) * 10000 + rank * 1000 + Math.min(compact(name).length, 999)

/* ---------- 호출 ---------- */

function getServiceKey(): string {
  const key = process.env.DATA_GO_KR_SERVICE_KEY ?? ''
  // 'Encoding' 키를 넣었으면 한 번 풀어서 URLSearchParams가 다시 인코딩하게 한다
  return key.includes('%') ? decodeURIComponent(key) : key
}

/** 첫 페이지(100건) 조회. 03 → 02 순서로 시도 */
async function fetchFoods(serviceKey: string, q: string): Promise<Raw[]> {
  const errors: string[] = []
  for (const endpoint of ENDPOINTS) {
    const url = new URL(endpoint)
    url.searchParams.set('serviceKey', serviceKey)
    url.searchParams.set('pageNo', '1')
    url.searchParams.set('numOfRows', String(ROWS))
    url.searchParams.set('type', 'json')
    url.searchParams.set('FOOD_NM_KR', q)
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) })
      const text = await res.text()
      let data: unknown = null
      try {
        data = JSON.parse(text)
      } catch {
        // 키 오류 등은 XML/텍스트로 온다
      }
      const page = data ? unwrap(data) : null
      if (res.status === 200 && page && (page.resultCode === '00' || page.resultCode === '')) return page.items
      errors.push(`${endpoint.split('/').at(-1)}: HTTP ${res.status} ${page?.resultMsg ?? text.slice(0, 160)}`)
    } catch (err) {
      errors.push(`${endpoint.split('/').at(-1)}: ${(err as Error).message}`)
    }
  }
  throw new Error(errors.join(' | '))
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const serviceKey = getServiceKey()
  if (!serviceKey) return json({ error: 'not_configured', message: '음식 검색 키가 설정되지 않았어요' }, 501)

  const q = (url.searchParams.get('q') ?? '').trim()
  if (q.length < 1 || q.length > 30) return json({ error: '검색어는 1~30자로 입력해 주세요' }, 400)

  try {
    if (url.searchParams.get('raw') === '1') {
      return json({ sample: (await fetchFoods(serviceKey, q)).slice(0, 2) })
    }

    // 검색어 + 다른 표기(계란 → 달걀)
    const terms = [q, ...SYNONYMS.filter(([from]) => q.includes(from)).map(([from, to]) => q.replaceAll(from, to))]
    // 원래 검색어가 실패하면 전체 실패(502, 캐시 안 함), 다른 표기 검색 실패는 무시
    let raws = (
      await Promise.all(terms.map((t, i) => (i === 0 ? fetchFoods(serviceKey, t) : fetchFoods(serviceKey, t).catch(() => [] as Raw[]))))
    ).flat()

    // 정확한 메뉴가 없으면 음식 종류로 다시 찾는다 (엽기떡볶이 → 떡볶이)
    let fallback: string | null = null
    if (raws.length === 0) {
      fallback = FALLBACK_WORDS.find((w) => compact(q).includes(w) && compact(q) !== w) ?? null
      if (fallback) {
        terms.push(fallback)
        raws = await fetchFoods(serviceKey, fallback)
      }
    }

    const seen = new Set<string>()
    const items = raws
      .map(normalize)
      .filter((x): x is Normalized => x !== null)
      .map((item) => ({ item, rank: matchRank(item.name, terms) }))
      .filter((x): x is { item: Normalized; rank: number } => x.rank !== null)
      // 같은 이름·같은 칼로리는 하나만 (출처만 다른 중복이 많음)
      .filter(({ item }) => {
        const key = `${compact(item.name)}|${item.kcal}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .sort((a, b) => score(a.item.group, a.rank, a.item.name) - score(b.item.group, b.rank, b.item.name))
      .slice(0, RESULT_LIMIT)
      .map(({ item: { group: _group, ...item } }) => item)

    // 같은 검색어는 CDN에 하루 캐시 → 무료 호출 한도 절약
    return json({ items, fallback }, 200, { 'cache-control': 'public, s-maxage=86400, stale-while-revalidate=604800' })
  } catch (err) {
    return json({ error: 'upstream_failed', message: '식약처 영양 DB에서 결과를 받지 못했어요', detail: (err as Error).message }, 502)
  }
}
