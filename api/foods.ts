/**
 * GET /api/foods?q=닭가슴살               → 음식 검색 결과 (정규화·관련도 정렬)
 * GET /api/foods?q=닭가슴살&raw=1         → 식약처 원본 응답 앞부분 (필드 확인용)
 * GET /api/foods?probe=가슴살,달걀        → 검색어별 총 개수·데이터구분별 개수·이름 목록 (최대 300건 확인, 이름 규칙 확인용)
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
  groupCode: 'DB_GRP_CM', // 데이터구분코드 (R 원재료성 / D 음식 / P 가공식품)
  group: 'DB_GRP_NM', // 데이터구분명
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
type Page = { resultCode: string; resultMsg: string; totalCount: number; items: Raw[] }

const UPSTREAM_TIMEOUT_MS = 8000
const ROWS_PER_PAGE = 100
/** 검색어 하나당 최대 몇 페이지까지 볼지 (가공식품이 많아 원재료·음식이 뒤쪽에 있을 수 있음) */
const MAX_PAGES = 3
const RESULT_LIMIT = 30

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

/** 데이터구분 코드: DB_GRP_CM이 없으면 식품코드 첫 글자(R/D/P)로 판단 */
const groupOf = (raw: Raw) => (str(raw[FIELD.groupCode]) || str(raw[FIELD.code]).charAt(0)).toUpperCase()

/** 공공데이터포털 JSON은 { header, body } 또는 { response: { header, body } } 두 형태가 있다 */
function unwrap(data: unknown): Page {
  const root = (data as { response?: Raw })?.response ?? (data as Raw)
  const header = (root?.header ?? {}) as Raw
  const body = (root?.body ?? {}) as Raw
  let items: unknown = body.items
  if (items && typeof items === 'object' && !Array.isArray(items) && 'item' in (items as Raw)) {
    items = (items as Raw).item
  }
  const list = Array.isArray(items) ? items : items && typeof items === 'object' ? [items] : []
  return {
    resultCode: str(header.resultCode),
    resultMsg: str(header.resultMsg),
    totalCount: num(body.totalCount) || list.length,
    items: list as Raw[],
  }
}

type Normalized = FoodSearchItem & { group: string }

function normalize(raw: Raw): Normalized | null {
  const name = str(raw[FIELD.name])
  const kcal = num(raw[FIELD.kcal])
  if (!name || !Number.isFinite(kcal)) return null
  const basis = parseAmount(raw[FIELD.basis]) ?? { amount: 100, unit: 'g' as const }
  const refServing = parseAmount(raw[FIELD.serving])
  const weight = parseAmount(raw[FIELD.weight])
  const serving = refServing ?? weight
  const servingLabel = refServing ? ('1회 섭취참고량' as const) : weight ? ('식품중량' as const) : undefined
  const n = (k: keyof typeof FIELD) => {
    const v = num(raw[FIELD[k]])
    return Number.isFinite(v) ? round1(v) : 0
  }
  const useServing = serving && serving.unit === basis.unit
  return {
    code: str(raw[FIELD.code]) || name,
    name: name.replace(/_/g, ' · '), // "샌드위치_닭가슴살" → "샌드위치 · 닭가슴살"
    source: [str(raw[FIELD.group]), str(raw[FIELD.maker])].filter(Boolean).join(' · '),
    basisAmount: basis.amount,
    basisUnit: basis.unit,
    kcal: round1(kcal),
    carbs: n('carbs'),
    protein: n('protein'),
    fat: n('fat'),
    servingAmount: useServing ? serving.amount : undefined,
    servingLabel: useServing ? servingLabel : undefined,
    group: groupOf(raw),
  }
}

const compact = (v: string) => v.replace(/[\s_·,()]/g, '').toLowerCase()

/** 원재료성 → 음식 → 가공식품 (운동 식단은 대부분 원재료·일반 음식이라 앞으로) */
const GROUP_PRIORITY: Record<string, number> = { R: 0, D: 1, P: 2 }

/** 정렬 점수(작을수록 위): 일치 정도 > 데이터구분 > 이름 길이 */
function relevance(item: Normalized, q: string) {
  const n = compact(item.name)
  const k = compact(q)
  const match = n === k ? 0 : n.startsWith(k) ? 1 : n.includes(k) ? 2 : 3
  const group = GROUP_PRIORITY[item.group] ?? 3
  return match * 10000 + group * 1000 + Math.min(n.length, 999)
}

/** 마지막으로 성공한 엔드포인트 (같은 함수 인스턴스 안에서 03 실패를 반복하지 않도록) */
let workingEndpoint: string | null = null

