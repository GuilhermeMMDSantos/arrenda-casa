import { getAdminEmail, isSameOrigin } from '@/lib/admin-session'
import { readJsonBody } from '@/lib/request-body'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkRateLimit, rateLimitFailure } from '@/lib/rate-limit'

type LookupKind = 'provincia' | 'municipio' | 'bairro' | 'tipo'
type LookupRequest = {
  kind?: unknown
  name?: unknown
  parentId?: unknown
  id?: unknown
}

const lookupKinds: LookupKind[] = ['provincia', 'municipio', 'bairro', 'tipo']

function normalizeName(value: unknown) {
  const name = typeof value === 'string'
    ? value.normalize('NFKC').trim().replace(/\s+/g, ' ')
    : ''
  return name.length >= 2 && name.length <= 100 && !/[\u0000-\u001f\u007f]/.test(name)
    ? name
    : null
}

function isUniqueViolation(error: { code?: string }) {
  return error.code === '23505'
}

export async function GET() {
  if (!(await getAdminEmail())) return Response.json({ error: 'Não autorizado.' }, { status: 401 })
  const supabase = createAdminClient()
  const [provincias, municipios, bairros, tipos] = await Promise.all([
    supabase.from('provincias').select('id, nome').order('nome'),
    supabase.from('municipios').select('id, provincia_id, nome').order('nome'),
    supabase.from('bairros').select('id, municipio_id, nome').order('nome'),
    supabase.from('tipos_compartimento').select('id, nome').order('nome'),
  ])
  const error = provincias.error ?? municipios.error ?? bairros.error ?? tipos.error
  if (error) {
    console.error('Não foi possível carregar as localizações admin:', error)
    return Response.json({ error: 'Não foi possível carregar as localizações.' }, { status: 500 })
  }
  return Response.json({
    provincias: provincias.data,
    municipios: municipios.data,
    bairros: bairros.data,
    tipos: tipos.data,
  })
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })
  if (!(await getAdminEmail())) return Response.json({ error: 'Não autorizado.' }, { status: 401 })

  const body = await readJsonBody(request, 4_096)
  if (body.error) return Response.json({ error: body.error }, { status: 400 })
  const input = body.data as LookupRequest
  const kind = input?.kind
  const name = normalizeName(input?.name)
  const parentId = Number(input?.parentId)

  if (typeof kind !== 'string' || !lookupKinds.includes(kind as LookupKind)) {
    return Response.json({ error: 'Tipo de localização inválido.' }, { status: 400 })
  }
  if (!name) {
    return Response.json({ error: 'O nome deve ter entre 2 e 100 caracteres.' }, { status: 400 })
  }
  if ((kind === 'municipio' || kind === 'bairro') && (!Number.isInteger(parentId) || parentId < 1)) {
    return Response.json({ error: 'Escolhe primeiro a localização superior.' }, { status: 400 })
  }

  const supabase = createAdminClient()
  const rateResult = await checkRateLimit(request, supabase, 'admin-lookups', 60, 60 * 60)
  const rateFailure = rateLimitFailure(rateResult, 60 * 60)
  if (rateFailure) return rateFailure
  let existingNames: string[] = []
  if (kind === 'provincia') {
    const { data, error } = await supabase.from('provincias').select('nome')
    if (error) {
      console.error('Não foi possível verificar províncias duplicadas:', error)
      return Response.json({ error: 'Não foi possível criar a localização.' }, { status: 500 })
    }
    existingNames = (data ?? []).map((row) => row.nome)
  } else if (kind === 'tipo') {
    const { data, error } = await supabase.from('tipos_compartimento').select('nome')
    if (error) {
      console.error('Não foi possível verificar tipos duplicados:', error)
      return Response.json({ error: 'Não foi possível criar o tipo.' }, { status: 500 })
    }
    existingNames = (data ?? []).map((row) => row.nome)
  } else if (kind === 'municipio') {
    const { data: parent, error: parentError } = await supabase.from('provincias').select('id').eq('id', parentId).maybeSingle()
    if (parentError) {
      console.error('Não foi possível validar a província:', parentError)
      return Response.json({ error: 'Não foi possível criar o município.' }, { status: 500 })
    }
    if (!parent) return Response.json({ error: 'A província seleccionada não existe.' }, { status: 400 })
    const { data, error } = await supabase.from('municipios').select('nome').eq('provincia_id', parentId)
    if (error) {
      console.error('Não foi possível verificar municípios duplicados:', error)
      return Response.json({ error: 'Não foi possível criar o município.' }, { status: 500 })
    }
    existingNames = (data ?? []).map((row) => row.nome)
  } else {
    const { data: parent, error: parentError } = await supabase.from('municipios').select('id').eq('id', parentId).maybeSingle()
    if (parentError) {
      console.error('Não foi possível validar o município:', parentError)
      return Response.json({ error: 'Não foi possível criar o bairro.' }, { status: 500 })
    }
    if (!parent) return Response.json({ error: 'O município seleccionado não existe.' }, { status: 400 })
    const { data, error } = await supabase.from('bairros').select('nome').eq('municipio_id', parentId)
    if (error) {
      console.error('Não foi possível verificar bairros duplicados:', error)
      return Response.json({ error: 'Não foi possível criar o bairro.' }, { status: 500 })
    }
    existingNames = (data ?? []).map((row) => row.nome)
  }

  const normalizedName = name.toLocaleLowerCase('pt-AO')
  if (existingNames.some((existing) => existing.toLocaleLowerCase('pt-AO') === normalizedName)) {
    return Response.json({ error: 'Já existe uma localização com esse nome.' }, { status: 409 })
  }

  const insertResult = kind === 'provincia'
    ? await supabase.from('provincias').insert({ nome: name }).select('id, nome').single()
    : kind === 'tipo'
      ? await supabase.from('tipos_compartimento').insert({ nome: name }).select('id, nome').single()
      : kind === 'municipio'
        ? await supabase.from('municipios').insert({ provincia_id: parentId, nome: name }).select('id, provincia_id, nome').single()
        : await supabase.from('bairros').insert({ municipio_id: parentId, nome: name }).select('id, municipio_id, nome').single()

  if (insertResult.error) {
    if (isUniqueViolation(insertResult.error)) {
      return Response.json({ error: 'Já existe uma localização com esse nome.' }, { status: 409 })
    }
    console.error('Não foi possível criar a localização admin:', insertResult.error)
    return Response.json({ error: 'Não foi possível criar a localização.' }, { status: 500 })
  }
  return Response.json({ lookup: insertResult.data }, { status: 201 })
}

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })
  if (!(await getAdminEmail())) return Response.json({ error: 'Não autorizado.' }, { status: 401 })

  const body = await readJsonBody(request, 4_096)
  if (body.error) return Response.json({ error: body.error }, { status: 400 })
  const input = body.data as LookupRequest
  const kind = input?.kind
  const id = Number(input?.id)
  const parentId = Number(input?.parentId)
  const name = normalizeName(input?.name)

  if (kind !== 'municipio' && kind !== 'bairro') {
    return Response.json({ error: 'Só é possível editar municípios e bairros.' }, { status: 400 })
  }
  if (!Number.isInteger(id) || id < 1) {
    return Response.json({ error: 'A localização seleccionada é inválida.' }, { status: 400 })
  }
  if (!Number.isInteger(parentId) || parentId < 1) {
    return Response.json({ error: 'Escolhe uma localização superior válida.' }, { status: 400 })
  }
  if (!name) {
    return Response.json({ error: 'O nome deve ter entre 2 e 100 caracteres.' }, { status: 400 })
  }

  const supabase = createAdminClient()
  const rateResult = await checkRateLimit(request, supabase, 'admin-lookups', 60, 60 * 60)
  const rateFailure = rateLimitFailure(rateResult, 60 * 60)
  if (rateFailure) return rateFailure

  if (kind === 'municipio') {
    const { data: current, error: currentError } = await supabase
      .from('municipios')
      .select('id, provincia_id')
      .eq('id', id)
      .maybeSingle()
    if (currentError) {
      console.error('Não foi possível carregar o município para edição:', currentError)
      return Response.json({ error: 'Não foi possível editar o município.' }, { status: 500 })
    }
    if (!current) return Response.json({ error: 'O município seleccionado não existe.' }, { status: 404 })

    const { data: province, error: provinceError } = await supabase
      .from('provincias')
      .select('id')
      .eq('id', parentId)
      .maybeSingle()
    if (provinceError) {
      console.error('Não foi possível validar a província do município:', provinceError)
      return Response.json({ error: 'Não foi possível editar o município.' }, { status: 500 })
    }
    if (!province) return Response.json({ error: 'A província seleccionada não existe.' }, { status: 400 })

    const { data: existingNames, error: namesError } = await supabase
      .from('municipios')
      .select('nome')
      .eq('provincia_id', parentId)
      .neq('id', id)
    if (namesError) {
      console.error('Não foi possível verificar municípios duplicados:', namesError)
      return Response.json({ error: 'Não foi possível editar o município.' }, { status: 500 })
    }
    if ((existingNames ?? []).some((row) => row.nome.toLocaleLowerCase('pt-AO') === name.toLocaleLowerCase('pt-AO'))) {
      return Response.json({ error: 'Já existe um município com esse nome nesta província.' }, { status: 409 })
    }

    const { data, error } = await supabase
      .from('municipios')
      .update({ nome: name, provincia_id: parentId })
      .eq('id', id)
      .select('id, provincia_id, nome')
      .single()
    if (error) {
      if (isUniqueViolation(error)) {
        return Response.json({ error: 'Já existe um município com esse nome nesta província.' }, { status: 409 })
      }
      console.error('Não foi possível editar o município:', error)
      return Response.json({ error: 'Não foi possível editar o município.' }, { status: 500 })
    }
    return Response.json({ lookup: data })
  }

  const { data: current, error: currentError } = await supabase
    .from('bairros')
    .select('id, municipio_id')
    .eq('id', id)
    .maybeSingle()
  if (currentError) {
    console.error('Não foi possível carregar o bairro para edição:', currentError)
    return Response.json({ error: 'Não foi possível editar o bairro.' }, { status: 500 })
  }
  if (!current) return Response.json({ error: 'O bairro seleccionado não existe.' }, { status: 404 })

  const { data: municipality, error: municipalityError } = await supabase
    .from('municipios')
    .select('id')
    .eq('id', parentId)
    .maybeSingle()
  if (municipalityError) {
    console.error('Não foi possível validar o município do bairro:', municipalityError)
    return Response.json({ error: 'Não foi possível editar o bairro.' }, { status: 500 })
  }
  if (!municipality) return Response.json({ error: 'O município seleccionado não existe.' }, { status: 400 })

  const { data: existingNames, error: namesError } = await supabase
    .from('bairros')
    .select('nome')
    .eq('municipio_id', parentId)
    .neq('id', id)
  if (namesError) {
    console.error('Não foi possível verificar bairros duplicados:', namesError)
    return Response.json({ error: 'Não foi possível editar o bairro.' }, { status: 500 })
  }
  if ((existingNames ?? []).some((row) => row.nome.toLocaleLowerCase('pt-AO') === name.toLocaleLowerCase('pt-AO'))) {
    return Response.json({ error: 'Já existe um bairro com esse nome neste município.' }, { status: 409 })
  }

  const { data, error } = await supabase
    .from('bairros')
    .update({ nome: name, municipio_id: parentId })
    .eq('id', id)
    .select('id, municipio_id, nome')
    .single()
  if (error) {
    if (isUniqueViolation(error)) {
      return Response.json({ error: 'Já existe um bairro com esse nome neste município.' }, { status: 409 })
    }
    console.error('Não foi possível editar o bairro:', error)
    return Response.json({ error: 'Não foi possível editar o bairro.' }, { status: 500 })
  }
  return Response.json({ lookup: data })
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })
  if (!(await getAdminEmail())) return Response.json({ error: 'Não autorizado.' }, { status: 401 })

  const body = await readJsonBody(request, 4_096)
  if (body.error) return Response.json({ error: body.error }, { status: 400 })
  const input = body.data as LookupRequest
  const kind = input?.kind
  const id = Number(input?.id)

  if (kind !== 'municipio' && kind !== 'bairro') {
    return Response.json({ error: 'Só é possível apagar municípios e bairros.' }, { status: 400 })
  }
  if (!Number.isInteger(id) || id < 1) {
    return Response.json({ error: 'A localização seleccionada é inválida.' }, { status: 400 })
  }

  const supabase = createAdminClient()
  const rateResult = await checkRateLimit(request, supabase, 'admin-lookups', 60, 60 * 60)
  const rateFailure = rateLimitFailure(rateResult, 60 * 60)
  if (rateFailure) return rateFailure

  if (kind === 'municipio') {
    const { count, error } = await supabase
      .from('bairros')
      .select('id', { count: 'exact', head: true })
      .eq('municipio_id', id)
    if (error) {
      console.error('Não foi possível verificar bairros do município:', error)
      return Response.json({ error: 'Não foi possível apagar o município.' }, { status: 500 })
    }
    if (count) {
      return Response.json({
        error: 'Não é possível apagar este município enquanto tiver bairros. Apaga primeiro os bairros que não estejam associados a anúncios.',
      }, { status: 409 })
    }
  } else {
    const { count, error } = await supabase
      .from('spaces')
      .select('id', { count: 'exact', head: true })
      .eq('bairro_id', id)
    if (error) {
      console.error('Não foi possível verificar anúncios associados ao bairro:', error)
      return Response.json({ error: 'Não foi possível apagar o bairro.' }, { status: 500 })
    }
    if (count) {
      return Response.json({
        error: 'Não é possível apagar este bairro porque está associado a anúncios publicados.',
      }, { status: 409 })
    }
  }

  const deleteResult = kind === 'municipio'
    ? await supabase.from('municipios').delete().eq('id', id).select('id').maybeSingle()
    : await supabase.from('bairros').delete().eq('id', id).select('id').maybeSingle()
  if (deleteResult.error) {
    if (deleteResult.error.code === '23503') {
      const error = kind === 'municipio'
        ? 'Não é possível apagar este município enquanto tiver bairros associados.'
        : 'Não é possível apagar este bairro porque está associado a anúncios publicados.'
      return Response.json({ error }, { status: 409 })
    }
    console.error(`Não foi possível apagar ${kind}:`, deleteResult.error)
    return Response.json({ error: `Não foi possível apagar ${kind}.` }, { status: 500 })
  }
  if (!deleteResult.data) {
    return Response.json({ error: `${kind === 'municipio' ? 'O município' : 'O bairro'} seleccionado não existe.` }, { status: 404 })
  }
  return Response.json({ deleted: true })
}
