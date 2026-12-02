'use client'

import { useEffect, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

type Province = { id: number; nome: string }
type Municipality = { id: number; provincia_id: number; nome: string }
type Neighborhood = { id: number; municipio_id: number; nome: string }
type RoomType = { id: number; nome: string }
type RoomDraft = { id: string; typeId: string; file: File | null }
type Lookups = {
  provincias: Province[]
  municipios: Municipality[]
  bairros: Neighborhood[]
  tipos: RoomType[]
}
type SignedFile = { id: string; path: string; token: string }

const maximumImageBytes = 8 * 1024 * 1024
const localizedPricePattern = /^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)$/
const normalizedPricePattern = /^(?:0|[1-9]\d{0,9})$/

function normalizeMonthlyPrice(value: string) {
  const trimmed = value.trim()
  if (!localizedPricePattern.test(trimmed)) return null

  const normalized = trimmed.replace(/[ \u00a0\u202f]/g, '')
  const amount = Number(normalized)
  if (
    !normalizedPricePattern.test(normalized) ||
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > 9999999999
  ) {
    return null
  }
  return normalized
}

function formatMonthlyPrice(digits: string) {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

function positionAfterDigits(value: string, digitCount: number) {
  let position = 0
  let digitsSeen = 0
  while (position < value.length && digitsSeen < digitCount) {
    if (/\d/.test(value[position])) digitsSeen += 1
    position += 1
  }
  return position
}

export default function ListingForm() {
  const [lookups, setLookups] = useState<Lookups | null>(null)
  const [provinceId, setProvinceId] = useState('')
  const [municipalityId, setMunicipalityId] = useState('')
  const [neighborhoodId, setNeighborhoodId] = useState('')
  const [phone, setPhone] = useState('')
  const [monthlyPrice, setMonthlyPrice] = useState('')
  const [monthlyPriceError, setMonthlyPriceError] = useState('')
  const [street, setStreet] = useState('')
  const [rooms, setRooms] = useState<RoomDraft[]>([{ id: 'initial-room', typeId: '', file: null }])
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/lookups')
      .then(async (response) => {
        const result = await response.json() as Lookups & { error?: string }
        if (!response.ok) throw new Error(result.error ?? 'Não foi possível carregar as localizações.')
        if (active) {
          setLookups(result)
          if (
            result.provincias.length === 0 ||
            result.municipios.length === 0 ||
            result.bairros.length === 0 ||
            result.tipos.length === 0
          ) {
            setError('Ainda faltam localizações ou tipos de compartimento. Pede ao administrador para os adicionar antes de publicar.')
          }
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar as localizações.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const municipalities = lookups?.municipios.filter((item) => String(item.provincia_id) === provinceId) ?? []
  const neighborhoods = lookups?.bairros.filter((item) => String(item.municipio_id) === municipalityId) ?? []
  const listingOptionsReady = Boolean(
    lookups?.provincias.length &&
    lookups.municipios.length &&
    lookups.bairros.length &&
    lookups.tipos.length
  )

  if (submitted) {
    return (
      <section className="publish-confirmation" role="status">
        <h2>Anúncio enviado para aprovação</h2>
        <p>O administrador irá rever o anúncio. Só ficará visível ao público depois de ser aprovado.</p>
        <Link href="/">Voltar à página inicial</Link>
      </section>
    )
  }

  function updateRoom(id: string, update: Partial<RoomDraft>) {
    setRooms((current) => current.map((room) => room.id === id ? { ...room, ...update } : room))
  }

  function updateMonthlyPrice(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const cursor = input.selectionStart ?? input.value.length
    const digitsBeforeCursor = input.value.slice(0, cursor).replace(/[ \u00a0\u202f]/g, '').length
    const digits = input.value.replace(/[ \u00a0\u202f]/g, '')
    if (!/^\d*$/.test(digits)) {
      setMonthlyPriceError('Usa apenas números. A separação dos milhares é feita automaticamente.')
      return
    }

    setMonthlyPriceError('')
    const formatted = formatMonthlyPrice(digits)
    const position = positionAfterDigits(formatted, digitsBeforeCursor)
    if (formatted === monthlyPrice) {
      input.value = formatted
      requestAnimationFrame(() => input.setSelectionRange(position, position))
      return
    }
    setMonthlyPrice(formatted)
    requestAnimationFrame(() => input.setSelectionRange(position, position))
  }

  function handleMonthlyPriceKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const input = event.currentTarget
    if (event.key !== 'Backspace' && event.key !== 'Delete') return

    const selectionStart = input.selectionStart ?? 0
    const selectionEnd = input.selectionEnd ?? selectionStart
    const digitsBeforeSelection = input.value.slice(0, selectionStart).replace(/[ \u00a0\u202f]/g, '').length
    const selectedDigits = input.value.slice(selectionStart, selectionEnd).replace(/[ \u00a0\u202f]/g, '').length
    const digits = input.value.replace(/[ \u00a0\u202f]/g, '')
    const digitIndex = selectedDigits > 0
      ? digitsBeforeSelection
      : event.key === 'Backspace'
        ? digitsBeforeSelection - 1
        : digitsBeforeSelection
    const digitsToDelete = selectedDigits > 0 ? selectedDigits : 1
    if (digitIndex < 0 || digitIndex >= digits.length) return

    event.preventDefault()
    const updatedDigits = `${digits.slice(0, digitIndex)}${digits.slice(digitIndex + digitsToDelete)}`
    const formatted = formatMonthlyPrice(updatedDigits)
    setMonthlyPrice(formatted)
    setMonthlyPriceError('')
    const position = positionAfterDigits(formatted, digitIndex)
    setTimeout(() => input.setSelectionRange(position, position), 0)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (pending) return
    const normalizedMonthlyPrice = normalizeMonthlyPrice(monthlyPrice)
    if (!normalizedMonthlyPrice) {
      setError('Indica um valor inteiro válido, sem casas decimais.')
      return
    }
    if (rooms.some((room) => !room.typeId || !room.file)) {
      setError('Escolhe o tipo de cada compartimento e adiciona uma fotografia.')
      return
    }
    if (rooms.some((room) => room.file && (!room.file.type.startsWith('image/') || room.file.size > maximumImageBytes))) {
      setError('Cada fotografia deve ser uma imagem com até 8 MB.')
      return
    }

    setPending(true)
    let draftId: string | null = null
    try {
      draftId = crypto.randomUUID()
      const roomUploads = rooms.map((room) => ({
        room,
        uploadId: crypto.randomUUID(),
      }))
      const files = roomUploads.map(({ room, uploadId }) => ({
        id: uploadId,
        tipoId: Number(room.typeId),
        contentType: room.file?.type,
        sizeBytes: room.file?.size,
      }))
      const signedResponse = await fetch('/api/spaces/uploads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draftId, files }),
      })
      const signedResult = await signedResponse.json() as { files?: SignedFile[]; error?: string }
      if (!signedResponse.ok || !signedResult.files) {
        throw new Error(signedResult.error ?? 'Não foi possível preparar as fotografias.')
      }

      const supabase = createClient()
      const uploads = await Promise.all(signedResult.files.map(async (signedFile) => {
        const room = roomUploads.find((item) => item.uploadId === signedFile.id)?.room
        if (!room?.file) throw new Error('Uma fotografia deixou de estar disponível.')
        const { error: uploadError } = await supabase.storage
          .from('spaces')
          .uploadToSignedUrl(signedFile.path, signedFile.token, room.file, {
            contentType: room.file.type,
          })
        if (uploadError) throw new Error(`Falha ao enviar uma fotografia: ${uploadError.message}`)
        return { uploadId: signedFile.id, path: signedFile.path }
      }))

      const publishResponse = await fetch('/api/spaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftId,
          numeroDeTel: phone,
          precoArrendamento: normalizedMonthlyPrice,
          bairroId: Number(neighborhoodId),
          rua: street,
          rooms: roomUploads.map(({ room, uploadId }) => ({
            id: uploadId,
            tipoId: Number(room.typeId),
            extension: uploads.find((upload) => upload.uploadId === uploadId)?.path.split('.').pop(),
          })),
        }),
      })
      const publishResult = await publishResponse.json() as { id?: string; error?: string }
      if (!publishResponse.ok || !publishResult.id) {
        throw new Error(publishResult.error ?? 'Não foi possível publicar o anúncio.')
      }

      setSubmitted(true)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Não foi possível publicar o anúncio.'
      if (draftId) {
        try {
          const cleanup = await fetch('/api/spaces/uploads', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ draftId }),
          })
          if (!cleanup.ok) {
            setError(`${message} Não foi possível limpar as fotografias temporárias; contacta o suporte.`)
          } else {
            setError(message)
          }
        } catch {
          setError(`${message} Não foi possível limpar as fotografias temporárias; contacta o suporte.`)
        }
      } else {
        setError(message)
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="publish-form" onSubmit={submit}>
      <fieldset disabled={pending || loading || !listingOptionsReady}>
        <legend>Localização</legend>
        {loading ? <p className="form-hint">A carregar as localizações…</p> : null}
        <div className="form-grid">
          <label>
            Província
            <select
              required
              value={provinceId}
              onChange={(event) => {
                setProvinceId(event.target.value)
                setMunicipalityId('')
                setNeighborhoodId('')
              }}
            >
              <option value="">Escolher província</option>
              {lookups?.provincias.map((item) => <option value={item.id} key={item.id}>{item.nome}</option>)}
            </select>
          </label>
          <label>
            Município
            <select
              required
              value={municipalityId}
              disabled={!provinceId}
              onChange={(event) => {
                setMunicipalityId(event.target.value)
                setNeighborhoodId('')
              }}
            >
              <option value="">Escolher município</option>
              {municipalities.map((item) => <option value={item.id} key={item.id}>{item.nome}</option>)}
            </select>
          </label>
          <label>
            Bairro
            <select required value={neighborhoodId} disabled={!municipalityId} onChange={(event) => setNeighborhoodId(event.target.value)}>
              <option value="">Escolher bairro</option>
              {neighborhoods.map((item) => <option value={item.id} key={item.id}>{item.nome}</option>)}
            </select>
          </label>
          <label>
            Rua
            <input required maxLength={200} value={street} onChange={(event) => setStreet(event.target.value)} placeholder="Nome da rua ou referência" />
          </label>
        </div>
      </fieldset>

      <fieldset disabled={pending || loading || !listingOptionsReady}>
        <legend>Contacto</legend>
        <label>
          Número de telefone angolano
          <input
            required
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="+244 923 456 789"
          />
          <span className="form-hint">Aceitamos números locais de 9 dígitos ou o formato internacional +244.</span>
        </label>
      </fieldset>

      <fieldset disabled={pending || loading || !listingOptionsReady}>
        <legend>Preço de arrendamento</legend>
        <label>
          Valor mensal em kwanzas (Kz)
          <input
            required
            type="text"
            inputMode="numeric"
            value={monthlyPrice}
            onChange={updateMonthlyPrice}
            onKeyDown={handleMonthlyPriceKeyDown}
            placeholder="Ex.: 150 000"
          />
          <span className="form-hint">O valor deve ser inteiro. A separação dos milhares é feita automaticamente com espaços.</span>
        </label>
        {monthlyPriceError && <p className="form-error" role="alert">{monthlyPriceError}</p>}
      </fieldset>

      <fieldset disabled={pending || loading || !listingOptionsReady}>
        <legend>Compartimentos e fotografias</legend>
        <div className="room-edit-list">
          {rooms.map((room, index) => (
            <div className="room-edit-row" key={room.id}>
              <label>
                Compartimento {index + 1}
                <select required value={room.typeId} onChange={(event) => updateRoom(room.id, { typeId: event.target.value })}>
                  <option value="">Escolher tipo</option>
                  {lookups?.tipos.map((item) => <option value={item.id} key={item.id}>{item.nome}</option>)}
                </select>
              </label>
              <label>
                Fotografia
                <input
                  required
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => updateRoom(room.id, { file: event.target.files?.[0] ?? null })}
                />
              </label>
              {rooms.length > 1 && (
                <button
                  className="remove-room"
                  type="button"
                  onClick={() => setRooms((current) => current.filter((item) => item.id !== room.id))}
                  aria-label={`Remover compartimento ${index + 1}`}
                >
                  Remover
                </button>
              )}
            </div>
          ))}
        </div>
        {rooms.length < 8 && (
          <button
            className="add-room"
            type="button"
            onClick={() => setRooms((current) => [...current, { id: crypto.randomUUID(), typeId: '', file: null }])}
          >
            + Adicionar compartimento
          </button>
        )}
      </fieldset>

      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="publish-submit" type="submit" disabled={pending || loading || !listingOptionsReady}>
        {pending ? 'A enviar e publicar…' : 'Publicar casa'}
      </button>
      <p className="publish-terms">Ao publicar, confirmas que tens autorização para anunciar esta casa e contactar interessados.</p>
    </form>
  )
}
