import { Suspense } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getAdminEmail } from '@/lib/admin-session'
import { formatCompartmentSummary, summarizeCompartments } from '@/lib/compartments'
import { createClient } from '@/lib/supabase/server'
import { isUuid } from '@/lib/phone'
import CommentForm from './comment-form'

const defaultDescription = 'Veja fotografias, compartimentos e contacte directamente quem publicou este anúncio na Kasa de renda.'

function formatPrice(price: number) {
  return `${new Intl.NumberFormat('pt-AO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(price)} Kz`
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  if (!isUuid(id)) {
    return { title: 'Anúncio não encontrado', robots: { index: false, follow: false } }
  }

  const supabase = await createClient()
  const { data: space, error } = await supabase
    .from('spaces')
    .select('preco_arrendamento, bairros ( nome, municipios ( nome, provincias ( nome ) ) )')
    .eq('id', id)
    .eq('approved', true)
    .maybeSingle()
    .returns<Pick<SpaceDetailsRecord, 'bairros' | 'preco_arrendamento'> | null>()

  if (error) {
    console.error('Não foi possível gerar metadados para o anúncio:', error)
    return { title: 'Casa de renda para arrendar', description: defaultDescription }
  }
  if (!space) {
    return { title: 'Anúncio não encontrado', robots: { index: false, follow: false } }
  }

  const location = [
    space.bairros?.nome,
    space.bairros?.municipios?.nome,
    space.bairros?.municipios?.provincias?.nome,
  ].filter(Boolean).join(', ')
  const title = location ? `Casa de renda para arrendar em ${location}` : 'Casa de renda para arrendar em Angola'
  const price = `${formatPrice(space.preco_arrendamento)} por mês`
  const description = location
    ? `Casa de renda em ${location}, por ${price}. Veja fotografias e contacte directamente quem publicou o anúncio.`
    : `Casa de renda em Angola, por ${price}. Veja fotografias e contacte directamente quem publicou o anúncio.`

  return {
    title,
    description,
    openGraph: { type: 'article', locale: 'pt_AO', title, description },
  }
}

type SpaceDetailsRecord = {
  id: string
  numero_de_tel: string
  preco_arrendamento: number
  rua: string | null
  created_at: string
  bairros: {
    nome: string
    municipios: {
      nome: string
      provincias: { nome: string } | null
    } | null
  } | null
  compartimentos: {
    id: string
    foto_path: string
    created_at: string
    tipos_compartimento: { nome: string } | null
  }[]
  comments: {
    id: string
    numero_de_tel: string
    body: string
    created_at: string
  }[]
}

function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, '')
  const local = digits.startsWith('244') ? digits.slice(3) : digits
  return `+244 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`
}

function phoneDigits(phone: string) {
  const digits = phone.replace(/\D/g, '')
  return digits.startsWith('244') ? digits : `244${digits}`
}

