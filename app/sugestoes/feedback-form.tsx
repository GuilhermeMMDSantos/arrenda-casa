'use client'

import { useState, type FormEvent } from 'react'

export default function FeedbackForm() {
  const [category, setCategory] = useState<'reclamacao' | 'sugestao'>('sugestao')
  const [body, setBody] = useState('')
  const [phone, setPhone] = useState('')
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
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, body, phone }),
      })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error ?? 'Não foi possível enviar a mensagem.')

      setBody('')
      setPhone('')
      setNotice('A sua mensagem foi enviada apenas ao administrador. Obrigado pela contribuição.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível enviar a mensagem.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="publish-form feedback-form" onSubmit={submit}>
      <label>
        Tipo de mensagem
        <select
          required
          value={category}
          onChange={(event) =>
            setCategory(event.target.value === 'reclamacao' ? 'reclamacao' : 'sugestao')
          }
        >
          <option value="sugestao">Sugestão</option>
          <option value="reclamacao">Reclamação</option>
        </select>
      </label>
      <label>
        A sua mensagem
        <textarea
          required
          minLength={10}
          maxLength={2000}
          rows={6}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Descreva a sua sugestão ou reclamação..."
        />
      </label>
      <label>
        Número de telefone
        <input
          required
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          maxLength={24}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="+244 923 456 789"
        />
        <span className="form-hint">Indique um número angolano para contacto.</span>
      </label>
      <p className="feedback-privacy">
        A mensagem não será pública. Apenas o administrador poderá consultá-la.
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="comment-notice" role="status">{notice}</p>}
      <button className="comment-submit" type="submit" disabled={pending}>
        {pending ? 'A enviar…' : 'Enviar ao administrador'}
      </button>
    </form>
  )
}
