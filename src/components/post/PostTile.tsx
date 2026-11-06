import { Link } from 'react-router-dom'
import { Dumbbell, Utensils } from 'lucide-react'
import { BODY_PART_LABEL, MEAL_TYPE_LABEL } from '../../data/exercises'
import { formatNumber, mealTotals, workoutVolume } from '../../lib/calc'
import type { Post } from '../../types'
import PostPhoto from './PostPhoto'

const dateLabel = (ts: number) => {
  const d = new Date(ts)
  return `${d.getMonth() + 1}.${d.getDate()}`
}

/** 프로필 그리드용 정사각 타일. 사진이 없으면 기록 요약을 타일로 보여준다. */
export default function PostTile({ post }: { post: Post }) {
  const isWorkout = post.kind === 'workout'
  const title = isWorkout
    ? post.bodyParts.map((b) => BODY_PART_LABEL[b]).join('·')
    : MEAL_TYPE_LABEL[post.mealType]
  const stat = isWorkout
    ? workoutVolume(post.exercises) > 0
      ? `${formatNumber(workoutVolume(post.exercises))}kg`
      : `${post.durationMin}분`
    : `${formatNumber(mealTotals(post.foods).kcal)}kcal`

  return (
    <Link
      to={`/post/${post.id}`}
      className={`relative block aspect-square overflow-hidden ${isWorkout ? 'bg-ink text-paper' : 'bg-meal text-white'}`}
    >
      <PostPhoto post={post} className="absolute inset-0 size-full opacity-60" />
      <div className="relative flex h-full flex-col justify-between p-2.5">
        <div className="flex items-center justify-between text-[11px] opacity-80">
          {isWorkout ? <Dumbbell size={13} /> : <Utensils size={13} />}
          <span className="tabular">{dateLabel(post.createdAt)}</span>
        </div>
        <div>
          <div className="truncate text-xs font-semibold opacity-90">{title}</div>
          <div className="tabular truncate text-lg leading-tight font-extrabold">{stat}</div>
        </div>
      </div>
    </Link>
  )
}
