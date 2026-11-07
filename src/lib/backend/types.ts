import type { AppState, Comment, NewPostInput, Post, ProfileInput, User } from '../../types'

export type Emit = (patch: Partial<AppState>) => void

/**
 * 저장소 구현이 지켜야 하는 약속.
 * - local.ts    : 브라우저 localStorage (설정 없이 바로 실행 · 예시 데이터)
 * - firebase.ts : Firebase Auth + Firestore (실제 서비스)
 * 화면 코드는 store.ts의 actions만 쓰므로 어떤 구현인지 몰라도 된다.
 */
export interface Backend {
  readonly mode: AppState['mode']
  /** 데이터 구독 시작. 바뀔 때마다 emit으로 상태를 밀어준다. 반환값은 구독 해제 함수 */
  start(emit: Emit): () => void

  signInWithGoogle(): Promise<void>
  signOut(): Promise<void>
  createProfile(input: ProfileInput & { avatarColor: string }): Promise<void>
  updateProfile(me: User, patch: Partial<Pick<User, 'nickname' | 'bio' | 'goal'>>): Promise<void>
  setFollow(me: User, targetId: string, follow: boolean): Promise<void>
  /** 나를 팔로우하는 사람의 팔로잉 목록에서 나를 뺀다 (팔로워 삭제) */
  removeFollower(me: User, followerId: string): Promise<void>

  addPost(me: User, input: NewPostInput): Promise<void>
  /** 내 게시물 수정. photoChanged가 false면 사진은 그대로 둔다 */
  updatePost(me: User, post: Post, input: NewPostInput, photoChanged: boolean): Promise<void>
  deletePost(post: Post): Promise<void>
  setLike(me: User, post: Post, like: boolean): Promise<void>
  addComment(post: Post, comment: Comment): Promise<void>
  deleteComment(post: Post, comment: Comment): Promise<void>
  editComment(post: Post, comment: Comment, text: string): Promise<void>
  /** Firebase 모드에서 따로 저장한 사진(data URL) 불러오기 */
  loadPhoto(ref: string): Promise<string | null>

  /** 로컬 모드 전용: 예시 계정으로 전환 / 예시 데이터로 초기화 */
  switchUser?(userId: string): Promise<void>
  reset?(): Promise<void>
}
