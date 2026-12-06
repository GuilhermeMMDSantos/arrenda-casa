'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatCompartmentSummary, summarizeCompartments } from '@/lib/compartments'
import LocationManager from './location-manager'

type AdminSpace = {
  id: string
  numero_de_tel: string
  preco_arrendamento: number
  rua: string | null
  created_at: string
  approved: boolean
  bairros: {
    nome: string
    municipios: { nome: string; provincias: { nome: string } | null } | null
  } | null
  compartimentos: {
    id: string
    foto_path: string
    photoUrl: string
    tipos_compartimento: { nome: string } | null
  }[]
}

type AdminComment = {
  id: string
  space_id: string
  numero_de_tel: string
  body: string
  approved: boolean
  created_at: string
  spaces: {
    bairros: {
      nome: string
      municipios: { nome: string; provincias: { nome: string } | null } | null
    } | null
  } | null
}

type AdminFeedback = {
  id: string
  category: 'reclamacao' | 'sugestao'
  body: string
  contact_phone: string
  created_at: string
}

function locationOf(space: AdminSpace) {
  return [
    space.bairros?.nome,
    space.bairros?.municipios?.nome,
    space.bairros?.municipios?.provincias?.nome,
  ].filter(Boolean).join(', ')
}

function locationOfComment(comment: AdminComment) {
  const neighborhood = comment.spaces?.bairros
  return [
    neighborhood?.nome,
    neighborhood?.municipios?.nome,
    neighborhood?.municipios?.provincias?.nome,
  ].filter(Boolean).join(', ') || 'Anúncio sem localização'
}

function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, '')
  const local = digits.startsWith('244') ? digits.slice(3) : digits
  return `+244 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`
}

function formatPrice(price: number) {
  return `${new Intl.NumberFormat('pt-AO', { maximumFractionDigits: 0 }).format(price)} Kz / mês`
}