async function fetchPage(serviceKey: string, q: string, pageNo: number): Promise<{ endpoint: string; page: Page }> {
  const order = workingEndpoint ? [workingEndpoint, ...ENDPOINTS.filter((e) => e !== workingEndpoint)] : ENDPOINTS
  const errors: string[] = []
  for (const endpoint of order) {
    const url = new URL(endpoint)
    url.searchParams.set('serviceKey', serviceKey)
    url.searchParams.set('pageNo', String(pageNo))
    url.searchParams.set('numOfRows', String(ROWS_PER_PAGE))
    url.searchParams.set('type', 'json')
    url.searchParams.set('FOOD_NM_KR', q)
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) })
      const text = await res.text()
      let data: unknown = null
      try {
        data = JSON.parse(text)
      } catch {
        // 키 오류 등은 XML/텍스트로 오는 경우가 있다
      }
      const page = data ? unwrap(data) : null
      if (res.status === 200 && page && (page.resultCode === '00' || page.resultCode === '')) {
        workingEndpoint = endpoint
        return { endpoint, page }
      }
      errors.push(`${endpoint.split('/').at(-1)}: HTTP ${res.status} ${page?.resultMsg ?? text.slice(0, 120)}`)
    } catch (err) {
      errors.push(`${endpoint.split('/').at(-1)}: ${(err as Error).message}`)
    }
  }
  throw new Error(errors.join(' | '))
}

/** 첫 페이지를 보고 결과가 더 있으면 최대 MAX_PAGES까지 병렬로 더 받는다 */
async function fetchAll(serviceKey: string, q: string): Promise<{ totalCount: number; items: Raw[] }> {
  const first = await fetchPage(serviceKey, q, 1)
  const pages = Math.min(MAX_PAGES, Math.ceil(first.page.totalCount / ROWS_PER_PAGE))
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) =>
      fetchPage(serviceKey, q, i + 2)
        .then((r) => r.page.items)
        .catch(() => [] as Raw[]),
    ),
  )
  return { totalCount: first.page.totalCount, items: [...first.page.items, ...rest.flat()] }
}

function getServiceKey(): string {
  const key = process.env.DATA_GO_KR_SERVICE_KEY ?? ''
  // 'Encoding' 키를 넣었으면 한 번 풀어서 URLSearchParams가 다시 인코딩하게 한다
  return key.includes('%') ? decodeURIComponent(key) : key
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const serviceKey = getServiceKey()
  if (!serviceKey) return json({ error: 'not_configured', message: '음식 검색 키가 설정되지 않았어요' }, 501)

  // 진단: 검색어별 이름 규칙 확인 (?probe=가슴살,달걀)
  const probe = url.searchParams.get('probe')
  if (probe) {
    const terms = probe.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 10)
    const results = await Promise.all(
      terms.map(async (term) => {
        try {
          const { totalCount, items } = await fetchAll(serviceKey, term)
          const groups: Record<string, number> = {}
          const named: Record<string, string[]> = { R: [], D: [], P: [] }
          for (const raw of items) {
            const g = groupOf(raw)
            groups[g] = (groups[g] ?? 0) + 1
            const list = named[g] ?? (named[g] = [])
            if (list.length < (g === 'P' ? 8 : 40)) list.push(str(raw[FIELD.name]))
          }
          return { term, totalCount, scanned: items.length, groups, names: named }
        } catch (err) {
          return { term, error: (err as Error).message }
        }
      }),
    )
    return json({ probe: results })
  }

  const q = (url.searchParams.get('q') ?? '').trim()
  if (q.length < 1 || q.length > 30) return json({ error: '검색어는 1~30자로 입력해 주세요' }, 400)

  // 진단: 원본 응답 확인 (?raw=1) — 인증키는 응답에 포함되지 않는다
  if (url.searchParams.get('raw') === '1') {
    try {
      const { endpoint, page } = await fetchPage(serviceKey, q, 1)
      return json({ endpoint, totalCount: page.totalCount, sample: page.items.slice(0, 2) })
    } catch (err) {
      return json({ error: 'upstream_failed', message: (err as Error).message }, 502)
    }
  }

  try {
    const { items: raws } = await fetchAll(serviceKey, q)
    const seen = new Set<string>()
    const items = raws
      .map(normalize)
      .filter((x): x is Normalized => x !== null && !seen.has(x.code) && Boolean(seen.add(x.code)))
      .sort((a, b) => relevance(a, q) - relevance(b, q))
      .slice(0, RESULT_LIMIT)
      .map(({ group: _group, ...item }) => item)
    // 같은 검색어는 CDN에 하루 캐시 → 무료 호출 한도 절약
    return json({ items }, 200, { 'cache-control': 'public, s-maxage=86400, stale-while-revalidate=604800' })
  } catch (err) {
    return json({ error: 'upstream_failed', message: '식약처 영양 DB에서 결과를 받지 못했어요', detail: (err as Error).message }, 502)
  }
}
