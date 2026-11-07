import { useState } from 'react'
import { Minus, Plus, X } from 'lucide-react'
import { MEAL_TYPE_LABEL } from '../../data/exercises'
import { FOOD_PRESETS } from '../../data/foods'
import type { FoodPreset } from '../../data/foods'
import { formatNumber, mealTotals } from '../../lib/calc'
import { uid } from '../../lib/id'
import type { FoodItem, MealPost, MealType, NewPostInput } from '../../types'
import Chips from '../Chips'
import FoodSearch from './FoodSearch'
import MacroBar from '../post/MacroBar'
import { emptyMeta, metaFromPost, parseTags } from './meta'
import type { PostMeta } from './meta'
import PostMetaFields from './PostMetaFields'
import { inputCls, labelCls, numberCls, toNum } from './styles'

type DraftFood = { key: string; base: FoodPreset; qty: number }

const MEAL_OPTIONS = (Object.entries(MEAL_TYPE_LABEL) as [MealType, string][]).map(([value, label]) => ({
  value,
  label,
}))

/** 시간대로 끼니 기본값 추천 */
function guessMealType(): MealType {
  const h = new Date().getHours()
  if (h < 10) return 'breakfast'
  if (h < 15) return 'lunch'
  if (h < 21) return 'dinner'
  return 'snack'
}

const r1 = (v: number) => Math.round(v * 10) / 10

function toFoodItem(d: DraftFood): FoodItem {
  const { base, qty } = d
  return {
    id: uid('f_'),
    name: base.name,
    amount: qty === 1 ? base.amount : `${base.amount ?? '1회'} × ${qty}`,
    kcal: Math.round(base.kcal * qty),
    carbs: r1(base.carbs * qty),
    protein: r1(base.protein * qty),
    fat: r1(base.fat * qty),
  }
}

const emptyCustom = { name: '', amount: '', kcal: '', carbs: '', protein: '', fat: '' }

/** 저장된 음식 → 편집용 초안 (게시물 수정 시) */
const toDraftFood = (f: FoodItem): DraftFood => ({
  key: uid('d_'),
  base: { name: f.name, amount: f.amount, kcal: f.kcal, carbs: f.carbs, protein: f.protein, fat: f.fat },
  qty: 1,
})

type Props = {
  onSubmit: (input: NewPostInput) => void
  busy?: boolean
  /** 게시물 수정 시 기존 값 */
  initial?: MealPost
  initialPhoto?: string
  submitLabel?: string
}

