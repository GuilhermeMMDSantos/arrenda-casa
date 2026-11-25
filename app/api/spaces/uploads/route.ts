import { createAdminClient } from '@/lib/supabase/admin'
import { isUuid } from '@/lib/phone'
import { readJsonBody } from '@/lib/request-body'
import { isSameOrigin } from '@/lib/admin-session'
import { checkRateLimit, rateLimitFailure } from '@/lib/rate-limit'

const maximumImageBytes = 8 * 1024 * 1024
const extensionsByContentType: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

type UploadRequest = {
  draftId?: unknown
  files?: unknown
}

type UploadFileRequest = {
  id?: unknown
  tipoId?: unknown
  contentType?: unknown
  sizeBytes?: unknown
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })
  const body = await readJsonBody(request)
  if (body.error) return Response.json({ error: body.error }, { status: 400 })

  const input = body.data as UploadRequest
  if (!isUuid(input?.draftId) || !Array.isArray(input.files) || input.files.length < 1 || input.files.length > 8) {
    return Response.json({ error: 'Indica entre 1 e 8 fotografias válidas.' }, { status: 400 })
  }

  const files = input.files as UploadFileRequest[]
  const ids = files.map((file) => file?.id)
  const typeIds = files.map((file) => file?.tipoId)
  if (
    ids.some((id) => !isUuid(id)) ||
    new Set(ids).size !== ids.length ||
    typeIds.some((id) => !Number.isInteger(id) || Number(id) < 1) ||
    files.some((file) =>
      typeof file?.contentType !== 'string' ||
      !Object.hasOwn(extensionsByContentType, file.contentType) ||
      !Number.isInteger(file.sizeBytes) ||
      Number(file.sizeBytes) < 1 ||
      Number(file.sizeBytes) > maximumImageBytes
    )
  ) {
    return Response.json({
      error: 'Cada compartimento deve ter uma fotografia JPEG, PNG ou WebP com até 8 MB.',
    }, { status: 400 })
  }

  const supabase = createAdminClient()
  const rateResult = await checkRateLimit(request, supabase, 'signed-uploads', 30, 60 * 60)
  const rateFailure = rateLimitFailure(rateResult, 60 * 60)
  if (rateFailure) return rateFailure
  const uniqueTypeIds = [...new Set(typeIds as number[])]
  const { data: types, error: typesError } = await supabase
    .from('tipos_compartimento')
    .select('id')
    .in('id', uniqueTypeIds)

  if (typesError) {
    console.error('Não foi possível validar os tipos de compartimento:', typesError)
    return Response.json({ error: 'Não foi possível preparar o envio das fotografias.' }, { status: 500 })
  }
  if ((types ?? []).length !== uniqueTypeIds.length) {
    return Response.json({ error: 'Um ou mais tipos de compartimento não são válidos.' }, { status: 400 })
  }

  const storage = supabase.storage.from('spaces')
  const signedFiles = await Promise.all(files.map(async (file) => {
    const extension = extensionsByContentType[file.contentType as string]
    const path = `drafts/${input.draftId}/${file.id}.${extension}`
    const { data, error } = await storage.createSignedUploadUrl(path, { upsert: false })
    if (error) {
      console.error('Não foi possível assinar o URL de envio:', error)
      return { data: null, error }
    }
    return {
      data: { id: file.id, path, token: data.token, signedUrl: data.signedUrl },
      error: null,
    }
  }))

  if (signedFiles.some((file) => file.error)) {
    return Response.json({ error: 'Não foi possível preparar o envio das fotografias.' }, { status: 502 })
  }

  return Response.json({ files: signedFiles.map((file) => file.data) })
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })
  const body = await readJsonBody(request, 2_048)
  if (body.error) return Response.json({ error: body.error }, { status: 400 })
  const input = body.data as { draftId?: unknown }
  if (!isUuid(input?.draftId)) return Response.json({ error: 'Rascunho inválido.' }, { status: 400 })

  const supabase = createAdminClient()
  const storage = supabase.storage.from('spaces')
  const folder = `drafts/${input.draftId}`
  const { data: objects, error: listError } = await storage.list(folder, { limit: 100 })
  if (listError) {
    console.error('Não foi possível obter as fotografias temporárias:', listError)
    return Response.json({ error: 'Não foi possível limpar as fotografias temporárias.' }, { status: 502 })
  }
  const paths = (objects ?? []).map((object) => `${folder}/${object.name}`)
  if (paths.length > 0) {
    const { error } = await storage.remove(paths)
    if (error) {
      console.error('Não foi possível apagar fotografias temporárias:', error)
      return Response.json({ error: 'Não foi possível limpar as fotografias temporárias.' }, { status: 502 })
    }
  }
  return Response.json({ deleted: true })
}
