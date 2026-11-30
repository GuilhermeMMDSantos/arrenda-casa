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
type EditableKind = 'municipio' | 'bairro'
type EditingLocation = {
  kind: EditableKind
  id: number
  name: string
  parentId: string
  originalParentId: string
}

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
  const [manageProvinceId, setManageProvinceId] = useState('')
  const [manageMunicipalityId, setManageMunicipalityId] = useState('')
  const [editing, setEditing] = useState<EditingLocation | null>(null)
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

  const selectedProvinceId = lookups?.provincias.some((item) => String(item.id) === manageProvinceId)
    ? manageProvinceId
    : String(lookups?.provincias[0]?.id ?? '')
  const municipalities = lookups?.municipios.filter(
    (item) => String(item.provincia_id) === selectedProvinceId
  ) ?? []
  const selectedMunicipalityId = municipalities.some((item) => String(item.id) === manageMunicipalityId)
    ? manageMunicipalityId
    : String(municipalities[0]?.id ?? '')
  const neighborhoods = lookups?.bairros.filter(
    (item) => String(item.municipio_id) === selectedMunicipalityId
  ) ?? []
  const selectedMunicipality = lookups?.municipios.find(
    (item) => String(item.id) === selectedMunicipalityId
  )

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

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing || pending) return
    if (
      editing.parentId !== editing.originalParentId &&
      !window.confirm('Alterar a localização superior também altera a localização apresentada nos anúncios associados. Continuar?')
    ) return
    setPending(true)
    setError('')
    setMessage('')
    try {
      const response = await fetch('/api/admin/lookups', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: editing.kind,
          id: editing.id,
          name: editing.name,
          parentId: Number(editing.parentId),
        }),
      })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error ?? `Não foi possível editar ${labels[editing.kind].toLocaleLowerCase('pt-AO')}.`)
      setMessage(`${labels[editing.kind]} actualizado.`)
      setEditing(null)
      await loadLookups()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível editar a localização.')
    } finally {
      setPending(false)
    }
  }

  async function removeLocation(locationKind: EditableKind, id: number, locationName: string) {
    const label = labels[locationKind].toLocaleLowerCase('pt-AO')
    if (!window.confirm(`Apagar o ${label} “${locationName}”?`)) return

    setPending(true)
    setError('')
    setMessage('')
    try {
      const response = await fetch('/api/admin/lookups', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: locationKind, id }),
      })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error ?? `Não foi possível apagar ${label}.`)
      setMessage(`${labels[locationKind]} apagado.`)
      if (editing?.kind === locationKind && editing.id === id) setEditing(null)
      await loadLookups()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Não foi possível apagar ${label}.`)
    } finally {
      setPending(false)
    }
  }

  function renderLocation(
    locationKind: EditableKind,
    item: Municipality | Neighborhood
  ) {
    const isEditing = editing?.kind === locationKind && editing.id === item.id
    if (isEditing && editing) {
      return (
        <li className="location-item" key={`${locationKind}-${item.id}`}>
          <form className="location-edit-form" onSubmit={saveEdit}>
            <label>
              Nome do {labels[locationKind].toLocaleLowerCase('pt-AO')}
              <input
                autoFocus
                required
                minLength={2}
                maxLength={100}
                value={editing.name}
                onChange={(event) => setEditing({ ...editing, name: event.target.value })}
              />
            </label>
            <label>
              {locationKind === 'municipio' ? 'Província' : 'Município'}
              <select
                required
                value={editing.parentId}
                onChange={(event) => setEditing({ ...editing, parentId: event.target.value })}
              >
                {locationKind === 'municipio'
                  ? lookups?.provincias.map((province) => <option key={province.id} value={province.id}>{province.nome}</option>)
                  : lookups?.municipios.map((municipality) => {
                    const province = lookups.provincias.find((item) => item.id === municipality.provincia_id)
                    return <option key={municipality.id} value={municipality.id}>{municipality.nome}{province ? ` — ${province.nome}` : ''}</option>
                  })}
              </select>
            </label>
            <div className="location-actions">
              <button type="submit" disabled={pending}>{pending ? 'A guardar…' : 'Guardar'}</button>
              <button type="button" className="location-cancel" disabled={pending} onClick={() => setEditing(null)}>Cancelar</button>
            </div>
            {editing.parentId !== editing.originalParentId && (
              <p className="location-edit-warning">A alteração também actualiza a localização dos anúncios associados.</p>
            )}
          </form>
        </li>
      )
    }

    const parentName = locationKind === 'municipio' && 'provincia_id' in item
      ? lookups?.provincias.find((province) => province.id === item.provincia_id)?.nome
      : locationKind === 'bairro' && 'municipio_id' in item
        ? lookups?.municipios.find((municipality) => municipality.id === item.municipio_id)?.nome
        : undefined

    return (
      <li className="location-item" key={`${locationKind}-${item.id}`}>
        <div className="location-item-name">
          <span>{item.nome}</span>
          {parentName && <small>{parentName}</small>}
        </div>
        <div className="location-actions">
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              const parentId = locationKind === 'municipio' && 'provincia_id' in item
                ? String(item.provincia_id)
                : locationKind === 'bairro' && 'municipio_id' in item
                  ? String(item.municipio_id)
                  : ''
              setEditing({
                kind: locationKind,
                id: item.id,
                name: item.nome,
                parentId,
                originalParentId: parentId,
              })
            }}
          >
            Editar
          </button>
          <button
            type="button"
            className="location-delete"
            disabled={pending}
            onClick={() => removeLocation(locationKind, item.id, item.nome)}
          >
            Apagar
          </button>
        </div>
      </li>
    )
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
            setMunicipalityId(nextKind === 'bairro' ? selectedMunicipalityId : '')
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

      <div className="location-management">
        <h3>Gerir municípios e bairros</h3>
        <div className="location-management-filters">
          <label>
            Província
            <select
              value={selectedProvinceId}
              onChange={(event) => {
                setManageProvinceId(event.target.value)
                const firstMunicipality = lookups?.municipios.find(
                  (item) => String(item.provincia_id) === event.target.value
                )
                setManageMunicipalityId(String(firstMunicipality?.id ?? ''))
                setEditing(null)
              }}
            >
              <option value="">Escolher província</option>
              {lookups?.provincias.map((province) => <option key={province.id} value={province.id}>{province.nome}</option>)}
            </select>
          </label>
          <label>
            Município para gerir bairros
            <select value={selectedMunicipalityId} onChange={(event) => {
              setManageMunicipalityId(event.target.value)
              setEditing(null)
            }}>
              <option value="">Escolher município</option>
              {municipalities.map((municipality) => <option key={municipality.id} value={municipality.id}>{municipality.nome}</option>)}
            </select>
          </label>
        </div>

        <div className="location-lists">
          <section>
            <h4>Municípios {lookups?.provincias.find((item) => String(item.id) === selectedProvinceId)?.nome && `— ${lookups.provincias.find((item) => String(item.id) === selectedProvinceId)?.nome}`}</h4>
            {municipalities.length ? (
              <ul className="location-list">
                {municipalities.map((item) => renderLocation('municipio', item))}
              </ul>
            ) : (
              <p className="location-empty">Não existem municípios nesta província.</p>
            )}
          </section>
          <section>
            <h4>Bairros {selectedMunicipality && `— ${selectedMunicipality.nome}`}</h4>
            {selectedMunicipality && neighborhoods.length ? (
              <ul className="location-list">
                {neighborhoods.map((item) => renderLocation('bairro', item))}
              </ul>
            ) : (
              <p className="location-empty">
                {selectedMunicipality ? 'Este município ainda não tem bairros.' : 'Escolhe um município para gerir os bairros.'}
              </p>
            )}
          </section>
        </div>
      </div>
    </section>
  )
}