export default function MealForm({ onSubmit, busy = false, initial, initialPhoto, submitLabel = '식단 올리기' }: Props) {
  const [mealType, setMealType] = useState<MealType>(() => initial?.mealType ?? guessMealType())
  const [foods, setFoods] = useState<DraftFood[]>(() => initial?.foods.map(toDraftFood) ?? [])
  const [custom, setCustom] = useState(emptyCustom)
  const [showCustom, setShowCustom] = useState(false)
  const [meta, setMeta] = useState<PostMeta>(() => (initial ? metaFromPost(initial, initialPhoto) : emptyMeta))
  const [error, setError] = useState('')

  const addPreset = (base: FoodPreset) => {
    setFoods((list) => {
      const existing = list.find((f) => f.base.name === base.name && f.base.amount === base.amount)
      if (existing) return list.map((f) => (f === existing ? { ...f, qty: f.qty + 1 } : f))
      return [...list, { key: uid('d_'), base, qty: 1 }]
    })
  }

  const changeQty = (key: string, delta: number) =>
    setFoods((list) =>
      list.map((f) => (f.key === key ? { ...f, qty: Math.max(0.5, Math.round((f.qty + delta) * 2) / 2) } : f)),
    )

  function addCustom() {
    if (!custom.name.trim()) return
    addPreset({
      name: custom.name.trim(),
      amount: custom.amount.trim() || undefined,
      kcal: toNum(custom.kcal),
      carbs: toNum(custom.carbs),
      protein: toNum(custom.protein),
      fat: toNum(custom.fat),
    })
    setCustom(emptyCustom)
    setShowCustom(false)
  }

  function submit() {
    if (foods.length === 0) {
      setError('먹은 음식을 하나 이상 추가해 주세요')
      return
    }
    onSubmit({
      kind: 'meal',
      mealType,
      foods: foods.map(toFoodItem),
      caption: meta.caption.trim(),
      photo: meta.photo,
      tags: parseTags(meta.tagsText),
    })
  }

  const totals = mealTotals(foods.map(toFoodItem))

  return (
    <div className="space-y-6">
      <section>
        <span className={labelCls}>끼니</span>
        <Chips options={MEAL_OPTIONS} value={mealType} onChange={setMealType} className="mt-1.5" />
      </section>

      <section>
        <span className={labelCls}>음식 검색</span>
        <div className="mt-1.5">
          <FoodSearch onAdd={addPreset} />
        </div>
      </section>

      <section>
        <span className={labelCls}>빠르게 추가</span>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {FOOD_PRESETS.map((f) => (
            <button
              key={f.name}
              type="button"
              onClick={() => addPreset(f)}
              className="rounded-full border border-line bg-white px-3 py-1.5 text-sm hover:border-meal"
            >
              {f.name} <span className="text-xs text-muted">{f.amount}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowCustom((v) => !v)}
            className="flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-paper"
          >
            <Plus size={14} /> 직접 입력
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-muted">* 영양 정보는 일반적인 참고값이에요. 제품·조리법에 따라 달라요.</p>

        {showCustom && (
          <div className="mt-3 space-y-2 rounded-2xl border border-line bg-white p-4">
            <div className="grid grid-cols-[2fr_1fr] gap-2">
              <input
                value={custom.name}
                onChange={(e) => setCustom({ ...custom, name: e.target.value })}
                placeholder="음식 이름"
                className={inputCls}
              />
              <input
                value={custom.amount}
                onChange={(e) => setCustom({ ...custom, amount: e.target.value })}
                placeholder="양 (예: 1인분)"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  ['kcal', '칼로리'],
                  ['carbs', '탄(g)'],
                  ['protein', '단(g)'],
                  ['fat', '지(g)'],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="text-center text-[11px] text-muted">
                  {label}
                  <input
                    inputMode="decimal"
                    value={custom[k]}
                    onChange={(e) => setCustom({ ...custom, [k]: e.target.value })}
                    className={`${numberCls} mt-1`}
                    placeholder="0"
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={addCustom}
              disabled={!custom.name.trim()}
              className="w-full rounded-xl bg-meal py-2.5 font-semibold text-white disabled:opacity-40"
            >
              추가
            </button>
          </div>
        )}
      </section>

      <section>
        <span className={labelCls}>먹은 음식</span>
        {foods.length === 0 ? (
          <p className="mt-1.5 rounded-xl border border-dashed border-line py-6 text-center text-sm text-muted">
            위에서 음식을 눌러 추가하세요
          </p>
        ) : (
          <div className="mt-1.5 space-y-3 rounded-2xl border border-line bg-white p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted">합계</span>
              <span className="tabular">
                <b className="text-2xl font-extrabold">{formatNumber(totals.kcal)}</b>
                <span className="ml-0.5 text-sm text-muted">kcal</span>
              </span>
            </div>
            <MacroBar macros={totals} />
            <ul className="divide-y divide-line">
              {foods.map((f) => (
                <li key={f.key} className="flex items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{f.base.name}</div>
                    <div className="tabular text-xs text-muted">
                      {f.base.amount} · {formatNumber(Math.round(f.base.kcal * f.qty))}kcal · 단백질{' '}
                      {formatNumber(r1(f.base.protein * f.qty))}g
                    </div>
                  </div>
                  <div className="flex items-center rounded-lg border border-line">
                    <button type="button" onClick={() => changeQty(f.key, -0.5)} aria-label="양 줄이기" className="p-1.5">
                      <Minus size={14} />
                    </button>
                    <span className="tabular w-9 text-center text-sm font-bold">×{f.qty}</span>
                    <button type="button" onClick={() => changeQty(f.key, 0.5)} aria-label="양 늘리기" className="p-1.5">
                      <Plus size={14} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFoods((l) => l.filter((x) => x.key !== f.key))}
                    aria-label={`${f.base.name} 삭제`}
                    className="p-1 text-muted hover:text-brand"
                  >
                    <X size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <PostMetaFields value={meta} onChange={setMeta} captionPlaceholder="오늘 식단 한 줄 평" />

      {error && <p className="text-sm font-semibold text-brand">{error}</p>}
      <button type="button" onClick={submit} disabled={busy} className="w-full rounded-xl bg-meal py-3.5 font-bold text-white disabled:opacity-50">
        {busy ? '저장 중…' : submitLabel}
      </button>
    </div>
  )
}
