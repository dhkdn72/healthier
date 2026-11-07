/**
 * GET /api/foods?q=닭가슴살                → 음식 검색 결과 (원재료 → 음식 → 가공식품 순)
 * GET /api/foods?q=닭가슴살&raw=1          → 각 출처의 원본 응답 앞부분 (필드 확인용)
 * GET /api/foods?probe=가슴살,달걀         → 검색어별·출처별 개수와 이름 목록 (이름 규칙 확인용)
 *
 * 두 공공데이터 API를 함께 검색한다 (같은 공공데이터포털 인증키 사용, 각각 활용신청 필요).
 *   1) mfds     : 식품의약품안전처_식품영양성분DB정보 — 음식(D)·가공식품(P)이 앞쪽에 온다
 *   2) material : 전국통합식품영양성분정보(원재료성식품)표준데이터 — 생재료(R)만 들어 있다
 *
 * 왜 두 개인가: mfds는 결과를 식품코드 순(D → P → R)으로 주기 때문에 생재료가 항상 맨 뒤에 있고,
 * 수천 건짜리 검색어(예: 가슴살 4,237건)는 마지막 페이지를 받는 데 시간이 너무 오래 걸린다 (2026-11-08 확인).
 *
 * - 인증키(DATA_GO_KR_SERVICE_KEY)는 서버에만 둔다. 공공데이터포털은 브라우저 직접 호출(CORS)도 막는다.
 * - Vercel에서는 서버리스 함수, 로컬 개발(npm run dev)에서는 vite.config.ts 미들웨어로 실행된다.
 */

type Raw = Record<string, unknown>
type Group = 'R' | 'D' | 'P' | ''

export type FoodSearchItem = {
  code: string
  name: string
  source: string // "원재료성", "음식", "가공식품 · 제조사"
  basisAmount: number // 아래 영양값의 기준량 (예: 100)
  basisUnit: 'g' | 'ml'
  kcal: number
  carbs: number
  protein: number
  fat: number
  servingAmount?: number // 1회 섭취참고량 또는 식품중량 (basisUnit 단위)
  servingLabel?: '1회 섭취참고량' | '식품중량'
}

/** 출처별 설정. 필드는 후보 이름을 순서대로 찾는다 (첫 번째로 값이 있는 것을 사용) */
type SourceConfig = {
  id: 'mfds' | 'material'
  endpoints: string[]
  nameParam: string
  fields: {
    code: string[]
    name: string[]
    group: string[]
    groupName: string[]
    maker: string[]
    basis: string[]
    kcal: string[]
    protein: string[]
    fat: string[]
    carbs: string[]
    serving: string[]
    weight: string[]
  }
}

const SOURCES: SourceConfig[] = [
  {
    id: 'mfds',
    // 식약처가 2026-09 공지로 03을 새로 열고 02는 90일 뒤 중지 예정 → 03 먼저
    endpoints: [
      'https://apis.data.go.kr/1471000/FoodNtrCpntDbInfo03/getFoodNtrCpntDbInq03',
      'https://apis.data.go.kr/1471000/FoodNtrCpntDbInfo02/getFoodNtrCpntDbInq02',
    ],
    nameParam: 'FOOD_NM_KR',
    // 2026-11-08 실제 응답으로 확인. 검산: 샌드위치_닭가슴살 100g → 4×12.18 + 9×11.92 + 4×20.96 = 239.8 ≈ 240kcal
    fields: {
      code: ['FOOD_CD'],
      name: ['FOOD_NM_KR'],
      group: ['DB_GRP_CM'], // 원재료성은 "R1", 음식 "D", 가공식품 "P"
      groupName: ['DB_GRP_NM'],
      maker: ['MAKER_NM'],
      basis: ['SERVING_SIZE'], // "100g"
      kcal: ['AMT_NUM1'],
      protein: ['AMT_NUM3'],
      fat: ['AMT_NUM4'],
      carbs: ['AMT_NUM6'],
      serving: ['NUTRI_AMOUNT_SERVING'],
      weight: ['Z10500'], // "230.000g"
    },
  },
  {
    id: 'material',
    endpoints: ['https://api.data.go.kr/openapi/tn_pubr_public_nutri_material_info_api'],
    nameParam: 'foodNm',
    // 공공데이터포털 표준데이터 API의 영문 항목명 (같은 계열 API의 enerc·water 표기 기준).
    // 실제 응답과 다르면 ?raw=1 로 확인해서 후보를 추가하면 된다.
    fields: {
      code: ['foodCd'],
      name: ['foodNm'],
      group: ['dataCd'],
      groupName: ['typeNm', 'dataNm'],
      maker: ['mfrNm'],
      basis: ['nutConSrtrQua'],
      kcal: ['enerc'],
      protein: ['prot'],
      fat: ['fatce'],
      carbs: ['chocdf'],
      serving: ['servSize'],
      weight: ['foodSize'],
    },
  },
]

const UPSTREAM_TIMEOUT_MS = 8000
const ROWS = 100
const RESULT_LIMIT = 30

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extraHeaders },
  })
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const round1 = (v: number) => Math.round(v * 10) / 10

