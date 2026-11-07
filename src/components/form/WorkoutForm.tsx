import { useState } from 'react'
import { Copy, History, Plus, Trash2, X } from 'lucide-react'
import { BODY_PART_LABEL, EQUIPMENT_LABEL } from '../../data/exercises'
import { formatNumber } from '../../lib/calc'
import { findLastEntry } from '../../lib/history'
import { uid } from '../../lib/id'
import { getState, useCurrentUser } from '../../lib/store'
import { timeAgo } from '../../lib/time'
import type { BodyPart, Equipment, ExerciseEntry, NewPostInput, WorkoutPost } from '../../types'
import ExercisePicker from './ExercisePicker'
import type { PickedExercise } from './ExercisePicker'
import { emptyMeta, metaFromPost, parseTags } from './meta'
import type { PostMeta } from './meta'
import PostMetaFields from './PostMetaFields'
import { inputCls, labelCls, numberCls, toNum } from './styles'

type DraftSet = { weight: string; reps: string }
type DraftExercise = {
  key: string
  exerciseId?: string
  name: string
  bodyPart: BodyPart
  equipment: Equipment
  machineNote: string
  sets: DraftSet[]
  minutes: string
  km: string
  lastHint?: string // "지난번(3일 전) 100kg×3 · 5세트"
}

const toDraftSets = (e: ExerciseEntry): DraftSet[] =>
  e.sets.map((s) => ({ weight: s.weight ? String(s.weight) : '', reps: String(s.reps) }))

/** [55×15, 55×15, 60×12] → "55×15 ×2, 60×12" */
function compactSets(sets: ExerciseEntry['sets']) {
  const groups: { label: string; count: number }[] = []
  for (const s of sets) {
    const label = s.weight ? `${formatNumber(s.weight)}kg×${s.reps}` : `${s.reps}회`
    const last = groups.at(-1)
    if (last?.label === label) last.count++
    else groups.push({ label, count: 1 })
  }
  return groups.map((g) => (g.count > 1 ? `${g.label} ${g.count}세트` : g.label)).join(', ')
}

const isCardio = (d: DraftExercise) => d.bodyPart === 'cardio'

function draftVolume(list: DraftExercise[]) {
  return list.reduce((acc, d) => acc + d.sets.reduce((a, s) => a + toNum(s.weight) * toNum(s.reps), 0), 0)
}

/** 저장된 종목 → 편집용 초안 (게시물 수정 시) */
const toDraft = (e: ExerciseEntry): DraftExercise => ({
  key: uid('d_'),
  exerciseId: e.exerciseId,
  name: e.name,
  bodyPart: e.bodyPart,
  equipment: e.equipment,
  machineNote: e.machineNote ?? '',
  sets: toDraftSets(e),
  minutes: e.cardio ? String(e.cardio.minutes) : '',
  km: e.cardio?.km ? String(e.cardio.km) : '',
})

type Props = {
  onSubmit: (input: NewPostInput) => void
  busy?: boolean
  /** 게시물 수정 시 기존 값 */
  initial?: WorkoutPost
  initialPhoto?: string
  submitLabel?: string
}

