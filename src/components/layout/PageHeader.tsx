import type { ReactNode } from 'react'

type Props = {
  title?: ReactNode
  left?: ReactNode
  right?: ReactNode
}

/** 각 페이지 상단 고정 헤더 */
export default function PageHeader({ title, left, right }: Props) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-paper/95 px-4 backdrop-blur">
      {left}
      <div className="min-w-0 flex-1 truncate text-lg font-bold tracking-tight">{title}</div>
      {right}
    </header>
  )
}
