import type { Metadata } from 'next'
import Link from 'next/link'
import FeedbackForm from './feedback-form'

export const metadata: Metadata = {
  title: 'Reclamações e sugestões',
  description: 'Envie uma reclamação ou sugestão para ajudar a melhorar a Kasa de renda.',
}

function HouseMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="m6 22 18-15 18 15v20H27V29h-6v13H6V22Z" />
      <path d="M3 23 24 5l21 18M31 16v-5h7v11" />
    </svg>
  )
}

export default function FeedbackPage() {
  return (
    <>
      <header className="site-header">
        <div className="header-inner feedback-page-header">
          <Link className="brand" href="/" aria-label="Kasa de renda, página inicial">
            <span className="brand-mark"><HouseMark /></span>
            <span className="brand-wordmark"><span className="brand-name">Kasa</span><span className="brand-subname">de renda</span></span>
          </Link>
          <Link className="back-link" href="/">Voltar à página inicial</Link>
        </div>
      </header>
      <main className="publish-main feedback-page-main">
        <div className="publish-heading">
          <p className="eyebrow"><span /> A sua opinião conta</p>
          <h1>Reclamações e sugestões</h1>
          <p>
            Conte-nos o que podemos melhorar. A sua mensagem e o seu número de
            telefone serão recebidos apenas pelo administrador e não serão
            publicados na plataforma.
          </p>
        </div>
        <FeedbackForm />
      </main>
    </>
  )
}
