import type { Metadata } from 'next'
import Link from 'next/link'
import AdminLoginForm from './admin-login-form'

export const metadata: Metadata = {
  title: 'Acesso admin',
  robots: { index: false, follow: false },
}

export default function AdminLoginPage() {
  return (
    <main className="admin-auth-page">
      <Link className="brand" href="/">
        <span className="brand-mark">
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path d="m6 22 18-15 18 15v20H27V29h-6v13H6V22Z" />
            <path d="M3 23 24 5l21 18M31 16v-5h7v11" />
          </svg>
        </span>
        <span className="brand-wordmark"><span className="brand-name">Kasa</span><span className="brand-subname">de renda</span></span>
      </Link>
      <section className="admin-auth-card">
        <p className="eyebrow"><span /> Área reservada</p>
        <h1>Administração</h1>
        <p>Entra para gerir os anúncios publicados na Kasa de renda.</p>
        <AdminLoginForm />
      </section>
      <Link className="back-link" href="/">← Voltar à página inicial</Link>
    </main>
  )
}
