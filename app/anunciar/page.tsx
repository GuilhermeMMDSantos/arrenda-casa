import type { Metadata } from 'next'
import Link from 'next/link'
import ListingForm from './listing-form'

export const metadata: Metadata = {
  title: 'Anunciar uma casa',
  description: 'Publique gratuitamente uma casa para arrendar em Angola.',
  robots: { index: false, follow: false },
}

export default function AnnouncePage() {
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" href="/" aria-label="Kasa de renda, página inicial">
            <span className="brand-mark">
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path d="m6 22 18-15 18 15v20H27V29h-6v13H6V22Z" />
                <path d="M3 23 24 5l21 18M31 16v-5h7v11" />
              </svg>
            </span>
            <span className="brand-wordmark"><span className="brand-name">Kasa</span><span className="brand-subname">de renda</span></span>
          </Link>
          <Link className="back-link" href="/">← Voltar aos anúncios</Link>
        </div>
      </header>
      <main className="publish-main">
        <div className="publish-heading">
          <p className="eyebrow"><span /> Anuncie gratuitamente</p>
          <h1>A sua casa pode ser<br /><em>o próximo lar de alguém.</em></h1>
          <p>Indique a localização, os compartimentos e uma fotografia por compartimento. O contacto é feito directamente pelo seu telefone.</p>
        </div>
        <ListingForm />
      </main>
      <footer className="site-footer">
        <div className="footer-inner">
          <Link className="brand footer-brand" href="/">
            <span className="brand-mark">
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path d="m6 22 18-15 18 15v20H27V29h-6v13H6V22Z" />
                <path d="M3 23 24 5l21 18M31 16v-5h7v11" />
              </svg>
            </span>
            <span className="brand-wordmark"><span className="brand-name">Kasa</span><span className="brand-subname">de renda</span></span>
          </Link>
          <p>Um lugar para cada história. Feito para Angola.</p>
          <span className="footer-copy">© Kasa de renda</span>
        </div>
      </footer>
    </>
  )
}
