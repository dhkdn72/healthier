import PageHeader from '../components/layout/PageHeader'
import Logo from '../components/Logo'

export default function FeedPage() {
  return (
    <>
      <PageHeader title={<Logo />} />
      <p className="p-6 text-muted">피드가 여기에 표시됩니다.</p>
    </>
  )
}
