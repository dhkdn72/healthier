import { useMemo } from 'react'
import type { User } from '../types'
import { useDB } from './store'

const selectUsers = (db: { users: User[] }) => db.users

export function useUsersById() {
  const users = useDB(selectUsers)
  return useMemo(() => new Map(users.map((u) => [u.id, u])), [users])
}