export default function AdminDashboard({ email }: { email: string }) {
  const router = useRouter()
  const [spaces, setSpaces] = useState<AdminSpace[]>([])
  const [comments, setComments] = useState<AdminComment[]>([])
  const [feedback, setFeedback] = useState<AdminFeedback[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [commentsLoading, setCommentsLoading] = useState(true)
  const [feedbackLoading, setFeedbackLoading] = useState(true)
  const [deletingId, setDeletingId] = useState('')
  const [updatingId, setUpdatingId] = useState('')
  const [commentActionId, setCommentActionId] = useState('')
  const [feedbackActionId, setFeedbackActionId] = useState('')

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

  useEffect(() => {
    let active = true
    fetch('/api/admin/comments')
      .then(async (response) => {
        const result = await response.json() as { comments?: AdminComment[]; error?: string }
        if (response.status === 401) {
          router.replace('/admin/login')
          return
        }
        if (!response.ok || !result.comments) {
          throw new Error(result.error ?? 'Não foi possível carregar os comentários.')
        }
        if (active) setComments(result.comments)
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar os comentários.')
      })
      .finally(() => { if (active) setCommentsLoading(false) })
    return () => { active = false }
  }, [router])

  useEffect(() => {
    let active = true
    fetch('/api/admin/feedback')
      .then(async (response) => {
        const result = await response.json() as { feedback?: AdminFeedback[]; error?: string }
        if (response.status === 401) {
          router.replace('/admin/login')
          return
        }
        if (!response.ok || !result.feedback) {
          throw new Error(result.error ?? 'Não foi possível carregar as reclamações e sugestões.')
        }
        if (active) setFeedback(result.feedback)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Não foi possível carregar as mensagens.')
        }
      })
      .finally(() => { if (active) setFeedbackLoading(false) })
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

  async function updateApproval(space: AdminSpace) {
    const approved = !space.approved
    setError('')
    setNotice('')
    setUpdatingId(space.id)

    try {
      const response = await fetch(`/api/admin/spaces/${space.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approved }),
      })
      const result = await response.json() as { approved?: boolean; error?: string }
      if (!response.ok || result.approved !== approved) {
        throw new Error(result.error ?? 'Não foi possível actualizar o anúncio.')
      }
      setSpaces((current) => current.map((item) => item.id === space.id ? { ...item, approved } : item))
      setNotice(approved ? 'Anúncio aprovado e publicado.' : 'Anúncio retirado do público.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível actualizar o anúncio.')
    } finally {
      setUpdatingId('')
    }
  }

  async function updateCommentApproval(comment: AdminComment) {
    const approved = !comment.approved
    setError('')
    setNotice('')
    setCommentActionId(comment.id)

    try {
      const response = await fetch(`/api/admin/comments/${comment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approved }),
      })
      const result = await response.json() as { approved?: boolean; error?: string }
      if (!response.ok || result.approved !== approved) {
        throw new Error(result.error ?? 'Não foi possível actualizar o comentário.')
      }
      setComments((current) => current
        .map((item) => item.id === comment.id ? { ...item, approved } : item)
        .sort((first, second) =>
          Number(first.approved) - Number(second.approved) ||
          Date.parse(second.created_at) - Date.parse(first.created_at)
        ))
      setNotice(approved ? 'Comentário aprovado.' : 'Comentário retirado do público.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível actualizar o comentário.')
    } finally {
      setCommentActionId('')
    }
  }

  async function removeComment(comment: AdminComment) {
    if (!window.confirm(`Apagar definitivamente o comentário em ${locationOfComment(comment)}?`)) return
    setError('')
    setNotice('')
    setCommentActionId(comment.id)

    try {
      const response = await fetch(`/api/admin/comments/${comment.id}`, { method: 'DELETE' })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error ?? 'Não foi possível apagar o comentário.')
      setComments((current) => current.filter((item) => item.id !== comment.id))
      setNotice('Comentário apagado.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível apagar o comentário.')
    } finally {
      setCommentActionId('')
    }
  }

  async function resolveFeedback(item: AdminFeedback) {
    if (!window.confirm('Marcar esta mensagem como tratada irá eliminá-la definitivamente da base de dados. Continuar?')) return
    setError('')
    setNotice('')
    setFeedbackActionId(item.id)

    try {
      const response = await fetch(`/api/admin/feedback/${item.id}`, { method: 'DELETE' })
      const result = await response.json() as { deleted?: boolean; error?: string }
      if (!response.ok || !result.deleted) {
        throw new Error(result.error ?? 'Não foi possível eliminar a mensagem.')
      }
      setFeedback((current) => current.filter((entry) => entry.id !== item.id))
      setNotice('Mensagem tratada e eliminada da base de dados.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível eliminar a mensagem.')
    } finally {
      setFeedbackActionId('')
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
          <h1>Moderação de anúncios e comentários</h1>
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
        <p className="admin-empty">Ainda não existem anúncios para moderar.</p>
      ) : (
        <div className="admin-space-list">
          {spaces.map((space) => (
            <article className={`admin-space-card${space.approved ? '' : ' is-pending'}`} key={space.id}>
              {space.compartimentos.length > 0 ? (
                <div className="admin-space-photos">
                  {space.compartimentos.map((room) => (
                    <Image
                      key={room.id}
                      src={room.photoUrl}
                      alt={room.tipos_compartimento?.nome ?? 'Compartimento'}
                      width={180}
                      height={130}
                      unoptimized
                    />
                  ))}
                </div>
              ) : (
                <div className="admin-photo-placeholder">Sem fotografia</div>
              )}
              <div className="admin-space-info">
                <h2>{locationOf(space)}</h2>
                <p className={`admin-space-status ${space.approved ? 'is-approved' : 'is-pending'}`}>
                  {space.approved ? 'Publicado' : 'A aguardar aprovação'}
                </p>
                <p className="admin-space-price">{formatPrice(space.preco_arrendamento)}</p>
                <p>{space.rua || 'Rua não indicada'}</p>
                <p>
                  {summarizeCompartments(space.compartimentos).map(formatCompartmentSummary).join(' · ') || 'Sem compartimentos'}
                </p>
                {space.approved && <a href={`/espacos/${space.id}`} target="_blank" rel="noreferrer">Ver publicação ↗</a>}
              </div>
              <div className="admin-space-actions">
                <button
                  className={`admin-approval ${space.approved ? 'is-published' : ''}`}
                  type="button"
                  disabled={deletingId === space.id || updatingId === space.id}
                  onClick={() => updateApproval(space)}
                >
                  {updatingId === space.id
                    ? 'A guardar…'
                    : space.approved
                      ? 'Retirar do público'
                      : 'Aprovar e publicar'}
                </button>
                <button
                  className="admin-delete"
                  type="button"
                  disabled={deletingId === space.id || updatingId === space.id}
                  onClick={() => removeSpace(space)}
                >
                  {deletingId === space.id ? 'A apagar…' : 'Apagar anúncio'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      <section className="admin-comments-section">
        <div className="admin-comments-heading">
          <div>
            <h2>Moderação de comentários</h2>
            <p>O comentário só aparece se for aprovado e o anúncio também estiver público.</p>
          </div>
          <span>{comments.filter((comment) => !comment.approved).length} pendentes</span>
        </div>
        {commentsLoading ? (
          <p className="admin-empty">A carregar comentários…</p>
        ) : comments.length === 0 ? (
          <p className="admin-empty">Ainda não existem comentários para moderar.</p>
        ) : (
          <div className="admin-comment-list">
            {comments.map((comment) => (
              <article className="admin-comment-card" key={comment.id}>
                <div className="admin-comment-content">
                  <p className={`admin-space-status ${comment.approved ? 'is-approved' : 'is-pending'}`}>
                    {comment.approved ? 'Aprovado' : 'A aguardar aprovação'}
                  </p>
                  <h3>{locationOfComment(comment)}</h3>
                  <p className="admin-comment-meta">
                    {formatPhone(comment.numero_de_tel)} ·{' '}
                    <time dateTime={comment.created_at}>
                      {new Intl.DateTimeFormat('pt-AO', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: 'Africa/Luanda',
                      }).format(new Date(comment.created_at))}
                    </time>
                  </p>
                  <p className="admin-comment-body">{comment.body}</p>
                </div>
                <div className="admin-comment-actions">
                  <button
                    className={`admin-approval ${comment.approved ? 'is-published' : ''}`}
                    type="button"
                    disabled={commentActionId === comment.id}
                    onClick={() => updateCommentApproval(comment)}
                  >
                    {commentActionId === comment.id
                      ? 'A guardar…'
                      : comment.approved
                        ? 'Retirar do público'
                        : 'Aprovar comentário'}
                  </button>
                  <button
                    className="admin-delete"
                    type="button"
                    disabled={commentActionId === comment.id}
                    onClick={() => removeComment(comment)}
                  >
                    {commentActionId === comment.id ? 'A guardar…' : 'Apagar comentário'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="admin-comments-section">
        <div className="admin-comments-heading">
          <div>
            <h2>Reclamações e sugestões</h2>
            <p>Marcar uma mensagem como tratada elimina-a definitivamente da base de dados.</p>
          </div>
          <span>{feedback.length} por tratar</span>
        </div>
        {feedbackLoading ? (
          <p className="admin-empty">A carregar mensagens…</p>
        ) : feedback.length === 0 ? (
          <p className="admin-empty">Ainda não existem reclamações ou sugestões.</p>
        ) : (
          <div className="admin-comment-list">
            {feedback.map((item) => (
              <article className="admin-comment-card" key={item.id}>
                <div className="admin-comment-content">
                  <h3>{item.category === 'reclamacao' ? 'Reclamação' : 'Sugestão'}</h3>
                  <p className="admin-comment-meta">
                    {formatPhone(item.contact_phone)} ·{' '}
                    <time dateTime={item.created_at}>
                      {new Intl.DateTimeFormat('pt-AO', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: 'Africa/Luanda',
                      }).format(new Date(item.created_at))}
                    </time>
                  </p>
                  <p className="admin-comment-body">{item.body}</p>
                </div>
                <div className="admin-comment-actions">
                  <button
                    className="admin-approval"
                    type="button"
                    disabled={feedbackActionId === item.id}
                    onClick={() => resolveFeedback(item)}
                  >
                    {feedbackActionId === item.id ? 'A eliminar…' : 'Marcar como tratada'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