export default function WorkoutForm({ onSubmit, busy = false, initial, initialPhoto, submitLabel = '오운완 올리기' }: Props) {
  const me = useCurrentUser()!
  const [exercises, setExercises] = useState<DraftExercise[]>(() => initial?.exercises.map(toDraft) ?? [])
  const [picking, setPicking] = useState(false)
  const [duration, setDuration] = useState(initial ? String(initial.durationMin) : '60')
  const [condition, setCondition] = useState<WorkoutPost['condition']>(initial ? initial.condition : 4)
  const [meta, setMeta] = useState<PostMeta>(() => (initial ? metaFromPost(initial, initialPhoto) : emptyMeta))
  const [error, setError] = useState('')

  const update = (key: string, fn: (d: DraftExercise) => DraftExercise) =>
    setExercises((list) => list.map((d) => (d.key === key ? fn(d) : d)))

  function addExercise(p: PickedExercise) {
    // 지난 기록이 있으면 그 세트를 그대로 불러와서 무게만 올리면 되게 한다 (점진적 과부하)
    const last = findLastEntry(getState().posts, me.id, { exerciseId: p.exerciseId, name: p.name })
    const draft: DraftExercise = {
      key: uid('d_'),
      exerciseId: p.exerciseId,
      name: p.name,
      bodyPart: p.bodyPart,
      equipment: p.equipment,
      machineNote: last?.entry.machineNote ?? '',
      sets: p.bodyPart === 'cardio' ? [] : last?.entry.sets.length ? toDraftSets(last.entry) : [{ weight: '', reps: '' }],
      minutes: last?.entry.cardio ? String(last.entry.cardio.minutes) : '',
      km: last?.entry.cardio?.km ? String(last.entry.cardio.km) : '',
    }
    if (last) {
      const e = last.entry
      const summary = e.cardio
        ? `${e.cardio.minutes}분${e.cardio.km ? ` · ${e.cardio.km}km` : ''}`
        : compactSets(e.sets)
      draft.lastHint = `지난번(${timeAgo(last.post.createdAt)}) ${summary}`
    }
    setExercises((list) => [...list, draft])
    setPicking(false)
  }

  function submit() {
    setError('')
    const entries: ExerciseEntry[] = exercises
      .map((d): ExerciseEntry => ({
        id: uid('ex_'),
        exerciseId: d.exerciseId,
        name: d.name,
        bodyPart: d.bodyPart,
        equipment: d.equipment,
        machineNote: d.machineNote.trim() || undefined,
        sets: isCardio(d)
          ? []
          : d.sets.filter((s) => toNum(s.reps) > 0).map((s) => ({ weight: toNum(s.weight), reps: toNum(s.reps) })),
        cardio: isCardio(d) ? { minutes: toNum(d.minutes), km: toNum(d.km) || undefined } : undefined,
      }))
      .filter((e) => (e.cardio ? e.cardio.minutes > 0 : e.sets.length > 0))

    if (entries.length === 0) {
      setError('종목을 하나 이상 추가하고 횟수(또는 유산소 시간)를 입력해 주세요')
      return
    }
    onSubmit({
      kind: 'workout',
      exercises: entries,
      bodyParts: [...new Set(entries.map((e) => e.bodyPart))],
      durationMin: toNum(duration),
      condition,
      caption: meta.caption.trim(),
      photo: meta.photo,
      tags: parseTags(meta.tagsText),
    })
  }

  const volume = draftVolume(exercises)
  const setCount = exercises.reduce((a, d) => a + d.sets.length, 0)

  return (
    <div className="space-y-6">
      {/* 종목 목록 */}
      <section className="space-y-3">
        {exercises.map((d) => (
          <div key={d.key} className="rounded-2xl border border-line bg-white p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-base font-bold">{d.name}</span>
                  <span className="shrink-0 rounded border border-line px-1 text-[10px] font-semibold text-muted">
                    {EQUIPMENT_LABEL[d.equipment]}
                  </span>
                </div>
                <div className="text-xs text-muted">{BODY_PART_LABEL[d.bodyPart]}</div>
              </div>
              <button
                type="button"
                onClick={() => setExercises((l) => l.filter((x) => x.key !== d.key))}
                aria-label={`${d.name} 삭제`}
                className="p-1 text-muted hover:text-brand"
              >
                <Trash2 size={18} />
              </button>
            </div>

            {d.lastHint && (
              <p className="mt-2 flex items-center gap-1 rounded-lg bg-brand-soft px-2.5 py-1.5 text-xs text-brand">
                <History size={13} className="shrink-0" />
                <span className="truncate">{d.lastHint}</span>
              </p>
            )}

            {(d.equipment === 'machine' || d.equipment === 'cable' || d.equipment === 'smith' || d.machineNote) && (
              <input
                value={d.machineNote}
                onChange={(e) => update(d.key, (x) => ({ ...x, machineNote: e.target.value }))}
                placeholder="머신 브랜드·모델 메모 (예: 해머스트렝스, 사이벡스)"
                className={`${inputCls} mt-3 py-2 text-sm`}
              />
            )}

            {isCardio(d) ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="text-xs text-muted">
                  시간(분)
                  <input
                    inputMode="decimal"
                    value={d.minutes}
                    onChange={(e) => update(d.key, (x) => ({ ...x, minutes: e.target.value }))}
                    className={`${numberCls} mt-1`}
                    placeholder="30"
                  />
                </label>
                <label className="text-xs text-muted">
                  거리(km, 선택)
                  <input
                    inputMode="decimal"
                    value={d.km}
                    onChange={(e) => update(d.key, (x) => ({ ...x, km: e.target.value }))}
                    className={`${numberCls} mt-1`}
                    placeholder="5"
                  />
                </label>
              </div>
            ) : (
              <div className="mt-3">
                <div className="grid grid-cols-[28px_1fr_16px_1fr_28px] items-center gap-1.5 px-0.5 pb-1 text-center text-[11px] font-semibold text-muted">
                  <span>세트</span>
                  <span>무게(kg)</span>
                  <span />
                  <span>횟수</span>
                  <span />
                </div>
                <div className="space-y-1.5">
                  {d.sets.map((s, i) => (
                    <div key={i} className="grid grid-cols-[28px_1fr_16px_1fr_28px] items-center gap-1.5">
                      <span className="tabular text-center text-sm font-bold text-muted">{i + 1}</span>
                      <input
                        inputMode="decimal"
                        aria-label={`${i + 1}세트 무게`}
                        value={s.weight}
                        placeholder={d.equipment === 'bodyweight' ? '맨몸' : '0'}
                        onChange={(e) =>
                          update(d.key, (x) => ({
                            ...x,
                            sets: x.sets.map((y, j) => (j === i ? { ...y, weight: e.target.value } : y)),
                          }))
                        }
                        className={numberCls}
                      />
                      <X size={12} className="mx-auto text-muted" />
                      <input
                        inputMode="numeric"
                        aria-label={`${i + 1}세트 횟수`}
                        value={s.reps}
                        placeholder="0"
                        onChange={(e) =>
                          update(d.key, (x) => ({
                            ...x,
                            sets: x.sets.map((y, j) => (j === i ? { ...y, reps: e.target.value } : y)),
                          }))
                        }
                        className={numberCls}
                      />
                      <button
                        type="button"
                        aria-label={`${i + 1}세트 삭제`}
                        onClick={() => update(d.key, (x) => ({ ...x, sets: x.sets.filter((_, j) => j !== i) }))}
                        className="grid place-items-center text-muted hover:text-brand"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    update(d.key, (x) => ({
                      ...x,
                      sets: [...x.sets, x.sets.at(-1) ? { ...x.sets.at(-1)! } : { weight: '', reps: '' }],
                    }))
                  }
                  className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg bg-paper py-2 text-sm font-semibold"
                >
                  <Copy size={14} /> 세트 추가
                </button>
              </div>
            )}
          </div>
        ))}

        <button
          type="button"
          onClick={() => setPicking(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-ink/20 py-4 font-bold hover:border-ink/40"
        >
          <Plus size={18} /> 종목 추가
        </button>

        {exercises.length > 0 && (
          <p className="tabular text-center text-sm text-muted">
            {exercises.length}종목 · {setCount}세트 · 총 볼륨 <b className="text-ink">{formatNumber(volume)}kg</b>
          </p>
        )}
      </section>

      {/* 시간 · 컨디션 */}
      <section className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={labelCls}>운동 시간(분)</span>
          <input
            inputMode="numeric"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className={`${inputCls} tabular mt-1.5`}
          />
        </label>
        <div>
          <span className={labelCls}>오늘 컨디션</span>
          <div className="mt-1.5 flex gap-1">
            {([1, 2, 3, 4, 5] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCondition(v)}
                aria-label={`컨디션 ${v}`}
                aria-pressed={condition === v}
                className={`h-[46px] flex-1 rounded-lg border text-sm font-bold ${
                  condition && v <= condition ? 'border-brand bg-brand text-white' : 'border-line bg-white text-muted'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </section>

      <PostMetaFields value={meta} onChange={setMeta} captionPlaceholder="오늘 운동 어땠나요? 새로 찍은 PR이 있다면 자랑해 주세요" />

      {error && <p className="text-sm font-semibold text-brand">{error}</p>}
      <button type="button" onClick={submit} disabled={busy} className="w-full rounded-xl bg-brand py-3.5 font-bold text-white disabled:opacity-50">
        {busy ? '저장 중…' : submitLabel}
      </button>

      {picking && <ExercisePicker onPick={addExercise} onClose={() => setPicking(false)} />}
    </div>
  )
}
