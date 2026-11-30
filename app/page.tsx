import { Suspense } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import SearchFormClient from './search-form'

type SpaceRecord = {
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
    tipos_compartimento: { nome: string } | null
  }[]
  cover_url?: string | null
}

function phoneDigits(phone: string) {
  const digits = phone.replace(/\D/g, '')
  return digits.startsWith('244') ? digits : `244${digits}`
}

function formatPhone(phone: string) {
  const digits = phoneDigits(phone)
  const local = digits.slice(3)
  return `+244 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`
}

function formatPrice(price: number) {
  return `${new Intl.NumberFormat('pt-AO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(price)} Kz`
}

const pluralRoomNames: Record<string, string> = {
  Sala: 'Salas',
  Quarto: 'Quartos',
  Cozinha: 'Cozinhas',
  'Casa de banho': 'Casas de banho',
  'Sala de jantar': 'Salas de jantar',
  Varanda: 'Varandas',
  Escritório: 'Escritórios',
  Garagem: 'Garagens',
  Quintal: 'Quintais',
  Lavandaria: 'Lavandarias',
  Despensa: 'Despensas',
}

function summarizeRooms(compartments: SpaceRecord['compartimentos']) {
  const counts = new Map<string, number>()
  for (const compartment of compartments) {
    const name = compartment.tipos_compartimento?.nome ?? 'Compartimento'
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  return Array.from(counts, ([name, count]) => ({ name, count }))
}

function formatRoomSummary({ name, count }: { name: string; count: number }) {
  const normalizedName = name.toLocaleLowerCase('pt')
  if (count === 1) return `1 ${normalizedName}`
  const pluralName = pluralRoomNames[name]
  return pluralName
    ? `${count} ${pluralName.toLocaleLowerCase('pt')}`
    : `${count} × ${normalizedName}`
}

function locationOf(space: SpaceRecord) {
  const neighborhood = space.bairros?.nome ?? 'Localização não indicada'
  const municipality = space.bairros?.municipios?.nome
  const province = space.bairros?.municipios?.provincias?.nome
  return [neighborhood, municipality, province].filter(Boolean).join(', ')
}

function matchesSearch(space: SpaceRecord, query: string) {
  if (!query) return true
  const content = [
    locationOf(space),
    space.rua,
    ...space.compartimentos.map((room) => room.tipos_compartimento?.nome),
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('pt')
  return content.includes(query.toLocaleLowerCase('pt'))
}

async function getSpaces(): Promise<{ spaces: SpaceRecord[]; hasError: boolean }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('spaces')
    .select(
      'id, numero_de_tel, preco_arrendamento, rua, created_at, bairros ( nome, municipios ( nome, provincias ( nome ) ) ), compartimentos ( id, foto_path, tipos_compartimento ( nome ) )'
    )
    .eq('approved', true)
    .order('created_at', { ascending: false })
    .limit(60)
    .returns<SpaceRecord[]>()

  if (error) {
    console.error('Não foi possível carregar os anúncios de casas:', error)
    return { spaces: [], hasError: true }
  }
  const spaces = (data ?? []).map((space) => ({
    ...space,
    cover_url: space.compartimentos[0]
      ? supabase.storage.from('spaces').getPublicUrl(space.compartimentos[0].foto_path).data.publicUrl
      : null,
  }))
  return { spaces, hasError: false }
}

function HouseMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="m6 22 18-15 18 15v20H27V29h-6v13H6V22Z" />
      <path d="M3 23 24 5l21 18M31 16v-5h7v11" />
    </svg>
  )
}

