/**
 * GET /api/foods?q=닭가슴살          → 음식 검색 결과 (정규화)
 * GET /api/foods?q=닭가슴살&raw=1    → 식약처 원본 응답 앞부분 (필드 확인용)
 *
 * 식품의약품안전처_식품영양성분DB정보 (공공데이터포털) 프록시.
 * - 인증키(DATA_GO_KR_SERVICE_KEY)를 서버에만 두기 위해 브라우저 대신 여기서 호출한다.
 * - 공공데이터포털은 브라우저 직접 호출(CORS)을 막는 경우가 많아서 서버 경유가 필요하다.
 * - Vercel에서는 서버리스 함수로, 로컬 개발(npm run dev)에서는 vite.config.ts의 미들웨어로 실행된다.
 */

/** 식약처가 2026-09 공지로 03을 새로 열고 02는 90일 뒤 중지 예정 → 03 먼저, 실패하면 02 */
const ENDPOINTS = [
  'https://apis.data.go.kr/1471000/FoodNtrCpntDbInfo03/getFoodNtrCpntDbInq03',
  'https://apis.data.go.kr/1471000/FoodNtrCpntDbInfo02/getFoodNtrCpntDbInq02',
]

/**
 * 응답 필드 이름 — 2026-11-08 실제 응답(FoodNtrCpntDbInfo03)으로 확인.
 * 검산: 샌드위치_닭가슴살 100g → 4×단백질 + 9×지방 + 4×탄수화물 = 239.8 ≈ AMT_NUM1(240)
 * 바뀌면 ?raw=1 로 원본을 확인해서 여기만 고치면 된다.
 */
const FIELD = {
  code: 'FOOD_CD',
  name: 'FOOD_NM_KR',
  group: 'DB_GRP_NM', // 데이터구분명 (음식 / 가공식품 / 원재료성 등)
  maker: 'MAKER_NM', // 제조사명 (가공식품)
  basis: 'SERVING_SIZE', // 영양성분함량 기준량 (예: "100g")
  kcal: 'AMT_NUM1', // 에너지(kcal)
  protein: 'AMT_NUM3', // 단백질(g)
  fat: 'AMT_NUM4', // 지방(g)
  carbs: 'AMT_NUM6', // 탄수화물(g)
  serving: 'NUTRI_AMOUNT_SERVING', // 1회 섭취참고량 (예: "30g", 비어 있는 경우 많음)
  weight: 'Z10500', // 식품중량 (예: "230.000g")
} as const

export type FoodSearchItem = {
  code: string
  name: string
  source: string // "음식", "가공식품 · 제조사" 등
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

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extraHeaders },
  })
}

/** "1,234.5" / 12 / "" / "-" → 숫자 또는 NaN */
function num(v: unknown): number {
  if (typeof v === 'number') return v
  if (typeof v !== 'string') return NaN
  const n = parseFloat(v.replace(/,/g, ''))
  return Number.isFinite(n) ? n : NaN
}

