import { createHmac } from 'node:crypto'

type RateLimitClient = {
  rpc: (
    functionName: string,
    args: {
      p_bucket_hash: string
      p_limit: number
      p_window_seconds: number
    },
  ) => PromiseLike<{ data: boolean | null; error: { message: string } | null }>
}

export async function checkRateLimit(
  request: Request,
  supabase: RateLimitClient,
  category: string,
  limit: number,
  windowSeconds: number,
) {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceRoleKey) {
    return { allowed: false, limited: false, unavailable: true }
  }

  const clientIp =
    request.headers.get('x-real-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  const bucketHash = createHmac('sha256', serviceRoleKey)
    .update(`${category}:${clientIp}`)
    .digest('hex')
  const { data, error } = await supabase.rpc('consume_api_rate_limit', {
    p_bucket_hash: bucketHash,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  })

  if (error || typeof data !== 'boolean') {
    console.error('Não foi possível aplicar o limite de pedidos:', error)
    return { allowed: false, limited: false, unavailable: true }
  }
  return { allowed: data, limited: !data, unavailable: false }
}

export function rateLimitFailure(
  result: Awaited<ReturnType<typeof checkRateLimit>>,
  windowSeconds: number,
) {
  if (result.unavailable) {
    return Response.json(
      { error: 'O serviço de segurança está temporariamente indisponível. Tenta novamente mais tarde.' },
      { status: 503 },
    )
  }
  if (result.limited) {
    return Response.json(
      { error: 'Atingiste o limite de pedidos. Tenta novamente mais tarde.' },
      { status: 429, headers: { 'Retry-After': String(windowSeconds) } },
    )
  }
  return null
}
