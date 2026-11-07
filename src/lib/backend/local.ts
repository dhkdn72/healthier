import { createSeed } from '../../data/seed'
import type { DB, Post, User } from '../../types'
import { uid } from '../id'
import { StorageFullError } from '../errors'
import type { Backend, Emit } from './types'

/** 브라우저 localStorage 저장소 — Firebase 설정이 없을 때 쓰는 개발·데모용 */

const STORAGE_KEY = 'healthier:db:v1'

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

let db: DB = load()
let emit: Emit = () => {}

function publish() {
  emit({
    users: db.users,
    posts: db.posts,
    currentUserId: db.currentUserId,
    session: db.currentUserId ? { status: 'ready' } : { status: 'signedOut' },
  })
}

/** 저장에 성공했을 때만 상태를 바꾼다 (용량 초과 시 롤백 효과) */
function commit(next: DB) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch (e) {
    if (e instanceof DOMException && e.name === 'QuotaExceededError') throw new StorageFullError()
    throw e
  }
  db = next
  publish()
}

const updatePost = (id: string, fn: (p: Post) => Post) =>
  commit({ ...db, posts: db.posts.map((p) => (p.id === id ? fn(p) : p)) })

const updateUser = (id: string, fn: (u: User) => User) =>
  commit({ ...db, users: db.users.map((u) => (u.id === id ? fn(u) : u)) })

export const localBackend: Backend = {
  mode: 'local',

  start(e) {
    emit = e
    publish()
    return () => {
      emit = () => {}
    }
  },

  async signInWithGoogle() {
    throw new Error('로컬 모드에서는 구글 로그인을 쓸 수 없어요 (.env.local에 Firebase 설정 필요)')
  },

  async signOut() {
    commit({ ...db, currentUserId: null })
  },

  async createProfile(input) {
    if (db.users.some((u) => u.handle === input.handle)) throw new Error('이미 사용 중인 아이디예요')
    const user: User = {
      id: uid('u_'),
      ...input,
      // 데모에서는 피드가 비지 않도록 기존 유저를 팔로우한 상태로 시작
      following: db.users.map((u) => u.id),
      createdAt: Date.now(),
    }
    commit({ ...db, users: [...db.users, user], currentUserId: user.id })
  },

  async updateProfile(me, patch) {
    updateUser(me.id, (u) => ({ ...u, ...patch }))
  },

  async setFollow(me, targetId, follow) {
    updateUser(me.id, (u) => ({
      ...u,
      following: follow ? [...new Set([...u.following, targetId])] : u.following.filter((id) => id !== targetId),
    }))
  },

  async removeFollower(me, followerId) {
    updateUser(followerId, (u) => ({ ...u, following: u.following.filter((id) => id !== me.id) }))
  },

  async addPost(me, input) {
    const post = { ...input, id: uid('p_'), authorId: me.id, createdAt: Date.now(), likes: [], comments: [] } as Post
    commit({ ...db, posts: [post, ...db.posts] })
  },

  async updatePost(_me, post, input, photoChanged) {
    updatePost(post.id, (p) => {
      const next = { ...p, ...input, kind: p.kind, editedAt: Date.now() } as Post
      next.photo = photoChanged ? input.photo : p.photo
      return next
    })
  },

  async deletePost(post) {
    commit({ ...db, posts: db.posts.filter((p) => p.id !== post.id) })
  },

  async setLike(me, post, like) {
    updatePost(post.id, (p) => ({
      ...p,
      likes: like ? [...new Set([...p.likes, me.id])] : p.likes.filter((id) => id !== me.id),
    }))
  },

  async addComment(post, comment) {
    updatePost(post.id, (p) => ({ ...p, comments: [...p.comments, comment] }))
  },

  async deleteComment(post, comment) {
    updatePost(post.id, (p) => ({ ...p, comments: p.comments.filter((c) => c.id !== comment.id) }))
  },

  async editComment(post, comment, text) {
    updatePost(post.id, (p) => ({
      ...p,
      comments: p.comments.map((c) => (c.id === comment.id ? { ...c, text, editedAt: Date.now() } : c)),
    }))
  },

  async loadPhoto() {
    return null // 로컬 모드는 사진을 게시물(photo)에 바로 저장
  },

  async switchUser(userId) {
    commit({ ...db, currentUserId: userId })
  },

  async reset() {
    commit(createSeed())
  },
}
