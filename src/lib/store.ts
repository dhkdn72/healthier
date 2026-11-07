import { useRef, useSyncExternalStore } from 'react'
import type { AppState, Comment, Goal, NewPostInput, Post, User } from '../types'
import type { Backend } from './backend/types'
import { localBackend } from './backend/local'
import { alertError } from './errors'
import { firebaseEnabled } from './firebaseConfig'
import { uid } from './id'

/**
 * 앱 전역 상태 + 액션.
 * 화면 코드는 useDB / useCurrentUser / useSession / actions 만 사용한다.
 * 실제 저장은 backend(local 또는 firebase)가 담당한다.
 */

let state: AppState = {
  mode: firebaseEnabled ? 'firebase' : 'local',
  users: [],
  posts: [],
  currentUserId: null,
  session: { status: 'loading' },
}
const listeners = new Set<() => void>()

function setState(patch: Partial<AppState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

// Firebase SDK는 설정이 있을 때만 동적으로 불러온다 (로컬 모드 번들을 가볍게)
const backendReady: Promise<Backend> = firebaseEnabled
  ? import('./backend/firebase').then((m) => m.firebaseBackend)
  : Promise.resolve(localBackend)

backendReady
  .then((b) => b.start(setState))
  .catch((err) => {
    console.error(err)
    setState({ session: { status: 'signedOut' } })
  })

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
 * (상태 스냅샷, selector) 쌍이 같으면 이전 결과를 재사용한다.
 */
export function useDB<T>(selector: (s: AppState) => T): T {
  const cache = useRef<{ s: AppState; selector: (s: AppState) => T; value: T } | null>(null)
  const getSnapshot = () => {
    const c = cache.current
    if (c && c.s === state && c.selector === selector) return c.value
    const value = selector(state)
    cache.current = { s: state, selector, value }
    return value
  }
  return useSyncExternalStore(subscribe, getSnapshot)
}

export function useCurrentUser(): User | null {
  return useDB((s) => s.users.find((u) => u.id === s.currentUserId) ?? null)
}

export const useSession = () => useDB((s) => s.session)
export const useMode = () => useDB((s) => s.mode)

function requireMe(): User {
  const me = state.users.find((u) => u.id === state.currentUserId)
  if (!me) throw new Error('로그인이 필요해요')
  return me
}

function findPost(postId: string): Post {
  const post = state.posts.find((p) => p.id === postId)
  if (!post) throw new Error('게시물을 찾을 수 없어요')
  return post
}

const AVATAR_COLORS = ['#ff4d17', '#1f9d55', '#2563eb', '#9333ea', '#d97706', '#db2777', '#0891b2']

export const HANDLE_PATTERN = /^[a-z0-9._]{3,20}$/

/** 버튼 클릭처럼 결과를 기다리지 않는 동작: 실패하면 알림만 띄운다 */
const fireAndForget = (fn: (b: Backend) => Promise<void>) => {
  backendReady.then(fn).catch(alertError)
}

export const actions = {
  /* ---------- 계정 ---------- */
  async signInWithGoogle() {
    await (await backendReady).signInWithGoogle()
  },

  signOut() {
    fireAndForget((b) => b.signOut())
  },

  async createProfile(input: { nickname: string; handle: string; bio: string; goal: Goal }) {
    const handle = input.handle.trim().toLowerCase()
    const nickname = input.nickname.trim()
    if (!nickname) throw new Error('닉네임을 입력해주세요')
    if (!HANDLE_PATTERN.test(handle)) throw new Error('아이디는 영문 소문자·숫자·._ 3~20자로 입력해주세요')
    await (await backendReady).createProfile({
      nickname,
      handle,
      bio: input.bio.trim(),
      goal: input.goal,
      avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    })
  },

  /** 로컬 모드 전용: 예시 계정으로 둘러보기 */
  switchUser(userId: string) {
    fireAndForget(async (b) => b.switchUser?.(userId))
  },

  async updateProfile(patch: Partial<Pick<User, 'nickname' | 'bio' | 'goal'>>) {
    await (await backendReady).updateProfile(requireMe(), patch)
  },

  toggleFollow(targetId: string) {
    fireAndForget(async (b) => {
      const me = requireMe()
      if (me.id === targetId) return
      await b.setFollow(me, targetId, !me.following.includes(targetId))
    })
  },

  /** 팔로워 삭제: 상대의 팔로잉 목록에서 나를 뺀다 */
  removeFollower(followerId: string) {
    fireAndForget(async (b) => b.removeFollower(requireMe(), followerId))
  },

  /* ---------- 게시물 ---------- */
  async addPost(input: NewPostInput) {
    await (await backendReady).addPost(requireMe(), input)
  },

  async updatePost(postId: string, input: NewPostInput, photoChanged: boolean) {
    const me = requireMe()
    const post = findPost(postId)
    if (post.authorId !== me.id) throw new Error('내 게시물만 수정할 수 있어요')
    await (await backendReady).updatePost(me, post, input, photoChanged)
  },

  deletePost(postId: string) {
    fireAndForget(async (b) => {
      const post = findPost(postId)
      if (post.authorId !== requireMe().id) return
      await b.deletePost(post)
    })
  },

  toggleLike(postId: string) {
    fireAndForget(async (b) => {
      const me = requireMe()
      const post = findPost(postId)
      await b.setLike(me, post, !post.likes.includes(me.id))
    })
  },

  async addComment(postId: string, text: string) {
    const body = text.trim()
    if (!body) return
    const me = requireMe()
    const comment: Comment = { id: uid('c_'), authorId: me.id, text: body, createdAt: Date.now() }
    await (await backendReady).addComment(findPost(postId), comment)
  },

  deleteComment(postId: string, commentId: string) {
    fireAndForget(async (b) => {
      const post = findPost(postId)
      const comment = post.comments.find((c) => c.id === commentId)
      const me = requireMe()
      if (!comment || (comment.authorId !== me.id && post.authorId !== me.id)) return
      await b.deleteComment(post, comment)
    })
  },

  async editComment(postId: string, commentId: string, text: string) {
    const body = text.trim()
    if (!body) throw new Error('댓글 내용을 입력해 주세요')
    const post = findPost(postId)
    const comment = post.comments.find((c) => c.id === commentId)
    if (!comment || comment.authorId !== requireMe().id) throw new Error('내 댓글만 수정할 수 있어요')
    await (await backendReady).editComment(post, comment, body)
  },

  async loadPhoto(ref: string) {
    return (await backendReady).loadPhoto(ref)
  },

  /** 로컬 모드 전용: 예시 데이터로 초기화 */
  reset() {
    fireAndForget(async (b) => b.reset?.())
  },
}
