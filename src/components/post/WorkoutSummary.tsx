import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { BODY_PART_LABEL, EQUIPMENT_LABEL } from '../../data/exercises'
import { exerciseVolume, formatNumber, topSet, totalSets, workoutVolume } from '../../lib/calc'
import type { ExerciseEntry, WorkoutPost } from '../../types'

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-xl bg-paper px-3 py-2">
      <div className="text-[11px] font-medium text-muted">{label}</div>
      <div className="tabular text-lg leading-tight font-extrabold">
        {value}
        {unit && <span className="ml-0.5 text-xs font-semibold text-muted">{unit}</span>}
      </div>
    </div>
  )
}

function Condition({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted" title={`컨디션 ${value}/5`}>
      컨디션
      <span className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={`h-2.5 w-1.5 rounded-sm ${i <= value ? 'bg-brand' : 'bg-line'}`} />
        ))}
      </span>
    </span>
  )
}

function ExerciseRow({ e, expanded }: { e: ExerciseEntry; expanded: boolean }) {
  const top = topSet(e)
  return (
    <li className="py-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-semibold">{e.name}</span>
            <span className="shrink-0 rounded border border-line px-1 text-[10px] font-semibold text-muted">
              {EQUIPMENT_LABEL[e.equipment]}
            </span>
          </div>
          {e.machineNote && <div className="mt-0.5 truncate text-xs text-muted">🏷 {e.machineNote}</div>}
        </div>
        <div className="tabular shrink-0 text-right text-sm">
          {e.cardio ? (
            <span className="font-bold">
              {e.cardio.minutes}분{e.cardio.km ? ` · ${e.cardio.km}km` : ''}
            </span>
          ) : (
            <>
              <span className="font-bold">
                {top && top.weight > 0 ? `${formatNumber(top.weight)}kg × ${top.reps}` : top ? `${top.reps}회` : '-'}
              </span>
              <span className="ml-1 text-muted">· {e.sets.length}세트</span>
            </>
          )}
        </div>
      </div>
      {expanded && e.sets.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {e.sets.map((s, i) => (
            <span key={i} className="tabular rounded-md bg-paper px-1.5 py-0.5 text-[11px] font-medium">
              <span className="text-muted">{i + 1}</span> {s.weight > 0 ? `${formatNumber(s.weight)}×${s.reps}` : `${s.reps}회`}
            </span>
          ))}
          {exerciseVolume(e) > 0 && (
            <span className="tabular px-1 py-0.5 text-[11px] text-muted">= {formatNumber(exerciseVolume(e))}kg</span>
          )}
        </div>
      )}
    </li>
  )
}

export default function WorkoutSummary({ post, defaultExpanded = false }: { post: WorkoutPost; defaultExpanded?: boolean }) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const volume = workoutVolume(post.exercises)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {post.bodyParts.map((b) => (
          <span key={b} className="rounded-full bg-ink px-2.5 py-1 text-xs font-bold text-paper">
            {BODY_PART_LABEL[b]}
          </span>
        ))}
        <span className="flex-1" />
        {post.condition && <Condition value={post.condition} />}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="운동 시간" value={String(post.durationMin)} unit="분" />
        <Stat label="총 볼륨" value={formatNumber(volume)} unit="kg" />
        <Stat label="세트" value={String(totalSets(post.exercises))} unit="세트" />
      </div>

      <div>
        <ul className="divide-y divide-line">
          {post.exercises.map((e) => (
            <ExerciseRow key={e.id} e={e} expanded={expanded} />
          ))}
        </ul>
        {post.exercises.some((e) => e.sets.length > 0) && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="mt-1 inline-flex items-center gap-0.5 text-xs font-semibold text-muted hover:text-ink"
          >
            {expanded ? '세트 접기' : '세트별 기록 보기'}
            <ChevronDown size={14} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>
    </div>
  )
}