/** "1,234.5" / 12 / "" / "-" → 숫자 또는 NaN */
function num(v: unknown): number {
  if (typeof v === 'number') return v
  if (typeof v !== 'string') return NaN
  const n = parseFloat(v.replace(/,/g, ''))
  return Number.isFinite(n) ? n : NaN
}

/** "100g", "100 mL", "1,000g", 100 → { amount, unit } */
function parseAmount(v: unknown): { amount: number; unit: 'g' | 'ml' } | null {
  if (typeof v === 'number') return v > 0 ? { amount: v, unit: 'g' } : null
  if (typeof v !== 'string') return null
  const m = v.replace(/,/g, '').match(/([\d.]+)\s*(g|ml|mL|ML)?/)
  if (!m) return null
  const amount = parseFloat(m[1])
  if (!(amount > 0)) return null
  return { amount, unit: m[2] && m[2].toLowerCase() === 'ml' ? 'ml' : 'g' }
}

const pick = (raw: Raw, keys: string[]) => {
  for (const k of keys) {
    const v = raw[k]
    if (v !== undefined && v !== null && v !== '') return v
  }
  return undefined
}

type Page = { resultCode: string; resultMsg: string; totalCount: number; items: Raw[] }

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

type Normalized = FoodSearchItem & { group: Group }

function normalize(src: SourceConfig, raw: Raw): Normalized | null {
  const f = src.fields
  const name = str(pick(raw, f.name))
  const kcal = num(pick(raw, f.kcal))
  if (!name || !Number.isFinite(kcal)) return null

  const groupCode = (str(pick(raw, f.group)) || str(pick(raw, f.code))).charAt(0).toUpperCase()
  const group: Group = src.id === 'material' ? 'R' : groupCode === 'R' || groupCode === 'D' || groupCode === 'P' ? groupCode : ''
  const basis = parseAmount(pick(raw, f.basis)) ?? { amount: 100, unit: 'g' as const }
  const refServing = parseAmount(pick(raw, f.serving))
  const weight = parseAmount(pick(raw, f.weight))
  const serving = refServing ?? weight
  const useServing = serving && serving.unit === basis.unit
  const n = (keys: string[]) => {
    const v = num(pick(raw, keys))
    return Number.isFinite(v) ? round1(v) : 0
  }
  const groupName = str(pick(raw, f.groupName)) || (group === 'R' ? '원재료성' : group === 'D' ? '음식' : group === 'P' ? '가공식품' : '')

  return {
    code: `${src.id}:${str(pick(raw, f.code)) || name}`,
    name: name.replace(/_/g, ' · '), // "샌드위치_닭가슴살" → "샌드위치 · 닭가슴살"
    source: [groupName, str(pick(raw, f.maker))].filter(Boolean).join(' · '),
    basisAmount: basis.amount,
    basisUnit: basis.unit,
    kcal: round1(kcal),
    carbs: n(f.carbs),
    protein: n(f.protein),
    fat: n(f.fat),
    servingAmount: useServing ? serving.amount : undefined,
    servingLabel: useServing ? (refServing ? '1회 섭취참고량' : '식품중량') : undefined,
    group,
  }
}

/* ---------- 검색어 보정 ---------- */

const compact = (v: string) => v.replace(/[\s_·,()]/g, '').toLowerCase()

type Variant = { term: string; require?: string[] }

/** 같은 뜻의 다른 표기 (부분 치환). 2026-11-08 probe: 원재료는 "달걀, 생것"처럼 저장되고 "계란"으로는 원재료가 0건 */
const SYNONYMS: [from: string, to: string][] = [
  ['계란', '달걀'],
  ['소고기', '쇠고기'],
  ['오트밀', '귀리'],
]

/** 붙여 쓴 부위 이름: 닭가슴살 → '가슴살'로도 검색하되 이름에 '닭'이 있는 것만 */
const COMPOUNDS: [word: string, term: string, require: string][] = [
  ['닭가슴살', '가슴살', '닭'],
  ['닭안심', '안심', '닭'],
  ['닭다리', '다리', '닭'],
  ['돼지안심', '안심', '돼지'],
]