/** "100g", "100 mL", "1,000g" → { amount, unit } */
function parseAmount(v: unknown): { amount: number; unit: 'g' | 'ml' } | null {
  if (typeof v === 'number') return v > 0 ? { amount: v, unit: 'g' } : null
  if (typeof v !== 'string') return null
  const m = v.replace(/,/g, '').match(/([\d.]+)\s*(g|ml|mL|ML)?/)
  if (!m) return null
  const amount = parseFloat(m[1])
  if (!(amount > 0)) return null
  return { amount, unit: m[2] && m[2].toLowerCase() === 'ml' ? 'ml' : 'g' }
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const round1 = (v: number) => Math.round(v * 10) / 10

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

function normalize(raw: Raw): FoodSearchItem | null {
  const name = str(raw[FIELD.name])
  const kcal = num(raw[FIELD.kcal])
  if (!name || !Number.isFinite(kcal)) return null
  const basis = parseAmount(raw[FIELD.basis]) ?? { amount: 100, unit: 'g' as const }
  const refServing = parseAmount(raw[FIELD.serving])
  const weight = parseAmount(raw[FIELD.weight])
  const serving = refServing ?? weight
  const servingLabel = refServing ? ('1회 섭취참고량' as const) : weight ? ('식품중량' as const) : undefined
  const group = str(raw[FIELD.group])
  const maker = str(raw[FIELD.maker])
  const n = (k: keyof typeof FIELD) => {
    const v = num(raw[FIELD[k]])
    return Number.isFinite(v) ? round1(v) : 0
  }
  const useServing = serving && serving.unit === basis.unit
  return {
    code: str(raw[FIELD.code]) || name,
    name: name.replace(/_/g, ' · '), // "샌드위치_닭가슴살" → "샌드위치 · 닭가슴살"
    source: [group, maker].filter(Boolean).join(' · '),
    basisAmount: basis.amount,
    basisUnit: basis.unit,
    kcal: round1(kcal),
    carbs: n('carbs'),
    protein: n('protein'),
    fat: n('fat'),
    servingAmount: useServing ? serving.amount : undefined,
    servingLabel: useServing ? servingLabel : undefined,
  }
}

const compact = (v: string) => v.replace(/[\s_·,()]/g, '').toLowerCase()

/** 정확히 일치 → 검색어로 시작 → 포함 순, 같으면 이름이 짧은 것(덜 가공된 것) 먼저 */
function relevance(item: FoodSearchItem, q: string) {
  const n = compact(item.name)
  const k = compact(q)
  const rank = n === k ? 0 : n.startsWith(k) ? 1 : n.includes(k) ? 2 : 3
  return rank * 1000 + n.length
}

async function callUpstream(endpoint: string, serviceKey: string, q: string) {
  const url = new URL(endpoint)
  url.searchParams.set('serviceKey', serviceKey)
  url.searchParams.set('pageNo', '1')
  url.searchParams.set('numOfRows', '100') // 넉넉히 받아서 관련도 순으로 정렬 후 30개만 돌려준다
  url.searchParams.set('type', 'json')
  url.searchParams.set('FOOD_NM_KR', q)

  const res = await fetch(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) })
  const text = await res.text()
  let data: unknown = null
  try {
    data = JSON.parse(text)
  } catch {
    // 키 오류 등은 XML로 오는 경우가 있다
  }
  return { status: res.status, text, data }
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const q = (url.searchParams.get('q') ?? '').trim()
  const raw = url.searchParams.get('raw') === '1'

  if (q.length < 1 || q.length > 30) return json({ error: '검색어는 1~30자로 입력해 주세요' }, 400)

  let serviceKey = process.env.DATA_GO_KR_SERVICE_KEY ?? ''
  if (!serviceKey) return json({ error: 'not_configured', message: '음식 검색 키가 설정되지 않았어요' }, 501)
  // 'Encoding' 키를 넣었으면 한 번 풀어서 URLSearchParams가 다시 인코딩하게 한다
  if (serviceKey.includes('%')) serviceKey = decodeURIComponent(serviceKey)

  const attempts: { endpoint: string; status: number; resultCode?: string; resultMsg?: string; body?: string }[] = []

  for (const endpoint of ENDPOINTS) {
    try {
      const r = await callUpstream(endpoint, serviceKey, q)
      const parsed = r.data ? unwrap(r.data) : null
      const ok = r.status === 200 && parsed && (parsed.resultCode === '00' || parsed.resultCode === '')

      if (raw) {
        // 원본 확인용: 인증키는 응답에 포함되지 않는다
        attempts.push({ endpoint, status: r.status, resultCode: parsed?.resultCode, resultMsg: parsed?.resultMsg, body: ok ? undefined : r.text.slice(0, 500) })
        if (ok) return json({ endpoint, sample: parsed.items.slice(0, 2), attempts })
        continue
      }

      if (ok) {
        const items = parsed.items
          .map(normalize)
          .filter((x): x is FoodSearchItem => x !== null)
          .sort((a, b) => relevance(a, q) - relevance(b, q))
          .slice(0, 30)
        // 같은 검색어는 CDN에 하루 캐시 → 무료 호출 한도 절약
        return json({ items }, 200, { 'cache-control': 'public, s-maxage=86400, stale-while-revalidate=604800' })
      }
      attempts.push({ endpoint, status: r.status, resultCode: parsed?.resultCode, resultMsg: parsed?.resultMsg, body: r.text.slice(0, 200) })
    } catch (err) {
      attempts.push({ endpoint, status: 0, resultMsg: (err as Error).message })
    }
  }

  return json({ error: 'upstream_failed', message: '식약처 영양 DB에서 결과를 받지 못했어요', attempts }, 502)
}
