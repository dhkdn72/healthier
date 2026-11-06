import { useMemo, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import { BODY_PARTS, EQUIPMENT_LABEL, EXERCISES } from '../../data/exercises'
import type { BodyPart, Equipment, ExerciseDef } from '../../types'
import Chips from '../Chips'
import { inputCls } from './styles'

export type PickedExercise = Omit<ExerciseDef, 'id'> & { exerciseId?: string }

type Props = { onPick: (e: PickedExercise) => void; onClose: () => void }

type PartFilter = 'all' | BodyPart
const PART_OPTIONS: { value: PartFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  ...BODY_PARTS.map((b) => ({ value: b.id as PartFilter, label: b.label })),
]
const EQUIPMENTS = Object.entries(EQUIPMENT_LABEL) as [Equipment, string][]

/** 종목 선택 바텀시트: 부위 필터 + 검색 + 사전에 없으면 직접 추가 */
export default function ExercisePicker({ onPick, onClose }: Props) {
  const [part, setPart] = useState<PartFilter>('all')
  const [q, setQ] = useState('')
  const [customPart, setCustomPart] = useState<BodyPart>('chest')
  const [customEquip, setCustomEquip] = useState<Equipment>('machine')

  const list = useMemo(() => {
    const query = q.replace(/\s/g, '').toLowerCase()
    return EXERCISES.filter((e) => part === 'all' || e.bodyPart === part).filter(
      (e) => !query || e.name.replace(/\s/g, '').toLowerCase().includes(query),
    )
  }, [part, q])

  const exact = EXERCISES.some((e) => e.name === q.trim())

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40" onClick={onClose}>
      <div
        role="dialog"
        aria-label="종목 선택"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-[480px] flex-col rounded-t-3xl bg-paper"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-lg font-extrabold">종목 추가</h2>
          <button onClick={onClose} aria-label="닫기" className="p-1">
            <X size={22} />
          </button>
        </div>

        <div className="space-y-3 px-5 pb-3">
          <div className="relative">
            <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="종목·머신 이름 검색 (예: 랫풀, 레그프레스)"
              className={`${inputCls} pl-10`}
            />
          </div>
          <Chips options={PART_OPTIONS} value={part} onChange={setPart} />
        </div>

        <ul className="flex-1 overflow-y-auto border-t border-line bg-white">
          {list.map((e) => (
            <li key={e.id}>
              <button
                onClick={() => onPick({ ...e, exerciseId: e.id })}
                className="flex w-full items-center justify-between px-5 py-3 text-left hover:bg-paper"
              >
                <span className="font-semibold">{e.name}</span>
                <span className="rounded border border-line px-1.5 text-[11px] font-semibold text-muted">
                  {EQUIPMENT_LABEL[e.equipment]}
                </span>
              </button>
            </li>
          ))}

          {q.trim() && !exact && (
            <li className="space-y-2 bg-paper px-5 py-4">
              <p className="text-sm">
                <b>‘{q.trim()}’</b> 직접 추가
              </p>
              <div className="flex gap-2">
                <select
                  value={customPart}
                  onChange={(e) => setCustomPart(e.target.value as BodyPart)}
                  className={inputCls}
                  aria-label="부위"
                >
                  {BODY_PARTS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
                <select
                  value={customEquip}
                  onChange={(e) => setCustomEquip(e.target.value as Equipment)}
                  className={inputCls}
                  aria-label="기구"
                >
                  {EQUIPMENTS.map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => onPick({ name: q.trim(), bodyPart: customPart, equipment: customEquip })}
                  className="flex shrink-0 items-center gap-1 rounded-xl bg-ink px-3 font-semibold text-paper"
                >
                  <Plus size={16} /> 추가
                </button>
              </div>
            </li>
          )}

          {list.length === 0 && !q.trim() && <li className="px-5 py-10 text-center text-muted">종목이 없어요</li>}
        </ul>
      </div>
    </div>
  )
}
