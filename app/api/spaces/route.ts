import { randomUUID } from 'node:crypto'
import { normalizeAngolaPhone, isUuid } from '@/lib/phone'
import { readJsonBody } from '@/lib/request-body'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSameOrigin } from '@/lib/admin-session'
import { checkRateLimit, rateLimitFailure } from '@/lib/rate-limit'

const extensionContentTypes: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}
const maximumImageBytes = 8 * 1024 * 1024
const monthlyPricePattern = /^(?:0|[1-9]\d{0,9})$/

type PublishRequest = {
  draftId?: unknown
  numeroDeTel?: unknown
  precoArrendamento?: unknown
  bairroId?: unknown
  rua?: unknown
  rooms?: unknown
}

type PublishRoom = {
  id?: unknown
  tipoId?: unknown
  extension?: unknown
}

async function cleanupFailedPublication(
  supabase: ReturnType<typeof createAdminClient>,
  spaceId: string,
  photoPaths: string[],
) {
  const [deleteResult, storageResult] = await Promise.all([
    supabase.from('spaces').delete().eq('id', spaceId),
    photoPaths.length > 0
      ? supabase.storage.from('spaces').remove(photoPaths)
      : Promise.resolve({ error: null }),
  ])
  if (deleteResult.error) console.error('Não foi possível reverter o anúncio incompleto:', deleteResult.error)
  if (storageResult.error) console.error('Não foi possível remover fotografias de um anúncio incompleto:', storageResult.error)
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })
  const body = await readJsonBody(request)
  if (body.error) return Response.json({ error: body.error }, { status: 400 })

  const input = body.data as PublishRequest
  const phone = typeof input?.numeroDeTel === 'string' ? normalizeAngolaPhone(input.numeroDeTel) : null
  const monthlyPrice = input?.precoArrendamento
  const monthlyPriceNumber = typeof monthlyPrice === 'string' ? Number(monthlyPrice) : Number.NaN
  const neighborhoodId = Number(input?.bairroId)
  const street = typeof input?.rua === 'string' ? input.rua.trim() : ''
  if (
    !isUuid(input?.draftId) ||
    !phone ||
    typeof monthlyPrice !== 'string' ||
    !monthlyPricePattern.test(monthlyPrice) ||
    !Number.isFinite(monthlyPriceNumber) ||
    !Number.isSafeInteger(monthlyPriceNumber) ||
    monthlyPriceNumber <= 0 ||
    !Number.isInteger(neighborhoodId) ||
    neighborhoodId < 1
  ) {
    return Response.json({ error: 'Indica um telefone angolano, um preço mensal em Kz e um bairro válidos.' }, { status: 400 })
  }
  if (!street) {
    return Response.json({ error: 'Indica a rua do anúncio.' }, { status: 400 })
  }
  if (street.length > 200) {
    return Response.json({ error: 'A rua não pode exceder 200 caracteres.' }, { status: 400 })
  }
  if (!Array.isArray(input.rooms) || input.rooms.length < 1 || input.rooms.length > 8) {
    return Response.json({ error: 'Adiciona entre 1 e 8 compartimentos, cada um com uma fotografia.' }, { status: 400 })
  }

  const rooms = input.rooms as PublishRoom[]
  const roomIds = rooms.map((room) => room?.id)
  const typeIds = rooms.map((room) => room?.tipoId)
  if (
    roomIds.some((id) => !isUuid(id)) ||
    new Set(roomIds).size !== roomIds.length ||
    typeIds.some((id) => !Number.isInteger(Number(id)) || Number(id) < 1) ||
    rooms.some((room) =>
      typeof room?.extension !== 'string' ||
      !Object.hasOwn(extensionContentTypes, room.extension)
    )
  ) {
    return Response.json({ error: 'Os dados dos compartimentos ou fotografias são inválidos.' }, { status: 400 })
  }

  const supabase = createAdminClient()
  const rateResult = await checkRateLimit(request, supabase, 'publish-space', 5, 60 * 60)
  const rateFailure = rateLimitFailure(rateResult, 60 * 60)
  if (rateFailure) return rateFailure
  const uniqueTypeIds = [...new Set(typeIds.map(Number))]
  const [{ data: neighborhood, error: neighborhoodError }, { data: types, error: typesError }] = await Promise.all([
    supabase.from('bairros').select('id').eq('id', neighborhoodId).maybeSingle(),
    supabase.from('tipos_compartimento').select('id').in('id', uniqueTypeIds),
  ])
  if (neighborhoodError || typesError) {
    console.error('Não foi possível validar a localização ou os compartimentos:', neighborhoodError ?? typesError)
    return Response.json({ error: 'Não foi possível validar os dados do anúncio.' }, { status: 500 })
  }
  if (!neighborhood || (types ?? []).length !== uniqueTypeIds.length) {
    return Response.json({ error: 'O bairro ou um tipo de compartimento não é válido.' }, { status: 400 })
  }

  const storage = supabase.storage.from('spaces')
  const draftFolder = `drafts/${input.draftId}`
  const { data: uploadedObjects, error: listError } = await storage.list(draftFolder, { limit: 100 })
  if (listError) {
    console.error('Não foi possível verificar as fotografias enviadas:', listError)
    return Response.json({ error: 'Não foi possível verificar as fotografias.' }, { status: 502 })
  }

  const files = rooms.map((room) => {
    const extension = room.extension as string
    const name = `${room.id}.${extension}`
    const uploaded = uploadedObjects?.find((object) => object.name === name)
    const mimeType = uploaded?.metadata?.mimetype
    const size = uploaded?.metadata?.size
    if (
      !uploaded ||
      mimeType !== extensionContentTypes[extension] ||
      typeof size !== 'number' ||
      size < 1 ||
      size > maximumImageBytes
    ) return null
    return { room, sourcePath: `${draftFolder}/${name}` }
  })

  if (files.some((file) => file === null)) {
    return Response.json({
      error: 'Uma ou mais fotografias não foram enviadas correctamente ou excedem 8 MB.',
    }, { status: 400 })
  }

  const spaceId = randomUUID()
  const insertSpace = await supabase.from('spaces').insert({
    id: spaceId,
    approved: false,
    numero_de_tel: phone,
    preco_arrendamento: monthlyPrice,
    bairro_id: neighborhoodId,
    rua: street || null,
  })
  if (insertSpace.error) {
    console.error('Não foi possível criar o anúncio:', insertSpace.error)
    return Response.json({ error: 'Não foi possível publicar o anúncio.' }, { status: 500 })
  }

  const finalPaths: string[] = []
  for (const file of files) {
    if (!file) continue
    const finalPath = `${spaceId}/${file.room.id}.${file.room.extension}`
    const { error } = await storage.move(file.sourcePath, finalPath)
    if (error) {
      console.error('Não foi possível finalizar uma fotografia do anúncio:', error)
      await cleanupFailedPublication(supabase, spaceId, finalPaths)
      return Response.json({ error: 'Não foi possível finalizar as fotografias. Tenta publicar novamente.' }, { status: 502 })
    }
    finalPaths.push(finalPath)
  }

  const compartments = rooms.map((room, index) => ({
    id: room.id as string,
    space_id: spaceId,
    tipo_id: Number(room.tipoId),
    foto_path: finalPaths[index],
  }))
  const { error: compartmentsError } = await supabase.from('compartimentos').insert(compartments)
  if (compartmentsError) {
    console.error('Não foi possível guardar os compartimentos do anúncio:', compartmentsError)
    await cleanupFailedPublication(supabase, spaceId, finalPaths)
    return Response.json({ error: 'Não foi possível guardar os compartimentos. Tenta publicar novamente.' }, { status: 500 })
  }

  return Response.json({ id: spaceId }, { status: 201 })
}
