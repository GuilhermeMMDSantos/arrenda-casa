import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'Casa de renda em Angola | Kasa de renda',
    template: '%s | Kasa de renda',
  },
  description:
    'Encontre casa de renda em Angola na Kasa de renda. Pesquise casas para arrendar por bairro, município ou compartimento e contacte directamente quem anuncia.',
  applicationName: 'Kasa de renda',
  keywords: [
    'casa de renda',
    'casas de renda em Angola',
    'casas para arrendar em Angola',
    'arrendamento',
    'aluguer de casas',
    'casas em Luanda',
    'imóveis em Angola',
  ],
  openGraph: {
    type: 'website',
    locale: 'pt_AO',
    siteName: 'Kasa de renda',
    title: 'Casa de renda em Angola | Kasa de renda',
    description:
      'Descubra casa de renda em Angola, encontre anúncios por localização e fale directamente com quem anuncia.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Casa de renda em Angola | Kasa de renda',
    description:
      'Descubra casa de renda em Angola, encontre anúncios por localização e fale directamente com quem anuncia.',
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
