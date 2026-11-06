import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Flame, Trophy } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import MacroBar from '../components/post/MacroBar'
import ActivityHeatmap from '../components/stats/ActivityHeatmap'
import PartBalance from '../components/stats/PartBalance'
import { formatNumber } from '../lib/calc'
import { currentStreak, nutritionOn, partSetsSince, personalRecords, startOfWeek, workoutDays } from '../lib/stats'
import { useCurrentUser, useDB } from '../lib/store'
import { timeAgo } from '../lib/time'

function Card({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

/** 내 기록 대시보드: 오늘 섭취 · 이번 주 운동 · 잔디 · PR */
export default function StatsPage() {
  const me = useCurrentUser()!
  const posts = useDB((db) => db.posts)
  const [now] = useState(() => Date.now())

  const s = useMemo(() => {
    const days = workoutDays(posts, me.id)
    const weekStart = startOfWeek(now)
    // dayKey는 로컬 날짜이므로 로컬 자정으로 파싱해서 비교
    const thisWeek = [...days.entries()].filter(([k]) => new Date(`${k}T00:00:00`).getTime() >= weekStart)
    return {
      days,
      streak: currentStreak(days, now),
      weekDays: thisWeek.length,
      weekVolume: thisWeek.reduce((a, [, v]) => a + v.volume, 0),
      parts: partSetsSince(posts, me.id, weekStart),
      prs: personalRecords(posts, me.id).slice(0, 5),
      today: nutritionOn(posts, me.id, now),
    }
  }, [posts, me.id, now])

  return (
    <>
      <PageHeader title="내 기록" />
      <div className="space-y-3 p-4">
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: '연속 운동', value: s.streak, unit: '일', icon: <Flame size={14} className="text-brand" /> },
            { label: '이번 주', value: s.weekDays, unit: '일' },
            { label: '주간 볼륨', value: formatNumber(Math.round(s.weekVolume / 100) / 10), unit: '톤' },
          ].map((it) => (
            <div key={it.label} className="rounded-2xl border border-line bg-white px-3 py-3">
              <div className="flex items-center gap-1 text-xs text-muted">
                {it.icon}
                {it.label}
              </div>
              <div className="tabular mt-0.5 text-2xl font-extrabold">
                {it.value}
                <span className="ml-0.5 text-sm font-semibold text-muted">{it.unit}</span>
              </div>
            </div>
          ))}
        </div>

        <Card
          title="오늘 먹은 것"
          right={<span className="text-xs text-muted">식단 {s.today.meals}개 기록</span>}
        >
          {s.today.meals === 0 ? (
            <p className="py-2 text-sm text-muted">
              아직 오늘 식단 기록이 없어요.{' '}
              <Link to="/new?type=meal" className="font-semibold text-meal underline">
                기록하기
              </Link>
            </p>
          ) : (
            <>
              <div className="tabular mb-3 flex items-baseline gap-1">
                <span className="text-3xl font-extrabold">{formatNumber(s.today.kcal)}</span>
                <span className="text-sm text-muted">kcal</span>
                <span className="ml-auto text-sm">
                  단백질 <b>{formatNumber(s.today.protein)}g</b>
                </span>
              </div>
              <MacroBar macros={s.today} />
            </>
          )}
        </Card>

        <Card title="이번 주 부위 밸런스" right={<span className="text-xs text-muted">월요일부터</span>}>
          <PartBalance sets={s.parts} />
        </Card>

        <Card title="운동 잔디" right={<span className="text-xs text-muted">최근 16주</span>}>
          <ActivityHeatmap days={s.days} />
        </Card>

        <Card title="개인 최고 기록 (PR)" right={<Trophy size={16} className="text-brand" />}>
          {s.prs.length === 0 ? (
            <p className="py-2 text-sm text-muted">무게를 기록한 운동이 아직 없어요.</p>
          ) : (
            <ul className="divide-y divide-line">
              {s.prs.map((pr) => (
                <li key={pr.name} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{pr.name}</div>
                    <div className="text-xs text-muted">{timeAgo(pr.at)}</div>
                  </div>
                  <div className="tabular shrink-0 text-right">
                    <div className="font-bold">
                      {formatNumber(pr.weight)}kg × {pr.reps}
                    </div>
                    <div className="text-xs text-muted">추정 1RM {formatNumber(Math.round(pr.e1rm))}kg</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
