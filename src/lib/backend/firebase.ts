import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import {
  arrayRemove,
  arrayUnion,
  collection,
  connectFirestoreEmulator,
  deleteField,
  doc,
  getDoc,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  runTransaction,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import type { Comment, Post, User } from '../../types'
import { errorMessage } from '../errors'
import { firebaseConfig, useEmulators } from '../firebaseConfig'
import type { Backend } from './types'

/**
 * Firebase 저장소.
 *
 * Firestore 구조
 *   users/{uid}            프로필 (nickname, handle, bio, goal, avatarColor, following[], createdAt)
 *   handles/{handle}       { uid }  — @아이디 중복 방지
 *   posts/{postId}         게시물 (likes[], comments[] 포함)
 *   postPhotos/{postId}    { data: 압축한 사진 data URL, authorId }
 *
 * 사진을 Cloud Storage 대신 Firestore에 두는 이유:
 * 2026년 2월부터 Cloud Storage는 Blaze(카드 등록) 요금제가 필수라서, 무료(Spark) 요금제로 운영하기 위함.
 * Firestore 문서 한 개는 최대 1MiB → lib/image.ts에서 그보다 작게 압축한다.
 */

const app = initializeApp(firebaseConfig)
const auth = getAuth(app)
const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true, // 선택 필드(undefined)를 자동으로 빼고 저장
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }), // 오프라인 캐시
})

if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

/** 피드에 불러올 최근 게시물 수 */
const FEED_LIMIT = 300

function requireUid() {
  const uid = auth.currentUser?.uid
  if (!uid) throw new Error('로그인이 필요해요')
  return uid
}

export const firebaseBackend: Backend = {
  mode: 'firebase',

  start(emit) {
    let stopData: (() => void)[] = []
    const stopAll = () => {
      stopData.forEach((stop) => stop())
      stopData = []
    }
    const onError = (err: unknown) => console.error('[firestore]', err)

    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopAll()
      if (!user) {
        emit({ session: { status: 'signedOut' }, currentUserId: null, users: [], posts: [] })
        return
      }
      emit({ session: { status: 'loading' } })

      stopData.push(
        onSnapshot(
          collection(db, 'users'),
          (snap) => {
            const users = snap.docs.map((d) => ({ ...(d.data() as Omit<User, 'id'>), id: d.id }))
            const hasProfile = users.some((u) => u.id === user.uid)
            emit({
              users,
              currentUserId: hasProfile ? user.uid : null,
              session: hasProfile
                ? { status: 'ready' }
                : { status: 'needsProfile', suggestedName: user.displayName ?? '' },
            })
          },
          (err) => {
            onError(err)
            const denied = (err as { code?: string }).code === 'permission-denied'
            emit({
              session: {
                status: 'error',
                message: denied
                  ? 'Firestore 권한이 없어요. Firebase 콘솔에서 보안 규칙(firestore.rules)을 게시했는지 확인해 주세요.'
                  : errorMessage(err),
              },
            })
          },
        ),
      )

      stopData.push(
        onSnapshot(
          query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(FEED_LIMIT)),
          (snap) => emit({ posts: snap.docs.map((d) => ({ ...(d.data() as Omit<Post, 'id'>), id: d.id }) as Post) }),
          onError,
        ),
      )
    })

    return () => {
      stopAll()
      stopAuth()
    }
  },

  async signInWithGoogle() {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    await signInWithPopup(auth, provider)
  },

  async signOut() {
    await signOut(auth)
  },

  /** 아이디 선점(handles) + 프로필 생성을 트랜잭션으로 한 번에 */
  async createProfile(input) {
    const uid = requireUid()
    await runTransaction(db, async (tx) => {
      const handleRef = doc(db, 'handles', input.handle)
      if ((await tx.get(handleRef)).exists()) throw new Error('이미 사용 중인 아이디예요')
      tx.set(handleRef, { uid })
      tx.set(doc(db, 'users', uid), {
        nickname: input.nickname,
        handle: input.handle,
        bio: input.bio,
        goal: input.goal,
        avatarColor: input.avatarColor,
        following: [],
        createdAt: Date.now(),
      })
    })
  },

  async updateProfile(me, patch) {
    await updateDoc(doc(db, 'users', me.id), patch)
  },

  async setFollow(me, targetId, follow) {
    await updateDoc(doc(db, 'users', me.id), {
      following: follow ? arrayUnion(targetId) : arrayRemove(targetId),
    })
  },

  async removeFollower(me, followerId) {
    // 보안 규칙: 남의 문서는 following 배열에서 '나'를 빼는 것만 허용
    await updateDoc(doc(db, 'users', followerId), { following: arrayRemove(me.id) })
  },

  async addPost(me, input) {
    const { photo, ...rest } = input
    const postRef = doc(collection(db, 'posts'))
    const batch = writeBatch(db)
    if (photo) batch.set(doc(db, 'postPhotos', postRef.id), { data: photo, authorId: me.id })
    batch.set(postRef, {
      ...rest,
      ...(photo ? { photoRef: postRef.id } : {}),
      authorId: me.id,
      createdAt: Date.now(),
      likes: [],
      comments: [],
    })
    await batch.commit()
  },

  async updatePost(me, post, input, photoChanged) {
    const { photo, kind: _kind, ...rest } = input
    const postRef = doc(db, 'posts', post.id)
    const batch = writeBatch(db)
    const patch: Record<string, unknown> = { ...rest, editedAt: Date.now() }
    if (photoChanged) {
      if (photo) {
        batch.set(doc(db, 'postPhotos', post.id), { data: photo, authorId: me.id })
        patch.photoRef = post.id
      } else {
        if (post.photoRef) batch.delete(doc(db, 'postPhotos', post.photoRef))
        patch.photoRef = deleteField()
      }
    }
    batch.update(postRef, patch)
    await batch.commit()
  },

  async deletePost(post) {
    const batch = writeBatch(db)
    batch.delete(doc(db, 'posts', post.id))
    if (post.photoRef) batch.delete(doc(db, 'postPhotos', post.photoRef))
    await batch.commit()
  },

  async setLike(me, post, like) {
    await updateDoc(doc(db, 'posts', post.id), { likes: like ? arrayUnion(me.id) : arrayRemove(me.id) })
  },

  async addComment(post, comment) {
    await updateDoc(doc(db, 'posts', post.id), { comments: arrayUnion(comment) })
  },

  async deleteComment(post, comment) {
    // arrayRemove는 값이 완전히 같은 원소를 지운다 → 스냅샷에서 받은 comment 객체를 그대로 넘긴다
    await updateDoc(doc(db, 'posts', post.id), { comments: arrayRemove(comment) })
  },

  /** 댓글 배열 전체를 트랜잭션으로 교체 (배열 안의 한 원소만 바꾸는 연산이 없어서) */
  async editComment(post, comment, text) {
    const postRef = doc(db, 'posts', post.id)
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(postRef)
      if (!snap.exists()) throw new Error('게시물을 찾을 수 없어요')
      const comments = (snap.data().comments ?? []) as Comment[]
      if (!comments.some((c) => c.id === comment.id)) throw new Error('댓글을 찾을 수 없어요')
      tx.update(postRef, {
        comments: comments.map((c) => (c.id === comment.id ? { ...c, text, editedAt: Date.now() } : c)),
      })
    })
  },

  async loadPhoto(ref) {
    const snap = await getDoc(doc(db, 'postPhotos', ref))
    return snap.exists() ? (snap.data().data as string) : null
  },
}
