'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'

export default function SearchForm({ query }: { query: string }) {
  const router = useRouter()
  const [value, setValue] = useState(query)
  const [isPending, startTransition] = useTransition()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = value.trim()
    const href = query ? `/?q=${encodeURIComponent(query)}` : '/'

    startTransition(() => {
      router.push(href, { scroll: false })
    })
  }

  return (
    <form className="search-form" action="/" role="search" onSubmit={submit}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 5 5" />
      </svg>
      <label className="visually-hidden" htmlFor="house-search">Localização ou compartimento</label>
      <input
        id="house-search"
        name="q"
        type="search"
        placeholder="Bairro, município ou compartimento..."
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <button type="submit" disabled={isPending}>
        {isPending ? 'A pesquisar…' : <>Pesquisar <span aria-hidden="true">→</span></>}
      </button>
    </form>
  )
}
