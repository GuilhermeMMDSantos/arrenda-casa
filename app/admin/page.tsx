import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { getAdminEmail } from '@/lib/admin-session'
import AdminDashboard from './admin-dashboard'

export const metadata: Metadata = {
  title: 'Moderação de anúncios',
  robots: { index: false, follow: false },
}

async function AdminContent() {
  await connection()
  const email = await getAdminEmail()
  if (!email) redirect('/admin/login')
  return <AdminDashboard email={email} />
}

export default function AdminPage() {
  return (
    <Suspense fallback={<main className="admin-main"><p className="admin-empty">A carregar a área de administração…</p></main>}>
      <AdminContent />
    </Suspense>
  )
}
