import { useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import CommentSection from '../components/post/CommentSection'
import PostCard from '../components/post/PostCard'
import { useDB } from '../lib/store'

export default function PostDetailPage() {
  const { postId } = useParams()
  const navigate = useNavigate()
  const post = useDB((db) => db.posts.find((p) => p.id === postId))

  return (
    <>
      <PageHeader
        title="게시물"
        left={
          <button onClick={() => navigate(-1)} aria-label="뒤로" className="-ml-1 p-1">
            <ChevronLeft size={24} />
          </button>
        }
      />
      {post ? (
        <>
          <PostCard post={post} detail />
          <CommentSection post={post} />
        </>
      ) : (
        <p className="p-10 text-center text-muted">삭제되었거나 없는 게시물이에요.</p>
      )}
    </>
  )
}
