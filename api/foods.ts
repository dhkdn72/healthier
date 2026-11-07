/**
 * GET /api/foods?q=닭가슴살               → 음식 검색 결과 (정규화·관련도 정렬)
 * GET /api/foods?q=닭가슴살&raw=1         → 식약처 원본 응답 앞부분 (필드 확인용)
 * GET /api/foods?probe=가슴살,달걀        → 검색어별 총 개수·데이터구분별 개수·이름 목록 (앞·뒤 페이지 확인, 이름 규칙 확인용)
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
  groupCode: 'DB_GRP_CM', // 데이터구분코드 (R1 원재료성 / D 음식 / P 가공식품)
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

/**
 * 데이터구분: R 원재료성 / D 음식 / P 가공식품.
 * 실제 응답에서 원재료성의 DB_GRP_CM은 "R1"이었으므로 첫 글자만 본다 (없으면 식품코드 첫 글자).
 */
const groupOf = (raw: Raw) => (str(raw[FIELD.groupCode]) || str(raw[FIELD.code])).charAt(0).toUpperCase()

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

/**
 * 검색어 보정 — DB에 실제로 쓰인 단어로도 함께 검색한다.
 * (2026-11-08 probe 결과: 원재료성은 "달걀, 생것"처럼 저장되고 "계란"으로는 원재료가 0건)
 */
type Variant = { term: string; require?: string[] }

/** 같은 뜻의 다른 표기 (부분 문자열 치환): 계란말이 → 달걀말이 */
const SYNONYMS: [from: string, to: string][] = [
  ['계란', '달걀'],
  ['소고기', '쇠고기'],
  ['오트밀', '귀리'],
]

/** 붙여 쓴 부위 이름: 닭가슴살 → '가슴살'로 검색하되 이름에 '닭'이 있는 것만 */
const COMPOUNDS: [word: string, term: string, require: string][] = [
  ['닭가슴살', '가슴살', '닭'],
  ['닭안심', '안심', '닭'],
  ['닭다리', '다리', '닭'],
  ['소고기안심', '안심', '고기'],
  ['돼지안심', '안심', '돼지'],
]

function variantsOf(q: string): Variant[] {
  const k = compact(q)
  const out: Variant[] = []
  for (const [from, to] of SYNONYMS) {
    if (k.includes(from)) out.push({ term: q.replaceAll(from, to) })
  }
  for (const [word, term, require] of COMPOUNDS) {
    if (k === word) out.push({ term, require: [require] })
  }
  return out.filter((v, i) => compact(v.term) !== k && out.findIndex((o) => o.term === v.term) === i).slice(0, 3)
}

/** 이름이 검색어(또는 보정어)와 얼마나 맞는지: 0 일치 / 1 시작 / 2 포함 / null 무관 */
function matchRank(name: string, q: string, variants: Variant[]): number | null {
  const n = compact(name)
  let best: number | null = null
  const consider = (term: string, require: string[] = []) => {
    const k = compact(term)
    if (!k || !n.includes(k) || !require.every((r) => n.includes(compact(r)))) return
    const rank = n === k ? 0 : n.startsWith(k) ? 1 : 2
    best = best === null ? rank : Math.min(best, rank)
  }
  consider(q)
  for (const v of variants) consider(v.term, v.require)
  return best
}

/** 원재료성 → 음식 → 가공식품 (운동 식단은 대부분 원재료·일반 음식이라 앞으로) */
const GROUP_PRIORITY: Record<string, number> = { R: 0, D: 1, P: 2 }

/** 정렬 점수(작을수록 위): 데이터구분 > 일치 정도 > 이름 길이 */
const score = (group: string, rank: number, name: string) =>
  (GROUP_PRIORITY[group] ?? 3) * 10000 + rank * 1000 + Math.min(compact(name).length, 999)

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** 공공데이터포털은 동시에 많이 요청하면 일부를 거부한다 → 실패 시 잠깐 쉬고 재시도 */
async function fetchPageWithRetry(serviceKey: string, q: string, pageNo: number, tries = 3) {
  let lastErr: unknown
  for (let i = 0; i < tries; i++) {
    try {
      return await fetchPage(serviceKey, q, pageNo)
    } catch (err) {
      lastErr = err
      await sleep(300 * (i + 1))
    }
  }
  throw lastErr
}

/**
 * 결과는 식품코드 순(음식 D → 가공식품 P → 원재료성 R)으로 오기 때문에
 * 원재료성은 항상 맨 뒤에 있다 → 1·2페이지 + 마지막 2페이지를 받는다.
 * 동시 요청을 줄이려고 페이지는 순서대로 받는다.
 */
async function fetchAll(
  serviceKey: string,
  q: string,
): Promise<{ totalCount: number; items: Raw[]; errors: string[] }> {
  const first = await fetchPageWithRetry(serviceKey, q, 1)
  const lastPage = Math.max(1, Math.ceil(first.page.totalCount / ROWS_PER_PAGE))
  // 원재료(마지막 페이지)를 먼저 받는다 — 시간이 모자라도 가장 중요한 부분부터
  const pages = [...new Set([lastPage, lastPage - 1, 2])].filter((p) => p > 1 && p <= lastPage)
  const items = [...first.page.items]
  const errors: string[] = []
  for (const p of pages) {
    try {
      items.push(...(await fetchPageWithRetry(serviceKey, q, p)).page.items)
    } catch (err) {
      errors.push(`page ${p}: ${(err as Error).message}`)
    }
  }
  return { totalCount: first.page.totalCount, items, errors }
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
    const results = []
    for (const term of terms) {
      results.push(
        await (async () => {
        try {
          const { totalCount, items, errors } = await fetchAll(serviceKey, term)
          const groups: Record<string, number> = {}
          const named: Record<string, string[]> = { R: [], D: [], P: [] }
          for (const raw of items) {
            const g = groupOf(raw)
            groups[g] = (groups[g] ?? 0) + 1
            const list = named[g] ?? (named[g] = [])
            if (list.length < (g === 'P' ? 8 : g === 'D' ? 15 : 60)) list.push(str(raw[FIELD.name]))
          }
          return { term, totalCount, scanned: items.length, variants: variantsOf(term), groups, names: named, errors }
        } catch (err) {
          return { term, error: (err as Error).message }
        }
        })(),
      )
    }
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
    const variants = variantsOf(q)
    const fetched = [await fetchAll(serviceKey, q)] // 원래 검색어가 실패하면 전체 실패
    for (const v of variants) {
      fetched.push(await fetchAll(serviceKey, v.term).catch(() => ({ totalCount: 0, items: [] as Raw[], errors: [] })))
    }
    const seen = new Set<string>()
    const items = fetched
      .flatMap((f) => f.items)
      .map(normalize)
      .filter((x): x is Normalized => x !== null)
      .map((item) => ({ item, rank: matchRank(item.name, q, variants) }))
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
    return json({ items }, 200, { 'cache-control': 'public, s-maxage=86400, stale-while-revalidate=604800' })
  } catch (err) {
    return json({ error: 'upstream_failed', message: '식약처 영양 DB에서 결과를 받지 못했어요', detail: (err as Error).message }, 502)
  }
}
