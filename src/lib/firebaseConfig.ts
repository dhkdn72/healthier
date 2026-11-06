/**
 * .env.local 에 Firebase 설정값이 있으면 Firebase 모드, 없으면 로컬(localStorage) 모드로 동작한다.
 * 이 파일은 firebase SDK를 import 하지 않으므로, 로컬 모드에서는 SDK가 번들에 로드되지 않는다.
 */
const env = import.meta.env

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

export const firebaseEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId)

export const useEmulators = env.VITE_USE_EMULATORS === 'true'
