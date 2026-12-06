import { getAdminEmail } from '@/lib/admin-session'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET() {
  if (!(await getAdminEmail())) return Response.json({ error: 'Não autorizado.' }, { status: 401 })

  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('feedback')
    .select('id, category, body, contact_phone, created_at')
    .order('created_at', { ascending: false })
    .limit(1000)

  if (error) {
    console.error('Não foi possível carregar as reclamações e sugestões:', error)
    return Response.json({ error: 'Não foi possível carregar as mensagens.' }, { status: 500 })
  }

  return Response.json({ feedback: data ?? [] })
}
