import { useEffect, useState } from 'react'
import { Loader2, Plus, Search, X } from 'lucide-react'
import type { FoodPreset } from '../../data/foods'
import { formatNumber } from '../../lib/calc'
import { scaleNutrition, searchFoods } from '../../lib/foodSearch'
import type { FoodSearchItem, FoodSearchResult } from '../../lib/foodSearch'
import { inputCls, numberCls, toNum } from './styles'

type Props = { onAdd: (food: FoodPreset) => void }

const DEBOUNCE_MS = 350

/** 먹은 양 입력 → 영양값 자동 환산 */
function AmountPanel({ item, onAdd, onClose }: { item: FoodSearchItem; onAdd: (f: FoodPreset) => void; onClose: () => void }) {
  const unit = item.basisUnit
  const [amount, setAmount] = useState(String(item.servingAmount ?? item.basisAmount))
  const value = toNum(amount)
  const scaled = scaleNutrition(item, value)

  // 빠른 선택: 기준 중량의 ½ · 1 · 2배 (g으로 표시해서 의미가 헷갈리지 않게)
  const base = item.servingAmount ?? item.basisAmount
  const quick = [base / 2, base, base * 2].map((v) => {
    const r = Math.round(v * 10) / 10
    return { label: `${formatNumber(r)}${unit}`, v: r }
  })

  function add() {
    if (value <= 0) return
    onAdd({ name: item.name, amount: `${formatNumber(value)}${unit}`, ...scaled })
    onClose()
  }

  return (
    <div className="space-y-3 rounded-xl border border-meal bg-meal-soft/40 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">{item.name}</div>
          <div className="text-[11px] text-muted">
            {item.basisAmount}
            {unit}당 {formatNumber(item.kcal)}kcal
            {item.servingAmount && item.servingLabel && (
              <>
                {' '}
                · {item.servingLabel} {formatNumber(item.servingAmount)}
                {unit}
              </>
            )}
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="닫기" className="p-0.5 text-muted">
          <X size={16} />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-label="먹은 양"
          className={`${numberCls} w-24`}
        />
        <span className="text-sm font-semibold">{unit}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {quick.map((qb) => (
          <button
            key={qb.label}
            type="button"
            onClick={() => setAmount(String(qb.v))}
            className="rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold"
          >
            {qb.label}
          </button>
        ))}
      </div>

      <div className="tabular flex items-baseline justify-between text-sm">
        <span>
          <b className="text-lg">{formatNumber(scaled.kcal)}</b> kcal
        </span>
        <span className="text-xs text-muted">
          탄 {formatNumber(scaled.carbs)}g · 단 {formatNumber(scaled.protein)}g · 지 {formatNumber(scaled.fat)}g
        </span>
      </div>

      <button
        type="button"
        onClick={add}
        disabled={value <= 0}
        className="flex w-full items-center justify-center gap-1 rounded-lg bg-meal py-2 text-sm font-bold text-white disabled:opacity-40"
      >
        <Plus size={16} /> 먹은 음식에 추가
      </button>
    </div>
  )
}

/** 식약처 식품영양성분DB 검색 */
export default function FoodSearch({ onAdd }: Props) {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<{ q: string; r: FoodSearchResult } | null>(null)
  const [selected, setSelected] = useState<FoodSearchItem | null>(null)

  const q = query.trim()

  useEffect(() => {
    if (!q) return
    let alive = true
    const timer = window.setTimeout(() => {
      searchFoods(q).then((r) => alive && setResult({ q, r }))
    }, DEBOUNCE_MS)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [q])

  const current = result && result.q === q ? result.r : null
  const loading = q.length > 0 && !current

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setSelected(null)
          }}
          placeholder="먹은 음식 검색 (예: 엽기떡볶이, 햄버거)"
          className={`${inputCls} pr-10 pl-10`}
        />
        {loading && <Loader2 size={18} className="absolute top-1/2 right-3 -translate-y-1/2 animate-spin text-muted" />}
        {!loading && query && (
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setSelected(null)
            }}
            aria-label="검색어 지우기"
            className="absolute top-1/2 right-3 -translate-y-1/2 text-muted"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {selected && <AmountPanel key={selected.code} item={selected} onAdd={onAdd} onClose={() => setSelected(null)} />}

      {q && current && !selected && (
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          {current.status === 'not_configured' && (
            <p className="p-3 text-xs text-muted">음식 검색이 아직 설정되지 않았어요. 아래 빠른 추가나 직접 입력을 이용해 주세요.</p>
          )}
          {current.status === 'error' && <p className="p-3 text-xs text-brand">{current.message}</p>}
          {current.status === 'ok' &&
            (current.items.length === 0 ? (
              <p className="p-3 text-xs text-muted">
                검색 결과가 없어요. ‘떡볶이’, ‘햄버거’처럼 음식 종류로 검색하거나 직접 입력해 주세요.
              </p>
            ) : (
              <>
              {current.fallback && (
                <p className="border-b border-line bg-paper px-3 py-2 text-[11px] text-muted">
                  ‘{q}’ 메뉴가 없어서 <b className="text-ink">‘{current.fallback}’</b> 결과로 대략 계산해요
                </p>
              )}
              <ul className="max-h-72 divide-y divide-line overflow-y-auto">
                {current.items.map((it) => (
                  <li key={it.code}>
                    <button
                      type="button"
                      onClick={() => setSelected(it)}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-paper"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{it.name}</span>
                        {it.source && <span className="block truncate text-[11px] text-muted">{it.source}</span>}
                      </span>
                      <span className="tabular shrink-0 text-right text-xs">
                        <b className="text-sm">{formatNumber(it.kcal)}</b> kcal
                        <span className="block text-[11px] text-muted">
                          {it.basisAmount}
                          {it.basisUnit}당 · 단 {formatNumber(it.protein)}g
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              </>
            ))}
        </div>
      )}
      <p className="text-[11px] text-muted">출처: 식품의약품안전처 식품영양성분 데이터베이스</p>
    </div>
  )
}
