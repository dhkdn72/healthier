import { useRef, useSyncExternalStore } from 'react'
import { createSeed } from '../data/seed'
import type { DB, Goal, NewPostInput, Post, User } from '../types'
import { uid } from './id'

/**
 * localStorage 기반 간이 DB.
 * 화면 코드는 아래 actions / useDB 만 사용하므로, 나중에 Firebase로 바꿀 때 이 파일만 교체하면 된다.
 */

const STORAGE_KEY = 'healthier:db:v1'

export class StorageFullError extends Error {
  constructor() {
    super('브라우저 저장 공간이 가득 찼어요. 사진 크기를 줄이거나 오래된 게시물을 지워주세요.')
  }
}

function load(): DB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DB
      if (parsed?.version === 1) return parsed
    }
  } catch {
    // 손상된 데이터면 새로 시드
  }
  return createSeed()
}

let state: DB = load()
const listeners = new Set<() => void>()

/** 저장에 성공했을 때만 상태를 바꾼다 (용량 초과 시 롤백 효과). */
function commit(next: DB) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch (e) {
    if (e instanceof DOMException && e.name === 'QuotaExceededError') throw new StorageFullError()
    throw e
  }
  state = next
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getState() {
  return state
}

/**
 * 상태 일부를 구독하는 훅.
 * selector가 filter/map처럼 매번 새 배열을 만들어도 무한 렌더가 나지 않도록
 * (DB 스냅샷, selector) 쌍이 같으면 이전 결과를 재사용한다.
 */
export function useDB<T>(selector: (db: DB) => T): T {
  const cache = useRef<{ db: DB; selector: (db: DB) => T; value: T } | null>(null)
  const getSnapshot = () => {
    const c = cache.current
    if (c && c.db === state && c.selector === selector) return c.value
    const value = selector(state)
    cache.current = { db: state, selector, value }
    return value
  }
  return useSyncExternalStore(subscribe, getSnapshot)
}

export function useCurrentUser(): User | null {
  return useDB((db) => db.users.find((u) => u.id === db.currentUserId) ?? null)
}

function requireMe(): User {
  const me = state.users.find((u) => u.id === state.currentUserId)
  if (!me) throw new Error('로그인이 필요해요')
  return me
}

function updatePost(postId: string, fn: (p: Post) => Post) {
  commit({ ...state, posts: state.posts.map((p) => (p.id === postId ? fn(p) : p)) })
}

const AVATAR_COLORS = ['#ff4d17', '#1f9d55', '#2563eb', '#9333ea', '#d97706', '#db2777', '#0891b2']

export const HANDLE_PATTERN = /^[a-z0-9._]{3,20}$/

export const actions = {
  signUp(input: { nickname: string; handle: string; bio: string; goal: Goal }) {
    const handle = input.handle.trim().toLowerCase()
    if (!HANDLE_PATTERN.test(handle)) throw new Error('아이디는 영문 소문자·숫자·._ 3~20자로 입력해주세요')
    if (state.users.some((u) => u.handle === handle)) throw new Error('이미 사용 중인 아이디예요')
    const user: User = {
      id: uid('u_'),
      nickname: input.nickname.trim(),
      handle,
      bio: input.bio.trim(),
      goal: input.goal,
      avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
      // 처음엔 피드가 비지 않도록 기존 유저를 팔로우한 상태로 시작
      following: state.users.map((u) => u.id),
      createdAt: Date.now(),
    }
    commit({ ...state, users: [...state.users, user], currentUserId: user.id })
    return user
  },

  switchUser(userId: string | null) {
    commit({ ...state, currentUserId: userId })
  },

  updateProfile(patch: Partial<Pick<User, 'nickname' | 'bio' | 'goal'>>) {
    const me = requireMe()
    commit({ ...state, users: state.users.map((u) => (u.id === me.id ? { ...u, ...patch } : u)) })
  },

  toggleFollow(targetId: string) {
    const me = requireMe()
    if (me.id === targetId) return
    const following = me.following.includes(targetId)
      ? me.following.filter((id) => id !== targetId)
      : [...me.following, targetId]
    commit({ ...state, users: state.users.map((u) => (u.id === me.id ? { ...u, following } : u)) })
  },

  addPost(input: NewPostInput): Post {
    const me = requireMe()
    const post = {
      ...input,
      id: uid('p_'),
      authorId: me.id,
      createdAt: Date.now(),
      likes: [],
      comments: [],
    } as Post
    commit({ ...state, posts: [post, ...state.posts] })
    return post
  },

  deletePost(postId: string) {
    const me = requireMe()
    commit({ ...state, posts: state.posts.filter((p) => !(p.id === postId && p.authorId === me.id)) })
  },

  toggleLike(postId: string) {
    const me = requireMe()
    updatePost(postId, (p) => ({
      ...p,
      likes: p.likes.includes(me.id) ? p.likes.filter((id) => id !== me.id) : [...p.likes, me.id],
    }))
  },

  addComment(postId: string, text: string) {
    const me = requireMe()
    const body = text.trim()
    if (!body) return
    updatePost(postId, (p) => ({
      ...p,
      comments: [...p.comments, { id: uid('c_'), authorId: me.id, text: body, createdAt: Date.now() }],
    }))
  },

  deleteComment(postId: string, commentId: string) {
    const me = requireMe()
    updatePost(postId, (p) => ({
      ...p,
      comments: p.comments.filter((c) => !(c.id === commentId && c.authorId === me.id)),
    }))
  },

  /** 개발용: 예시 데이터로 초기화 (로그아웃 상태가 됨) */
  reset() {
    commit(createSeed())
  },
}
