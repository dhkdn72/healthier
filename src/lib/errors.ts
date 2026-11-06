export class StorageFullError extends Error {
  constructor() {
    super('브라우저 저장 공간이 가득 찼어요. 사진 크기를 줄이거나 오래된 게시물을 지워주세요.')
  }
}

/** Firebase 오류 코드를 사용자에게 보여줄 한국어 문장으로 */
export function errorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? ''
  if (code === 'permission-denied') return '권한이 없어요. 다시 로그인해 주세요.'
  if (code === 'unavailable') return '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.'
  if (code === 'resource-exhausted') return '오늘 사용할 수 있는 무료 사용량을 넘었어요. 내일 다시 시도해 주세요.'
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return '로그인 창이 닫혔어요.'
  if (code === 'auth/popup-blocked') return '팝업이 차단됐어요. 브라우저에서 팝업을 허용해 주세요.'
  if (code === 'auth/unauthorized-domain')
    return '이 주소는 로그인 허용 도메인이 아니에요. Firebase 콘솔 > Authentication > 설정 > 승인된 도메인에 추가해 주세요.'
  if (err instanceof Error && err.message) return err.message
  return '문제가 생겼어요. 잠시 후 다시 시도해 주세요.'
}

export function alertError(err: unknown) {
  console.error(err)
  window.alert(errorMessage(err))
}