async function SpaceDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: space, error } = await supabase
    .from('spaces')
    .select(
      'id, numero_de_tel, preco_arrendamento, rua, created_at, bairros ( nome, municipios ( nome, provincias ( nome ) ) ), compartimentos ( id, foto_path, created_at, tipos_compartimento ( nome ) ), comments ( id, numero_de_tel, body, created_at )'
    )
    .eq('id', id)
    .eq('approved', true)
    .eq('comments.approved', true)
    .maybeSingle()
    .returns<SpaceDetailsRecord | null>()

  if (error) {
    console.error('Não foi possível carregar o anúncio:', error)
    return (
      <main className="detail-main">
        <div className="detail-notice" role="status">
          Não foi possível carregar este anúncio. Tente novamente dentro de momentos.
        </div>
        <Link className="back-link" href="/">← Voltar aos anúncios</Link>
      </main>
    )
  }

  if (!space) notFound()
  const isAdmin = Boolean(await getAdminEmail())

  const location = [
    space.bairros?.nome,
    space.bairros?.municipios?.nome,
    space.bairros?.municipios?.provincias?.nome,
  ].filter(Boolean).join(', ')
  const comments = [...space.comments].sort(
    (first, second) => Date.parse(second.created_at) - Date.parse(first.created_at)
  )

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

      <main className="detail-main">
        <div className="detail-breadcrumb">Angola <span>/</span> {location}</div>
        <section className="detail-heading">
          <div>
            <p className="eyebrow"><span /> Anúncio de arrendamento</p>
            <h1>Casa de renda para arrendar</h1>
            <p className="detail-rent-price">{formatPrice(space.preco_arrendamento)}<span> / mês</span></p>
            <p className="detail-location">
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M10 18s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z" />
                <circle cx="10" cy="8" r="2" />
              </svg>
              {location}
            </p>
          </div>
          <span className="cover-label">Disponível</span>
        </section>

        {space.compartimentos.length > 0 ? (
          <div className="detail-gallery">
            {space.compartimentos.map((room, index) => (
              <figure className={index === 0 ? 'detail-photo detail-photo-main' : 'detail-photo'} key={room.id}>
                <Image
                  src={supabase.storage.from('spaces').getPublicUrl(room.foto_path).data.publicUrl}
                  alt={`${room.tipos_compartimento?.nome ?? 'Compartimento'} da casa em ${location}`}
                  fill
                  sizes={index === 0
                    ? '(max-width: 640px) calc(100vw - 38px), (max-width: 700px) 100vw, 65vw'
                    : '(max-width: 640px) calc(100vw - 38px), (max-width: 700px) 100vw, 30vw'}
                  unoptimized
                />
                <figcaption>{room.tipos_compartimento?.nome ?? 'Compartimento'}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="detail-no-photos">Ainda não foram adicionadas fotografias a este anúncio.</div>
        )}

        <div className="detail-columns">
          <section className="detail-information">
            <h2>Sobre esta casa</h2>
            <p>
              {space.rua
                ? `Casa para arrendar na rua ${space.rua}, ${location}.`
                : `Casa para arrendar em ${location}.`}
            </p>
            <h3>Compartimentos</h3>
            {space.compartimentos.length > 0 ? (
              <ul className="detail-room-list">
                {summarizeCompartments(space.compartimentos).map((room) => (
                  <li key={room.name}>
                    <span>{formatCompartmentSummary(room)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>O anunciante ainda não indicou os compartimentos.</p>
            )}
          </section>
          <aside className="contact-card">
            <h2>Fale directamente</h2>
            <p>Contacte a pessoa que publicou este anúncio para saber mais.</p>
            <a
              className="contact-button"
              href={`https://wa.me/${phoneDigits(space.numero_de_tel)}`}
              target="_blank"
              rel="noreferrer"
            >
              Contactar pelo WhatsApp
            </a>
            <a className="detail-phone" href={`tel:${space.numero_de_tel}`}>
              {formatPhone(space.numero_de_tel)}
            </a>
          </aside>
        </div>

        <section className="comments-section">
          <h2>Comentários <span>{comments.length}</span></h2>
          {comments.length > 0 ? (
            <ul className="comments-list">
              {comments.map((comment) => (
                <li key={comment.id}>
                  <div className="comment-avatar" aria-hidden="true">K</div>
                  <div>
                    <p className="comment-author">{formatPhone(comment.numero_de_tel)}</p>
                    <p className="comment-body">{comment.body}</p>
                    <time dateTime={comment.created_at}>
                      {new Intl.DateTimeFormat('pt-AO', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: 'Africa/Luanda',
                      }).format(new Date(comment.created_at))}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="no-comments">Ainda não há comentários neste anúncio.</p>
          )}
          {!isAdmin && comments.length < 10 && <CommentForm spaceId={space.id} />}
          {!isAdmin && comments.length >= 10 && (
            <p className="no-comments">Este anúncio já atingiu o limite de 10 comentários publicados.</p>
          )}
        </section>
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

export default function SpacePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<main className="detail-main"><div className="detail-loading" /></main>}>
      <SpaceDetails params={params} />
    </Suspense>
  )
}
