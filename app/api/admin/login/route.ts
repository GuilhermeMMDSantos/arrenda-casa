import bcrypt from 'bcryptjs'
import { isSameOrigin, setAdminSession } from '@/lib/admin-session'
import { readJsonBody } from '@/lib/request-body'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkRateLimit, rateLimitFailure } from '@/lib/rate-limit'

type LoginRequest = {
  email?: unknown
  password?: unknown
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const sessionSecret = process.env.ADMIN_SESSION_SECRET
  if (!email || !sessionSecret || Buffer.byteLength(sessionSecret) < 32) {
    return Response.json({ error: 'A autenticação admin ainda não foi configurada no servidor.' }, { status: 503 })
  }

  const body = await readJsonBody(request, 4_096)
  if (body.error) return Response.json({ error: body.error }, { status: 400 })
  const input = body.data as LoginRequest
  if (typeof input?.email !== 'string' || typeof input.password !== 'string') {
    return Response.json({ error: 'Email ou palavra-passe inválidos.' }, { status: 400 })
  }
  if (Buffer.byteLength(input.password) > 72) {
    return Response.json({ error: 'A palavra-passe excede o tamanho permitido.' }, { status: 400 })
  }

  const supabase = createAdminClient()
  const rateResult = await checkRateLimit(request, supabase, 'admin-login', 8, 15 * 60)
  const rateFailure = rateLimitFailure(rateResult, 15 * 60)
  if (rateFailure) return rateFailure
  const { data: admin, error } = await supabase
    .from('utilizadores')
    .select('email, senha_hash')
    .eq('email', email)
    .maybeSingle()

  if (error) {
    console.error('Não foi possível verificar a conta admin:', error)
    return Response.json({ error: 'Não foi possível iniciar sessão.' }, { status: 500 })
  }
  if (!admin) {
    return Response.json({ error: 'A conta de administrador ainda não foi provisionada.' }, { status: 503 })
  }

  const matchesConfiguredEmail = input.email.trim().toLowerCase() === email
  const validPassword = await bcrypt.compare(input.password, admin.senha_hash)

  if (!matchesConfiguredEmail || !validPassword) {
    return Response.json({ error: 'Email ou palavra-passe inválidos.' }, { status: 401 })
  }

  await setAdminSession(email)
  return Response.json({ authenticated: true })
}
