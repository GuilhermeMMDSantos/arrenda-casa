'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'

export default function CommentForm({ spaceId }: { spaceId: string }) {
  const router = useRouter()
  const [phone, setPhone] = useState('')
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setError('')
    setPending(true)

    try {
      const response = await fetch(`/api/spaces/${spaceId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ numeroDeTel: phone, body }),
      })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error ?? 'Não foi possível publicar o comentário.')

      setPhone('')
      setBody('')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível publicar o comentário.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="comment-form" onSubmit={submit}>
      <h3>Deixe um comentário</h3>
      <p>Indique o seu telefone angolano para que as pessoas possam responder-lhe.</p>
      <label>
        Telefone
        <input
          required
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="+244 923 456 789"
        />
      </label>
      <label>
        Comentário
        <textarea
          required
          minLength={2}
          maxLength={1000}
          rows={4}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Escreva a sua pergunta ou comentário..."
        />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="comment-submit" type="submit" disabled={pending}>
        {pending ? 'A publicar…' : 'Publicar comentário'}
      </button>
    </form>
  )
}
