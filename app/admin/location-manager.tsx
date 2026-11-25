'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'

type Province = { id: number; nome: string }
type Municipality = { id: number; provincia_id: number; nome: string }
type Neighborhood = { id: number; municipio_id: number; nome: string }
type Lookups = {
  provincias: Province[]
  municipios: Municipality[]
  bairros: Neighborhood[]
  tipos: { id: number; nome: string }[]
}
type Kind = 'provincia' | 'municipio' | 'bairro' | 'tipo'

const labels: Record<Kind, string> = {
  provincia: 'Província',
  municipio: 'Município',
  bairro: 'Bairro',
  tipo: 'Tipo de compartimento',
}

export default function LocationManager() {
  const [lookups, setLookups] = useState<Lookups | null>(null)
  const [kind, setKind] = useState<Kind>('municipio')
  const [name, setName] = useState('')
  const [provinceId, setProvinceId] = useState('')
  const [municipalityId, setMunicipalityId] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const loadLookups = useCallback(async () => {
    const response = await fetch('/api/admin/lookups')
    const result = await response.json() as Lookups & { error?: string }
    if (!response.ok) throw new Error(result.error ?? 'Não foi possível carregar as localizações.')
    setLookups(result)
  }, [])

  useEffect(() => {
    let active = true
    fetch('/api/admin/lookups')
      .then(async (response) => {
        const result = await response.json() as Lookups & { error?: string }
        if (!response.ok) throw new Error(result.error ?? 'Não foi possível carregar as localizações.')
        if (active) setLookups(result)
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar as localizações.')
      })
    return () => { active = false }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError('')
    setMessage('')
    try {
      const parentId = kind === 'municipio' ? Number(provinceId) : kind === 'bairro' ? Number(municipalityId) : undefined
      const response = await fetch('/api/admin/lookups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, name, parentId }),
      })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error ?? 'Não foi possível guardar a localização.')
      setName('')
      setMessage(`${labels[kind]} adicionado.`)
      await loadLookups()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível guardar a localização.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="location-manager">
      <div>
        <h2>Localizações e compartimentos</h2>
        <p>Adiciona os municípios e bairros que as pessoas poderão seleccionar nos anúncios.</p>
        {lookups && (
          <span className="location-counts">
            {lookups.provincias.length} províncias · {lookups.municipios.length} municípios · {lookups.bairros.length} bairros · {lookups.tipos.length} compartimentos
          </span>
        )}
      </div>
      <form className="location-form" onSubmit={submit}>
        <label>
          O que adicionar
          <select value={kind} onChange={(event) => {
            const nextKind = event.target.value as Kind
            setKind(nextKind)
            setProvinceId('')
            setMunicipalityId('')
          }}>
            {Object.entries(labels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        {kind === 'municipio' && (
          <label>
            Província
            <select required value={provinceId} onChange={(event) => setProvinceId(event.target.value)}>
              <option value="">Escolher província</option>
              {lookups?.provincias.map((province) => <option key={province.id} value={province.id}>{province.nome}</option>)}
            </select>
          </label>
        )}
        {kind === 'bairro' && (
          <label>
            Município
            <select required value={municipalityId} onChange={(event) => setMunicipalityId(event.target.value)}>
              <option value="">Escolher município</option>
              {lookups?.municipios.map((municipality) => {
                const province = lookups.provincias.find((item) => item.id === municipality.provincia_id)
                return <option key={municipality.id} value={municipality.id}>{municipality.nome}{province ? ` — ${province.nome}` : ''}</option>
              })}
            </select>
          </label>
        )}
        <label>
          Nome
          <input required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <button className="add-room" type="submit" disabled={pending || !lookups}>
          {pending ? 'A guardar…' : `Adicionar ${labels[kind].toLocaleLowerCase('pt-AO')}`}
        </button>
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="admin-notice" role="status">{message}</p>}
    </section>
  )
}