function variantsOf(q: string): Variant[] {
  const k = compact(q)
  const out: Variant[] = []
  for (const [from, to] of SYNONYMS) if (k.includes(from)) out.push({ term: q.replaceAll(from, to) })
  for (const [word, term, require] of COMPOUNDS) if (k === word) out.push({ term, require: [require] })
  return out.filter((v, i) => compact(v.term) !== k && out.findIndex((o) => o.term === v.term) === i).slice(0, 2)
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

const score = (group: string, rank: number, name: string) =>
  (GROUP_PRIORITY[group] ?? 3) * 10000 + rank * 1000 + Math.min(compact(name).length, 999)

/* ---------- 호출 ---------- */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** 출처별로 마지막에 성공한 엔드포인트 (같은 함수 인스턴스에서 실패한 주소를 반복하지 않도록) */
const working: Partial<Record<SourceConfig['id'], string>> = {}

async function fetchPage(src: SourceConfig, serviceKey: string, q: string): Promise<Page> {
  const order = working[src.id] ? [working[src.id]!, ...src.endpoints.filter((e) => e !== working[src.id])] : src.endpoints
  const errors: string[] = []
  for (const endpoint of order) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const url = new URL(endpoint)
      url.searchParams.set('serviceKey', serviceKey)
      url.searchParams.set('pageNo', '1')
      url.searchParams.set('numOfRows', String(ROWS))
      url.searchParams.set('type', 'json')
      url.searchParams.set(src.nameParam, q)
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
        if (res.status === 200 && page && (page.resultCode === '00' || page.resultCode === '')) {
          working[src.id] = endpoint
          return page
        }
        // "NODATA" 류는 결과 0건으로 취급
        if (page && (page.resultCode === '03' || /NODATA|NO_DATA/i.test(page.resultMsg))) return { ...page, items: [], totalCount: 0 }
        errors.push(`${endpoint.split('/').at(-1)}: HTTP ${res.status} ${page?.resultMsg ?? text.slice(0, 160)}`)
        break // 응답은 왔지만 오류 → 재시도 대신 다음 엔드포인트
      } catch (err) {
        errors.push(`${endpoint.split('/').at(-1)}: ${(err as Error).message}`)
        await sleep(300)
      }
    }
  }
  throw new Error(errors.join(' | '))
}

function getServiceKey(): string {
  const key = process.env.DATA_GO_KR_SERVICE_KEY ?? ''
  // 'Encoding' 키를 넣었으면 한 번 풀어서 URLSearchParams가 다시 인코딩하게 한다
  return key.includes('%') ? decodeURIComponent(key) : key
}

type SourceResult = { src: SourceConfig; term: string; page?: Page; error?: string }

/** 검색어(+보정어) × 출처를 병렬로 호출. 한 출처가 실패해도 나머지 결과는 쓴다 */
async function searchAll(serviceKey: string, terms: string[]): Promise<SourceResult[]> {
  return Promise.all(
    terms.flatMap((term) =>
      SOURCES.map(async (src): Promise<SourceResult> => {
        try {
          return { src, term, page: await fetchPage(src, serviceKey, term) }
        } catch (err) {
          return { src, term, error: (err as Error).message }
        }
      }),
    ),
  )
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const serviceKey = getServiceKey()
  if (!serviceKey) return json({ error: 'not_configured', message: '음식 검색 키가 설정되지 않았어요' }, 501)

  // 진단: 검색어별·출처별 이름 목록 (?probe=가슴살,달걀)
  const probe = url.searchParams.get('probe')
  if (probe) {
    const terms = probe.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 6)
    const results = await searchAll(serviceKey, terms)
    return json({
      probe: terms.map((term) => ({
        term,
        variants: variantsOf(term),
        sources: Object.fromEntries(
          results
            .filter((r) => r.term === term)
            .map((r) => {
              if (!r.page) return [r.src.id, { error: r.error }]
              const groups: Record<string, number> = {}
              const names: Record<string, string[]> = {}
              for (const raw of r.page.items) {
                const item = normalize(r.src, raw)
                const g = item?.group || '?'
                groups[g] = (groups[g] ?? 0) + 1
                const list = names[g] ?? (names[g] = [])
                if (list.length < (g === 'P' ? 6 : 30)) list.push(item?.name ?? str(pick(raw, r.src.fields.name)))
              }
              return [r.src.id, { totalCount: r.page.totalCount, groups, names }]
            }),
        ),
      })),
    })
  }

  const q = (url.searchParams.get('q') ?? '').trim()
  if (q.length < 1 || q.length > 30) return json({ error: '검색어는 1~30자로 입력해 주세요' }, 400)

  // 진단: 원본 응답 확인 (?raw=1) — 인증키는 응답에 포함되지 않는다
  if (url.searchParams.get('raw') === '1') {
    const results = await searchAll(serviceKey, [q])
    return json(
      Object.fromEntries(
        results.map((r) => [r.src.id, r.page ? { totalCount: r.page.totalCount, sample: r.page.items.slice(0, 2) } : { error: r.error }]),
      ),
    )
  }

  const variants = variantsOf(q)
  const results = await searchAll(serviceKey, [q, ...variants.map((v) => v.term)])
  if (results.every((r) => !r.page)) {
    return json({ error: 'upstream_failed', message: '영양 DB에서 결과를 받지 못했어요', detail: results.map((r) => `${r.src.id}: ${r.error}`) }, 502)
  }

  const seen = new Set<string>()
  const items = results
    .flatMap((r) => (r.page ? r.page.items.map((raw) => normalize(r.src, raw)) : []))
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

  // 일부 출처가 실패했으면 캐시를 짧게 (키 활성화 직후 등)
  const partial = results.some((r) => !r.page)
  return json({ items }, 200, {
    'cache-control': partial ? 'public, s-maxage=300' : 'public, s-maxage=86400, stale-while-revalidate=604800',
  })
}
