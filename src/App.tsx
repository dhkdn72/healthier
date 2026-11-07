import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import Splash, { ErrorScreen } from './components/Splash'
import { useCurrentUser, useMode, useSession } from './lib/store'
import EditPostPage from './pages/EditPostPage'
import ExplorePage from './pages/ExplorePage'
import FeedPage from './pages/FeedPage'
import FollowListPage from './pages/FollowListPage'
import LoginPage from './pages/LoginPage'
import NewPostPage from './pages/NewPostPage'
import OnboardingPage from './pages/OnboardingPage'
import PostDetailPage from './pages/PostDetailPage'
import ProfilePage from './pages/ProfilePage'
import StatsPage from './pages/StatsPage'

export default function App() {
  const session = useSession()
  const mode = useMode()
  const me = useCurrentUser()

  if (session.status === 'loading') return <Splash />
  if (session.status === 'error') return <ErrorScreen message={session.message} />
  // Firebase: 구글 로그인 → 프로필 만들기 / 로컬: 바로 프로필 만들기(또는 예시 계정)
  if (session.status === 'signedOut') return mode === 'firebase' ? <LoginPage /> : <OnboardingPage />
  if (session.status === 'needsProfile') return <OnboardingPage suggestedName={session.suggestedName} />
  if (!me) return <Splash />

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<FeedPage />} />
        <Route path="explore" element={<ExplorePage />} />
        <Route path="new" element={<NewPostPage />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="me" element={<ProfilePage />} />
        <Route path="u/:handle" element={<ProfilePage />} />
        <Route path="u/:handle/follows" element={<FollowListPage />} />
        <Route path="post/:postId" element={<PostDetailPage />} />
        <Route path="post/:postId/edit" element={<EditPostPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
