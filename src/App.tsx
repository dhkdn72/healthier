import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import { useCurrentUser } from './lib/store'
import ExplorePage from './pages/ExplorePage'
import FeedPage from './pages/FeedPage'
import NewPostPage from './pages/NewPostPage'
import OnboardingPage from './pages/OnboardingPage'
import PostDetailPage from './pages/PostDetailPage'
import ProfilePage from './pages/ProfilePage'
import StatsPage from './pages/StatsPage'

export default function App() {
  const me = useCurrentUser()
  if (!me) return <OnboardingPage />

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<FeedPage />} />
        <Route path="explore" element={<ExplorePage />} />
        <Route path="new" element={<NewPostPage />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="me" element={<ProfilePage />} />
        <Route path="u/:handle" element={<ProfilePage />} />
        <Route path="post/:postId" element={<PostDetailPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
