'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import LocationManager from './location-manager'

type AdminSpace = {
  id: string
  numero_de_tel: string
  preco_arrendamento: number
  rua: string | null
  created_at: string
  photoUrl: string | null
  bairros: {
    nome: string
    municipios: { nome: string; provincias: { nome: string } | null } | null
  } | null
  compartimentos: { id: string; foto_path: string; tipos_compartimento: { nome: string } | null }[]
}

function locationOf(space: AdminSpace) {
  return [
    space.bairros?.nome,
    space.bairros?.municipios?.nome,
    space.bairros?.municipios?.provincias?.nome,
  ].filter(Boolean).join(', ')
}

function formatPrice(price: number) {
  return `${new Intl.NumberFormat('pt-AO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(price)} Kz / mês`
}

export default function AdminDashboard({ email }: { email: string }) {
  const router = useRouter()
  const [spaces, setSpaces] = useState<AdminSpace[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/admin/spaces')
      .then(async (response) => {
        const result = await response.json() as { spaces?: AdminSpace[]; error?: string }
        if (response.status === 401) {
          router.replace('/admin/login')
          return
        }
        if (!response.ok || !result.spaces) throw new Error(result.error ?? 'Não foi possível carregar os anúncios.')
        if (active) setSpaces(result.spaces)
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar os anúncios.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [router])

  async function removeSpace(space: AdminSpace) {
    if (!window.confirm(`Apagar definitivamente o anúncio em ${locationOf(space)}?`)) return
    setError('')
    setNotice('')
    setDeletingId(space.id)

    try {
      const response = await fetch(`/api/admin/spaces/${space.id}`, { method: 'DELETE' })
      const result = await response.json() as { error?: string; warning?: string }
      if (!response.ok && response.status !== 207) throw new Error(result.error ?? 'Não foi possível apagar o anúncio.')
      setSpaces((current) => current.filter((item) => item.id !== space.id))
      if (result.warning) setNotice(result.warning)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível apagar o anúncio.')
    } finally {
      setDeletingId('')
    }
  }

  async function logout() {
    setError('')
    try {
      const response = await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (!response.ok) {
        const result = await response.json() as { error?: string }
        throw new Error(result.error ?? 'Não foi possível terminar sessão.')
      }
      router.replace('/admin/login')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível terminar sessão.')
    }
  }

  return (
    <main className="admin-main">
      <header className="admin-page-heading">
        <div>
          <p className="eyebrow"><span /> Moderação da plataforma</p>
          <h1>Anúncios publicados</h1>
          <p>Sessão iniciada como {email}</p>
        </div>
        <button className="admin-logout" type="button" onClick={logout}>Terminar sessão</button>
      </header>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <LocationManager />
      {loading ? (
        <p className="admin-empty">A carregar anúncios…</p>
      ) : spaces.length === 0 ? (
        <p className="admin-empty">Ainda não existem anúncios publicados.</p>
      ) : (
        <div className="admin-space-list">
          {spaces.map((space) => (
            <article className="admin-space-card" key={space.id}>
              {space.photoUrl ? (
                <Image src={space.photoUrl} alt="" width={180} height={130} unoptimized />
              ) : (
                <div className="admin-photo-placeholder">Sem fotografia</div>
              )}
              <div className="admin-space-info">
                <h2>{locationOf(space)}</h2>
                <p className="admin-space-price">{formatPrice(space.preco_arrendamento)}</p>
                <p>{space.rua || 'Rua não indicada'}</p>
                <p>{space.compartimentos.map((room) => room.tipos_compartimento?.nome).filter(Boolean).join(' · ') || 'Sem compartimentos'}</p>
                <a href={`/espacos/${space.id}`} target="_blank" rel="noreferrer">Ver publicação ↗</a>
              </div>
              <button
                className="admin-delete"
                type="button"
                disabled={deletingId === space.id}
                onClick={() => removeSpace(space)}
              >
                {deletingId === space.id ? 'A apagar…' : 'Apagar publicação'}
              </button>
            </article>
          ))}
        </div>
      )}
    </main>
  )
}
