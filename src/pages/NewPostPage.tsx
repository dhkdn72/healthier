import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Dumbbell, Utensils, X } from 'lucide-react'
import MealForm from '../components/form/MealForm'
import WorkoutForm from '../components/form/WorkoutForm'
import PageHeader from '../components/layout/PageHeader'
import { alertError } from '../lib/errors'
import { actions } from '../lib/store'
import type { NewPostInput, Post } from '../types'

export default function NewPostPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const kind: Post['kind'] = params.get('type') === 'meal' ? 'meal' : 'workout'

  const [busy, setBusy] = useState(false)

  async function submit(input: NewPostInput) {
    setBusy(true)
    try {
      await actions.addPost(input)
      navigate('/', { replace: true })
    } catch (e) {
      alertError(e)
      setBusy(false)
    }
  }

  const tab = (value: Post['kind'], label: string, Icon: typeof Dumbbell, active: string) => (
    <button
      type="button"
      onClick={() => setParams({ type: value }, { replace: true })}
      aria-pressed={kind === value}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold transition-colors ${
        kind === value ? `${active} text-white shadow-sm` : 'text-muted'
      }`}
    >
      <Icon size={16} /> {label}
    </button>
  )

  return (
    <>
      <PageHeader
        title="기록하기"
        right={
          <button onClick={() => navigate(-1)} aria-label="닫기" className="p-1">
            <X size={22} />
          </button>
        }
      />
      <div className="px-4 pt-4 pb-8">
        <div className="mb-5 flex gap-1 rounded-xl bg-line/60 p-1">
          {tab('workout', '운동 기록', Dumbbell, 'bg-brand')}
          {tab('meal', '식단 기록', Utensils, 'bg-meal')}
        </div>
        {/* key로 탭 전환 시 폼 상태 초기화 */}
        {kind === 'workout' ? (
          <WorkoutForm key="w" onSubmit={submit} busy={busy} />
        ) : (
          <MealForm key="m" onSubmit={submit} busy={busy} />
        )}
      </div>
    </>
  )
}
