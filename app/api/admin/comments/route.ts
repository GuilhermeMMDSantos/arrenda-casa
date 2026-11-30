import { getAdminEmail } from '@/lib/admin-session'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET() {
  if (!(await getAdminEmail())) return Response.json({ error: 'Não autorizado.' }, { status: 401 })

  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('comments')
    .select('id, space_id, numero_de_tel, body, approved, created_at, spaces ( bairros ( nome, municipios ( nome, provincias ( nome ) ) ) )')
    .order('approved', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(1000)

  if (error) {
    console.error('Não foi possível carregar os comentários para moderação:', error)
    return Response.json({ error: 'Não foi possível carregar os comentários.' }, { status: 500 })
  }

  return Response.json({ comments: data ?? [] })
}