function SpaceCard({ space }: { space: SpaceRecord }) {
  const cover = space.compartimentos[0]
  const rooms = summarizeRooms(space.compartimentos)

  return (
    <article className="space-card">
      <Link
        className="space-cover"
        href={`/espacos/${space.id}`}
        aria-label={`Ver casa em ${locationOf(space)}`}
      >
        {space.cover_url ? (
          <Image
            src={space.cover_url}
            alt={`${cover?.tipos_compartimento?.nome ?? 'Compartimento'} da casa em ${locationOf(space)}`}
            fill
            sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
            unoptimized
          />
        ) : (
          <div className="cover-placeholder">
            <HouseMark />
            <span>Uma casa à sua espera</span>
          </div>
        )}
        <span className="cover-label">Disponível</span>
      </Link>
      <div className="space-card-body">
        <p className="space-location">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 18s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z" />
            <circle cx="10" cy="8" r="2" />
          </svg>
          {locationOf(space)}
        </p>
        <h3>Casa para arrendar</h3>
        <p className="space-price">{formatPrice(space.preco_arrendamento)}<span> / mês</span></p>
        <p className="space-street">{space.rua || 'Rua não indicada'}</p>
        <div className="room-tags" aria-label="Compartimentos">
          {rooms.map((room) => (
            <span key={room.name}>{formatRoomSummary(room)}</span>
          ))}
          {rooms.length === 0 && <span>Detalhes por confirmar</span>}
        </div>
        <div className="space-card-footer">
          <a
            className="phone-link"
            href={`https://wa.me/${phoneDigits(space.numero_de_tel)}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Contactar anunciante pelo WhatsApp: ${formatPhone(space.numero_de_tel)}`}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M16.8 9.7a6.8 6.8 0 0 1-10.1 5.9L3 16.5l.9-3.5a6.8 6.8 0 1 1 12.9-3.3Z" />
              <path d="M7.2 7.1c.2-.4.4-.4.6-.4h.4c.1 0 .3 0 .4.3l.6 1.4c.1.2.1.3 0 .5l-.4.5c-.2.2-.2.3-.1.5.2.4.7 1.1 1.4 1.5.2.1.4.1.5-.1l.5-.6c.2-.2.3-.2.5-.1l1.3.6c.2.1.3.2.3.3 0 .2-.1.9-.6 1.2-.4.3-.9.4-1.5.2-.5-.1-1.2-.4-2.1-1.2-.9-.8-1.5-1.8-1.7-2.4-.2-.6-.1-1.2.2-1.7l.2-.5Z" />
            </svg>
            {formatPhone(space.numero_de_tel)}
          </a>
          <Link className="details-link" href={`/espacos/${space.id}`} aria-label="Ver detalhes da casa">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 10h12M10 4l6 6-6 6" />
            </svg>
          </Link>
        </div>
      </div>
    </article>
  )
}

type PageProps = {
  searchParams: Promise<{ q?: string }>
}

async function SearchForm({ searchParams }: PageProps) {
  const { q } = await searchParams
  const query = q?.trim() ?? ''
  return <SearchFormClient key={query} query={query} />
}

async function Listings({ searchParams }: PageProps) {
  const [{ spaces, hasError }, params] = await Promise.all([getSpaces(), searchParams])
  const query = params.q?.trim() ?? ''
  const filteredSpaces = spaces.filter((space) => matchesSearch(space, query))

  return (
    <section className="listings section-wrap" id="anuncios">
      <div className="section-heading">
        <div>
          <p className="eyebrow section-eyebrow"><span /> Comece a explorar</p>
          <h2>Casas à sua espera<span className="brand-dot">.</span></h2>
          <p className="section-subtitle">
            {query
              ? `Resultados para “${query}”`
              : 'Anúncios recentes, publicados por pessoas como você.'}
          </p>
        </div>
        <span className="listing-count">
          {filteredSpaces.length} {filteredSpaces.length === 1 ? 'casa' : 'casas'}
        </span>
      </div>

      {hasError ? (
        <div className="notice-box" role="status">
          <span className="notice-symbol">!</span>
          <div>
            <strong>Não foi possível carregar os anúncios.</strong>
            <p>Verifique a ligação à internet e tente novamente dentro de momentos.</p>
          </div>
        </div>
      ) : filteredSpaces.length > 0 ? (
        <div className="space-grid">
          {filteredSpaces.map((space) => <SpaceCard key={space.id} space={space} />)}
        </div>
      ) : (
        <div className="empty-state">
          <div className="empty-icon"><HouseMark /></div>
          <h3>{query ? 'Ainda não encontrámos resultados.' : 'As primeiras casas estão a caminho.'}</h3>
          <p>
            {query
              ? 'Experimente pesquisar por outro bairro, município ou compartimento.'
              : 'Estamos a preparar a plataforma para receber anúncios de casas em Angola.'}
          </p>
          {query && <Link href="/#anuncios" className="clear-search">Ver todos os anúncios <span>→</span></Link>}
        </div>
      )}
    </section>
  )
}

