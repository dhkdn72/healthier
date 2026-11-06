import type { User } from '../types'

type Props = { user: Pick<User, 'nickname' | 'avatarColor'>; size?: number; ring?: boolean }

/** 사진 대신 이니셜 아바타 (프로필 사진 업로드는 Firebase Storage 연동 후 추가) */
export default function Avatar({ user, size = 36, ring = false }: Props) {
  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-full font-bold text-white select-none ${
        ring ? 'ring-2 ring-brand ring-offset-2 ring-offset-paper' : ''
      }`}
      style={{ width: size, height: size, background: user.avatarColor, fontSize: size * 0.42 }}
      aria-hidden
    >
      {user.nickname.slice(0, 1)}
    </span>
  )
}
