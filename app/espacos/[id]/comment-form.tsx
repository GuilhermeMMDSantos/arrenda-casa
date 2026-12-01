'use client'

import { useState, type FormEvent } from 'react'

export default function CommentForm({ spaceId }: { spaceId: string }) {
  const [phone, setPhone] = useState('')
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setError('')
    setNotice('')
    setPending(true)

    try {
      const response = await fetch(`/api/spaces/${spaceId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ numeroDeTel: phone, body }),
      })
      const result = await response.json() as { error?: string; pendingApproval?: boolean }
      if (!response.ok) throw new Error(result.error ?? 'Não foi possível enviar o comentário.')

      setPhone('')
      setBody('')
      setNotice(
        result.pendingApproval
          ? 'O comentário foi enviado e ficará visível depois da aprovação do administrador.'
          : 'O comentário foi enviado.'
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível enviar o comentário.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="comment-form" onSubmit={submit}>
      <h3>Partilhe o que sabe sobre a casa ou o bairro</h3>
      <p>
        Conte experiências ou informações úteis, boas ou más. Cada número só pode comentar este anúncio uma vez.
        O comentário será revisto antes de ficar público.
      </p>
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
          placeholder="Partilhe uma informação ou experiência sobre a casa ou o bairro..."
        />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="comment-notice" role="status">{notice}</p>}
      <button className="comment-submit" type="submit" disabled={pending}>
        {pending ? 'A enviar…' : 'Enviar comentário'}
      </button>
    </form>
  )
}
