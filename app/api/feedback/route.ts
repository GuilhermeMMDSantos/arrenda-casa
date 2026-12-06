import { isSameOrigin } from '@/lib/admin-session'
import { normalizeAngolaPhone } from '@/lib/phone'
import { checkRateLimit, rateLimitFailure } from '@/lib/rate-limit'
import { readJsonBody } from '@/lib/request-body'
import { createAdminClient } from '@/lib/supabase/admin'

type FeedbackRequest = {
  category?: unknown
  body?: unknown
  phone?: unknown
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })

  const body = await readJsonBody(request, 8_192)
  if (body.error) return Response.json({ error: body.error }, { status: 400 })
  const input = body.data as FeedbackRequest
  const category = input?.category
  const message = typeof input?.body === 'string' ? input.body.trim() : ''
  const phone = typeof input?.phone === 'string' ? normalizeAngolaPhone(input.phone) : null

  if (category !== 'reclamacao' && category !== 'sugestao') {
    return Response.json({ error: 'Escolha reclamação ou sugestão.' }, { status: 400 })
  }
  if (message.length < 10 || message.length > 2_000) {
    return Response.json({ error: 'A mensagem deve ter entre 10 e 2.000 caracteres.' }, { status: 400 })
  }
  if (!phone) {
    return Response.json({ error: 'Indique um número angolano válido com +244.' }, { status: 400 })
  }

  const supabase = createAdminClient()
  const rateResult = await checkRateLimit(request, supabase, 'post-feedback', 5, 60 * 60)
  const rateFailure = rateLimitFailure(rateResult, 60 * 60)
  if (rateFailure) return rateFailure

  const { error } = await supabase
    .from('feedback')
    .insert({ category, body: message, contact_phone: phone })

  if (error) {
    console.error('Não foi possível guardar a mensagem de feedback:', error)
    return Response.json({ error: 'Não foi possível enviar a mensagem.' }, { status: 500 })
  }

  return Response.json({ submitted: true }, { status: 201 })
}