export default function Home({ searchParams }: PageProps) {
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" href="/" aria-label="Kasa de renda, página inicial">
            <span className="brand-mark"><HouseMark /></span>
            <span className="brand-wordmark"><span className="brand-name">Kasa</span><span className="brand-subname">de renda</span></span>
          </Link>
          <nav className="header-nav" aria-label="Navegação principal">
            <a href="#anuncios">Encontrar casa</a>
            <a href="#como-funciona">Como funciona</a>
            <Link className="nav-publish" href="/anunciar">Anunciar casa <span aria-hidden="true">↗</span></Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-inner">
            <div className="hero-copy">
              <p className="eyebrow"><span /> O seu próximo lar começa aqui</p>
              <h1>Encontre um lugar<br />para <em>chamar de seu.</em></h1>
              <p className="hero-description">
                Encontre casa de renda em Angola. Explore anúncios por bairro,
                município ou compartimento e fale directamente com quem anuncia.
              </p>
              <Suspense fallback={<div className="search-form" aria-hidden="true" />}>
                <SearchForm searchParams={searchParams} />
              </Suspense>
              <div className="hero-note">
                <span className="note-icon" aria-hidden="true">✓</span>
                Contacto directo. Sem intermediários.
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="art-sun" />
              <div className="art-orbit orbit-one" />
              <div className="art-orbit orbit-two" />
              <div className="art-house">
                <div className="art-roof" />
                <div className="art-building">
                  <div className="art-window window-one" />
                  <div className="art-window window-two" />
                  <div className="art-door" />
                  <div className="art-balcony" />
                </div>
                <div className="art-plant plant-one"><i /><i /><i /></div>
                <div className="art-plant plant-two"><i /><i /><i /></div>
              </div>
              <div className="art-caption"><span className="caption-pin">⌖</span><span>O seu novo começo<br /><strong>pode estar aqui</strong></span></div>
              <div className="art-sparkle sparkle-one">✳</div>
              <div className="art-sparkle sparkle-two">✦</div>
            </div>
          </div>
          <div className="hero-bottom-line" />
        </section>

        <Suspense fallback={<section className="listings section-wrap" id="anuncios" aria-label="A carregar anúncios"><div className="space-grid">{[0, 1, 2].map((item) => <div className="space-card" key={item}><div className="space-cover" /><div className="space-card-body"><div className="loading-line" /><div className="loading-line short" /></div></div>)}</div></section>}>
          <Listings searchParams={searchParams} />
        </Suspense>

        <section className="how-section" id="como-funciona">
          <div className="how-inner">
            <div className="how-intro">
              <p className="eyebrow"><span /> Simples e directo</p>
              <h2>A casa certa.<br /><em>Sem complicações.</em></h2>
              <p>Uma forma mais próxima de encontrar e anunciar casas em Angola.</p>
            </div>
            <div className="how-steps">
              <article className="how-step">
                <span className="step-number">01</span>
                <div className="step-icon step-search" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg></div>
                <h3>Explore</h3>
                <p>Pesquise casas por bairro, município ou compartimento.</p>
              </article>
              <article className="how-step">
                <span className="step-number">02</span>
                <div className="step-icon step-chat" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 11.5a7.5 7.5 0 0 1-11 6.7L4 20l1.2-4.6A7.5 7.5 0 1 1 20 11.5Z" /></svg></div>
                <h3>Converse</h3>
                <p>Contacte directamente a pessoa que publicou o anúncio.</p>
              </article>
              <article className="how-step">
                <span className="step-number">03</span>
                <div className="step-icon step-home" aria-hidden="true"><HouseMark /></div>
                <h3>Sinta-se em casa</h3>
                <p>Encontre o espaço ideal para começar uma nova história.</p>
              </article>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <Link className="brand footer-brand" href="/">
            <span className="brand-mark"><HouseMark /></span>
            <span className="brand-wordmark"><span className="brand-name">Kasa</span><span className="brand-subname">de renda</span></span>
          </Link>
          <p>Um lugar para cada história. Feito para Angola.</p>
          <span className="footer-copy">© Kasa de renda</span>
        </div>
      </footer>
    </>
  )
}
