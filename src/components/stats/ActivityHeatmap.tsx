import { useState } from 'react'
import type { DayActivity } from '../../lib/stats'
import { startOfWeek } from '../../lib/stats'
import { DAY, dayKey } from '../../lib/time'

const LEVELS = ['bg-line', 'bg-brand/25', 'bg-brand/50', 'bg-brand/75', 'bg-brand']

/** 세트 수로 진하기 결정 */
function level(a?: DayActivity) {
  if (!a || a.sets === 0) return 0
  if (a.sets < 10) return 1
  if (a.sets < 16) return 2
  if (a.sets < 22) return 3
  return 4
}

type Props = { days: Map<string, DayActivity>; weeks?: number }

/** 깃허브 잔디처럼 최근 N주 운동 기록 */
export default function ActivityHeatmap({ days, weeks = 16 }: Props) {
  const [now] = useState(() => Date.now())
  const firstMonday = startOfWeek(now) - (weeks - 1) * 7 * DAY

  const columns = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const ts = firstMonday + (w * 7 + d) * DAY
      const key = dayKey(ts)
      return { key, ts, future: ts > now, activity: days.get(key) }
    }),
  )

  return (
    <div>
      <div className="flex gap-[3px]">
        <div className="mr-1 grid grid-rows-7 gap-[3px] text-[9px] leading-none text-muted">
          {['월', '', '수', '', '금', '', '일'].map((l, i) => (
            <span key={i} className="flex h-full items-center">
              {l}
            </span>
          ))}
        </div>
        {columns.map((col, i) => (
          <div key={i} className="grid flex-1 grid-rows-7 gap-[3px]">
            {col.map((c) => (
              <span
                key={c.key}
                title={c.activity ? `${c.key} · ${c.activity.sets}세트 · ${c.activity.minutes}분` : c.key}
                className={`aspect-square rounded-[3px] ${c.future ? 'bg-transparent' : LEVELS[level(c.activity)]}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-muted">
        적게
        {LEVELS.map((l) => (
          <span key={l} className={`size-2.5 rounded-[2px] ${l}`} />
        ))}
        많이
      </div>
    </div>
  )
}
