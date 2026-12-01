import { isUuid, normalizeAngolaPhone } from '@/lib/phone'
import { readJsonBody } from '@/lib/request-body'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAdminEmail, isSameOrigin } from '@/lib/admin-session'
import { checkRateLimit, rateLimitFailure } from '@/lib/rate-limit'

type CommentRequest = {
  numeroDeTel?: unknown
  body?: unknown
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })
  if (await getAdminEmail()) {
    return Response.json({ error: 'O administrador não pode publicar comentários.' }, { status: 403 })
  }
  const { id } = await context.params
  if (!isUuid(id)) return Response.json({ error: 'Anúncio inválido.' }, { status: 400 })

  const body = await readJsonBody(request, 8_192)
  if (body.error) return Response.json({ error: body.error }, { status: 400 })
  const input = body.data as CommentRequest
  const phone = typeof input?.numeroDeTel === 'string' ? normalizeAngolaPhone(input.numeroDeTel) : null
  const comment = typeof input?.body === 'string' ? input.body.trim() : ''

  if (!phone) return Response.json({ error: 'Indica um número angolano válido com +244.' }, { status: 400 })
  if (comment.length < 2 || comment.length > 1_000) {
    return Response.json({ error: 'O comentário deve ter entre 2 e 1.000 caracteres.' }, { status: 400 })
  }

  const supabase = createAdminClient()
  const rateResult = await checkRateLimit(request, supabase, 'post-comment', 20, 60 * 60)
  const rateFailure = rateLimitFailure(rateResult, 60 * 60)
  if (rateFailure) return rateFailure
  const { data: space, error: spaceError } = await supabase
    .from('spaces')
    .select('id, approved_comments_count')
    .eq('id', id)
    .eq('approved', true)
    .maybeSingle()
  if (spaceError) {
    console.error('Não foi possível verificar o anúncio do comentário:', spaceError)
    return Response.json({ error: 'Não foi possível publicar o comentário.' }, { status: 500 })
  }
  if (!space) return Response.json({ error: 'Este anúncio já não existe.' }, { status: 404 })
  if (space.approved_comments_count >= 10) {
    return Response.json({
      error: 'Este anúncio já atingiu o limite de 10 comentários publicados.',
    }, { status: 409 })
  }

  const { data: createdComment, error } = await supabase
    .from('comments')
    .insert({ space_id: id, numero_de_tel: phone, body: comment, approved: false })
    .select('id')
    .single()

  if (error) {
    if (error.code === '23505') {
      return Response.json({
        error: 'Este número já enviou um comentário para este anúncio.',
      }, { status: 409 })
    }
    console.error('Não foi possível criar o comentário:', error)
    return Response.json({ error: 'Não foi possível enviar o comentário.' }, { status: 500 })
  }

  return Response.json({ commentId: createdComment.id, pendingApproval: true }, { status: 201 })
}
