import { clearAdminSession, isSameOrigin } from '@/lib/admin-session'

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: 'Pedido não autorizado.' }, { status: 403 })
  await clearAdminSession()
  return Response.json({ authenticated: false })
}
