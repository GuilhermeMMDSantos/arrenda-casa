import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'Kasa — Casas para arrendar em Angola',
    template: '%s | Kasa',
  },
  description:
    'Encontre casas para arrendar em Angola. Pesquise por bairro, município ou compartimento e contacte directamente quem anuncia.',
  applicationName: 'Kasa',
  keywords: [
    'casas para arrendar em Angola',
    'arrendamento',
    'aluguer de casas',
    'casas em Luanda',
    'imóveis em Angola',
  ],
  openGraph: {
    type: 'website',
    locale: 'pt_AO',
    siteName: 'Kasa',
    title: 'Kasa — Casas para arrendar em Angola',
    description:
      'Descubra casas para arrendar em Angola e fale directamente com quem anuncia.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kasa — Casas para arrendar em Angola',
    description:
      'Descubra casas para arrendar em Angola e fale directamente com quem anuncia.',
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-AO">
      <body>{children}</body>
    </html>
  )
}
